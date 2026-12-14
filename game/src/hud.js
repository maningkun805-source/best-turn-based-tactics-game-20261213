// hud.js — everything around the board: the top bar with chapter, turn and
// phase, the sidebar turn order, the selected-unit card, the damage forecast
// panel, buttons, and the title / pause / chapter-clear / victory / defeat
// screens. Button rectangles are exported so input.js hit-tests exactly
// what is drawn here.

import { BOARD_X, BOARD_Y, CLASSES, COLORS, SIDE_W, SIDE_X } from './config.js';
import { alive, terrainAt } from './board.js';

const FONT = 'system-ui, sans-serif';

function panel(ctx, x, y, w, h, fill = 'rgba(38, 26, 14, 0.92)') {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 12);
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.strokeStyle = COLORS.panelEdge;
  ctx.lineWidth = 1.5;
  ctx.stroke();
}

function text(ctx, str, x, y, size, color, { bold = false, align = 'left' } = {}) {
  ctx.fillStyle = color;
  ctx.font = `${bold ? 'bold ' : ''}${size}px ${FONT}`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(str, x, y);
}

function wrap(ctx, str, x, y, maxWidth, size, color, lineHeight = size + 5) {
  ctx.font = `${size}px ${FONT}`;
  const words = str.split(' ');
  let lineStr = '';
  let cy = y;
  for (const word of words) {
    const trial = lineStr ? `${lineStr} ${word}` : word;
    if (ctx.measureText(trial).width > maxWidth && lineStr) {
      text(ctx, lineStr, x, cy, size, color);
      lineStr = word;
      cy += lineHeight;
    } else lineStr = trial;
  }
  if (lineStr) text(ctx, lineStr, x, cy, size, color);
  return cy + lineHeight;
}

function hpBar(ctx, x, y, w, unit) {
  const frac = Math.max(0, unit.displayHp / unit.maxHp);
  ctx.beginPath();
  ctx.roundRect(x, y, w, 10, 5);
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.fill();
  if (frac > 0) {
    ctx.beginPath();
    ctx.roundRect(x + 1, y + 1, (w - 2) * frac, 8, 4);
    ctx.fillStyle = frac > 0.5 ? '#58c94e' : frac > 0.25 ? '#e8b64c' : '#e84c3d';
    ctx.fill();
  }
  text(ctx, `${Math.ceil(unit.displayHp)}/${unit.maxHp}`, x + w + 6, y + 5, 12, COLORS.parchment, { bold: true });
}

/** Clickable rectangles, shared by drawing and input hit-testing. */
export function buttonRects(state) {
  const y = 548;
  return [
    { id: 'endTurn', x: SIDE_X, y, w: 178, h: 46, label: 'END TURN  (E)', enabled: state.mode === 'playing' && state.phase === 'player' && !state.busy },
    { id: 'wait', x: SIDE_X + 188, y, w: 96, h: 46, label: 'WAIT', enabled: Boolean(state.pending) && !state.busy },
    { id: 'danger', x: SIDE_X + 294, y, w: 98, h: 46, label: state.showDanger ? 'DANGER ✓' : 'DANGER (F)', enabled: state.mode === 'playing' },
    { id: 'pause', x: 1072, y: 18, w: 88, h: 34, label: '❚❚ Pause', enabled: true },
    { id: 'mute', x: 1170, y: 18, w: 88, h: 34, label: state.muted ? '♪ Muted' : '♪ Sound', enabled: true },
  ];
}

