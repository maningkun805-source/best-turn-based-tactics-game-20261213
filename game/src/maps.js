// maps.js — the three chapters of Ember Banner: terrain rows plus rosters.
// Terrain characters are defined in config.js TERRAIN. Every map is 12x9.
// Player units keep their names across chapters and are restored between
// them; each chapter ends when its enemy force is defeated, and the game
// ends in victory after chapter 3 or defeat when the banner falls.

export const CHAPTERS = [
  {
    title: 'Chapter 1 · Ember Ford',
    objective: 'Defeat the raiders holding the far bank.',
    intro: 'Raiders hold the far bank. Cross the bridge — or shoot across the river.',
    rows: [
      '..F...~..F..',
      '.F..H.~.H..F',
      '....F.~..F..',
      '..H...~...F.',
      '.F....=..H..',
      '....F.~..F..',
      '..H...~.....',
      '.F....~.H.F.',
      '...F..~..F..',
    ],
    player: [
      ['knight', 1, 4, 'Ser Brann'],
      ['cavalry', 1, 6, 'Rook'],
      ['archer', 2, 3, 'Wren'],
      ['mage', 2, 5, 'Maelis'],
      ['cleric', 0, 4, 'Sister Alba'],
    ],
    enemy: [
      ['brute', 7, 4, 'Ford Brute'],
      ['skirmisher', 8, 2, 'Raider'],
      ['skirmisher', 8, 6, 'Raider'],
      ['stinger', 9, 4, 'Ford Stinger'],
      ['brute', 10, 4, 'Bank Brute'],
    ],
  },
  {
    title: 'Chapter 2 · The Pine Hollow',
    objective: 'Break the hollow ambush. Mind the hexer.',
    intro: 'Pines, hills and a keep. Forest cover cuts both ways — use it first.',
    rows: [
      '.FF...H..FF.',
      '.F..FF...F..',
      '..H.F..K.FH.',
      '....FF......',
      '.H...F...F..',
      '....F...H...',
      '..F.....FF..',
      '.F...H....F.',
      '....F....F..',
    ],
    player: [
      ['knight', 1, 4, 'Ser Brann'],
      ['cavalry', 0, 6, 'Rook'],
      ['archer', 1, 2, 'Wren'],
      ['mage', 1, 5, 'Maelis'],
      ['cleric', 0, 3, 'Sister Alba'],
    ],
    enemy: [
      ['skirmisher', 6, 3, 'Hollow Raider'],
      ['brute', 7, 5, 'Hollow Brute'],
      ['hexer', 8, 3, 'Hexer'],
      ['stinger', 9, 1, 'Pine Stinger'],
      ['acolyte', 9, 4, 'Acolyte'],
      ['brute', 7, 2, 'Keep Guard'],
      ['skirmisher', 10, 6, 'Hollow Raider'],
    ],
  },
  {
    title: 'Chapter 3 · Ashen Keep',
    objective: 'Defeat the Ashen Warlord and his guard.',
    intro: 'The Warlord holds his keep behind the moat. Draw his guard out, then strike.',
    rows: [
      '..F..~~.FFK.',
      '.F...~~.F...',
      '....H~~..F..',
      '..F..~~.H...',
      '.H...==..F..',
      '....F~~.....',
      '..H..~~.FF..',
      '.F...~~...H.',
      '...F.~~..F..',
    ],
    player: [
      ['knight', 1, 4, 'Ser Brann'],
      ['cavalry', 1, 6, 'Rook'],
      ['archer', 2, 3, 'Wren'],
      ['mage', 2, 5, 'Maelis'],
      ['cleric', 0, 4, 'Sister Alba'],
    ],
    enemy: [
      ['brute', 7, 4, 'Gate Brute'],
      ['skirmisher', 8, 2, 'Keep Raider'],
      ['skirmisher', 8, 6, 'Keep Raider'],
      ['hexer', 9, 3, 'Court Hexer'],
      ['stinger', 9, 5, 'Keep Stinger'],
      ['acolyte', 10, 2, 'Acolyte'],
      ['brute', 10, 5, 'Keep Guard'],
      ['warlord', 10, 0, 'Ashen Warlord'],
    ],
  },
];
