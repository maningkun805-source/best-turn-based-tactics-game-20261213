// board.js — grid geometry and movement: Dijkstra reachability over terrain
// costs, attack-range tiles (with the hill bonus), and occupancy queries.
// Pure functions over the map rows and unit list, so the enemy AI, the
// overlays and the headless tests all share exactly the same rules.

import { CLASSES, COLS, ROWS, TERRAIN } from './config.js';

export const key = (x, y) => `${x},${y}`;
export const inBoard = (x, y) => x >= 0 && y >= 0 && x < COLS && y < ROWS;
export const manhattan = (ax, ay, bx, by) => Math.abs(ax - bx) + Math.abs(ay - by);
export const terrainAt = (rows, x, y) => TERRAIN[rows[y][x]] || TERRAIN['.'];
export const alive = (unit) => unit.hp > 0;
export const unitAt = (units, x, y) => units.find((u) => alive(u) && u.x === x && u.y === y) || null;

/**
 * Every tile `unit` can end its move on this turn, with the cheapest path.
 * Terrain costs movement points; rivers are impassable; a unit may pass
 * through allies but not enemies, and may not stop on an occupied tile.
 * Returns a Map key -> { x, y, cost, path: [{x,y}, ...] } including the
 * unit's own tile at cost 0.
 */
export function reachableTiles(rows, units, unit) {
  const move = CLASSES[unit.cls].move;
  const best = new Map();
  const start = { x: unit.x, y: unit.y, cost: 0, path: [{ x: unit.x, y: unit.y }] };
  best.set(key(unit.x, unit.y), start);
  const frontier = [start];
  while (frontier.length) {
    frontier.sort((a, b) => a.cost - b.cost);
    const cur = frontier.shift();
    if (best.get(key(cur.x, cur.y)).cost < cur.cost) continue;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const x = cur.x + dx;
      const y = cur.y + dy;
      if (!inBoard(x, y)) continue;
      const step = terrainAt(rows, x, y).cost;
      if (!Number.isFinite(step)) continue;
      const occupant = unitAt(units, x, y);
      if (occupant && occupant.team !== unit.team) continue; // enemies block
      const cost = cur.cost + step;
      if (cost > move) continue;
      const prev = best.get(key(x, y));
      if (prev && prev.cost <= cost) continue;
      const node = { x, y, cost, path: [...cur.path, { x, y }] };
      best.set(key(x, y), node);
      frontier.push(node);
    }
  }
  // Allies may be passed through but not stopped on.
  for (const [k, node] of best) {
    const occupant = unitAt(units, node.x, node.y);
    if (occupant && occupant !== unit) best.delete(k);
  }
  return best;
}

/** Effective max range from a tile: hills extend ranged units by one. */
export function maxRangeAt(rows, cls, x, y) {
  const c = CLASSES[cls];
  const bonus = c.maxR > 1 && terrainAt(rows, x, y).highGround ? 1 : 0;
  return c.maxR + bonus;
}

/** Tiles a unit of class `cls` standing at (x, y) could attack or mend. */
export function rangeTiles(rows, cls, x, y) {
  const c = CLASSES[cls];
  const maxR = maxRangeAt(rows, cls, x, y);
  const tiles = [];
  for (let ty = 0; ty < ROWS; ty++) {
    for (let tx = 0; tx < COLS; tx++) {
      const d = manhattan(x, y, tx, ty);
      if (d >= c.minR && d <= maxR) tiles.push({ x: tx, y: ty });
    }
  }
  return tiles;
}

export function inRange(rows, attacker, fromX, fromY, target) {
  const c = CLASSES[attacker.cls];
  const d = manhattan(fromX, fromY, target.x, target.y);
  return d >= c.minR && d <= maxRangeAt(rows, attacker.cls, fromX, fromY);
}

/** Opposing units `unit` could strike from tile (x, y). */
export function targetsFrom(rows, units, unit, x, y) {
  return units.filter((u) => alive(u) && u.team !== unit.team && inRange(rows, unit, x, y, u));
}

/** Hurt allies a healer could mend from tile (x, y), itself included. */
export function mendTargetsFrom(rows, units, unit, x, y) {
  if (!CLASSES[unit.cls].heal) return [];
  return units.filter(
    (u) => alive(u) && u.team === unit.team && u.hp < u.maxHp &&
      (u === unit || inRange(rows, unit, x, y, u)),
  );
}

/**
 * Union of every tile the enemy force could strike next turn (move + range).
 * Powers the D-key danger overlay; computed from the same Dijkstra the AI
 * itself uses, so the overlay never lies.
 */
export function dangerTiles(rows, units) {
  const danger = new Set();
  for (const foe of units) {
    if (!alive(foe) || foe.team !== 'enemy' || CLASSES[foe.cls].heal) continue;
    for (const dest of reachableTiles(rows, units, foe).values()) {
      for (const t of rangeTiles(rows, foe.cls, dest.x, dest.y)) danger.add(key(t.x, t.y));
    }
  }
  return danger;
}
