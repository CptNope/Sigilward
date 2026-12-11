import { clamp, pick } from './util.js';

// ---------- Biomes ----------
export const B = { DEEP: 0, SHALLOW: 1, SAND: 2, GRASS: 3, FOREST: 4, SWAMP: 5, DESERT: 6, SNOW: 7, ROCK: 8, PEAK: 9, CAVE: 10, CAVEWALL: 11 };
export const BIOME = [
  { name: 'Open Sea',       c: '#1f527f', c2: '#245a8a', face: '#173f63', map: '#1f527f' },
  { name: 'Shallows',       c: '#3a8bab', c2: '#4595b6', face: '#2b6b87', map: '#3d8fb0' },
  { name: 'Saltreach Coast',c: '#e2cd8c', c2: '#d8c180', face: '#ad9257', map: '#e2cd8c' },
  { name: 'Hearthmeadows',  c: '#72b04f', c2: '#69a647', face: '#7b5b39', map: '#6fae4f' },
  { name: 'Greenwood',      c: '#3f8a46', c2: '#397f40', face: '#5f4731', map: '#2f7438' },
  { name: 'Mirefen',        c: '#56704a', c2: '#4e6843', face: '#3f3b2b', map: '#4f6a45' },
  { name: 'Sunscar Wastes', c: '#e0b066', c2: '#d6a55b', face: '#a8743b', map: '#ddb065' },
  { name: 'Frostreach',     c: '#e7eef5', c2: '#dbe5ee', face: '#8ea3b8', map: '#e8eef4' },
  { name: 'Stoneback Highlands', c: '#8f8c79', c2: '#858270', face: '#5f5c50', map: '#8c8a78' },
  { name: 'Skyspire Peaks', c: '#aeb0b8', c2: '#bcbfc6', face: '#6e707a', map: '#c9cbd2' },
  // v0.4: dungeon biomes (appended, never renumber)
  { name: 'The Depths',     c: '#625a66', c2: '#5a5360', face: '#2b2731', map: '#7a7284' },
  { name: 'Cave Wall',      c: '#221f27', c2: '#1f1c24', face: '#141217', map: '#121016' },
];

// ---------- Foes ----------
// kind: melee | ranged | charger.  Stats are level-1 values; scaled by level at spawn.
export const ENEMIES = {
  slime:    { name: 'Meadow Slime',  art: 'slime',    col: '#7bd389', hp: 28,  atk: 6,  def: 0, spd: 62,  range: 24,  cd: 1.3, kind: 'melee',   xp: 8,  gold: [1, 4],  aggro: 210, r: 12 },
  wolf:     { name: 'Greywolf',      art: 'wolf',     col: '#8b8e96', hp: 38,  atk: 8,  def: 1, spd: 138, range: 28,  cd: 1.0, kind: 'melee',   xp: 12, gold: [0, 3],  aggro: 290, r: 13 },
  bandit:   { name: 'Bandit',        art: 'bandit',   hp: 55,  atk: 10, def: 2, spd: 98,  range: 32,  cd: 1.1, kind: 'melee',   xp: 16, gold: [4, 10], aggro: 270, r: 12 },
  archer:   { name: 'Bandit Archer', art: 'banditArcher', hp: 40, atk: 9, def: 1, spd: 92, range: 250, cd: 1.7, kind: 'ranged', proj: 'arrow', xp: 16, gold: [3, 9], aggro: 330, r: 12 },
  scorpion: { name: 'Dune Scorpion', art: 'scorpion', hp: 60,  atk: 11, def: 3, spd: 92,  range: 30,  cd: 1.2, kind: 'melee',   poison: true, xp: 18, gold: [2, 6], aggro: 250, r: 15 },
  skeleton: { name: 'Restless Bones',art: 'skeleton', hp: 45,  atk: 10, def: 2, spd: 86,  range: 30,  cd: 1.1, kind: 'melee',   undead: true, xp: 15, gold: [2, 7], aggro: 270, r: 12 },
  lurker:   { name: 'Bog Lurker',    art: 'lurker',   hp: 90,  atk: 13, def: 2, spd: 60,  range: 34,  cd: 1.5, kind: 'melee',   xp: 22, gold: [3, 8],  aggro: 230, r: 17 },
  imp:      { name: 'Frost Imp',     art: 'imp',      hp: 36,  atk: 9,  def: 1, spd: 108, range: 230, cd: 1.8, kind: 'ranged',  proj: 'ice', fly: true, xp: 18, gold: [2, 7], aggro: 310, r: 11 },
  golem:    { name: 'Crag Golem',    art: 'golem',    hp: 210, atk: 19, def: 6, spd: 56,  range: 36,  cd: 2.6, kind: 'charger', xp: 45, gold: [8, 20], aggro: 250, r: 21 },
};
export const SPAWN = {
  [B.GRASS]:  ['slime', 'slime', 'bandit', 'archer', 'wolf'],
  [B.FOREST]: ['wolf', 'wolf', 'slime', 'bandit'],
  [B.SWAMP]:  ['lurker', 'slime', 'lurker'],
  [B.DESERT]: ['scorpion', 'scorpion', 'skeleton', 'archer'],
  [B.SNOW]:   ['imp', 'wolf', 'imp'],
  [B.ROCK]:   ['golem', 'imp', 'wolf'],
  [B.SAND]:   ['slime', 'scorpion'],
  [B.PEAK]:   ['golem', 'imp'],
};