function drawTopBar(ctx, state) {
  panel(ctx, 12, 10, 1256, 92, 'rgba(30, 20, 10, 0.94)');
  text(ctx, 'EMBER BANNER', 32, 38, 30, COLORS.gold, { bold: true });
  text(ctx, state.chapter.title, 32, 72, 16, COLORS.parchment);
  text(ctx, state.chapter.objective, 330, 72, 15, COLORS.parchmentDim);
  // Phase pill: whose turn it is, impossible to miss.
  const enemy = state.phase === 'enemy';
  ctx.beginPath();
  ctx.roundRect(452, 20, 356, 40, 20);
  ctx.fillStyle = enemy ? '#7c1d1d' : '#1d4a8f';
  ctx.fill();
  ctx.strokeStyle = enemy ? '#ff8a7a' : '#8fc7ff';
  ctx.lineWidth = 2;
  ctx.stroke();
  text(ctx, `TURN ${state.turn} · ${enemy ? 'ENEMY PHASE' : 'YOUR PHASE'}`, 630, 41, 20, '#ffffff', { bold: true, align: 'center' });
  const foesLeft = state.units.filter((u) => u.team === 'enemy' && alive(u)).length;
  text(ctx, `Score ${state.score}`, 1010, 36, 19, COLORS.parchment, { bold: true, align: 'right' });
  text(ctx, `Enemies standing: ${foesLeft}`, 1010, 70, 15, foesLeft ? COLORS.bad : COLORS.good, { align: 'right' });
  for (const b of buttonRects(state).slice(3)) {
    panel(ctx, b.x, b.y, b.w, b.h, 'rgba(58, 40, 18, 0.95)');
    text(ctx, b.label, b.x + b.w / 2, b.y + b.h / 2 + 1, 14, COLORS.parchment, { bold: true, align: 'center' });
  }
}

function drawTurnOrder(ctx, state) {
  const x = SIDE_X;
  let y = BOARD_Y;
  panel(ctx, x, y, SIDE_W, 214);
  text(ctx, 'TURN ORDER', x + 16, y + 18, 15, COLORS.gold, { bold: true });
  text(ctx, state.phase === 'player' ? 'your banner acts first' : 'the enemy is moving…', x + SIDE_W - 16, y + 18, 12.5, COLORS.parchmentDim, { align: 'right' });
  y += 31;
  for (const unit of state.units.filter((u) => u.team === 'player')) {
    const dead = !alive(unit);
    const status = dead ? 'fallen' : unit.acted ? '✓ acted' : '● ready';
    const color = dead ? '#8a7a63' : unit.acted ? '#9db38a' : '#bfe0ff';
    if (state.selected === unit) {
      ctx.beginPath();
      ctx.roundRect(x + 8, y - 11, SIDE_W - 16, 23, 7);
      ctx.fillStyle = 'rgba(232, 182, 76, 0.18)';
      ctx.fill();
    }
    text(ctx, `${unit.name}`, x + 16, y, 14.5, dead ? '#8a7a63' : COLORS.parchment, { bold: true });
    text(ctx, CLASSES[unit.cls].name, x + 128, y, 12.5, COLORS.parchmentDim);
    hpBar(ctx, x + 196, y - 5, 92, unit);
    text(ctx, status, x + SIDE_W - 14, y, 12.5, color, { bold: true, align: 'right' });
    y += 23;
  }
  y += 1;
  ctx.strokeStyle = 'rgba(217, 198, 154, 0.35)';
  ctx.beginPath();
  ctx.moveTo(x + 14, y);
  ctx.lineTo(x + SIDE_W - 14, y);
  ctx.stroke();
  y += 14;
  const foes = state.units.filter((u) => u.team === 'enemy');
  foes.forEach((unit, i) => {
    const col = i % 2;
    const row = Math.floor(i / 2);
    const fx = x + 16 + col * 192;
    const fy = y + row * 16;
    const dead = !alive(unit);
    text(ctx, dead ? '✕' : '◆', fx, fy, 11, dead ? '#6e5f4a' : COLORS.enemy, { bold: true });
    text(ctx, `${unit.name} ${dead ? '' : `${Math.ceil(unit.displayHp)}/${unit.maxHp}`}`, fx + 16, fy, 12, dead ? '#6e5f4a' : '#f0c9c0');
  });
}

