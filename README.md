# Ember Banner — a turn-based tactics tale

[![make.fun · best-turn-based-tactics-game-20261213-1600](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![rank](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/maningkun805-source/best-turn-based-tactics-game-20261213/rank.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![reward](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/maningkun805-source/best-turn-based-tactics-game-20261213/reward.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)

Lead five heroes across three grid battlefields and bring down the Ashen
Warlord. **Ember Banner** is an original turn-based tactics game for desktop
Chrome: plain static files, no build step, no network requests, no libraries,
no image or audio files — every unit, tree and sound is drawn or synthesized
in code. Open `game/index.html` (or serve `game/` with any static server)
and play offline with keyboard and mouse.

## How to play

- **Your phase, then theirs.** Each turn your five heroes act in any order —
  the sidebar turn order tracks who is ready and who has acted — then the
  enemy force answers, unit by unit. Defeat every enemy to clear the
  chapter; clear all three to win the war. If your banner falls, retry the
  chapter.
- **Click a unit** to see its blue move tiles and the foes it can strike
  ringed in red. Click a blue tile to move, then a foe to attack — or
  **WAIT**. **Esc** steps back before you commit. Hovering a foe opens the
  **damage forecast**: damage, hit and crit chances, splash victims, the
  counterattack, and ghosted HP bars, computed by the same code that
  resolves the blow. Misses tell you why ("cover!").
- **Five classes that combine.** Knight (armoured anchor), Archer (range
  2–3, helpless up close), Mage (ember splash, ignores terrain defence),
  Cavalry (move 6, +3 charge damage after a long ride), Cleric (mends 10 HP
  at range). Enemies field brutes, fast skirmishers, stingers, hexers,
  acolytes who mend their own, and a warlord who guards his keep.
- **Terrain changes the plan.** Forest (+2 DEF, +15 avoid) and hills (+1
  DEF, +10 avoid, +1 range for ranged units) cost 2 to enter; rivers are
  impassable except at bridges — chokepoints the enemy AI will contest;
  keeps give +3 DEF and mend their holder each turn.
- **The enemy commander** scores every reachable tile and target: expected
  damage, kills, target value (it hunts your cleric and mage), counterattack
  risk and cover, and advances along real paths — over the bridge, not into
  the riverbank. Press **F** to see every tile it can strike next turn.
- Score counts damage, kills, mending, chapter speed and survivors.
  **Tab** cycles ready units, **E** ends the turn, arrows/WASD move the
  cursor, **Enter** confirms, **P** pauses, **M** mutes the synthesized
  WebAudio sound, **R** restarts the chapter.

## Source layout

| File | Job |
| --- | --- |
| `game/index.html` | Page shell and canvas |
| `game/src/config.js` | Every tunable number, colour, terrain and unit class |
| `game/src/maps.js` | The three chapters: terrain rows and rosters |
| `game/src/random.js` | Seeded PRNG and per-tile decoration hash |
| `game/src/board.js` | Dijkstra movement, attack ranges, danger overlay |
| `game/src/combat.js` | Damage forecasts and resolution, counters, splash, mending |
| `game/src/ai.js` | Enemy commander: destination/target scoring, path advance |
| `game/src/render.js` | Battlefield drawing: terrain, overlays, unit figures, effects |
| `game/src/hud.js` | Top bar, turn order, unit card, forecast panel, screens |
| `game/src/input.js` | Mouse/keyboard intents |
| `game/src/audio.js` | WebAudio oscillator/noise sound effects |
| `game/src/shots.js` | Deterministic `?shot=cover\|play\|battle\|victory` screenshot staging |
| `game/src/main.js` | Game loop, turn state machine, animation queue |
| `main.ts` | Hands the entry in: copies `game/` + `screenshots/`, writes `dossier.json` |
| `vendor/makefun-game.ts` | The kit's dossier library, unchanged |

## Screenshots

`screenshots/` holds four real renders of the game in headless Chrome
(1280×800), staged with the deterministic `?shot=` modes above: the cover
(archer on a hill, move tiles lit, forecast open), chapter 1 at the ford,
the bridge splash in chapter 3, and the victory tally.