export const DEN_TYPES = {
  camp: { name: 'Bandit Camp', spawn: ['bandit', 'archer'], hp: 220 },
  lair: { name: 'Wolf Den',    spawn: ['wolf'],             hp: 200 },
  bog:  { name: 'Fen Hollow',  spawn: ['lurker', 'slime'],  hp: 240 },
  tomb: { name: 'Sunken Tomb', spawn: ['skeleton', 'scorpion'], hp: 260 },
  ice:  { name: 'Rime Grotto', spawn: ['imp'],              hp: 220 },
  crag: { name: 'Golem Cairn', spawn: ['golem', 'imp'],     hp: 320 },
  pit:  { name: 'Slime Pit',   spawn: ['slime'],            hp: 170 },
};
export const DEN_BY_BIOME = {
  [B.GRASS]: ['camp', 'pit'], [B.FOREST]: ['lair', 'camp'], [B.SWAMP]: ['bog'], [B.DESERT]: ['tomb'],
  [B.SNOW]: ['ice', 'lair'], [B.ROCK]: ['crag'], [B.SAND]: ['pit', 'camp'], [B.PEAK]: ['crag'],
};

// ---------- Tameable wild beasts (become pets) ----------
export const BEASTS = {
  wolf: { name: 'Wolf',      art: 'wolf', col: '#c3c6cc', hp: 55, atk: 9,  def: 1, spd: 145, range: 28,  cd: 0.9, kind: 'melee',  r: 13, biomes: [4, 7, 8], role: 'Fast biter that harries your target.' },
  boar: { name: 'Boar',      art: 'boar', col: '#7a5a44', hp: 85, atk: 10, def: 3, spd: 115, range: 28,  cd: 1.3, kind: 'melee',  r: 15, biomes: [3, 4], role: 'Sturdy tusker that soaks hits.' },
  owl:  { name: 'Owl',       art: 'owl',  col: '#a58463', hp: 42, atk: 8,  def: 0, spd: 155, range: 200, cd: 1.2, kind: 'ranged', proj: 'feather', fly: true, r: 11, biomes: [3, 4, 7], role: 'Flies anywhere, strikes from range.' },
  lynx: { name: 'Sand Lynx', art: 'lynx', col: '#d9a35e', hp: 58, atk: 12, def: 1, spd: 155, range: 28,  cd: 0.8, kind: 'melee',  r: 13, biomes: [6, 2], role: 'Lightning-quick clawer.' },
  // v0.6 Kinship: one tameable for the fen, the highlands and the coast
  toad: { name: 'Mire Toad',  art: 'toad', col: '#6f8a3a', hp: 70, atk: 9,  def: 2, spd: 120, range: 70,  cd: 1.2, kind: 'melee',  r: 13, biomes: [5], role: 'Snags foes with a long tongue from a distance.' },
  ram:  { name: 'Crag Ram',   art: 'ram',  col: '#9a8f80', mane: '#e8e0d0', hp: 95, atk: 11, def: 3, spd: 125, range: 30, cd: 1.3, kind: 'melee', r: 15, biomes: [8, 7], role: 'Heavy charger that knocks foes flat.' },
  crab: { name: 'Tidecrab',   art: 'crab', col: '#d0603a', hp: 110, atk: 8, def: 5, spd: 105, range: 26,  cd: 1.1, kind: 'melee',  r: 14, biomes: [2], role: 'Armoured coast-dweller that draws foes onto its shell.' },
};
export const PET_NAMES = ['Ash', 'Bramble', 'Pip', 'Juniper', 'Tuck', 'Sable', 'Moss', 'Fern', 'Biscuit', 'Ember', 'Kettle', 'Clover', 'Wick', 'Pebble'];