function drawUnitCard(ctx, state, unit, y) {
  const x = SIDE_X;
  const cls = CLASSES[unit.cls];
  const ground = terrainAt(state.rows, unit.x, unit.y);
  text(ctx, unit.name, x + 16, y + 20, 20, unit.team === 'player' ? '#bfe0ff' : '#ffc4b8', { bold: true });
  text(ctx, `${cls.name} · ${unit.team === 'player' ? 'Your banner' : 'Enemy'}`, x + SIDE_W - 16, y + 20, 13, COLORS.parchmentDim, { align: 'right' });
  hpBar(ctx, x + 16, y + 36, 200, unit);
  text(ctx, `on ${ground.name}`, x + 286, y + 41, 13, COLORS.parchmentDim);
  const range = cls.minR === cls.maxR ? `${cls.maxR}` : `${cls.minR}–${cls.maxR}`;
  const stats = [
    ['MOVE', `${cls.move}`], ['RANGE', range], ['ATK', `${cls.atk}`], ['DEF', `${cls.def}`],
  ];
  stats.forEach(([label, value], i) => {
    const sx = x + 16 + i * 92;
    panel(ctx, sx, y + 56, 84, 46, 'rgba(58, 40, 18, 0.9)');
    text(ctx, label, sx + 42, y + 69, 11, COLORS.parchmentDim, { bold: true, align: 'center' });
    text(ctx, value, sx + 42, y + 90, 20, COLORS.parchment, { bold: true, align: 'center' });
  });
  wrap(ctx, cls.blurb, x + 16, y + 116, SIDE_W - 32, 13.5, COLORS.parchment);
  wrap(ctx, `${ground.name}: ${ground.blurb}`, x + 16, y + 136, SIDE_W - 32, 12.5, COLORS.parchmentDim);
  if (unit.team === 'player' && state.phase === 'player') {
    const hint = !alive(unit) ? 'Fallen this chapter.'
      : unit.acted ? 'Already acted this turn.'
      : state.selected === unit ? 'Blue tiles: move. Red tiles: strike from here. Click a tile to move, then a foe to attack — or WAIT.'
      : 'Click to select. Tab cycles ready units.';
    wrap(ctx, hint, x + 16, y + 162, SIDE_W - 32, 12.5, '#bfe0ff');
  }
}

function drawForecast(ctx, state, y) {
  const x = SIDE_X;
  const { attacker, defender, fc } = state.forecast;
  text(ctx, '⚔ DAMAGE FORECAST', x + 16, y + 18, 15, COLORS.gold, { bold: true });
  text(ctx, `${attacker.name} → ${defender.name}`, x + SIDE_W - 16, y + 18, 13.5, COLORS.parchment, { align: 'right' });
  const rows = [
    [`${attacker.name} strikes`, `${fc.dmg} dmg · ${fc.hit}% hit · ${fc.crit}% crit`, fc.lethal ? 'LETHAL' : ''],
  ];
  if (fc.charge) rows.push(['Cavalry charge', '+3 damage included', '']);
  if (fc.splash.length) rows.push(['Ember splash', `${fc.splashDmg} dmg to ${fc.splash.map((u) => u.name).join(', ')}`, '']);
  if (fc.counter) rows.push([`${defender.name} counters`, `${fc.counter.dmg} dmg · ${fc.counter.hit}% hit`, fc.lethal ? 'no counter if felled' : '']);
  else rows.push(['Counterattack', 'none — out of reach', '']);
  let cy = y + 44;
  for (const [label, value, note] of rows) {
    text(ctx, label, x + 16, cy, 13.5, COLORS.parchmentDim);
    text(ctx, value, x + SIDE_W - 16, cy, 13.5, COLORS.parchment, { bold: true, align: 'right' });
    if (note) text(ctx, note, x + SIDE_W - 16, cy + 15, 11.5, fc.lethal ? COLORS.bad : COLORS.parchmentDim, { align: 'right' });
    cy += note ? 36 : 22;
  }
  // HP bars with the predicted loss ghosted, so the trade reads at a glance.
  const barY = Math.max(cy + 6, y + 108);
  const ghostBar = (unit, loss, by, label) => {
    text(ctx, label, x + 16, by + 5, 12, COLORS.parchmentDim);
    hpBar(ctx, x + 110, by, 170, unit);
    if (loss > 0) {
      const frac = Math.max(0, (unit.hp - loss) / unit.maxHp);
      ctx.fillStyle = 'rgba(255, 90, 70, 0.85)';
      ctx.fillRect(x + 111 + 168 * frac, by + 1, Math.max(0, 168 * (unit.hp / unit.maxHp) - 168 * frac), 8);
    }
  };
  ghostBar(defender, fc.dmg, barY, defender.name.split(' ').pop());
  if (fc.counter && !fc.lethal) ghostBar(attacker, fc.counter.dmg, barY + 22, attacker.name.split(' ').pop());
  const why = fc.avoid > 0
    ? `Cover: ${terrainAt(state.rows, defender.x, defender.y).name} cuts hit by ${fc.avoid}%.`
    : 'No cover — a clean shot.';
  wrap(ctx, `${why} Click the foe to commit, Esc to step back.`, x + 16, y + 162, SIDE_W - 32, 12.5, '#bfe0ff');
}

