// shots.js — deterministic screenshot setups (?shot=cover|play|battle|victory).
// Each one stages a real mid-campaign state through the game's own helpers:
// units are placed and wounded, a unit is selected so its true move and
// attack overlays draw, and the forecast panel shows real computed numbers.
// The clock is frozen in main.js, so every render is byte-stable.

import { tileCenter } from './render.js';

export function applyShot(state, name, api) {
  const place = (unitName, x, y, hp, acted = false) => {
    const unit = state.units.find((u) => u.name === unitName);
    if (!unit) return null;
    unit.x = x;
    unit.y = y;
    const c = tileCenter(x, y);
    unit.px = c.x;
    unit.py = c.y;
    if (hp !== undefined) {
      unit.hp = hp;
      unit.displayHp = hp;
    }
    unit.acted = acted;
    unit.deathT = 0;
    return unit;
  };
  const aimAt = (unit) => {
    state.cursor = { x: unit.x, y: unit.y };
    state.hoverUnit = unit;
    api.updateForecast();
  };

  if (name === 'cover') {
    // Chapter 2, turn 4: Wren the archer holds a hill (range 2–4) with her
    // move tiles lit, foes in reach ringed red, and the forecast open on
    // the hexer. Two heroes have acted; the turn order tells the story.
    api.startChapter(1);
    state.mode = 'playing';
    state.turn = 4;
    state.score = 1450;
    place('Ser Brann', 5, 4, 19, true);
    place('Rook', 4, 6, 26);
    place('Wren', 2, 2, 22);
    place('Maelis', 3, 4, 14, true);
    place('Sister Alba', 2, 5, 21);
    place('Hollow Raider', 6, 3, 12);
    place('Hollow Brute', 7, 5, 18);
    const hexer = place('Hexer', 5, 2, 13);
    place('Pine Stinger', 9, 1, 19);
    place('Acolyte', 9, 4, 18);
    place('Keep Guard', 7, 2, 24);
    api.selectUnit(state.units.find((u) => u.name === 'Wren'));
    aimAt(hexer);
    api.setMessage('Wren holds the hill: range 2–4. Blue tiles move, red-ringed foes can be struck.');
  } else if (name === 'play') {
    // Chapter 1, turn 1: Ser Brann selected at the ford, move range lit,
    // the bridge and the raiders beyond it in plain sight.
    api.startChapter(0);
    state.mode = 'playing';
    state.turn = 1;
    state.score = 0;
    api.selectUnit(state.units.find((u) => u.name === 'Ser Brann'));
    state.cursor = { x: 6, y: 4 };
    api.setMessage('Turn 1 at Ember Ford. The bridge is the only way across — archers shoot over the river.');
  } else if (name === 'battle') {
    // Chapter 3, turn 6: Maelis has crossed the moat bridge and stands in
    // ember range of a clustered guard — attack range lit red, splash
    // forecast open, the Warlord waiting on his keep.
    api.startChapter(2);
    state.mode = 'playing';
    state.turn = 6;
    state.score = 2980;
    place('Ser Brann', 5, 4, 16, true);
    place('Rook', 4, 6, 11);
    place('Wren', 4, 3, 22, true);
    const maelis = place('Maelis', 6, 4, 15);
    place('Sister Alba', 3, 5, 21);
    const brute = place('Gate Brute', 7, 4, 16);
    place('Keep Raider', 7, 3, 9);
    place('Court Hexer', 8, 4, 12);
    place('Keep Stinger', 9, 5, 19);
    place('Acolyte', 10, 2, 18);
    place('Keep Guard', 10, 5, 28);
    api.selectUnit(maelis);
    state.pending = { unit: maelis, from: { x: 4, y: 5 }, moved: 3 };
    api.refreshOverlays();
    aimAt(brute);
    state.floaters.push({ x: brute.px, y: brute.py - 66, text: 'splash!', color: '#ffb347', big: false, t: 0.1 });
    api.setMessage('Maelis on the bridge: one cast splashes three clustered raiders.');
  } else if (name === 'victory') {
    // The campaign won: heroes standing in Ashen Keep, final tally up.
    api.startChapter(2);
    state.mode = 'victory';
    state.turn = 9;
    state.score = 4320;
    state.kills = 20;
    state.totalTurns = 23;
    place('Ser Brann', 9, 2, 14, true);
    place('Rook', 8, 4, 17, true);
    place('Wren', 8, 6, 22, true);
    place('Maelis', 9, 4, 9, true);
    place('Sister Alba', 7, 5, 21, true);
    for (const foe of state.units.filter((u) => u.team === 'enemy')) {
      foe.hp = 0;
      foe.displayHp = 0;
      foe.deathT = 0;
    }
    state.selected = null;
    api.refreshOverlays();
    api.setMessage('Victory! The Ashen Warlord has fallen.');
  } else {
    return false;
  }
  state.shotMode = true;
  state.banner = null;
  state.busy = false;
  state.queue = [];
  return true;
}