// ---------- Mounts ----------
export const MOUNTS = {
  horse:  { name: 'Horse',          art: 'horse',  col: '#8a5a3b', mane: '#2b1d14', spd: 2.0,  price: 120, hp: 120, role: 'Fast on open ground. Hold Space to gallop and trample.' },
  goat:   { name: 'Craghorn Goat',  art: 'goat',   col: '#ddd6c6', mane: '#6a6156', spd: 1.5,  price: 300, hp: 140, climb: true, role: 'Climbs any cliff and the Skyspire Peaks.' },
  turtle: { name: 'Shellback',      art: 'turtle', col: '#5f8f5a', mane: '#8a6b3e', spd: 1.25, price: 300, hp: 200, swim: true, role: 'Swims across the open sea.' },
};

// ---------- Recruitable allies ----------
export const ALLIES = {
  bran:   { name: 'Bran',   cls: 'Knight', art: 'knight', hp: 150, atk: 10, def: 5, spd: 112, range: 30,  cd: 1.0, kind: 'melee',  taunt: true, price: 100, role: 'Shield-bearer. Taunts foes off you.' },
  isla:   { name: 'Isla',   cls: 'Ranger', art: 'ranger', hp: 90,  atk: 11, def: 2, spd: 118, range: 250, cd: 1.1, kind: 'ranged', proj: 'arrow', price: 100, role: 'Archer. Keeps her distance.' },
  mira:   { name: 'Mira',   cls: 'Cleric', art: 'cleric', hp: 95,  atk: 8,  def: 2, spd: 112, range: 220, cd: 1.4, kind: 'ranged', proj: 'holy', healer: true, price: 140, role: 'Heals the party, smites undead.' },
  thorne: { name: 'Thorne', cls: 'Rogue',  art: 'rogue',  hp: 100, atk: 13, def: 2, spd: 132, range: 26,  cd: 0.6, kind: 'melee',  flank: true, price: 120, role: 'Twin daggers. Flanks your target.' },
};

export const PROJ = {
  arrow:   { spd: 470, r: 5, life: 0.75 },
  fire:    { spd: 420, r: 8, life: 0.8, aoe: 48 },
  ice:     { spd: 300, r: 6, life: 1.0, slow: true },
  holy:    { spd: 390, r: 7, life: 0.75 },
  feather: { spd: 430, r: 5, life: 0.6 },
  acid:    { spd: 300, r: 9, life: 1.3, poison: true },
  shadow:  { spd: 340, r: 9, life: 1.2 },
};