function drawSidebar(ctx, state) {
  drawTurnOrder(ctx, state);
  const cardY = BOARD_Y + 224;
  panel(ctx, SIDE_X, cardY, SIDE_W, 194);
  if (state.forecast) drawForecast(ctx, state, cardY);
  else if (state.mendForecast) {
    const { healer, target, amount } = state.mendForecast;
    text(ctx, '✚ MENDING', SIDE_X + 16, cardY + 18, 15, COLORS.good, { bold: true });
    wrap(ctx, `${healer.name} mends ${target.name} for ${amount} HP (to ${target.hp + amount}/${target.maxHp}). Click to commit, Esc to step back.`,
      SIDE_X + 16, cardY + 52, SIDE_W - 32, 14, COLORS.parchment, 20);
  } else {
    const unit = state.selected || state.hoverUnit;
    if (unit) drawUnitCard(ctx, state, unit, cardY);
    else {
      text(ctx, 'SELECT A UNIT', SIDE_X + 16, cardY + 20, 15, COLORS.gold, { bold: true });
      wrap(ctx, 'Click one of your five — or press Tab. Blue tiles are where it can move, red tiles where it can strike. Forest and hills give cover; the keep mends its holder.',
        SIDE_X + 16, cardY + 52, SIDE_W - 32, 14, COLORS.parchment, 20);
      wrap(ctx, 'Hover any foe to read its card. Press F to see every tile the enemy can reach next turn.',
        SIDE_X + 16, cardY + 122, SIDE_W - 32, 13, COLORS.parchmentDim, 19);
    }
  }
  for (const b of buttonRects(state).slice(0, 3)) {
    const fill = !b.enabled ? 'rgba(44, 34, 22, 0.85)'
      : b.id === 'endTurn' ? '#1d4a8f' : b.id === 'wait' ? '#6b4d16' : '#4a2a6b';
    panel(ctx, b.x, b.y, b.w, b.h, fill);
    text(ctx, b.label, b.x + b.w / 2, b.y + b.h / 2 + 1, 15,
      b.enabled ? '#ffffff' : '#8a7a63', { bold: true, align: 'center' });
  }
  panel(ctx, SIDE_X, 602, SIDE_W, 62, 'rgba(24, 16, 8, 0.92)');
  wrap(ctx, state.message, SIDE_X + 16, 620, SIDE_W - 32, 13.5, COLORS.parchment, 17);
  text(ctx, 'Mouse click · Arrows/WASD cursor · Enter confirm · Esc back', SIDE_X + 4, 676, 12, COLORS.parchmentDim);
  text(ctx, 'Tab next unit · E end turn · F danger · P pause · M mute · R restart', SIDE_X + 4, 696, 12, COLORS.parchmentDim);
  text(ctx, 'Defeat every enemy to clear the chapter. Three chapters win the war.', SIDE_X + 4, 716, 12, COLORS.parchmentDim);
}

