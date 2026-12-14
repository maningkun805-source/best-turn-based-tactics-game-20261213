// ai.js — the enemy commander (and, in tests, a stand-in for the player).
// For one unit it scores every reachable destination paired with every
// target it could strike or mend from there: expected damage, kills, target
// value, counterattack risk and terrain cover. With nothing in reach it
// advances toward the nearest foe; a guarding warlord holds his keep until
// the banner comes close. Deterministic given the board — no hidden rolls.

import { CLASSES } from './config.js';
import {
  alive, inBoard, key, manhattan, mendTargetsFrom, reachableTiles, targetsFrom, terrainAt,
} from './board.js';

/**
 * Path distance from every tile to the nearest foe, over terrain costs.
 * Advancing down this field routes a unit over the bridge instead of
 * hugging the riverbank at the closest Manhattan tile.
 */
function foeDistanceField(rows, foes) {
  const dist = new Map();
  const frontier = [];
  for (const foe of foes) {
    dist.set(key(foe.x, foe.y), 0);
    frontier.push({ x: foe.x, y: foe.y, cost: 0 });
  }
  while (frontier.length) {
    frontier.sort((a, b) => a.cost - b.cost);
    const cur = frontier.shift();
    if (dist.get(key(cur.x, cur.y)) < cur.cost) continue;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const x = cur.x + dx;
      const y = cur.y + dy;
      if (!inBoard(x, y)) continue;
      const step = terrainAt(rows, x, y).cost;
      if (!Number.isFinite(step)) continue;
      const cost = cur.cost + step;
      if (dist.has(key(x, y)) && dist.get(key(x, y)) <= cost) continue;
      dist.set(key(x, y), cost);
      frontier.push({ x, y, cost });
    }
  }
  return dist;
}
import { forecast } from './combat.js';

const TARGET_VALUE = {
  cleric: 26, acolyte: 26, mage: 22, hexer: 22, archer: 18, stinger: 18,
  cavalry: 14, skirmisher: 12, knight: 8, brute: 8, warlord: 30,
};

/**
 * Choose one unit's action: { path, dest, target, mend, score }.
 * `target` is a unit to attack, `mend` an ally to heal, both null to wait.
 */
export function chooseAction(rows, units, unit) {
  const cls = CLASSES[unit.cls];
  const foes = units.filter((u) => alive(u) && u.team !== unit.team);
  const nearestFoe = Math.min(...foes.map((f) => manhattan(unit.x, unit.y, f.x, f.y)));
  const distanceField = foeDistanceField(rows, foes);
  const reach = reachableTiles(rows, units, unit);
  let best = null;

  const consider = (candidate) => {
    if (!best || candidate.score > best.score) best = candidate;
  };

  for (const dest of reach.values()) {
    const ground = terrainAt(rows, dest.x, dest.y);
    const cover = ground.def * 2 + ground.avoid / 10;
    const movedTiles = dest.path.length - 1;

    // Attack options from this destination.
    for (const target of targetsFrom(rows, units, unit, dest.x, dest.y)) {
      const fc = forecast(rows, units, unit, target, dest.x, dest.y, movedTiles);
      const expected = (fc.dmg * fc.hit) / 100;
      const kill = fc.dmg >= target.hp ? 60 + (TARGET_VALUE[target.cls] || 10) : 0;
      const splashValue = fc.splash.length * fc.splashDmg * 0.8;
      const counterRisk = fc.counter && fc.dmg < target.hp
        ? (fc.counter.dmg * fc.counter.hit) / 100 * 1.1
        : 0;
      const score =
        expected * 3 + kill + (TARGET_VALUE[target.cls] || 10) * 0.4 +
        splashValue + cover - counterRisk - movedTiles * 0.15;
      consider({ path: dest.path, dest, target, mend: null, score });
    }

    // Mend options for healers.
    for (const ally of mendTargetsFrom(rows, units, unit, dest.x, dest.y)) {
      const restored = Math.min(cls.heal, ally.maxHp - ally.hp);
      const score = restored * 2.6 + (ally.hp <= 6 ? 30 : 0) + cover - movedTiles * 0.15;
      consider({ path: dest.path, dest, target: null, mend: ally, score });
    }

    // Advance (or hold) when nothing is in reach from here.
    const foeDist = Math.min(...foes.map((f) => manhattan(dest.x, dest.y, f.x, f.y)));
    const pathDist = distanceField.get(key(dest.x, dest.y)) ?? 99;
    let advance = -pathDist * 4 + cover - movedTiles * 0.1;
    if (cls.guard && nearestFoe > 4) {
      // The warlord does not abandon his keep for a distant banner.
      advance = -manhattan(dest.x, dest.y, unit.x, unit.y) * 6 + cover;
    }
    if (cls.heal) {
      // Healers trail the line instead of charging it.
      advance = -Math.abs(foeDist - 4) * 3 + cover;
    }
    consider({ path: dest.path, dest, target: null, mend: null, score: advance });
  }
  return best;
}