// ---------- Items ----------
export const RAR = [
  { n: 'Common', c: '#d6d2c4', m: 1 },
  { n: 'Fine',   c: '#7ed67e', m: 1.25 },
  { n: 'Rare',   c: '#6db8ff', m: 1.55 },
  { n: 'Epic',   c: '#c792ff', m: 1.9 },
];
const WT = ['Rusty', 'Iron', 'Steel', 'Runed', 'Starforged'];
const AT = ['Padded', 'Leather', 'Chain', 'Scale', 'Mythril'];
let ITEM_ID = 1;
export const bumpItemId = (n) => { ITEM_ID = Math.max(ITEM_ID, n + 1); };
export function makeItem(R, lvl, slot, minRar = 0) {
  slot = slot || pick(R, ['weapon', 'weapon', 'armor', 'armor', 'charm']);
  const tier = clamp(Math.floor((lvl - 1) / 3), 0, 4);
  const rr = R();
  let rar = rr < 0.58 ? 0 : rr < 0.85 ? 1 : rr < 0.97 ? 2 : 3;
  rar = Math.max(rar, minRar);
  const m = RAR[rar].m, base = (4 + lvl * 1.7) * m;
  const it = { id: ITEM_ID++, slot, lvl, rar };
  if (slot === 'weapon') {
    it.name = `${WT[tier]} ${pick(R, ['Sword', 'Axe', 'Mace', 'Glaive', 'Sabre'])}`;
    it.atk = Math.round(base);
  } else if (slot === 'armor') {
    it.name = `${AT[tier]} ${pick(R, ['Mail', 'Coat', 'Hauberk', 'Jerkin', 'Cuirass'])}`;
    it.def = Math.round(base * 0.55);
    it.hp = Math.round(base * 1.6);
  } else {
    it.name = `${pick(R, ['Amulet', 'Ring', 'Talisman', 'Charm'])} of ${pick(R, ['Embers', 'the Fox', 'Tides', 'Stone', 'Gales', 'Dawn'])}`;
    it.mp = Math.round(base * 0.9);
    if (R() < 0.6) it.atk = Math.round(base * 0.35);
    if (R() < 0.5) it.spd = Math.round(3 + rar * 2);
  }
  if (rar >= 2) it.name = (rar === 3 ? 'Heroic ' : 'Gleaming ') + it.name;
  it.value = Math.round((8 + lvl * 5) * m * m);
  return it;
}
export const itemStats = (it) => ['atk', 'def', 'hp', 'mp', 'spd']
  .filter((k) => it[k]).map((k) => `+${it[k]}${k === 'spd' ? '%' : ''} ${k.toUpperCase()}`).join(' · ');

// ---------- Quests ----------
export const QUESTS = [
  { id: 'horse',    name: 'Saddle Up',           desc: 'Buy a horse at a village stable.',                         reward: { gold: 40, xp: 40 } },
  { id: 'ally',     name: 'Strength in Numbers', desc: 'Recruit a companion at a village inn.',                     reward: { gold: 40, xp: 40 } },
  { id: 'pet',      name: 'A Loyal Friend',      desc: 'Weaken a wild beast, then press E with a Treat to tame it.', reward: { gold: 50, xp: 70 } },
  { id: 'dens',     name: 'Clear the Wilds',     desc: 'Destroy monster dens.', goal: 3,                            reward: { gold: 150, xp: 220 } },
  { id: 'villages', name: 'Wayfarer',            desc: 'Discover every village.', goal: 6,                          reward: { gold: 150, xp: 250 } },
  { id: 'peak',     name: 'Above the Clouds',    desc: 'Open a chest on the Skyspire Peaks. A Craghorn can climb.',  reward: { gold: 220, xp: 320 } },
  { id: 'island',   name: 'Across the Deep',     desc: 'Open a chest on a far shore. A Shellback can swim.',        reward: { gold: 220, xp: 320 } },
];

export const VILLAGE_NAMES = ['Willowmere', 'Brackenford', 'Ashvale', 'Saltwatch', 'Thornbury', 'Mossgate', 'Kestrel Ford'];
export const SHRINE_NAMES = ['Shrine of Dawn', 'Shrine of Tides', 'Shrine of Embers', 'Shrine of Winds', 'Shrine of Roots', 'Shrine of Stars', 'Shrine of Stone', 'Shrine of Mist', 'Shrine of Hollows', 'Shrine of Frost'];

export const TIPS = [
  'Whistle with R and your mount comes running, wherever you are.',
  'Wild beasts fight back. Weaken one, and it will let you approach with a Treat.',
  'Press 1, 2 or 3 to tell your party to follow, engage or hold position.',
  'Your companions ride with you whenever you are mounted.',
  'Dens keep spawning monsters until you break them.',
  'They say a chest sits on every summit of the Skyspire Peaks.',
  'Shrines remember you. Activate one and you can travel back from the map.',
  'Watch for the red flash. Roll through it with Space.',
  'The roads are safer. Mostly.',
  'Restless bones walk at night. A cleric’s light burns them.',
];