export function drawBanner(ctx, state) {
  const b = state.banner;
  if (!b) return;
  const alpha = Math.min(1, b.t * 4, (1 - b.t) * 3 + 0.2);
  ctx.save();
  ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
  const cx = BOARD_X + 408;
  const cy = BOARD_Y + 250;
  const w = 560;
  ctx.beginPath();
  ctx.roundRect(cx - w / 2, cy - 52, w, 104, 16);
  ctx.fillStyle = b.enemy ? 'rgba(92, 18, 18, 0.92)' : 'rgba(18, 52, 102, 0.92)';
  ctx.fill();
  ctx.strokeStyle = COLORS.gold;
  ctx.lineWidth = 2.5;
  ctx.stroke();
  text(ctx, b.text, cx, cy - 16, 36, '#ffffff', { bold: true, align: 'center' });
  text(ctx, b.sub, cx, cy + 24, 16, COLORS.parchment, { align: 'center' });
  ctx.restore();
}

function screenPanel(ctx, title, titleColor, h = 544) {
  ctx.fillStyle = 'rgba(10, 6, 2, 0.62)';
  ctx.fillRect(0, 0, 1280, 800);
  const x = 300;
  const y = 128;
  const w = 680;
  panel(ctx, x, y, w, h, 'rgba(34, 23, 12, 0.97)');
  ctx.strokeStyle = COLORS.gold;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 12);
  ctx.stroke();
  text(ctx, title, x + w / 2, y + 56, 44, titleColor, { bold: true, align: 'center' });
  return { x, y, w, h };
}

