// main.js — Ember Banner's game loop and turn state machine.
// Owns the state, selection and pending-move flow, the animation queue that
// resolves moves and attacks one beat at a time, the enemy phase driven by
// ai.js, chapter progression, and wiring input/audio/render/hud together.

import { BOARD_X, BOARD_Y, CLASSES, SCORE, TILE } from './config.js';
import { CHAPTERS } from './maps.js';
import {
  alive, dangerTiles, inBoard, inRange, key, mendTargetsFrom, rangeTiles,
  reachableTiles, targetsFrom, terrainAt, unitAt,
} from './board.js';
import { forecast, resolveAttack, resolveMend } from './combat.js';
import { chooseAction } from './ai.js';
import { makeRng } from './random.js';
import { Sound } from './audio.js';
import { drawBackdrop, drawBoard, tileCenter } from './render.js';
import { buttonRects, drawBanner, drawHud, drawScreen } from './hud.js';
import { attachInput } from './input.js';
import { applyShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');
const sound = new Sound();
const params = new URLSearchParams(location.search);

const state = {
  mode: 'title',
  chapterIdx: 0,
  chapter: CHAPTERS[0],
  rows: CHAPTERS[0].rows,
  units: [],
  turn: 1,
  phase: 'player',
  score: 0,
  kills: 0,
  totalTurns: 0,
  scoreAtChapterStart: 0,
  killsAtChapterStart: 0,
  selected: null,
  pending: null,
  moveTiles: new Map(),
  attackTiles: new Set(),
  mendTiles: new Set(),
  targetable: new Set(),
  danger: new Set(),
  showDanger: false,
  cursor: { x: 1, y: 4 },
  hoverUnit: null,
  hoverPath: null,
  forecast: null,
  mendForecast: null,
  message: '',
  banner: null,
  floaters: [],
  projectiles: [],
  queue: [],
  busy: false,
  shake: 0,
  muted: false,
  lastBonus: null,
  shotMode: false,
  rng: makeRng(Number(params.get('seed')) || 20261214),
};

function setMessage(msg) {
  state.message = msg;
  statusEl.textContent = msg;
}

function showBanner(text, sub, enemy = false) {
  state.banner = { text, sub, enemy, t: 0 };
}

function makeUnit([cls, x, y, name], team, id) {
  const c = tileCenter(x, y);
  return {
    id, cls, x, y, name, team,
    hp: CLASSES[cls].hp, maxHp: CLASSES[cls].hp, displayHp: CLASSES[cls].hp,
    acted: false, px: c.x, py: c.y, face: team === 'player' ? 1 : -1,
    deathT: 0, flashT: 0, lungeT: 0, lungeDx: 0, lungeDy: 0,
  };
}

function startChapter(idx) {
  state.chapterIdx = idx;
  state.chapter = CHAPTERS[idx];
  state.rows = state.chapter.rows;
  let id = 0;
  state.units = [
    ...state.chapter.player.map((p) => makeUnit(p, 'player', id++)),
    ...state.chapter.enemy.map((p) => makeUnit(p, 'enemy', id++)),
  ];
  state.turn = 1;
  state.phase = 'player';
  state.selected = null;
  state.pending = null;
  state.forecast = null;
  state.mendForecast = null;
  state.floaters = [];
  state.projectiles = [];
  state.queue = [];
  state.busy = false;
  state.danger = new Set();
  state.cursor = { x: state.units[0].x, y: state.units[0].y };
  setMessage(state.chapter.intro);
  refreshOverlays();
}

// ---------- overlays, selection, forecast ----------

function refreshOverlays() {
  state.moveTiles = new Map();
  state.attackTiles = new Set();
  state.mendTiles = new Set();
  state.targetable = new Set();
  state.hoverPath = null;
  const unit = state.selected;
  if (!unit || state.phase !== 'player' || unit.acted || !alive(unit)) return;
  if (state.pending) {
    for (const t of rangeTiles(state.rows, unit.cls, unit.x, unit.y)) {
      state.attackTiles.add(key(t.x, t.y));
    }
    for (const foe of targetsFrom(state.rows, state.units, unit, unit.x, unit.y)) {
      state.targetable.add(foe.id);
    }
    for (const ally of mendTargetsFrom(state.rows, state.units, unit, unit.x, unit.y)) {
      state.mendTiles.add(key(ally.x, ally.y));
    }
  } else {
    state.moveTiles = reachableTiles(state.rows, state.units, unit);
    // Mark every foe this unit could strike after some move, and every
    // ally it could mend, so the full threat reads at a glance.
    for (const dest of state.moveTiles.values()) {
      for (const foe of targetsFrom(state.rows, state.units, unit, dest.x, dest.y)) {
        state.attackTiles.add(key(foe.x, foe.y));
        if (inRange(state.rows, unit, unit.x, unit.y, foe)) state.targetable.add(foe.id);
      }
      for (const ally of mendTargetsFrom(state.rows, state.units, unit, dest.x, dest.y)) {
        state.mendTiles.add(key(ally.x, ally.y));
      }
    }
    updateHoverPath();
  }
}

function updateHoverPath() {
  state.hoverPath = null;
  if (!state.selected || state.pending) return;
  const dest = state.moveTiles.get(key(state.cursor.x, state.cursor.y));
  if (dest && dest.path.length > 1) state.hoverPath = dest.path;
}

function updateForecast() {
  state.forecast = null;
  state.mendForecast = null;
  const unit = state.selected;
  const hovered = unitAt(state.units, state.cursor.x, state.cursor.y);
  if (!unit || !hovered || state.phase !== 'player' || state.busy) return;
  const moved = state.pending ? state.pending.moved : 0;
  if (hovered.team !== unit.team && inRange(state.rows, unit, unit.x, unit.y, hovered)) {
    state.forecast = {
      attacker: unit, defender: hovered,
      fc: forecast(state.rows, state.units, unit, hovered, unit.x, unit.y, moved),
    };
  } else if (CLASSES[unit.cls].heal && hovered.team === unit.team && hovered.hp < hovered.maxHp &&
    (hovered === unit || inRange(state.rows, unit, unit.x, unit.y, hovered))) {
    state.mendForecast = {
      healer: unit, target: hovered,
      amount: Math.min(CLASSES[unit.cls].heal, hovered.maxHp - hovered.hp),
    };
  }
}

function selectUnit(unit) {
  state.selected = unit;
  state.pending = null;
  state.cursor = { x: unit.x, y: unit.y };
  sound.select();
  refreshOverlays();
  updateForecast();
  const cls = CLASSES[unit.cls];
  setMessage(`${unit.name} the ${cls.name}: move ${cls.move}, range ${cls.minR === cls.maxR ? cls.maxR : `${cls.minR}–${cls.maxR}`}. Blue tiles move, red tiles strike.`);
}

function deselect() {
  state.selected = null;
  state.pending = null;
  state.forecast = null;
  state.mendForecast = null;
  refreshOverlays();
}

// ---------- animation queue ----------

function enqueue(step) {
  state.queue.push(step);
  state.busy = true;
}

function waitStep(dur) {
  return { t: 0, dur };
}

function moveStep(unit, path) {
  const points = path.map((p) => tileCenter(p.x, p.y));
  const segments = Math.max(1, points.length - 1);
  let lastTile = 0;
  return {
    t: 0,
    dur: segments * 0.17,
    update(progress) {
      const at = Math.min(segments - 0.0001, progress * segments);
      const i = Math.floor(at);
      const frac = at - i;
      const a = points[i];
      const b = points[i + 1] || a;
      unit.px = a.x + (b.x - a.x) * frac;
      unit.py = a.y + (b.y - a.y) * frac;
      if (b.x !== a.x) unit.face = b.x > a.x ? 1 : -1;
      if (i !== lastTile) { lastTile = i; sound.step(); }
    },
    done() {
      const end = points[points.length - 1];
      unit.px = end.x;
      unit.py = end.y;
    },
  };
}

function attackVisualStep(attacker, defender) {
  const weapon = CLASSES[attacker.cls].weapon;
  const ranged = weapon === 'bow' || weapon === 'magic' || weapon === 'light';
  attacker.face = defender.px >= attacker.px ? 1 : -1;
  if (!ranged) {
    const dx = defender.px - attacker.px;
    const dy = defender.py - attacker.py;
    const len = Math.hypot(dx, dy) || 1;
    attacker.lungeDx = dx / len;
    attacker.lungeDy = dy / len;
    attacker.lungeT = 1;
    sound.sword();
    return waitStep(0.34);
  }
  const shot = {
    x1: attacker.px, y1: attacker.py - 14,
    x2: defender.px, y2: defender.py - 10,
    t: 0,
    kind: weapon === 'bow' ? 'arrow' : attacker.team === 'enemy' ? 'hex' : 'ember',
  };
  state.projectiles.push(shot);
  if (weapon === 'bow') sound.bow(); else sound.magic();
  return {
    t: 0, dur: 0.38,
    update(progress) { shot.t = progress; },
    done() { state.projectiles = state.projectiles.filter((s) => s !== shot); },
  };
}

function addFloater(unit, text, color, big = false) {
  state.floaters.push({ x: unit.px, y: unit.py - 44, text, color, big, t: 0 });
}

function applyCombatEvents(attacker, events) {
  for (const event of events) {
    const target = event.unit;
    if (event.kind === 'miss') {
      addFloater(target, event.why, '#cfd8e3');
      sound.miss();
      continue;
    }
    target.flashT = 0.3;
    const label = event.kind === 'crit' ? `CRIT ${event.dmg}!`
      : event.kind === 'splash' ? `splash ${event.dmg}`
      : event.kind === 'counter' ? `counter ${event.dmg}`
      : `${event.dmg}`;
    addFloater(target, label, event.kind === 'crit' ? '#ffd970' : target.team === 'enemy' ? '#ffb347' : '#ff8a7a', event.kind === 'crit');
    if (attacker.team === 'player' && target.team === 'enemy') state.score += event.dmg * SCORE.perDamage;
    if (target.hp <= 0 && target.deathT === 0) {
      target.deathT = 1;
      addFloater(target, 'FALLEN', '#ffffff', true);
      sound.death();
      if (target.team === 'enemy') {
        state.kills++;
        if (attacker.team === 'player') state.score += SCORE.perKill;
      }
    } else {
      sound.hurt();
    }
    if (event.kind === 'crit') state.shake = 0.7;
  }
}

// ---------- player actions ----------

function finishAction(unit) {
  unit.acted = true;
  state.pending = null;
  state.selected = null;
  state.forecast = null;
  state.mendForecast = null;
  refreshOverlays();
  if (checkChapterEnd()) return;
  const next = state.units.find((u) => u.team === 'player' && alive(u) && !u.acted);
  if (next) {
    selectUnit(next);
    setMessage(`${unit.name} has acted. ${next.name}, your move — or press E to end the turn.`);
  } else {
    endPlayerTurn();
  }
}

function doAttack(attacker, defender, moved) {
  state.forecast = null;
  enqueue(attackVisualStep(attacker, defender));
  enqueue({
    t: 0, dur: 0.62,
    start() {
      const events = resolveAttack(state.rng, state.rows, state.units, attacker, defender, moved);
      applyCombatEvents(attacker, events);
      const strike = events[0];
      setMessage(strike.kind === 'miss'
        ? `${attacker.name} misses ${defender.name}${strike.why === 'cover!' ? ' — cover spoils the shot!' : '.'}`
        : `${attacker.name} hits ${defender.name} for ${strike.dmg}${defender.hp <= 0 ? ' — felled!' : ` (${defender.hp}/${defender.maxHp} HP left).`}`);
    },
  });
  enqueue({ t: 0, dur: 0.01, start() { state.busy = false; finishAction(attacker); } });
}

function doMend(healer, target) {
  state.mendForecast = null;
  const shot = {
    x1: healer.px, y1: healer.py - 14, x2: target.px, y2: target.py - 10, t: 0, kind: 'mend',
  };
  state.projectiles.push(shot);
  sound.mend();
  enqueue({
    t: 0, dur: 0.42,
    update(progress) { shot.t = progress; },
    done() { state.projectiles = state.projectiles.filter((s) => s !== shot); },
  });
  enqueue({
    t: 0, dur: 0.55,
    start() {
      const amount = resolveMend(healer, target);
      addFloater(target, `+${amount} HP`, '#8affb0', true);
      if (healer.team === 'player') state.score += amount * SCORE.perHeal;
      setMessage(`${healer.name} mends ${target.name} for ${amount} HP.`);
    },
  });
  enqueue({ t: 0, dur: 0.01, start() { state.busy = false; finishAction(healer); } });
}

function doWait(unit) {
  setMessage(`${unit.name} holds position.`);
  finishAction(unit);
}

function moveThenPending(unit, dest) {
  const from = { x: unit.x, y: unit.y };
  unit.x = dest.x;
  unit.y = dest.y;
  enqueue(moveStep(unit, dest.path));
  enqueue({
    t: 0, dur: 0.01,
    start() {
      state.busy = false;
      state.pending = { unit, from, moved: dest.path.length - 1 };
      state.cursor = { x: unit.x, y: unit.y };
      refreshOverlays();
      updateForecast();
      const foes = targetsFrom(state.rows, state.units, unit, unit.x, unit.y);
      const mends = mendTargetsFrom(state.rows, state.units, unit, unit.x, unit.y);
      setMessage(foes.length
        ? `${unit.name} moves up. Click a red-ringed foe to strike (hover for the forecast), or WAIT. Esc steps back.`
        : mends.length
          ? `${unit.name} moves up. Click a hurt ally to mend, or WAIT. Esc steps back.`
          : `${unit.name} moves up. No foe in range — WAIT to end its turn, Esc to step back.`);
    },
  });
}

function undoPending() {
  const { unit, from } = state.pending;
  unit.x = from.x;
  unit.y = from.y;
  const c = tileCenter(from.x, from.y);
  unit.px = c.x;
  unit.py = c.y;
  state.pending = null;
  state.forecast = null;
  state.mendForecast = null;
  refreshOverlays();
  setMessage(`${unit.name} steps back. Choose another tile, or click ${unit.name} to act from here.`);
}

// ---------- turn flow ----------

function endPlayerTurn() {
  if (state.mode !== 'playing' || state.phase !== 'player') return;
  deselect();
  state.phase = 'enemy';
  showBanner('ENEMY PHASE', 'The foe answers…', true);
  sound.banner(true);
  setMessage('Enemy phase — watch the red rings.');
  enqueue(waitStep(0.95));
  for (const foe of state.units.filter((u) => u.team === 'enemy')) {
    enqueue({
      t: 0, dur: 0.01,
      start() { enemyAct(foe); },
    });
  }
  enqueue({
    t: 0, dur: 0.01,
    start() {
      state.busy = false;
      if (state.mode === 'playing') beginPlayerTurn();
    },
  });
}

function enemyAct(foe) {
  if (!alive(foe) || state.mode !== 'playing') return;
  const plan = chooseAction(state.rows, state.units, foe);
  if (!plan) return;
  const moved = plan.path.length - 1;
  foe.x = plan.dest.x;
  foe.y = plan.dest.y;
  state.cursor = { x: foe.x, y: foe.y };
  if (moved > 0) enqueue(moveStep(foe, plan.path));
  if (plan.target && alive(plan.target)) {
    enqueue(attackVisualStep(foe, plan.target));
    enqueue({
      t: 0, dur: 0.62,
      start() {
        const events = resolveAttack(state.rng, state.rows, state.units, foe, plan.target, moved);
        applyCombatEvents(foe, events);
        const strike = events[0];
        setMessage(strike.kind === 'miss'
          ? `${foe.name} misses ${plan.target.name}${strike.why === 'cover!' ? ' — cover spoils the shot!' : '.'}`
          : `${foe.name} hits ${plan.target.name} for ${strike.dmg}${plan.target.hp <= 0 ? ' — felled!' : '.'}`);
      },
    });
  } else if (plan.mend && alive(plan.mend)) {
    enqueue({
      t: 0, dur: 0.55,
      start() {
        const amount = resolveMend(foe, plan.mend);
        addFloater(plan.mend, `+${amount} HP`, '#8affb0');
        sound.mend();
        setMessage(`${foe.name} mends ${plan.mend.name} for ${amount} HP.`);
      },
    });
  } else {
    enqueue(waitStep(0.3));
  }
  enqueue({
    t: 0, dur: 0.01,
    start() { checkChapterEnd(); },
  });
}

function beginPlayerTurn() {
  state.turn++;
  state.totalTurns++;
  state.phase = 'player';
  for (const unit of state.units) {
    unit.acted = false;
    if (alive(unit) && terrainAt(state.rows, unit.x, unit.y).heal && unit.hp < unit.maxHp) {
      const amount = Math.min(terrainAt(state.rows, unit.x, unit.y).heal, unit.maxHp - unit.hp);
      unit.hp += amount;
      addFloater(unit, `keep +${amount}`, '#8affb0');
    }
  }
  if (state.showDanger) state.danger = dangerTiles(state.rows, state.units);
  showBanner('YOUR PHASE', `Turn ${state.turn} — ${state.chapter.objective}`);
  sound.banner(false);
  const first = state.units.find((u) => u.team === 'player' && alive(u));
  if (first) selectUnit(first);
  setMessage(`Turn ${state.turn}. ${state.chapter.objective}`);
}

function checkChapterEnd() {
  if (state.mode !== 'playing') return true;
  const playersLeft = state.units.some((u) => u.team === 'player' && alive(u));
  const foesLeft = state.units.some((u) => u.team === 'enemy' && alive(u));
  if (!playersLeft) {
    state.mode = 'defeat';
    state.queue = [];
    state.busy = false;
    sound.defeat();
    setMessage('The banner falls. Retry the chapter.');
    return true;
  }
  if (!foesLeft) {
    const survivors = state.units.filter((u) => u.team === 'player' && alive(u)).length;
    const speed = Math.max(0, SCORE.chapterBase - SCORE.chapterTurnCost * (state.turn - 1));
    state.lastBonus = {
      base: SCORE.chapterBase, speed, survivors,
      survivor: survivors * SCORE.survivorBonus,
    };
    state.score += state.lastBonus.base + state.lastBonus.speed + state.lastBonus.survivor;
    state.totalTurns++;
    state.queue = [];
    state.busy = false;
    deselect();
    if (state.chapterIdx >= CHAPTERS.length - 1) {
      state.mode = 'victory';
      sound.victory();
      setMessage('Victory! The Ashen Warlord has fallen.');
    } else {
      state.mode = 'chapterClear';
      sound.victory();
      setMessage('Chapter clear!');
    }
    return true;
  }
  return false;
}

function advanceScreen() {
  if (state.mode === 'title') {
    state.mode = 'playing';
    showBanner('YOUR PHASE', state.chapter.objective);
    sound.banner(false);
    const first = state.units.find((u) => u.team === 'player' && alive(u));
    if (first) selectUnit(first);
    setMessage(state.chapter.intro);
  } else if (state.mode === 'chapterClear') {
    state.scoreAtChapterStart = state.score;
    state.killsAtChapterStart = state.kills;
    startChapter(state.chapterIdx + 1);
    state.mode = 'playing';
    showBanner(state.chapter.title.split('·')[0].trim().toUpperCase(), state.chapter.objective);
    sound.banner(false);
    const first = state.units.find((u) => u.team === 'player' && alive(u));
    if (first) selectUnit(first);
  } else if (state.mode === 'victory') {
    state.score = 0;
    state.kills = 0;
    state.totalTurns = 0;
    state.scoreAtChapterStart = 0;
    state.killsAtChapterStart = 0;
    startChapter(0);
    state.mode = 'playing';
    showBanner('YOUR PHASE', state.chapter.objective);
  } else if (state.mode === 'defeat') {
    state.score = state.scoreAtChapterStart;
    state.kills = state.killsAtChapterStart;
    startChapter(state.chapterIdx);
    state.mode = 'playing';
    showBanner('YOUR PHASE', state.chapter.objective);
    const first = state.units.find((u) => u.team === 'player' && alive(u));
    if (first) selectUnit(first);
  } else if (state.mode === 'paused') {
    state.mode = 'playing';
  }
}

// ---------- input intents ----------

function tileAt(px, py) {
  const x = Math.floor((px - BOARD_X) / TILE);
  const y = Math.floor((py - BOARD_Y) / TILE);
  return inBoard(x, y) ? { x, y } : null;
}

function onHover(px, py) {
  const tile = tileAt(px, py);
  const overButton = buttonRects(state).some(
    (b) => b.enabled && px >= b.x && px <= b.x + b.w && py >= b.y && py <= b.y + b.h,
  );
  canvas.style.cursor = overButton || tile ? 'pointer' : 'default';
  if (!tile || state.shotMode) return;
  state.cursor = tile;
  state.hoverUnit = unitAt(state.units, tile.x, tile.y);
  updateHoverPath();
  updateForecast();
}

function onClick(px, py, button) {
  sound.ensure();
  if (button === 2) {
    if (state.mode === 'playing' && !state.busy && state.phase === 'player') {
      if (state.pending) undoPending();
      else deselect();
    }
    return;
  }
  for (const b of buttonRects(state)) {
    if (px >= b.x && px <= b.x + b.w && py >= b.y && py <= b.y + b.h) {
      if (!b.enabled) return;
      if (b.id === 'pause') togglePause();
      else if (b.id === 'mute') toggleMute();
      else if (b.id === 'danger') toggleDanger();
      else if (b.id === 'wait' && state.pending) doWait(state.pending.unit);
      else if (b.id === 'endTurn') {
        if (state.pending) setMessage('Finish this unit first: strike, mend, WAIT, or Esc to step back.');
        else endPlayerTurn();
      }
      return;
    }
  }
  if (state.mode !== 'playing') {
    advanceScreen();
    return;
  }
  const tile = tileAt(px, py);
  if (tile) clickTile(tile.x, tile.y);
}

function clickTile(x, y) {
  if (state.busy || state.phase !== 'player') return;
  state.cursor = { x, y };
  const clicked = unitAt(state.units, x, y);
  const unit = state.selected;
  if (state.pending && unit) {
    if (clicked && clicked.team === 'enemy' && state.targetable.has(clicked.id)) {
      doAttack(unit, clicked, state.pending.moved);
    } else if (clicked && clicked.team === 'player' && state.mendTiles.has(key(x, y))) {
      doMend(unit, clicked);
    } else if (clicked === unit) {
      doWait(unit);
    } else {
      setMessage('Choose a red-ringed foe, a hurt ally, WAIT — or Esc to step back.');
    }
    return;
  }
  if (unit) {
    if (clicked === unit) {
      state.pending = { unit, from: { x: unit.x, y: unit.y }, moved: 0 };
      refreshOverlays();
      updateForecast();
      const foes = targetsFrom(state.rows, state.units, unit, unit.x, unit.y);
      setMessage(foes.length
        ? `${unit.name} stands ground. Click a red-ringed foe to strike, or WAIT.`
        : `${unit.name} stands ground. No foe in range — WAIT, or Esc to move instead.`);
      return;
    }
    if (clicked && clicked.team === 'enemy' && inRange(state.rows, unit, unit.x, unit.y, clicked)) {
      doAttack(unit, clicked, 0);
      return;
    }
    if (clicked && clicked.team === 'player' && CLASSES[unit.cls].heal &&
      clicked.hp < clicked.maxHp && inRange(state.rows, unit, unit.x, unit.y, clicked)) {
      doMend(unit, clicked);
      return;
    }
    const dest = state.moveTiles.get(key(x, y));
    if (dest && dest.path.length > 1) {
      moveThenPending(unit, dest);
      return;
    }
    if (clicked && clicked.team === 'player' && alive(clicked) && !clicked.acted) {
      selectUnit(clicked);
      return;
    }
    deselect();
    state.hoverUnit = clicked;
    return;
  }
  if (clicked && clicked.team === 'player' && alive(clicked) && !clicked.acted) {
    selectUnit(clicked);
  } else {
    state.hoverUnit = clicked;
    if (clicked) setMessage(`${clicked.name} the ${CLASSES[clicked.cls].name} — ${clicked.hp}/${clicked.maxHp} HP.`);
  }
}

function togglePause() {
  if (state.mode === 'playing') state.mode = 'paused';
  else if (state.mode === 'paused') state.mode = 'playing';
}

function toggleMute() {
  state.muted = sound.toggleMute();
  setMessage(state.muted ? 'Sound muted. M to unmute.' : 'Sound on.');
}

function toggleDanger() {
  state.showDanger = !state.showDanger;
  if (state.showDanger) state.danger = dangerTiles(state.rows, state.units);
  setMessage(state.showDanger
    ? 'Purple tiles: everywhere the enemy can strike next turn. F hides it.'
    : 'Danger overlay hidden.');
}

function cycleUnit() {
  const ready = state.units.filter((u) => u.team === 'player' && alive(u) && !u.acted);
  if (!ready.length) return;
  const at = ready.indexOf(state.selected);
  selectUnit(ready[(at + 1) % ready.length]);
}

function onKey(keyName) {
  sound.ensure();
  const k = keyName.length === 1 ? keyName.toLowerCase() : keyName;
  if (state.mode !== 'playing') {
    if (k === 'Enter' || k === ' ') advanceScreen();
    else if (k === 'p' || k === 'Escape') togglePause();
    else if (k === 'm') toggleMute();
    return;
  }
  const moves = {
    ArrowUp: [0, -1], w: [0, -1], ArrowDown: [0, 1], s: [0, 1],
    ArrowLeft: [-1, 0], a: [-1, 0], ArrowRight: [1, 0], d: [1, 0],
  };
  if (k === 'f') { toggleDanger(); return; }
  if (moves[k] && !state.busy) {
    const [dx, dy] = moves[k];
    state.cursor = {
      x: Math.max(0, Math.min(11, state.cursor.x + dx)),
      y: Math.max(0, Math.min(8, state.cursor.y + dy)),
    };
    state.hoverUnit = unitAt(state.units, state.cursor.x, state.cursor.y);
    updateHoverPath();
    updateForecast();
  } else if (k === 'Enter' || k === ' ') {
    clickTile(state.cursor.x, state.cursor.y);
  } else if (k === 'Escape') {
    if (state.pending && !state.busy) undoPending();
    else if (state.selected) deselect();
    else togglePause();
  } else if (k === 'Tab') {
    if (!state.busy && state.phase === 'player' && !state.pending) cycleUnit();
  } else if (k === 'e') {
    if (!state.busy && state.phase === 'player') {
      if (state.pending) setMessage('Finish this unit first: strike, mend, WAIT, or Esc to step back.');
      else endPlayerTurn();
    }
  } else if (k === 'p') togglePause();
  else if (k === 'm') toggleMute();
  else if (k === 'r') {
    state.score = state.scoreAtChapterStart;
    state.kills = state.killsAtChapterStart;
    startChapter(state.chapterIdx);
    state.mode = 'playing';
    showBanner('YOUR PHASE', state.chapter.objective);
    const first = state.units.find((u) => u.team === 'player' && alive(u));
    if (first) selectUnit(first);
    setMessage('Chapter restarted.');
  }
}

// ---------- loop ----------

function update(dt) {
  if (state.mode === 'paused') return;
  if (state.banner) {
    state.banner.t += dt / 1.7;
    if (state.banner.t >= 1) state.banner = null;
  }
  for (const unit of state.units) {
    unit.displayHp += (unit.hp - unit.displayHp) * Math.min(1, dt * 7);
    if (Math.abs(unit.hp - unit.displayHp) < 0.05) unit.displayHp = unit.hp;
    unit.flashT = Math.max(0, unit.flashT - dt);
    unit.lungeT = Math.max(0, unit.lungeT - dt / 0.34);
    if (unit.hp <= 0 && unit.deathT > 0) unit.deathT = Math.max(0, unit.deathT - dt / 0.9);
  }
  for (const f of state.floaters) f.t += dt / 1.15;
  state.floaters = state.floaters.filter((f) => f.t < 1);
  state.shake = Math.max(0, state.shake - dt * 2.2);

  let budget = dt;
  while (state.queue.length && budget > 0) {
    const step = state.queue[0];
    if (!step.started) {
      step.started = true;
      if (step.start) step.start();
      // A start() may enqueue follow-ups or clear the queue (chapter end).
      if (state.queue[0] !== step) continue;
    }
    const remaining = step.dur - step.t;
    const advance = Math.min(budget, remaining);
    step.t += advance;
    budget -= advance;
    if (step.update) step.update(Math.min(1, step.t / step.dur));
    if (step.t >= step.dur) {
      state.queue.shift();
      if (step.done) step.done();
    }
  }
  if (!state.queue.length && state.mode === 'playing') state.busy = false;
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  const t = state.shotMode ? 1.35 : now / 1000;
  if (!state.shotMode) update(dt);
  drawBackdrop(ctx);
  drawBoard(ctx, state, t);
  drawHud(ctx, state);
  drawBanner(ctx, state);
  drawScreen(ctx, state);
  requestAnimationFrame(frame);
}

// ---------- boot ----------

startChapter(0);
const shot = params.get('shot');
if (shot) {
  applyShot(state, shot, {
    startChapter,
    selectUnit,
    refreshOverlays,
    updateForecast,
    setMessage,
  });
}
attachInput(canvas, { onHover, onClick, onKey });
window.__ember = { state, startChapter, selectUnit, endPlayerTurn, clickTile };
requestAnimationFrame(frame);