// ---------- v0.2: Wardens (world bosses) ----------
// Each Warden prefers a biome; world.js falls back to any distant land if the seed lacks it.
// Attack patterns are named; game.js implements them. Phase 2 starts at 66% HP, phase 3 at 33%.
export const WARDENS = [
  { id: 'treant', name: 'Thornback, Warden of Greenwood', short: 'Thornback', art: 'treant', biomes: [4, 3], hp: 950, atk: 15, def: 6, spd: 48, r: 34, size: 1,
    patterns: [['slam', 'roots', 'summon'], ['roots', 'slam', 'roots', 'summon'], ['roots', 'rain', 'slam', 'summon']], adds: 'slime', sigil: 'Sigil of Roots', col: '#5a8a3a' },
  { id: 'wyrm', name: 'Ssareth, Warden of the Sunscar', short: 'Ssareth', art: 'wyrm', biomes: [6, 2], hp: 1050, atk: 16, def: 5, spd: 70, r: 30, size: 1,
    patterns: [['spit', 'burrow', 'spit'], ['burrow', 'spit', 'nova'], ['burrow', 'nova', 'burrow', 'spit']], adds: 'scorpion', sigil: 'Sigil of Sands', col: '#c9963a' },
  { id: 'matriarch', name: 'Ylva, Warden of Frostreach', short: 'Ylva', art: 'matriarch', biomes: [7], hp: 980, atk: 16, def: 5, spd: 60, r: 26, size: 1, fly: true,
    patterns: [['nova', 'spit', 'summon'], ['rain', 'nova', 'spit'], ['nova', 'rain', 'nova', 'summon']], adds: 'imp', sigil: 'Sigil of Frost', col: '#8fd0ff' },
  { id: 'hydra', name: 'Mirethrall, Warden of the Fen', short: 'Mirethrall', art: 'hydra', biomes: [5], hp: 1150, atk: 16, def: 6, spd: 40, r: 34, size: 1,
    patterns: [['spit', 'slam', 'spit'], ['spit', 'rain', 'summon'], ['rain', 'spit', 'nova', 'slam']], adds: 'lurker', sigil: 'Sigil of Mire', col: '#6a8a3a' },
  { id: 'titan', name: 'Kharros, Warden of the Skyspire', short: 'Kharros', art: 'titan', biomes: [9], hp: 1450, atk: 20, def: 9, spd: 52, r: 36, size: 1,
    patterns: [['charge', 'slam', 'rain'], ['rain', 'charge', 'slam', 'nova'], ['charge', 'rain', 'nova', 'charge', 'slam']], adds: 'golem', sigil: 'Sigil of Storms', col: '#9ab0d8', reward: 'gryphon' },
];

// ---------- v0.2: Talents ----------
export const TALENTS = [
  { tree: 'Blade', id: 'keen',      name: 'Keen Edge',     max: 3, desc: '+8% attack per rank.' },
  { tree: 'Blade', id: 'precision', name: 'Precision',     max: 3, desc: '+4% critical chance per rank.' },
  { tree: 'Blade', id: 'bloodthirst', name: 'Bloodthirst', max: 2, desc: 'Each sword hit heals 1.5% of your max health per rank.' },
  { tree: 'Blade', id: 'cleave',    name: 'Cleave',        max: 1, cap: true, desc: 'The third combo strike sends a shockwave forward.' },
  { tree: 'Flame', id: 'kindling',  name: 'Kindling',      max: 3, desc: '+15% Firebolt damage per rank.' },
  { tree: 'Flame', id: 'wellspring', name: 'Wellspring',   max: 2, desc: '+30% mana regeneration per rank.' },
  { tree: 'Flame', id: 'inferno',   name: 'Inferno',       max: 2, desc: 'Whirlwind sets foes alight, burning them over 3 seconds.' },
  { tree: 'Flame', id: 'fanfire',   name: 'Fanfire',       max: 1, cap: true, desc: 'Firebolt splits into three bolts.' },
  { tree: 'Kin',   id: 'packleader', name: 'Pack Leader',  max: 3, desc: 'Companions and pets deal +10% damage per rank.' },
  { tree: 'Kin',   id: 'rider',     name: 'Born Rider',    max: 2, desc: '+8% mount speed and 25% cheaper gallop per rank.' },
  { tree: 'Kin',   id: 'beastbond', name: 'Beast Bond',    max: 2, desc: 'Pets gain bond twice as fast and +15% health per rank.' },
  { tree: 'Kin',   id: 'rally',     name: 'Rallying Cry',  max: 1, cap: true, desc: 'Downed companions get up in 8 seconds instead of 20, at 60% health.' },
];
export const CAP_COST = 4; // points spent in a tree before its capstone opens