export function drawScreen(ctx, state) {
  if (state.mode === 'playing') return;
  if (state.mode === 'title') {
    const { x, y, w } = screenPanel(ctx, 'EMBER BANNER', COLORS.gold);
    text(ctx, 'A turn-based tactics tale in three chapters', x + w / 2, y + 98, 17, COLORS.parchment, { align: 'center' });
    const lines = [
      'Lead five heroes — Knight, Archer, Mage, Cavalry, Cleric —',
      'against raiders, hexers and the Ashen Warlord.',
      '',
      'Click a unit: blue tiles move, red tiles strike.',
      'Hover a foe for the damage forecast before you commit.',
      'Forest, hills and keeps give cover. Rivers block — take the bridge.',
      'The enemy answers every turn. Press F to see its reach.',
    ];
    lines.forEach((lineStr, i) => text(ctx, lineStr, x + w / 2, y + 142 + i * 27, 16.5, COLORS.parchment, { align: 'center' }));
    text(ctx, 'Mouse + keyboard · Tab next unit · E end turn · P pause · M mute', x + w / 2, y + 362, 14, COLORS.parchmentDim, { align: 'center' });
    ctx.beginPath();
    ctx.roundRect(x + w / 2 - 170, y + 396, 340, 56, 14);
    ctx.fillStyle = '#1d4a8f';
    ctx.fill();
    ctx.strokeStyle = COLORS.gold;
    ctx.lineWidth = 2;
    ctx.stroke();
    text(ctx, '▶  BEGIN THE CAMPAIGN', x + w / 2, y + 425, 19, '#ffffff', { bold: true, align: 'center' });
    text(ctx, 'or press Enter', x + w / 2, y + 482, 13, COLORS.parchmentDim, { align: 'center' });
  } else if (state.mode === 'paused') {
    const { x, y, w } = screenPanel(ctx, 'PAUSED', COLORS.parchment, 500);
    text(ctx, 'The banner waits.', x + w / 2, y + 120, 17, COLORS.parchment, { align: 'center' });
    ['P or Esc — resume', 'R — restart this chapter', 'M — sound on/off', 'F — enemy danger overlay'].forEach(
      (lineStr, i) => text(ctx, lineStr, x + w / 2, y + 190 + i * 38, 17, COLORS.parchment, { align: 'center' }),
    );
  } else if (state.mode === 'chapterClear') {
    const { x, y, w } = screenPanel(ctx, 'CHAPTER CLEAR!', COLORS.good, 500);
    const b = state.lastBonus;
    text(ctx, `${state.chapter.title} — the field is yours.`, x + w / 2, y + 112, 17, COLORS.parchment, { align: 'center' });
    const rows = [
      ['Chapter bonus', `${b.base}`],
      [`Speed (${state.turn} turns)`, `${b.speed}`],
      [`Heroes standing (${b.survivors}/5)`, `${b.survivor}`],
      ['Score so far', `${state.score}`],
    ];
    rows.forEach(([label, value], i) => {
      text(ctx, label, x + 150, y + 180 + i * 42, 17, COLORS.parchmentDim);
      text(ctx, value, x + w - 150, y + 180 + i * 42, 17, COLORS.parchment, { bold: true, align: 'right' });
    });
    text(ctx, 'Your heroes are mended for the next chapter.', x + w / 2, y + 372, 15, COLORS.parchmentDim, { align: 'center' });
    ctx.beginPath();
    ctx.roundRect(x + w / 2 - 170, y + 404, 340, 56, 14);
    ctx.fillStyle = '#1d4a8f';
    ctx.fill();
    text(ctx, '▶  NEXT CHAPTER', x + w / 2, y + 433, 19, '#ffffff', { bold: true, align: 'center' });
  } else if (state.mode === 'victory') {
    const { x, y, w } = screenPanel(ctx, '★ VICTORY ★', COLORS.gold, 500);
    text(ctx, 'The Ashen Warlord has fallen. The ember banner flies over the keep.', x + w / 2, y + 112, 16.5, COLORS.parchment, { align: 'center' });
    const rows = [
      ['Final score', `${state.score}`],
      ['Turns taken', `${state.totalTurns}`],
      ['Enemies defeated', `${state.kills}`],
      ['Heroes standing', `${state.units.filter((u) => u.team === 'player' && alive(u)).length}/5`],
    ];
    rows.forEach(([label, value], i) => {
      text(ctx, label, x + 170, y + 180 + i * 44, 18, COLORS.parchmentDim);
      text(ctx, value, x + w - 170, y + 180 + i * 44, 20, COLORS.parchment, { bold: true, align: 'right' });
    });
    ctx.beginPath();
    ctx.roundRect(x + w / 2 - 170, y + 404, 340, 56, 14);
    ctx.fillStyle = '#1d4a8f';
    ctx.fill();
    text(ctx, '▶  PLAY AGAIN', x + w / 2, y + 433, 19, '#ffffff', { bold: true, align: 'center' });
  } else if (state.mode === 'defeat') {
    const { x, y, w } = screenPanel(ctx, 'THE BANNER FALLS', COLORS.bad, 500);
    text(ctx, 'Your heroes are scattered. The chapter can be retried.', x + w / 2, y + 120, 16.5, COLORS.parchment, { align: 'center' });
    text(ctx, `Score ${state.score} · reached turn ${state.turn} of ${state.chapter.title}`, x + w / 2, y + 190, 16, COLORS.parchmentDim, { align: 'center' });
    ctx.beginPath();
    ctx.roundRect(x + w / 2 - 170, y + 404, 340, 56, 14);
    ctx.fillStyle = '#7c1d1d';
    ctx.fill();
    text(ctx, '↻  RETRY CHAPTER', x + w / 2, y + 433, 19, '#ffffff', { bold: true, align: 'center' });
  }
}

export function drawHud(ctx, state) {
  drawTopBar(ctx, state);
  drawSidebar(ctx, state);
}
