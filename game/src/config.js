// config.js — every tunable number, colour and unit class for Ember Banner.
// One job: the game's data tables. Rules live in board/combat/ai, drawing in
// render/hud; they all read their numbers from here.

export const VIEW_W = 1280;
export const VIEW_H = 800;
export const COLS = 12;
export const ROWS = 9;
export const TILE = 68;
export const BOARD_X = 24;
export const BOARD_Y = 118;
export const BOARD_W = COLS * TILE; // 816
export const BOARD_H = ROWS * TILE; // 612
export const SIDE_X = 864;
export const SIDE_W = 392;

export const COLORS = {
  ink: '#1c140d',
  parchment: '#f3e5c3',
  parchmentDim: '#d9c69a',
  panel: '#2a1e12',
  panelEdge: '#8a6a3b',
  gold: '#e8b64c',
  ember: '#ff7a33',
  player: '#3fa7ff',
  playerDark: '#1d5fa8',
  enemy: '#ff4d4d',
  enemyDark: '#a81d1d',
  moveFill: 'rgba(64, 156, 255, 0.30)',
  moveEdge: 'rgba(150, 205, 255, 0.9)',
  attackFill: 'rgba(255, 64, 64, 0.38)',
  attackEdge: 'rgba(255, 150, 130, 0.95)',
  healFill: 'rgba(80, 230, 140, 0.45)',
  dangerFill: 'rgba(190, 80, 255, 0.20)',
  good: '#7ee787',
  bad: '#ff8a7a',
};

// Terrain keyed by the map characters in maps.js. `cost` is movement points
// to enter; Infinity is impassable. `def` soaks damage, `avoid` cuts the
// attacker's hit chance, hills extend a ranged unit's reach by one tile,
// and a keep mends whoever holds it at the start of their side's turn.
export const TERRAIN = {
  '.': { name: 'Plain', cost: 1, def: 0, avoid: 0, blurb: 'Open ground.' },
  F: { name: 'Forest', cost: 2, def: 2, avoid: 15, blurb: '+2 DEF, +15 avoid. Costs 2 to enter.' },
  H: { name: 'Hill', cost: 2, def: 1, avoid: 10, highGround: true, blurb: '+1 DEF, +10 avoid, +1 range for ranged units.' },
  '~': { name: 'River', cost: Infinity, def: 0, avoid: 0, blurb: 'Impassable. Shoot across it, or take the bridge.' },
  '=': { name: 'Bridge', cost: 1, def: 0, avoid: 0, blurb: 'The only way across — and a fine chokepoint.' },
  K: { name: 'Keep', cost: 1, def: 3, avoid: 15, heal: 3, blurb: '+3 DEF, +15 avoid, mends 3 HP each turn.' },
};

// Unit classes. minR/maxR are Manhattan attack range in tiles. Specials:
// charge (bonus damage after a long ride), splash (half damage to enemies
// beside the target, ignores terrain defence), heal (mends an ally instead
// of attacking), guard (holds position until the foe comes close).
export const CLASSES = {
  knight: {
    name: 'Knight', hp: 30, atk: 11, def: 5, move: 4, minR: 1, maxR: 1,
    hit: 90, crit: 10, weapon: 'sword',
    blurb: 'Armoured anchor. Holds bridges and keeps.',
  },
  archer: {
    name: 'Archer', hp: 22, atk: 10, def: 2, move: 4, minR: 2, maxR: 3,
    hit: 86, crit: 15, weapon: 'bow',
    blurb: 'Range 2–3, helpless up close. Loves hills.',
  },
  mage: {
    name: 'Mage', hp: 20, atk: 12, def: 1, move: 3, minR: 1, maxR: 2,
    hit: 82, crit: 10, weapon: 'magic', splash: true,
    blurb: 'Ember magic splashes neighbours, ignores terrain DEF.',
  },
  cavalry: {
    name: 'Cavalry', hp: 26, atk: 10, def: 3, move: 6, minR: 1, maxR: 1,
    hit: 88, crit: 12, weapon: 'lance', charge: true,
    blurb: 'Move 6. +3 damage after riding 3+ tiles.',
  },
  cleric: {
    name: 'Cleric', hp: 21, atk: 6, def: 2, move: 4, minR: 1, maxR: 2,
    hit: 85, crit: 0, weapon: 'light', heal: 10,
    blurb: 'Mends an ally for 10 HP at range 1–2.',
  },
  brute: {
    name: 'Brute', hp: 28, atk: 11, def: 3, move: 4, minR: 1, maxR: 1,
    hit: 84, crit: 8, weapon: 'axe',
    blurb: 'Slow, thick, hits like a falling gate.',
  },
  skirmisher: {
    name: 'Skirmisher', hp: 20, atk: 9, def: 2, move: 6, minR: 1, maxR: 1,
    hit: 90, crit: 15, weapon: 'dagger',
    blurb: 'Fast raider. Hunts your back line.',
  },
  stinger: {
    name: 'Stinger', hp: 19, atk: 9, def: 1, move: 4, minR: 2, maxR: 3,
    hit: 84, crit: 12, weapon: 'bow',
    blurb: 'Enemy bowman. Range 2–3.',
  },
  hexer: {
    name: 'Hexer', hp: 18, atk: 11, def: 1, move: 3, minR: 1, maxR: 2,
    hit: 80, crit: 10, weapon: 'magic', splash: true,
    blurb: 'Splashing hexfire. Kill it first.',
  },
  acolyte: {
    name: 'Acolyte', hp: 18, atk: 5, def: 1, move: 4, minR: 1, maxR: 2,
    hit: 82, crit: 0, weapon: 'light', heal: 8,
    blurb: 'Mends the enemy. Silence it early.',
  },
  warlord: {
    name: 'Warlord', hp: 42, atk: 13, def: 5, move: 4, minR: 1, maxR: 1,
    hit: 88, crit: 12, weapon: 'axe', guard: true,
    blurb: 'The Ashen Warlord. Guards his keep.',
  },
};

export const SCORE = {
  perDamage: 2,
  perKill: 100,
  perHeal: 1,
  chapterBase: 600,
  chapterTurnCost: 40,
  survivorBonus: 50,
};