// ---------- v0.2: Companion signature skills ----------
export const ALLY_SKILLS = {
  bran:   { name: 'Shield Wall', cd: 18, desc: 'Party takes 40% less damage for 5 seconds.' },
  isla:   { name: 'Volley',      cd: 11, desc: 'Arrows rain on a cluster of foes.' },
  mira:   { name: 'Sanctuary',   cd: 22, desc: 'Heals the whole party and cures poison.' },
  thorne: { name: 'Shadowstep',  cd: 9,  desc: 'Vanishes behind the target for a guaranteed critical strike.' },
};
export const PET_SKILLS = {
  wolf: { name: 'Howl',   cd: 16, desc: 'Party deals 25% more damage for 6 seconds.' },
  boar: { name: 'Gore',   cd: 10, desc: 'Charges the target and stuns it.' },
  owl:  { name: 'Dive',   cd: 9,  desc: 'Dives from above, stunning the target.' },
  lynx: { name: 'Pounce', cd: 8,  desc: 'Leaps onto the target and makes it bleed.' },
  toad: { name: 'Tongue Snare', cd: 9, desc: 'Yanks the target to the toad and stuns it.' },
  ram:  { name: 'Battering Charge', cd: 10, desc: 'Charges through foes in a line, knocking them back.' },
  crab: { name: 'Shell Guard', cd: 14, desc: 'Draws every nearby foe onto its shell and takes half damage for 5 seconds.' },
};
export const BOND_XP = [0, 30, 90, 200, 380]; // bond level 1..5 thresholds; the skill unlocks at bond 3
export const bondLevel = (xp) => { let l = 1; for (let i = 1; i < BOND_XP.length; i++) if (xp >= BOND_XP[i]) l = i + 1; return l; };

// ---------- v0.2: Gryphon (earned, not sold) ----------
MOUNTS.gryphon = { name: 'Gryphon', art: 'gryphon', col: '#c99a5a', mane: '#f4efe4', spd: 2.3, price: 0, hp: 180, fly: true, earned: true, role: 'Flies over sea, cliffs and peaks. The fastest way across the wilds.' };

// ---------- v0.2: Story ----------
// Story text lives in story.js (v0.5).

// ---------- v0.3: Gathering ----------
export const MATS = {
  sunleaf:    { name: 'Sunleaf',    col: '#f2d24a', biomes: [3, 4, 2], art: 'herb' },
  frostcap:   { name: 'Frostcap',   col: '#8fd8ff', biomes: [7], art: 'shroom' },
  bogroot:    { name: 'Bogroot',    col: '#9a7ad0', biomes: [5, 4], art: 'root' },
  emberbloom: { name: 'Emberbloom', col: '#ff6a3a', biomes: [6, 2], art: 'herb' },
  ironore:    { name: 'Iron Ore',   col: '#b8b0a4', biomes: [8, 9, 7, 6], art: 'ore' },
};
export const NODE_REGROW_DAYS = 2;

// ---------- v0.3: Alchemy ----------
export const ELIXIRS = {
  might:  { name: 'Elixir of Might',   col: '#ff7a5a', dur: 120, desc: '+25% damage for 2 minutes.' },
  ward:   { name: 'Frostward Tonic',   col: '#8fd8ff', dur: 120, desc: 'Take 25% less damage for 2 minutes.' },
  swift:  { name: 'Swiftness Brew',    col: '#c0ff8a', dur: 120, desc: '+20% movement speed for 2 minutes.' },
};
export const RECIPES = [
  { id: 'potion', name: 'Healing Draught', makes: 'potion', needs: { sunleaf: 2 }, desc: 'Restores 45% health.' },
  { id: 'might', name: 'Elixir of Might', makes: 'might', needs: { emberbloom: 2, sunleaf: 1 }, desc: ELIXIRS.might.desc },
  { id: 'ward',  name: 'Frostward Tonic', makes: 'ward',  needs: { frostcap: 2, bogroot: 1 }, desc: ELIXIRS.ward.desc },
  { id: 'swift', name: 'Swiftness Brew',  makes: 'swift', needs: { bogroot: 2, sunleaf: 1 }, desc: ELIXIRS.swift.desc },
  { id: 'treat', name: 'Treat',           makes: 'treat', needs: { sunleaf: 1, bogroot: 1 }, desc: 'Used to tame wild beasts.' },
];
export const REFORGE_MAX = 5;
export const reforgeCost = (it) => ({ ore: 2 + (it.plus || 0), gold: Math.round(it.value * (1 + (it.plus || 0)) * 0.8) });

