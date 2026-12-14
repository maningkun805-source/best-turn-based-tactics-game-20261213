// combat.js — damage forecasts and resolution: hit chance, terrain defence,
// cavalry charges, mage splash, counterattacks and mending. The forecast the
// player reads before committing is computed by the same code that resolves
// the blow, so the numbers on screen are the numbers that happen.

import { CLASSES } from './config.js';
import { alive, inRange, manhattan, terrainAt } from './board.js';

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

/** One strike's numbers: attacker standing at (ax, ay) hits defender. */
export function strikeNumbers(rows, attacker, defender, ax, ay, movedTiles = 0) {
  const ac = CLASSES[attacker.cls];
  const dc = CLASSES[defender.cls];
  const ground = terrainAt(rows, defender.x, defender.y);
  const charge = ac.charge && movedTiles >= 3 ? 3 : 0;
  // Ember magic and hexfire ignore terrain defence; steel does not.
  const terrainDef = ac.splash ? 0 : ground.def;
  const dmg = Math.max(1, ac.atk + charge - dc.def - terrainDef);
  const highGround = terrainAt(rows, ax, ay).highGround ? 5 : 0;
  const hit = clamp(ac.hit + highGround - ground.avoid, 30, 100);
  return { dmg, hit, crit: ac.crit, charge, terrainDef, avoid: ground.avoid };
}

/**
 * Full forecast for attacker (at ax, ay, having moved `movedTiles`) striking
 * defender, including the counterattack if the defender can reach back and
 * survives, and splash victims for magic.
 */
export function forecast(rows, units, attacker, defender, ax, ay, movedTiles = 0) {
  const strike = strikeNumbers(rows, attacker, defender, ax, ay, movedTiles);
  let counter = null;
  if (inRange(rows, defender, defender.x, defender.y, { x: ax, y: ay })) {
    counter = strikeNumbers(rows, defender, attacker, defender.x, defender.y, 0);
  }
  const splash = CLASSES[attacker.cls].splash
    ? units.filter(
        (u) => alive(u) && u !== defender && u.team === defender.team &&
          manhattan(u.x, u.y, defender.x, defender.y) === 1,
      )
    : [];
  return {
    ...strike,
    counter,
    splash,
    splashDmg: Math.max(1, Math.floor(strike.dmg / 2)),
    lethal: strike.dmg >= defender.hp,
  };
}

/**
 * Resolve an attack, applying HP changes and returning animation events:
 * { kind: 'hit'|'crit'|'miss'|'splash'|'counter-hit'|..., unit, dmg }.
 * The counter only lands if the defender survives and can reach back.
 */
export function resolveAttack(rng, rows, units, attacker, defender, movedTiles = 0) {
  const events = [];
  const roll = (numbers, target, kind) => {
    if (rng() * 100 >= numbers.hit) {
      events.push({ kind: 'miss', unit: target, dmg: 0, why: numbers.avoid > 0 ? 'cover!' : 'miss' });
      return 0;
    }
    const crit = rng() * 100 < numbers.crit;
    const dmg = crit ? Math.round(numbers.dmg * 1.5) : numbers.dmg;
    target.hp = Math.max(0, target.hp - dmg);
    events.push({ kind: crit ? 'crit' : kind, unit: target, dmg });
    return dmg;
  };

  const fc = forecast(rows, units, attacker, defender, attacker.x, attacker.y, movedTiles);
  roll(fc, defender, 'hit');
  for (const victim of fc.splash) {
    if (!alive(victim)) continue;
    victim.hp = Math.max(0, victim.hp - fc.splashDmg);
    events.push({ kind: 'splash', unit: victim, dmg: fc.splashDmg });
  }
  if (alive(defender) && fc.counter) {
    roll(fc.counter, attacker, 'counter');
  }
  return events;
}

/** Mend an ally; returns the HP actually restored. */
export function resolveMend(healer, target) {
  const amount = Math.min(CLASSES[healer.cls].heal, target.maxHp - target.hp);
  target.hp += amount;
  return amount;
}