// ---------- v0.3: Bounties ----------
export const MARK_NAMES = ['Grubnak the Gnasher', 'Old Ironhide', 'Vesk Two-Knives', 'the Hollow Matron', 'Brakka Stonejaw', 'Silt the Unseen', 'Mother Brine', 'Korrigan Ashmane', 'the Pale Stag-Eater', 'Redtooth'];
export const BOUNTY_MAX = 3;

// ---------- v0.3: Weather ----------
// Weights by the biome you're standing in. Changes every few minutes.
export const WEATHER = {
  clear: { name: 'Clear' }, rain: { name: 'Rain' }, storm: { name: 'Thunderstorm' }, snow: { name: 'Snowfall' }, sand: { name: 'Sandstorm' }, fog: { name: 'Fog' },
};
export const WEATHER_BY_BIOME = {
  3: { clear: 5, rain: 2, storm: 1, fog: 1 }, 4: { clear: 4, rain: 3, storm: 1, fog: 2 }, 5: { clear: 2, rain: 3, fog: 4, storm: 1 },
  6: { clear: 5, sand: 3 }, 2: { clear: 5, rain: 1, storm: 1, fog: 1 }, 7: { clear: 3, snow: 5, fog: 1 }, 8: { clear: 4, rain: 2, storm: 1, fog: 2, snow: 1 },
  9: { clear: 3, snow: 4, storm: 2 }, 0: { clear: 4, rain: 2, storm: 2 }, 1: { clear: 4, rain: 2, storm: 1 },
};

// ---------- v0.4: Deep Places ----------
export const DUNGEON_NAMES = {
  camp: "Smugglers' Tunnels", lair: 'Gnawed Hollows', bog: 'Drowned Warren', tomb: 'Sunken Crypt',
  ice: 'Rimeheart Caverns', crag: 'The Golem Forge', pit: 'Ooze Cellars',
};
// Den Lords: mini-bosses that run on the Warden brain. Shielded until their brood is cleared.
export const DEN_LORDS = {
  camp: { name: 'Varga, the Bandit Chieftain', short: 'Varga', art: 'bandit', size: 1.8, hp: 520, atk: 14, def: 4, spd: 84, r: 20, adds: 'bandit', col: '#c9a35a', proj: 'arrow',
    patterns: [['charge', 'spit', 'summon'], ['charge', 'rain', 'spit'], ['charge', 'rain', 'summon', 'spit']] },
  lair: { name: 'Old Greymaw, the Alpha', short: 'Greymaw', art: 'wolf', col0: '#5a5d66', size: 2.0, hp: 480, atk: 15, def: 3, spd: 120, r: 24, adds: 'wolf', col: '#8b8e96', proj: 'feather',
    patterns: [['charge', 'summon', 'slam'], ['charge', 'charge', 'slam'], ['charge', 'summon', 'charge', 'slam']] },
  bog:  { name: 'The Mire Mother', short: 'Mire Mother', art: 'lurker', size: 1.9, hp: 620, atk: 14, def: 4, spd: 50, r: 30, adds: 'slime', col: '#6a8a3a', proj: 'acid', fx: 'acid',
    patterns: [['spit', 'summon', 'slam'], ['rain', 'spit', 'summon'], ['rain', 'nova', 'spit', 'slam']] },
  tomb: { name: 'Hollow King Ashur', short: 'Ashur', art: 'skeleton', size: 1.9, hp: 560, atk: 15, def: 5, spd: 70, r: 22, adds: 'skeleton', col: '#e8d9b0', proj: 'holy',
    patterns: [['nova', 'summon', 'charge'], ['nova', 'charge', 'rain'], ['nova', 'summon', 'rain', 'charge']] },
  ice:  { name: 'The Rime Sovereign', short: 'Rime Sovereign', art: 'imp', size: 2.1, hp: 500, atk: 14, def: 3, spd: 90, r: 22, adds: 'imp', col: '#8fd0ff', proj: 'ice', fx: 'ice', fly: true,
    patterns: [['spit', 'nova', 'summon'], ['rain', 'nova', 'spit'], ['nova', 'rain', 'spit', 'summon']] },
  crag: { name: 'The Elder Golem', short: 'Elder Golem', art: 'golem', size: 1.6, hp: 760, atk: 18, def: 7, spd: 50, r: 30, adds: 'golem', col: '#c9b89a', proj: 'ice', fx: 'storm',
    patterns: [['charge', 'slam', 'roots'], ['roots', 'charge', 'slam'], ['charge', 'rain', 'roots', 'slam']] },
  pit:  { name: 'The Slime Monarch', short: 'Slime Monarch', art: 'slime', col0: '#5fc46f', size: 2.6, hp: 460, atk: 12, def: 2, spd: 60, r: 28, adds: 'slime', col: '#7bd389', proj: 'acid', fx: 'acid',
    patterns: [['slam', 'summon', 'spit'], ['slam', 'spit', 'summon'], ['rain', 'slam', 'summon', 'spit']] },
};
QUESTS.push({ id: 'delve', name: 'Into the Deep', desc: 'Break a den, then descend and defeat the Den Lord below.', reward: { gold: 120, xp: 200 } });

// ---------- v0.5: the post-game threat ----------
// Runs on the Warden brain. Its patterns borrow one move from each Warden it fed on.
export const HUNGER = {
  id: 'hunger', name: 'Hollowmaw, the Hunger Beneath', short: 'Hollowmaw', title: 'The Hunger', art: 'hollowmaw', hp: 2000, atk: 22, def: 10, spd: 56, r: 38, size: 1,
  patterns: [['nova', 'spit', 'roots'], ['roots', 'spit', 'rain', 'summon'], ['charge', 'nova', 'roots', 'rain', 'slam', 'summon']],
  adds: 'skeleton', proj: 'shadow', col: '#9a6aff',
};

// ---------- v0.6 Kinship: loyalty, second skills, stances, mount upgrades ----------
// Loyalty grows from fights and travel. Level 2 opens the ally's personal quest, level 3 their second skill.
export const LOYALTY_XP = [0, 40, 120, 260, 480];
export const loyaltyLevel = (xp) => { let l = 1; for (let i = 1; i < LOYALTY_XP.length; i++) if (xp >= LOYALTY_XP[i]) l = i + 1; return l; };
export const LOYALTY_GAIN = { kill: 1, elite: 3, den: 5, boss: 20, travelMinute: 2 };
export const ALLY_SKILLS2 = {
  bran:   { name: 'Intercept',     cd: 24, desc: 'When you fall below 40% health, Bran takes half of every hit meant for you for 5 seconds.' },
  isla:   { name: 'Pinning Shot',  cd: 12, desc: 'A heavy arrow that roots the target for 2 seconds (slows bosses).' },
  mira:   { name: 'Second Wind',   cd: 40, desc: 'Instantly revives a downed companion at 60% health.' },
  thorne: { name: 'Fan of Knives', cd: 14, desc: 'Knives in every direction: hits all nearby foes and makes them bleed.' },
};
export const STANCES = {
  balanced: { name: 'Balanced', desc: 'Fights what threatens the party; follows your orders.' },
  focus:    { name: 'Focus',    desc: 'Always attacks your target, from farther away.' },
  guard:    { name: 'Guard',    desc: 'Stays at your side and only fights what comes close. Mira heals sooner.' },
};
export const MOUNT_UPGRADES = {
  saddle:  { name: 'Saddle',  tiers: [{ price: 150, bonus: 0.08 }, { price: 350, bonus: 0.16 }, { price: 700, bonus: 0.25 }], desc: (b) => `+${Math.round(b * 100)}% riding speed` },
  barding: { name: 'Barding', tiers: [{ price: 120, bonus: 0.25 }, { price: 300, bonus: 0.5 }, { price: 600, bonus: 0.8 }], desc: (b) => `+${Math.round(b * 100)}% mount health` },
};
