// Game rules: actors, combat, AI, companions, mounts, taming, loot, quests, saving.
import { G } from './state.js';
import { TILE, WW, WH, LVL, YSQ, DAY_LEN, SAVE_KEY, OLD_SAVE_KEYS, TAU } from './config.js';
import { B, BIOME, ENEMIES, SPAWN, BEASTS, MOUNTS, ALLIES, DEN_TYPES, QUESTS, PROJ, PET_NAMES, TIPS, RAR, makeItem, bumpItemId, WARDENS, TALENTS, CAP_COST, ALLY_SKILLS, PET_SKILLS, bondLevel, MATS, NODE_REGROW_DAYS, ELIXIRS, RECIPES, REFORGE_MAX, reforgeCost, MARK_NAMES, BOUNTY_MAX, WEATHER, WEATHER_BY_BIOME, DEN_LORDS, DUNGEON_NAMES, HUNGER, LOYALTY_XP, loyaltyLevel, LOYALTY_GAIN, ALLY_SKILLS2, STANCES, MOUNT_UPGRADES } from './data.js';
import { ELDER, STORY, ECHOES, NPCS, SIDE, RUMOURS, ALLY_TALK, BANTER } from './story.js';
import { addLooks, setHeroLook, LOOK_PARTS } from './art.js';
import { genWorld, genDungeon, blockedAt, tileIndex, findPath, DEEP_DENS, HAZ } from './world.js';
import { clamp, lerp, dist, angDiff, rng, pick } from './util.js';
import { Input } from './input.js';
import { S } from './settings.js';
import { sfx, setMood, setRain, thunder } from './audio.js';
import { isNight } from './render.js';
import * as UI from './ui.js';
import * as Pilot from './pilot.js';

const R = Math.random;
addLooks(NPCS);
let ID = 1;
export function actor(o) {
  return Object.assign({
    id: ID++, x: 0, y: 0, z: 0, r: 12, face: Math.PI / 2, hp: 1, maxHp: 1, atk: 1, def: 0, spd: 100,
    team: 'foe', kind: 'enemy', animT: R() * 9, anim: 'idle', animClock: 0, moving: false, hitT: 0, atkT: 0, atkDur: 0.25,
    cd: 0, cd2: 0, kbx: 0, kby: 0, dead: false, removed: false, wind: 0, windMax: 0.4, slowT: 0, poisonT: 0, lvv: 0, think: 0,
  }, o);
}
export const valid = (t) => t && !t.removed && !t.dead && !t.downed && !t.hidden;
const xpNeed = (L) => Math.round(45 * Math.pow(L, 1.55));
export { xpNeed };
const removeEnt = (e) => { e.removed = true; };
export const levelFor = (x, y) => clamp(1 + Math.floor(Math.hypot(x - G.start.x, y - G.start.y) / TILE / 17), 1, 30);

// ---------------- Movement ----------------
export function caps(e) {
  const p = G.player;
  if (e.kind === 'player' && e.riding) { const m = MOUNTS[e.riding]; return { swim: !!m.swim, climb: !!m.climb, fly: !!m.fly }; }
  if ((e.kind === 'ally' || e.kind === 'pet') && p && p.riding) { const m = MOUNTS[p.riding]; return { swim: !!m.swim, climb: !!m.climb, fly: !!e.fly || !!m.fly }; }
  if (e.kind === 'mount') { const m = MOUNTS[e.mountKey]; return { swim: !!m.swim, climb: !!m.climb, fly: !!m.fly }; }
  if (e.kind === 'boss') return { climb: true, fly: !!e.fly };
  return { fly: !!e.fly };
}
function levelAtXY(x, y) { const i = tileIndex(x, y); return i < 0 ? 0 : G.world.level[i]; }
export function moveActor(e, dx, dy) {
  const W = G.world, c = caps(e);
  if (blockedAt(W, e.x, e.y, c)) { e.x += dx; e.y += dy; return true; } // unstick
  const opt = { ...c, fromLevel: levelAtXY(e.x, e.y) };
  let moved = false;
  if (dx) {
    const nx = e.x + dx, px = nx + Math.sign(dx) * e.r * 0.55;
    if (!blockedAt(W, px, e.y, opt) && !blockedAt(W, nx, e.y, opt)) { e.x = nx; moved = true; }
  }
  if (dy) {
    const ny = e.y + dy, py = ny + Math.sign(dy) * e.r * 0.4;
    if (!blockedAt(W, e.x, py, opt) && !blockedAt(W, e.x, ny, opt)) { e.y = ny; moved = true; }
  }
  return moved;
}
export function terrainMult(e) {
  if (e.fly && !e.riding) return 1;
  const i = tileIndex(e.x, e.y); if (i < 0) return 1;
  const W = G.world, b = W.biome[i];
  if (W.road[i]) return 1.12;
  const c = caps(e);
  if (b === B.DEEP) return c.swim ? 1.3 : 1;
  if (b === B.SHALLOW) return c.swim ? 1.15 : 0.6;
  if (b === B.SWAMP) return 0.82;
  if (b === B.SNOW) return 0.9;
  if (b === B.DESERT || b === B.SAND) return 0.93;
  return 1;
}
export function step(e, a, sp, dt) {
  const dx = Math.cos(a) * sp * dt, dy = Math.sin(a) * sp * dt;
  e.moving = true;
  if (moveActor(e, dx, dy)) return true;
  for (const off of [0.8, -0.8, 1.5, -1.5]) { // simple obstacle sidestep
    if (moveActor(e, Math.cos(a + off) * sp * dt, Math.sin(a + off) * sp * dt)) return true;
  }
  e.moving = false; return false;
}
export function moveTo(e, x, y, sp, dt, stop = 6) {
  const d = Math.hypot(x - e.x, y - e.y);
  if (d < stop) { e.moving = false; return true; }
  const a = Math.atan2(y - e.y, x - e.x); e.face = a;
  step(e, a, Math.min(sp, d / dt), dt); return false;
}
export function placeNear(e, x, y, r) {
  const c = caps(e);
  for (let k = 0; k < 40; k++) {
    const a = R() * TAU, d = r + R() * (40 + k * 4), nx = x + Math.cos(a) * d, ny = y + Math.sin(a) * d;
    if (!blockedAt(G.world, nx, ny, c) && Math.abs(levelAtXY(nx, ny) - levelAtXY(x, y)) <= 1) { e.x = nx; e.y = ny; e.lvv = levelAtXY(nx, ny); return true; }
  }
  e.x = x; e.y = y; e.lvv = levelAtXY(x, y); return false;
}

// ---------------- Factories ----------------
function makePlayer(x, y) {
  return actor({
    kind: 'player', team: 'hero', x, y, r: 11, art: 'hero', name: 'You', lv: 1, xp: 0, gold: 150, potions: 3, treats: 2,
    st: 100, maxSt: 100, mp: 40, maxMp: 40, tp: 0, mats: {}, elix: {}, rollT: 0, iframes: 0, combo: 0, comboT: 0, boltCd: 0, whirlCd: 0, potCd: 0,
    gear: { weapon: null, armor: null, charm: null }, bag: [], riding: null, mvFace: Math.PI / 2,
  });
}
export function recalc(p) {
  const L = p.lv;
  let hp = 100 + (L - 1) * 14, atk = 10 + (L - 1) * 2.2, def = 2 + (L - 1) * 0.9, mp = 40 + (L - 1) * 5, spd = 0;
  for (const s of ['weapon', 'armor', 'charm']) { const it = p.gear[s]; if (it) { hp += it.hp || 0; atk += it.atk || 0; def += it.def || 0; mp += it.mp || 0; spd += it.spd || 0; } }
  const r = p.maxHp > 1 ? p.hp / p.maxHp : 1;
  p.maxHp = Math.round(hp); p.hp = Math.max(1, Math.min(p.maxHp, Math.round(p.maxHp * r)));
  p.atk = atk * (1 + 0.08 * T('keen')); p.def = def; p.maxMp = Math.round(mp); p.mp = Math.min(p.mp, p.maxMp); p.spd = 150 * (1 + spd / 100);
}
function scaleComp(e) {
  const d = e.kind === 'ally' ? ALLIES[e.key] : BEASTS[e.key], L = G.player ? G.player.lv : 1;
  const ratio = e.maxHp > 1 ? e.hp / e.maxHp : 1;
  e.maxHp = Math.round(d.hp * (1 + 0.14 * (L - 1))); e.hp = Math.max(1, Math.round(e.maxHp * ratio));
  e.atk = d.atk * (1 + 0.13 * (L - 1)); e.def = d.def + (L - 1) * 0.6; e.lvl = L;
  if (e.kind === 'ally' && G.party) { // v0.6: gear adds its stats, loyalty adds 6% per level
    const g = (G.party.allyGear || {})[e.key] || {};
    for (const it of [g.weapon, g.armor]) if (it) { e.atk += it.atk || 0; e.def += it.def || 0; e.maxHp += Math.round(it.hp || 0); }
    const ll = loyaltyLevel((G.party.loyalty || {})[e.key] || 0), k = 1 + 0.06 * (ll - 1);
    e.loyal = ll; e.atk *= k; e.maxHp = Math.round(e.maxHp * k); e.hp = Math.max(1, Math.round(e.maxHp * ratio));
  }
  if (e.kind === 'pet' && G.party && G.party.pets[e.petIdx]) {
    const bl = bondLevel(G.party.pets[e.petIdx].bond || 0), k = 1 + 0.08 * (bl - 1);
    e.bond = bl; e.atk *= k; e.maxHp = Math.round(e.maxHp * k * (1 + 0.15 * T('beastbond'))); e.hp = Math.max(1, Math.round(e.maxHp * ratio));
  }
}
function makeAlly(key) {
  const d = ALLIES[key];
  const e = actor({ kind: 'ally', team: 'hero', key, art: d.art, name: d.name, cls: d.cls, r: 11, spd: d.spd, range: d.range, cdBase: d.cd, ai: d.kind, proj: d.proj, healer: !!d.healer, taunt: !!d.taunt, flank: !!d.flank, healCd: 2, tauntCd: 3, slot: 0 });
  scaleComp(e); e.hp = e.maxHp; return e;
}
function makePet(pet, idx) {
  const d = BEASTS[pet.key];
  const e = actor({ kind: 'pet', team: 'hero', key: pet.key, petIdx: idx, art: d.art, col: d.col, mane: d.mane, name: pet.name, cls: d.name, r: d.r, spd: d.spd, range: d.range, cdBase: d.cd, ai: d.kind, proj: d.proj, fly: !!d.fly });
  scaleComp(e); e.hp = e.maxHp; return e;
}
function makeMountEnt(key, x, y) {
  const m = MOUNTS[key];
  const e = actor({ kind: 'mount', team: 'hero', mountKey: key, art: key, name: m.name, r: 14, spd: 150 * mountSpd(key), x, y, maxHp: mountMaxHp(key), hp: Math.min(mountMaxHp(key), G.party.mountHp[key] ?? mountMaxHp(key)), called: false });
  e.lvv = levelAtXY(x, y); return e;
}
export function makeEnemy(key, x, y, lvl, o = {}) {
  const d = ENEMIES[key], el = !!o.elite;
  const hm = (1 + 0.24 * (lvl - 1)) * (el ? 2.6 : 1), am = (1 + 0.15 * (lvl - 1)) * (el ? 1.4 : 1);
  return actor({
    kind: 'enemy', team: 'foe', key, art: d.art, col: d.col, name: (el ? 'Elite ' : '') + d.name, x, y, hx: x, hy: y,
    r: d.r * (el ? 1.25 : 1), size: el ? 1.25 : 1, lvl, elite: el, maxHp: Math.round(d.hp * hm), hp: Math.round(d.hp * hm),
    atk: d.atk * am, def: d.def + lvl * 0.4, spd: d.spd, range: d.range, cdBase: d.cd, ai: d.kind, proj: d.proj, fly: !!d.fly,
    poisonAtk: !!d.poison, undead: !!d.undead, xp: Math.round(d.xp * (1 + 0.3 * (lvl - 1)) * (el ? 3 : 1)), gold: d.gold, aggro: d.aggro,
    den: o.den ?? null, cd: 0.5 + R(), strafe: R() < 0.5 ? 1 : -1,
  });
}
function makeBeast(key, x, y, lvl) {
  const d = BEASTS[key], m = 1 + 0.2 * (lvl - 1);
  return actor({
    kind: 'beast', team: 'wild', key, art: d.art, col: d.col, mane: d.mane, name: 'Wild ' + d.name, x, y, hx: x, hy: y, r: d.r, lvl,
    maxHp: Math.round(d.hp * m), hp: Math.round(d.hp * m), atk: d.atk * (1 + 0.12 * (lvl - 1)), def: d.def, spd: d.spd,
    range: d.range, cdBase: d.cd, ai: d.kind, proj: d.proj, fly: !!d.fly, xp: 6 + lvl * 2, aggro: 0,
  });
}
function makeDen(den) {
  const lvl = levelFor(den.x, den.y), d = DEN_TYPES[den.type], mh = Math.round(d.hp * (1 + 0.25 * (lvl - 1)));
  const e = actor({ kind: 'den', team: 'foe', denId: den.id, denType: den.type, name: d.name, art: 'den', x: den.x, y: den.y, r: 24, lvl, maxHp: mh, hp: den.hp ?? mh, def: 2 + lvl * 0.5, spd: 0, spawnT: 1.5, xp: 40 + lvl * 15 });
  e.lvv = levelAtXY(den.x, den.y); return e;
}

// ---------------- New / load / save ----------------
export function newGame(seed) {
  G.seed = seed >>> 0 || 1;
  G.world = genWorld(G.seed);
  G.start = { ...G.world.start };
  G.ents = []; G.projs = []; G.parts = []; G.floats = []; G.loot = [];
  G.cleared = new Set(); G.opened = new Set(); G.shrines = new Set(); G.villages = new Set([0]); G.seenDens = new Set(); G.seenShrines = new Set();
  G.fog = new Uint8Array(WW * WH);
  G.party = { mounts: [], activeMount: null, mountHp: {}, mountCd: 0, pets: [], activePet: -1, allies: [], active: [], loyalty: {}, allyGear: {}, stance: {}, mountUp: {} };
  G.quests = {}; for (const q of QUESTS) G.quests[q.id] = { n: 0, done: false };
  G.clock = 0.3; G.day = 1; G.t = 0; G.cmd = 'follow'; G.holdAt = null; G.shopStock = {};
  G.respawn = { x: G.start.x, y: G.start.y, name: 'Hearthmoor' };
  G.story = { stage: 0 }; G.talents = {}; G.wardensDown = new Set(); G.buffs = { shield: 0, howl: 0, might: 0, ward: 0, swift: 0, intercept: 0 }; G.marks = []; G.boss = null;
  G.scene = 'world'; G.dungeon = null; G.delved = new Set();
  G.side = {}; G.flags = {}; G.lore = new Set(); G.stats = { bounties: 0 }; G.dlgQ = []; G.sayQ = []; G.banterT = 70; G.loyT = 0;
  G.harvested = {}; G.bounties = []; G.bountyTaken = new Set(); G.weather = { type: 'clear', k: 0, t: 0, dur: 90 }; G.flash = 0;
  setLook({}); // v0.11: the Wardrobe's colours and sigil
  G.player = makePlayer(G.start.x, G.start.y); Object.assign(G.player, { ai: 'melee', range: 34, cdBase: 0.5 }); recalc(G.player);
  G.ctrl = G.player; Pilot.reset(); G.player.hp = G.player.maxHp; G.player.mp = G.player.maxMp;
  G.player.bag.push(makeItem(rng(G.seed), 1, 'weapon'));
  G.ents.push(G.player); G.mountEnt = null;
  G.cam.x = G.player.x; G.cam.y = G.player.y;
  syncParty();
}
// v0.11 Wardrobe: the player's colours (hex) and 16 × 16 sigil (256 digits), checked on the way in
export function setLook(look) {
  const ok = {};
  for (const k of LOOK_PARTS) if (/^#[0-9a-f]{6}$/i.test(look?.[k] || '')) ok[k] = look[k].toLowerCase();
  if (/^[0-8]{256}$/.test(look?.sigil || '')) ok.sigil = look.sigil;
  G.look = ok; setHeroLook(ok);
  if (G.player) G.player._oc = null; // the polished style's cached outline image
  UI.refreshCrest?.();
}
export function migrateSave() {
  try {
    if (localStorage.getItem(SAVE_KEY)) return;
    for (const k of OLD_SAVE_KEYS) { const s = localStorage.getItem(k); if (s) { localStorage.setItem(SAVE_KEY, s); return; } }
  } catch (e) { /* storage unavailable */ }
}
export function hasSave() { migrateSave(); try { return !!localStorage.getItem(SAVE_KEY); } catch (e) { return false; } }
function packFog() { const out = new Uint8Array(Math.ceil(G.fog.length / 8)); for (let i = 0; i < G.fog.length; i++) if (G.fog[i]) out[i >> 3] |= 1 << (i & 7); let s = ''; for (const b of out) s += String.fromCharCode(b); return btoa(s); }
function unpackFog(s) { const bin = atob(s), f = new Uint8Array(WW * WH); for (let i = 0; i < f.length; i++) if (bin.charCodeAt(i >> 3) & (1 << (i & 7))) f[i] = 1; return f; }
export function saveGame(quiet = true) {
  if (G.mode !== 'play' || !G.player) return;
  const p = G.player, dg = G.scene === 'dungeon' ? G.dungeon : null;
  const fogNow = G.fog; if (dg) G.fog = dg.surface.fog;
  const data = {
    v: 1, seed: G.seed, clock: G.clock, day: G.day, cmd: G.cmd,
    player: { x: dg ? dg.returnX : p.x, y: dg ? dg.returnY : p.y, lv: p.lv, xp: p.xp, hp: p.hp, mp: p.mp, gold: p.gold, potions: p.potions, treats: p.treats, gear: p.gear, bag: p.bag, riding: p.riding },
    party: G.party, cleared: [...G.cleared], opened: [...G.opened], shrines: [...G.shrines], villages: [...G.villages], seenDens: [...G.seenDens], seenShrines: [...G.seenShrines],
    dens: G.world.dens.filter((d) => d.hp != null).map((d) => [d.id, d.hp]),
    quests: G.quests, respawn: G.respawn, fog: packFog(),
    story: G.story, talents: G.talents, tp: G.player.tp, wardens: [...G.wardensDown],
    mats: p.mats, elix: p.elix, harvested: G.harvested, bounties: G.bounties, bountyTaken: [...G.bountyTaken], buffs: G.buffs,
    delved: [...G.delved],
    side: G.side, flags: G.flags, lore: [...G.lore], stats: G.stats,
    look: G.look,
  };
  if (dg) { data.dens = dg.surface.world.dens.filter((d) => d.hp != null).map((d) => [d.id, d.hp]); data.player.riding = null; }
  G.fog = fogNow;
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(data)); if (!quiet) UI.toast('Journey saved'); } catch (e) { if (!quiet) UI.toast('Could not save in this browser'); }
}
export function loadGame() {
  let d; try { d = JSON.parse(localStorage.getItem(SAVE_KEY)); } catch (e) { return false; }
  if (!d || d.v !== 1) return false;
  newGame(d.seed);
  const p = G.player;
  Object.assign(p, { x: d.player.x, y: d.player.y, lv: d.player.lv, xp: d.player.xp, gold: d.player.gold, potions: d.player.potions, treats: d.player.treats, gear: d.player.gear, bag: d.player.bag, riding: d.player.riding || null });
  let maxId = 0; for (const it of [...p.bag, ...Object.values(p.gear)]) if (it) maxId = Math.max(maxId, it.id); bumpItemId(maxId);
  recalc(p); p.hp = Math.min(p.maxHp, d.player.hp); p.mp = d.player.mp;
  G.party = Object.assign(G.party, d.party);
  for (const k of ['loyalty', 'allyGear', 'stance', 'mountUp']) G.party[k] = G.party[k] || {};
  G.cleared = new Set(d.cleared); G.opened = new Set(d.opened); G.shrines = new Set(d.shrines); G.villages = new Set(d.villages);
  G.seenDens = new Set(d.seenDens || []); G.seenShrines = new Set(d.seenShrines || []);
  for (const [id, hp] of d.dens || []) if (G.world.dens[id]) G.world.dens[id].hp = hp;
  for (const q of QUESTS) if (d.quests && d.quests[q.id]) G.quests[q.id] = d.quests[q.id];
  G.respawn = d.respawn || G.respawn; G.clock = d.clock; G.day = d.day; G.cmd = d.cmd || 'follow';
  G.story = d.story || { stage: 0 }; G.talents = d.talents || {}; G.wardensDown = new Set(d.wardens || []); G.delved = new Set(d.delved || []);
  p.tp = d.tp ?? Math.max(0, p.lv - 1); recalc(p);
  p.mats = d.mats || {}; p.elix = d.elix || {}; G.harvested = d.harvested || {}; G.bounties = d.bounties || []; G.bountyTaken = new Set(d.bountyTaken || []);
  if (d.buffs) Object.assign(G.buffs, { might: d.buffs.might || 0, ward: d.buffs.ward || 0, swift: d.buffs.swift || 0 });
  G.side = {}; for (const [id, st] of Object.entries(d.side || {})) if (SIDE.some((q) => q.id === id) && st) G.side[id] = st;
  G.flags = d.flags || {}; G.stats = Object.assign({ bounties: 0 }, d.stats);
  setLook(d.look || {});
  G.lore = new Set([...(d.lore || []), ...G.wardensDown]); // Wardens broken before 0.5 can be re-read in the Journal
  try { G.fog = unpackFog(d.fog); } catch (e) { /* fog lost, fine */ }
  G.cam.x = p.x; G.cam.y = p.y; p.lvv = levelAtXY(p.x, p.y);
  syncParty();
  return true;
}

// ---------------- Party ----------------
export function syncParty() {
  const P = G.party, p = G.player;
  for (const e of G.ents) if (e.kind === 'ally' && !P.active.includes(e.key)) removeEnt(e);
  P.active.forEach((k, i) => {
    let e = G.ents.find((x) => x.kind === 'ally' && x.key === k && !x.removed);
    if (!e) { e = makeAlly(k); placeNear(e, p.x, p.y, 40); G.ents.push(e); }
    e.slot = i;
  });
  const cur = G.ents.find((e) => e.kind === 'pet' && !e.removed);
  if (cur && cur.petIdx !== P.activePet) removeEnt(cur);
  const pet = P.activePet >= 0 ? P.pets[P.activePet] : null;
  if (pet && !G.ents.some((e) => e.kind === 'pet' && !e.removed)) { const e = makePet(pet, P.activePet); placeNear(e, p.x, p.y, 30); G.ents.push(e); }
  if (G.mountEnt && G.mountEnt.mountKey !== P.activeMount) { removeEnt(G.mountEnt); G.mountEnt = null; }
  if (p.riding && p.riding !== P.activeMount) p.riding = P.activeMount;
  G.ents = G.ents.filter((e) => !e.removed);
}
export const companions = () => G.ents.filter((e) => (e.kind === 'ally' || e.kind === 'pet') && !e.removed);

// ---------------- Combat ----------------
export function hostileTo(src, b) {
  if (!b || b.removed || b.dead || b.downed || b.hidden || b === src) return false;
  if (src.team === 'hero') return b.team === 'foe' || (b.team === 'wild' && (src.kind === 'player' || (b.provoked && !b.subdued)));
  if (src.team === 'foe') return b.team === 'hero' && !(b.kind === 'mount' && b.hidden);
  if (src.team === 'wild') return b.team === 'hero';
  return false;
}
export function damage(t, amt, src, o = {}) {
  if (!t || t.dead || t.downed || t.removed) return 0;
  if (t.warded) { float(t, 'warded', '#c99aff'); if (src && src.kind === 'player') UI.toast('A rune ward protects the Den Lord. Defeat its brood first.', '#c99aff'); return 0; }
  if ((t.kind === 'player' || t.pilot) && (t.rollT > 0 || t.iframes > 0)) { if (t.rollT > 0) float(t, 'dodge', '#cfe8ff'); return 0; }
  if (src && (src.kind === 'ally' || src.kind === 'pet')) amt *= 1 + 0.1 * T('packleader');
  if (src && src.team === 'hero' && G.buffs.howl > 0) amt *= 1.25;
  if (t.team === 'hero' && G.buffs.shield > 0) amt *= 0.6;
  if (src && src.kind === 'player' && G.buffs.might > 0) amt *= 1.25;
  if (t.kind === 'player' && G.buffs.ward > 0) amt *= 0.75;
  if (t.shellT > 0) amt *= 0.5;
  if (t.kind === 'player' && G.buffs.intercept > 0 && valid(G.interceptBy) && !G.interceptBy.downed && !o.noDef) { damage(G.interceptBy, amt * 0.5, src, { noDef: false }); amt *= 0.5; }
  let d = o.noDef ? Math.round(amt) : Math.max(1, Math.round(amt * (0.9 + R() * 0.2) - (t.def || 0) * 0.6));
  if (o.holy && t.undead) d *= 2;
  let crit = false;
  if (o.forceCrit || (o.canCrit && R() < 0.12 + 0.04 * T('precision'))) { d = Math.round(d * 1.75); crit = true; }
  if (t.kind === 'boss' && !t.engaged && src && src.team === 'hero') engageBoss(t);
  // wild beasts are never killed outright before they have been subdued: they give up first
  if (t.team === 'wild' && !t.subdued && t.hp - d <= t.maxHp * 0.3) { t.hp = Math.max(1, Math.round(t.maxHp * 0.25)); subdue(t); float(t, d, '#fff'); return d; }
  t.hp -= d; t.hitT = 0.16;
  if (o.kb && src && t.kind !== 'den' && t.kind !== 'boss') {
    const a = Math.atan2(t.y - src.y, t.x - src.x), k = o.kb * (t.kind === 'player' ? 0.5 : t.elite ? 0.5 : t.ai === 'charger' ? 0.3 : 1);
    t.kbx += Math.cos(a) * k; t.kby += Math.sin(a) * k;
  }
  const col = o.col || (t.team === 'hero' ? '#ff6a5a' : crit ? '#ffd23a' : '#ffffff');
  float(t, crit ? d + '!' : d, col, crit);
  burst(t.x, t.y, t.lvv, crit ? 9 : 5, t.kind === 'den' ? '#cbb89a' : t.art === 'slime' ? t.col : t.team === 'hero' ? '#ff8a7a' : '#ffe0a0', 12);
  if (src) {
    if (t.team === 'wild' && src.team === 'hero') { t.provoked = true; t.target = src; }
    if (t.kind === 'enemy' && (!t.target || R() < 0.3)) t.target = src;
    if (src.kind === 'player') src.lastTarget = t;
    if (src.poisonAtk && R() < 0.5) { t.poisonT = 3.1; t.poisonDmg = Math.max(1, Math.round(src.atk * 0.25)); }
  }
  if (t.kind === 'player') { G.shake = Math.max(G.shake, 5); t.iframes = 0.3; sfx('hurt'); }
  else sfx(crit ? 'crit' : 'hit');
  if (t.hp <= 0) kill(t, src);
  return d;
}
function subdue(t) {
  t.subdued = true; t.subT = 15; t.provoked = false; t.target = null; t.wind = 0;
  UI.toast(`${t.name} is subdued. Press E with a Treat to tame it.`, '#ff9ab0');
  for (const e of G.ents) if (e.target === t) e.target = null;
}
export function heal(t, amt, src) {
  if (!t || t.dead || t.removed) return;
  const before = t.hp; t.hp = Math.min(t.maxHp, t.hp + amt);
  const h = Math.round(t.hp - before); if (h > 0) float(t, '+' + h, '#7ef08a');
  for (let k = 0; k < 6; k++) G.parts.push({ x: t.x + (R() - 0.5) * 20, y: t.y + (R() - 0.5) * 8, z: 6 + R() * 20, vz: 30, lv: t.lvv, col: '#a8ffb4', size: 3, life: 0.7, max: 0.7, glow: true });
}
function kill(t, src) {
  const p = G.player;
  if (t.kind === 'player') {
    t.hp = 0; t.dead = true; G.mode = 'dead';
    UI.openPanel('dead'); sfx('hurt'); return;
  }
  if (t.kind === 'ally' || t.kind === 'pet') { t.hp = 0; t.downed = true; t.downT = T('rally') ? 8 : 20; t.wind = 0; UI.toast(`${t.name} is down! Press E beside them to revive.`, '#ff9a7a'); return; }
  if (t.kind === 'mount') {
    removeEnt(t); G.mountEnt = null; G.party.mountHp[t.mountKey] = mountMaxHp(t.mountKey); G.party.mountCd = 45;
    UI.toast(`Your ${t.name} fled back to the stable. It will answer your whistle again soon.`, '#ffb070'); return;
  }
  t.dead = true; removeEnt(t);
  if (t.kind === 'enemy' || t.kind === 'den' || t.kind === 'boss') { bondXp(t.kind === 'boss' ? 25 : t.kind === 'den' ? 6 : t.elite ? 3 : 1); loyaltyGain(t.kind === 'boss' ? LOYALTY_GAIN.boss : t.kind === 'den' ? LOYALTY_GAIN.den : t.elite ? LOYALTY_GAIN.elite : LOYALTY_GAIN.kill); }
  if (t.kind === 'boss') { bossDefeated(t); return; }
  bountyKill(t); sideKill(t);
  burst(t.x, t.y, t.lvv, 16, t.kind === 'den' ? '#9a8a70' : '#d8d0c0', 40);
  ring(t.x, t.y, t.lvv, 8, t.kind === 'den' ? 70 : 34, 'rgba(255,240,200,.9)');
  if (t.kind === 'den') {
    G.cleared.add(t.denId); G.world.dens[t.denId].hp = 0;
    gainXp(t.xp); dropGold(t.x, t.y, 30 + t.lvl * 14);
    dropItem(t.x, t.y, makeItem(R, t.lvl + 1, null, 1));
    if (R() < 0.6) dropLoot(t.x, t.y, 'potion', 1);
    UI.toast(`${t.name} destroyed!`, '#f2c14e'); sfx('den'); G.shake = 10;
    questEvent('dens', G.cleared.size, true);
    for (const e of G.ents) if (e.den === t.denId) e.den = null;
    saveGame();
    return;
  }
  if (t.kind === 'beast') { gainXp(t.xp); if (R() < 0.5) dropLoot(t.x, t.y, 'treat', 1); return; }
  if (t.kind === 'enemy') {
    gainXp(t.xp);
    const [g0, g1] = t.gold; dropGold(t.x, t.y, Math.round((g0 + R() * (g1 - g0)) * (1 + 0.2 * (t.lvl - 1))));
    if (R() < (t.elite ? 0.75 : 0.07)) dropItem(t.x, t.y, makeItem(R, t.lvl, null, t.elite ? 1 : 0));
    if (R() < 0.06) dropLoot(t.x, t.y, 'potion', 1);
    if (R() < 0.04) dropLoot(t.x, t.y, 'treat', 1);
  }
}
function gainXp(n) {
  const p = G.player; p.xp += n;
  while (p.xp >= xpNeed(p.lv)) {
    p.xp -= xpNeed(p.lv); p.lv++; p.tp++; recalc(p); p.hp = p.maxHp; p.mp = p.maxMp;
    for (const c of companions()) { scaleComp(c); c.hp = c.maxHp; }
    UI.toast(`Level ${p.lv}! You have a skill point to spend (T).`, '#f2c14e'); sfx('level');
    ring(p.x, p.y, p.lvv, 10, 90, '#f2c14e'); ring(p.x, p.y, p.lvv, 10, 60, '#fff3c0');
  }
}
export function meleeArc(src, ang, reach, arc, mult, kb) {
  let hits = 0;
  for (const e of G.ents) {
    if (!hostileTo(src, e)) continue;
    const d = Math.hypot(e.x - src.x, e.y - src.y) - e.r;
    if (d > reach) continue;
    if (arc < TAU - 0.01 && d > 6 && Math.abs(angDiff(ang, Math.atan2(e.y - src.y, e.x - src.x))) > arc / 2) continue;
    damage(e, src.atk * mult, src, { kb, canCrit: src.kind === 'player' });
    hits++;
  }
  if (hits && src.kind === 'player') {
    G.hitstop = 0.05; G.shake = Math.max(G.shake, 3);
    if (T('bloodthirst') && mult <= 1.6) heal(src, Math.round(src.maxHp * 0.015 * T('bloodthirst') * Math.min(3, hits)));
  }
  return hits;
}
export function fire(src, type, ang, mult) {
  const d = PROJ[type];
  G.projs.push({ type, x: src.x + Math.cos(ang) * src.r, y: src.y + Math.sin(ang) * src.r, z: (src.fly ? 18 : 0) + 14 + (src.z || 0) * 0.5, lv: src.lvv || 0, ang, vx: Math.cos(ang) * d.spd, vy: Math.sin(ang) * d.spd, life: d.life, r: d.r, dmg: src.atk * mult, owner: src, aoe: d.aoe, slow: d.slow, hit: new Set() });
  sfx(type === 'fire' ? 'bolt' : 'shoot');
}
function explode(p) {
  p.exploded = true;
  for (const e of G.ents) if (hostileTo(p.owner, e) && Math.hypot(e.x - p.x, e.y - p.y) < p.aoe + e.r) damage(e, p.dmg, p.owner, { kb: 220, canCrit: p.owner.kind === 'player' });
  burst(p.x, p.y, p.lv, 18, '#ffb050', 90, true); ring(p.x, p.y, p.lv, 4, p.aoe, '#ffcf70');
  sfx('boom'); G.shake = Math.max(G.shake, 4);
}
function updateProjs(dt) {
  for (const p of G.projs) {
    p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt;
    if ((p.type === 'fire' || p.type === 'holy') && R() < 0.7) G.parts.push({ x: p.x, y: p.y, z: p.z, lv: p.lv, col: p.type === 'fire' ? '#ff9a3a' : '#fff3c0', size: 3, life: 0.3, max: 0.3, grow: -0.6 });
    for (const e of G.ents) {
      if (!hostileTo(p.owner, e)) continue;
      const rr = e.r + p.r;
      if (Math.abs(e.x - p.x) > rr || Math.abs(e.y - p.y) > rr) continue;
      if (Math.hypot(e.x - p.x, e.y - p.y) < rr) {
        if (p.aoe) { explode(p); p.life = 0; break; }
        damage(e, p.dmg, p.owner, { kb: 90, canCrit: p.owner.kind === 'player', holy: p.type === 'holy' });
        if (p.slow) e.slowT = 2;
        if (p.type === 'acid') { e.poisonT = 3.1; e.poisonDmg = Math.max(1, Math.round(p.dmg * 0.18)); e.dotCol = '#9be15d'; }
        p.life = 0; break;
      }
    }
    if (p.life <= 0 && p.aoe && !p.exploded) explode(p);
  }
  G.projs = G.projs.filter((p) => p.life > 0);
}

// ---------------- FX ----------------
export function float(t, txt, col, big) { G.floats.push({ x: t.x + (R() - 0.5) * 10, y: t.y, z: 34 + (t.fly ? 18 : 0), lv: t.lvv, txt: String(txt), col, big, life: 0.9, max: 0.9 }); }
export function burst(x, y, lv, n, col, spd = 40, glow = false) {
  for (let k = 0; k < n; k++) { const a = R() * TAU, s = spd * (0.3 + R()); G.parts.push({ x, y, z: 10 + R() * 12, vx: Math.cos(a) * s, vy: Math.sin(a) * s * 0.7, vz: 40 + R() * 60, g: 160, lv, col, size: 2 + R() * 2.5, life: 0.4 + R() * 0.3, max: 0.7, glow }); }
}
export function ring(x, y, lv, r0, r1, col) { G.parts.push({ type: 'ring', x, y, lv, r0, r1, col, life: 0.45, max: 0.45 }); }
export function slashFx(e, ang, reach, big) { G.parts.push({ type: 'slash', x: e.x, y: e.y, lv: e.lvv, z: 0, a: ang, arc: big ? 2.6 : 2.0, r: reach * 0.85, col: big ? '#fff3c0' : 'rgba(255,255,255,.9)', big, life: 0.16, max: 0.16 }); }
function updateParts(dt) {
  for (const p of G.parts) {
    p.life -= dt;
    if (p.vx) { p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= 0.92; p.vy *= 0.92; }
    if (p.vz) { p.z += p.vz * dt; p.vz -= (p.g || 0) * dt; if (p.z < 0) { p.z = 0; p.vz = 0; } }
  }
  G.parts = G.parts.filter((p) => p.life > 0);
  for (const f of G.floats) { f.life -= dt; f.z += 28 * dt; }
  G.floats = G.floats.filter((f) => f.life > 0);
}

// ---------------- Loot ----------------
function dropLoot(x, y, type, amt, item) {
  const a = R() * TAU, d = 6 + R() * 14;
  G.loot.push({ x: x + Math.cos(a) * d, y: y + Math.sin(a) * d * 0.7, type, amt, item, t: 0, glow: item ? RAR[item.rar].c : null });
}
function dropGold(x, y, n) { n = Math.max(1, n); const parts = Math.min(4, Math.ceil(n / 8)); for (let k = 0; k < parts; k++) dropLoot(x, y, 'gold', Math.ceil(n / parts)); }
function dropItem(x, y, it) { dropLoot(x, y, 'item', 1, it); }
function collect(l) {
  const p = G.player;
  if (l.type === 'gold') { p.gold += l.amt; sfx('coin'); float(p, '+' + l.amt + 'g', '#f2c14e'); }
  else if (l.type === 'potion') { p.potions += l.amt; UI.toast('Found a Healing Draught'); sfx('coin'); }
  else if (l.type === 'treat') { p.treats += l.amt; UI.toast('Found a Treat'); sfx('coin'); }
  else if (l.type === 'item') {
    if (p.bag.length >= 24) { p.gold += l.item.value; UI.toast(`Bag full: sold ${l.item.name} for ${l.item.value}g`); }
    else { p.bag.push(l.item); UI.toast(`Found ${l.item.name}`, RAR[l.item.rar].c); }
    sfx('open');
  }
  l.done = true;
}
function updateLoot(dt) {
  const p = G.player, pet = G.ents.find((e) => e.kind === 'pet' && !e.downed);
  // v0.10: whoever a player is driving picks loot up too; it all goes into the shared pack
  const pickers = [p];
  if (G.ctrl && G.ctrl !== p && !G.ctrl.removed) pickers.push(G.ctrl);
  if (G.p2 && G.p2.key) { const b = Pilot.bodyOf(G.p2.key); if (b && !b.removed && !b.downed) pickers.push(b); }
  for (const l of G.loot) {
    l.t += dt;
    let who = p, d = Infinity;
    for (const b of pickers) { const db = Math.hypot(b.x - l.x, b.y - l.y); if (db < d) { d = db; who = b; } }
    if (d < 26 && l.t > 0.35) { collect(l); if (who !== p && l.type !== 'gold') float(who, 'picked up', '#cfe8ff'); }
    else if (d < 95 && l.t > 0.35) { const a = Math.atan2(who.y - l.y, who.x - l.x), s = 300 * dt; l.x += Math.cos(a) * s; l.y += Math.sin(a) * s; }
    else if (pet && Math.hypot(pet.x - l.x, pet.y - l.y) < 20 && l.t > 0.35) { collect(l); float(pet, 'fetched!', '#ffe0a0'); }
  }
  G.loot = G.loot.filter((l) => !l.done && l.t < 300);
}

// ---------------- Player ----------------
function updatePlayer(p, dt) {
  if (p.dead) return;
  const m = p.riding ? MOUNTS[p.riding] : null;
  p.st = Math.min(p.maxSt, p.st + (p.gallop ? 0 : 26) * dt);
  p.mp = Math.min(p.maxMp, p.mp + 3.2 * (1 + 0.3 * T('wellspring')) * dt);
  p.iframes -= dt; p.comboT -= dt; p.boltCd -= dt; p.whirlCd -= dt; p.potCd -= dt;
  if (G.ctrl && G.ctrl !== p) { Pilot.heroAI(p, dt); return; }
  if (Input.pressed('swap')) Pilot.cycleP1();
  const mv = Input.move();
  let aim = Input.aimStick();
  if (aim == null && G.mouse.active > 0 && !Input.usingTouch) aim = Math.atan2(G.mouse.wy - p.y, G.mouse.wx - p.x);
  if (p.spin > 0) { p.spin -= dt; p.face += dt * 26; }
  if (p.rollT > 0) {
    p.rollT -= dt; moveActor(p, Math.cos(p.rollA) * 330 * dt, Math.sin(p.rollA) * 330 * dt); p.moving = true;
    if (R() < 0.5) G.parts.push({ x: p.x, y: p.y, z: 2, lv: p.lvv, col: 'rgba(220,210,190,.7)', size: 4, life: 0.3, max: 0.3, grow: 1 });
  } else {
    p.gallop = !!m && Input.down('roll') && p.st > 2 && mv.mag > 0.1;
    if (p.gallop) p.st -= 22 * (1 - 0.25 * T('rider')) * dt;
    const sp = p.spd * (m ? mountSpd(p.riding) * (1 + 0.08 * T('rider')) : 1) * terrainMult(p) * (p.gallop ? 1.45 : 1) * (p.atkT > 0 && !m ? 0.55 : 1) * (p.slowT > 0 ? 0.6 : 1) * (G.buffs.swift > 0 ? 1.2 : 1);
    const W0 = G.world, onIce = !m && W0.haz && W0.haz[tileIndex(p.x, p.y)] === HAZ.ICE;
    if (onIce) { // v0.9: ice keeps your momentum; you steer, you don't stop
      const k = Math.min(1, dt * 1.7), wx = mv.mag > 0.05 ? mv.x * sp * 1.15 * mv.mag : 0, wy = mv.mag > 0.05 ? mv.y * sp * 1.15 * mv.mag : 0;
      p.ivx = (p.ivx || 0) + (wx - (p.ivx || 0)) * k; p.ivy = (p.ivy || 0) + (wy - (p.ivy || 0)) * k;
      if (!moveActor(p, p.ivx * dt, p.ivy * dt)) { p.ivx *= 0.3; p.ivy *= 0.3; }
      p.moving = Math.hypot(p.ivx, p.ivy) > 14;
      if (mv.mag > 0.05) { p.mvFace = Math.atan2(mv.y, mv.x); if (aim == null && !(p.spin > 0)) p.face = p.mvFace; }
    } else if (mv.mag > 0.05) {
      if (p.ivx || p.ivy) { moveActor(p, p.ivx * dt * 0.5, p.ivy * dt * 0.5); p.ivx *= 0.8; p.ivy *= 0.8; if (Math.hypot(p.ivx, p.ivy) < 10) p.ivx = p.ivy = 0; }
      moveActor(p, mv.x * sp * dt * mv.mag, mv.y * sp * dt * mv.mag); p.moving = true; p.mvFace = Math.atan2(mv.y, mv.x);
      if (aim == null && !(p.spin > 0)) p.face = p.mvFace;
      if (p.gallop && R() < 0.6) G.parts.push({ x: p.x - Math.cos(p.mvFace) * 14, y: p.y - Math.sin(p.mvFace) * 10, z: 2, lv: p.lvv, col: 'rgba(200,180,140,.6)', size: 5, life: 0.4, max: 0.4, grow: 1.4 });
    } else if (p.ivx || p.ivy) { moveActor(p, p.ivx * dt, p.ivy * dt); p.ivx *= 0.85; p.ivy *= 0.85; if (Math.hypot(p.ivx, p.ivy) < 10) p.ivx = p.ivy = 0; p.moving = !!p.ivx; }
    else p.moving = false;
    if (aim != null && !(p.spin > 0)) p.face = aim;
    if (!m && Input.pressed('roll') && p.st >= 22) {
      p.st -= 22; p.rollT = p.rollDur = 0.3; p.rollA = mv.mag > 0.1 ? Math.atan2(mv.y, mv.x) : p.face; p.iframes = 0.34; sfx('roll');
    }
  }
  if (p.gallop) {
    for (const e of G.ents) if (hostileTo(p, e) && e.kind !== 'den' && Math.hypot(e.x - p.x, e.y - p.y) < e.r + 22 && !(e.trampleT > G.t)) {
      damage(e, p.atk * 0.8, p, { kb: 300 }); e.trampleT = G.t + 0.6;
    }
  }
  p.cd -= dt;
  // no mouse or right stick: snap attacks toward the nearest foe in reach
  if (aim == null && (Input.pressed('attack') || Input.pressed('bolt'))) {
    let best = null, bd = Input.pressed('bolt') ? 320 : 110;
    for (const e of G.ents) { if (!hostileTo(p, e) || (e.team === 'wild' && !e.provoked)) continue; const d = Math.hypot(e.x - p.x, e.y - p.y) - e.r; if (d < bd && Math.abs(angDiff(p.face, Math.atan2(e.y - p.y, e.x - p.x))) < 2.2) { bd = d; best = e; } }
    if (best) p.face = Math.atan2(best.y - p.y, best.x - p.x);
  }
  if ((Input.pressed('attack') || (S.holdAttack && Input.down('attack'))) && p.cd <= 0 && p.rollT <= 0) {
    p.combo = p.comboT > 0 ? (p.combo % 3) + 1 : 1; p.comboT = 0.8;
    const big = p.combo === 3, reach = (m ? 64 : 50) + (big ? 10 : 0);
    p.atkDur = big ? 0.3 : 0.24; p.atkT = p.atkDur; p.cd = big ? 0.6 : 0.36;
    meleeArc(p, p.face, reach, big ? 2.7 : 2.1, big ? 1.6 : 1, big ? 320 : 150);
    slashFx(p, p.face, reach, big); sfx('swing');
    if (big && T('cleave')) { // shockwave travels forward
      const cx = p.x + Math.cos(p.face) * 70, cy = p.y + Math.sin(p.face) * 70;
      mark(cx, cy, p.lvv, 46, 0.12, p.atk * 1.2, p, { kb: 260, col: 'hero' });
      ring(cx, cy, p.lvv, 10, 50, '#fff3c0');
    }
    if (!m) { p.kbx += Math.cos(p.face) * 90; p.kby += Math.sin(p.face) * 90; }
  }
  if (Input.pressed('bolt') && p.boltCd <= 0) {
    if (p.mp >= 10) {
      p.mp -= 10; p.boltCd = 0.45; p.atkT = p.atkDur = 0.2;
      const bm = 1.35 * (1 + 0.15 * T('kindling'));
      fire(p, 'fire', p.face, bm);
      if (T('fanfire')) { fire(p, 'fire', p.face - 0.28, bm * 0.7); fire(p, 'fire', p.face + 0.28, bm * 0.7); }
    }
    else { UI.toast('Not enough mana'); sfx('deny'); }
  }
  if (Input.pressed('whirl') && p.whirlCd <= 0) {
    if (p.mp >= 20) { p.mp -= 20; p.whirlCd = 4; p.atkT = p.atkDur = 0.36; p.spin = 0.36; meleeArc(p, 0, 78, TAU, 1.5, 380); ring(p.x, p.y, p.lvv, 10, 82, '#fff3c0'); sfx('whirl');
      if (T('inferno')) { ring(p.x, p.y, p.lvv, 20, 90, '#ff9a3a'); for (const e of G.ents) if (hostileTo(p, e) && Math.hypot(e.x - p.x, e.y - p.y) < 90 + e.r) { e.poisonT = 3.1; e.poisonDmg = Math.max(1, Math.round(p.atk * 0.22 * T('inferno'))); e.dotCol = '#ffa14a'; } }
    }
    else { UI.toast('Not enough mana'); sfx('deny'); }
  }
  if (Input.pressed('potion')) usePotion();
  if (Input.pressed('mount')) toggleMount();
  if (Input.pressed('interact') && G.prompt) doInteract(G.prompt);
  if (Input.pressed('cmd1')) setCmd('follow');
  if (Input.pressed('cmd2')) setCmd('engage');
  if (Input.pressed('cmd3')) setCmd('hold');
  if (Input.pressed('cmdCycle')) setCmd({ follow: 'engage', engage: 'hold', hold: 'follow' }[G.cmd]);
}
export function usePotion(who) {
  const p = G.player, t = who || G.player; // draughts are shared; they heal whoever drinks
  if (p.potCd > 0) return;
  if (p.potions <= 0) { UI.toast('No Healing Draughts left. Shops sell them.'); sfx('deny'); return; }
  if (t.hp >= t.maxHp) { UI.toast(`${t === p ? 'Already' : t.name + ' is already'} at full health`); return; }
  p.potions--; p.potCd = 1; heal(t, Math.round(t.maxHp * 0.45)); sfx('heal');
}
export function setCmd(c) {
  G.cmd = c; const p = G.player;
  if (c === 'hold') G.holdAt = { x: p.x, y: p.y }; else G.holdAt = null;
  UI.toast({ follow: 'Party: follow me', engage: 'Party: engage anything nearby', hold: 'Party: hold this position' }[c], '#bfe0ff'); sfx('ui');
}

// ---------------- Mounts ----------------
function footOK(x, y) { return !blockedAt(G.world, x, y, {}); }
export function toggleMount() {
  const p = G.player, P = G.party;
  if (G.ctrl && G.ctrl !== p) { UI.toast('Switch back to yourself (C) to ride'); sfx('deny'); return; }
  if (G.scene === 'dungeon') { UI.toast('Your mount can’t follow you underground'); sfx('deny'); return; }
  if (p.riding) {
    if (!footOK(p.x, p.y)) { UI.toast("You can't get down here"); sfx('deny'); return; }
    const k = p.riding; p.riding = null;
    const m = makeMountEnt(k, p.x, p.y); m.face = p.face; G.ents.push(m); G.mountEnt = m;
    p.x -= Math.cos(p.face + Math.PI / 2) * 16; p.y -= Math.sin(p.face + Math.PI / 2) * 10;
    for (const a of companions()) a.riding = null;
    sfx('mount'); return;
  }
  if (!P.activeMount) { UI.toast('No mount yet. Buy one at a village stable.'); sfx('deny'); return; }
  if (P.mountCd > 0) { UI.toast(`Your mount is still recovering (${Math.ceil(P.mountCd)}s)`); sfx('deny'); return; }
  const m = G.mountEnt;
  if (m && !m.removed && Math.hypot(m.x - p.x, m.y - p.y) < 70) { mountUp(m); return; }
  if (!m || m.removed) {
    const e = makeMountEnt(P.activeMount, p.x, p.y);
    const a = R() * TAU; placeNear(e, p.x + Math.cos(a) * 340, p.y + Math.sin(a) * 340, 0);
    if (Math.hypot(e.x - p.x, e.y - p.y) < 100) placeNear(e, p.x, p.y, 60);
    G.ents.push(e); G.mountEnt = e;
  }
  G.mountEnt.called = true; UI.toast(`You whistle for your ${MOUNTS[P.activeMount].name}`); sfx('whistle');
}
function mountUp(m) {
  const p = G.player;
  p.riding = m.mountKey; G.party.mountHp[m.mountKey] = m.hp; removeEnt(m); G.mountEnt = null;
  p.x = m.x; p.y = m.y; p.rollT = 0;
  sfx('mount'); ring(p.x, p.y, p.lvv, 6, 40, '#fff3c0');
}
function updateMountEnt(e, dt) {
  const p = G.player, d = Math.hypot(p.x - e.x, p.y - e.y);
  if (e.called && !p.riding) {
    e.face = Math.atan2(p.y - e.y, p.x - e.x);
    if (d < 34) { mountUp(e); return; }
    step(e, e.face, e.spd * 1.1, dt);
    if (d > 900) placeNear(e, p.x, p.y, 200);
  } else {
    e.wT = (e.wT || 0) - dt;
    if (e.wT <= 0) { e.wT = 2 + R() * 4; e.goal = R() < 0.5 ? null : { x: e.x + (R() - 0.5) * 80, y: e.y + (R() - 0.5) * 80 }; }
    if (e.goal) { if (moveTo(e, e.goal.x, e.goal.y, 40, dt)) e.goal = null; } else e.moving = false;
  }
}

// ---------------- AI ----------------
function pickFoeTarget(e) {
  if (e.tauntT > 0 && valid(e.tauntBy)) return e.tauntBy;
  if (valid(e.target) && hostileTo(e, e.target) && Math.hypot(e.target.x - e.x, e.target.y - e.y) < e.aggro * 1.9) return e.target;
  let best = null, bd = e.aggro;
  for (const h of G.ents) {
    if (!hostileTo(e, h) || h.kind === 'mount' && !h.called && R() < 0.7) continue;
    const d = Math.hypot(h.x - e.x, h.y - e.y);
    if (d < bd) { bd = d; best = h; }
  }
  return best;
}
// shared fighting brain for foes, provoked beasts and companions
export function fight(e, t, dt, sp) {
  const dx = t.x - e.x, dy = t.y - e.y, d = Math.hypot(dx, dy), a = Math.atan2(dy, dx);
  const hero = e.team === 'hero';
  e.face = a;
  if (e.dash > 0) return;
  if (e.wind > 0) {
    e.wind -= dt; e.moving = false;
    if (e.wind <= 0) strike(e, t);
    return;
  }
  const reach = e.range + t.r * 0.6;
  if (e.ai === 'ranged') {
    if (d > e.range * 0.9) step(e, a, sp, dt);
    else if (d < e.range * 0.42) step(e, a + Math.PI + e.strafe * 0.3, sp * 0.85, dt);
    else step(e, a + (Math.PI / 2) * (e.strafe || 1), sp * 0.3, dt);
    if (R() < dt * 0.3) e.strafe = -(e.strafe || 1);
    if (e.cd <= 0 && d < e.range * 1.05) { e.windMax = e.wind = hero ? 0.12 : 0.42; e.cd = e.cdBase * (hero ? 1 : 0.8 + R() * 0.4); }
  } else if (e.ai === 'charger') {
    if (e.cd <= 0 && d < 280 && d > 70) { e.windKind = 'charge'; e.windMax = e.wind = 0.7; e.cd = e.cdBase + 1.5; }
    else if (d > reach) step(e, a, sp, dt);
    else { e.moving = false; if (e.cd2 <= 0) { e.windKind = 'slam'; e.windMax = e.wind = 0.55; e.cd2 = 1.8; } }
  } else {
    let goal = a;
    if (e.flank && G.player) { // circle round to the far side of the target
      const pa = Math.atan2(t.y - G.player.y, t.x - G.player.x), fx = t.x + Math.cos(pa) * (reach * 0.8), fy = t.y + Math.sin(pa) * (reach * 0.8);
      if (Math.hypot(fx - e.x, fy - e.y) > 12 && d > reach * 0.7) goal = Math.atan2(fy - e.y, fx - e.x);
    }
    if (d > reach - 4) step(e, goal, sp, dt); else e.moving = false;
    if (d < reach + 8 && e.cd <= 0) { e.windKind = null; e.windMax = e.wind = hero ? 0.1 : 0.38; e.cd = e.cdBase * (hero ? 1 : 0.85 + R() * 0.3); }
  }
}
function strike(e, t) {
  if (e.ai === 'ranged') {
    const lead = Math.min(0.35, Math.hypot(t.x - e.x, t.y - e.y) / 450);
    const tx = t.x + (t.vx || 0) * lead, ty = t.y + (t.vy || 0) * lead;
    e.atkT = e.atkDur = 0.25; fire(e, e.proj || 'arrow', Math.atan2(ty - e.y, tx - e.x), 1);
  } else if (e.windKind === 'charge') { e.dash = 0.55; e.dashA = e.face; e.dashHit = new Set(); e.windKind = null; }
  else if (e.windKind === 'slam') { meleeArc(e, 0, e.range + 28, TAU, 1.3, 300); ring(e.x, e.y, e.lvv, 10, e.range + 30, '#c9b89a'); G.shake = Math.max(G.shake, 6); e.windKind = null; }
  else { e.atkT = e.atkDur = 0.22; meleeArc(e, e.face, e.range + e.r * 0.5 + 6, 1.8, 1, e.team === 'hero' ? 160 : 140); if (e.team === 'hero' && e.kind === 'ally') slashFx(e, e.face, e.range + 10, false); }
}
function updateDash(e, dt) {
  e.dash -= dt; e.moving = true;
  step(e, e.dashA, 360, dt);
  for (const h of G.ents) if (hostileTo(e, h) && !e.dashHit.has(h.id) && Math.hypot(h.x - e.x, h.y - e.y) < h.r + e.r + 6) { e.dashHit.add(h.id); damage(h, e.atk * 1.3, e, { kb: 380 }); }
  if (R() < 0.7) G.parts.push({ x: e.x, y: e.y, z: 2, lv: e.lvv, col: 'rgba(180,170,150,.7)', size: 6, life: 0.4, max: 0.4, grow: 1 });
}
function wander(e, dt, radius = 110, spMul = 0.35) {
  e.wT = (e.wT || 0) - dt;
  if (e.wT <= 0) { e.wT = 1.5 + R() * 3.5; e.goal = R() < 0.4 ? null : { x: e.hx + (R() - 0.5) * radius * 2, y: e.hy + (R() - 0.5) * radius * 2 }; }
  if (e.goal) { if (moveTo(e, e.goal.x, e.goal.y, e.spd * spMul, dt, 8)) e.goal = null; } else e.moving = false;
}
function updateEnemy(e, dt) {
  const p = G.player;
  if (e.stunT > 0) { e.moving = false; e.wind = 0; return; }
  if (e.dash > 0) { updateDash(e, dt); return; }
  if (Math.hypot(p.x - e.x, p.y - e.y) > 1150 && !e.target) { e.moving = false; return; }
  if (e.leash) {
    moveTo(e, e.hx, e.hy, e.spd * 1.2, dt, 30); e.hp = Math.min(e.maxHp, e.hp + e.maxHp * 0.25 * dt);
    if (Math.hypot(e.x - e.hx, e.y - e.hy) < 40) e.leash = false; return;
  }
  e.think -= dt;
  if (e.think <= 0) { e.think = 0.3; e.target = pickFoeTarget(e); }
  const t = e.target;
  if (valid(t) && G.mode === 'play') {
    if (Math.hypot(e.x - e.hx, e.y - e.hy) > 820) { e.leash = true; e.target = null; e.wind = 0; return; }
    fight(e, t, dt, e.spd * (e.slowT > 0 ? 0.55 : 1));
  } else { e.wind = 0; wander(e, dt); }
}
function updateDen(e, dt) {
  const p = G.player;
  if (Math.hypot(p.x - e.x, p.y - e.y) > 760) return;
  e.spawnT -= dt;
  if (e.spawnT > 0) return;
  e.spawnT = 6 + R() * 3;
  const alive = G.ents.filter((x) => x.den === e.denId && !x.removed).length;
  if (alive >= 3 + Math.floor(e.lvl / 4)) return;
  const key = pick(R, DEN_TYPES[e.denType].spawn);
  const m = makeEnemy(key, e.x, e.y + 26, e.lvl, { den: e.denId, elite: R() < 0.08 });
  placeNear(m, e.x, e.y + 20, 24); m.hx = e.x; m.hy = e.y + 30; m.target = p;
  G.ents.push(m); burst(m.x, m.y, m.lvv, 8, '#6a5a48', 50);
}
function updateBeast(e, dt) {
  const p = G.player;
  if (e.stunT > 0) { e.moving = false; e.wind = 0; return; }
  if (e.subdued) {
    e.subT -= dt; e.moving = false; e.wind = 0; e.animT += dt * 2;
    if (e.subT <= 0) { e.subdued = false; e.flee = 5; UI.toast(`The ${e.name.toLowerCase()} slipped away`); }
    return;
  }
  if (e.flee > 0) {
    e.flee -= dt; step(e, Math.atan2(e.y - p.y, e.x - p.x), e.spd, dt);
    if (e.flee <= 0) removeEnt(e); return;
  }
  if (e.provoked && valid(e.target) && Math.hypot(e.target.x - e.x, e.target.y - e.y) < 500) fight(e, e.target, dt, e.spd * (e.slowT > 0 ? 0.55 : 1));
  else { e.provoked = false; e.wind = 0; wander(e, dt, 140, 0.4); }
}
function slotPos(e) {
  const p = G.player, base = G.cmd === 'hold' && G.holdAt ? G.holdAt : p, f = G.cmd === 'hold' ? Math.PI / 2 : p.mvFace;
  const rid = !!p.riding;
  if (e.kind === 'pet') { const a = f + 2.1, d = rid ? 46 : 34; return { x: base.x + Math.cos(a) * d, y: base.y + Math.sin(a) * d }; }
  const a = f + Math.PI + (e.slot ? 0.65 : -0.65), d = rid ? 62 : 44;
  return { x: base.x + Math.cos(a) * d, y: base.y + Math.sin(a) * d };
}
function updateCompanion(c, dt) {
  const p = G.player;
  if (c.pilot && !c.downed) { Pilot.drive(c, dt); return; }
  if (c.downed) {
    c.downT -= dt; c.moving = false;
    if (c.downT <= 0) { c.downed = false; c.hp = Math.round(c.maxHp * (T('rally') ? 0.6 : 0.4)); float(c, 'back up!', '#7ef08a'); }
    return;
  }
  c.healCd -= dt; c.tauntCd -= dt; if (c.shellT > 0) c.shellT -= dt;
  if (c.kind === 'ally') { c.alertT = (c.alertT || 0) - dt; if (c.alertT <= 0) { c.alertT = 0.5; c.alert = npcAlert('ally:' + c.key); } }
  if (c.dash > 0) { updateDash(c, dt); return; }
  const stance = c.kind === 'ally' ? G.party.stance[c.key] || 'balanced' : 'balanced';
  c.riding = c.kind === 'ally' && p.riding && !c.swimmingBlocked ? p.riding : null;
  const mountMul = p.riding ? mountSpd(p.riding) * 1.08 : 1;
  const sp = c.spd * mountMul * terrainMult(c) * (c.slowT > 0 ? 0.6 : 1);
  const dP = Math.hypot(p.x - c.x, p.y - c.y);
  if (dP > 640 && G.cmd !== 'hold') { placeNear(c, p.x, p.y, 70); burst(c.x, c.y, c.lvv, 6, '#cfe8ff', 30); return; }
  companionPassives(c, stance);
  // step out of danger zones about to go off
  for (const m of G.marks) if (m.team === 'foe' && m.t < 0.7 && Math.hypot(c.x - m.x, c.y - m.y) < m.r + c.r) { step(c, Math.atan2(c.y - m.y, c.x - m.x), sp * 1.2, dt); return; }
  companionSkill(c, dt); companionSkill2(c, dt);
  // target choice (v0.6: stances change how far and at what a companion fights)
  c.think -= dt;
  if (c.think <= 0) {
    c.think = 0.25;
    const anchor = G.cmd === 'hold' && G.holdAt ? G.holdAt : p;
    const radius = stance === 'guard' ? 170 : stance === 'focus' ? 560 : G.cmd === 'engage' ? 430 : G.cmd === 'hold' ? 240 : 270;
    let best = null, bd = 1e9;
    if (valid(p.lastTarget) && hostileTo(c, p.lastTarget) && Math.hypot(p.lastTarget.x - anchor.x, p.lastTarget.y - anchor.y) < radius + (stance === 'guard' ? 0 : 80)) best = p.lastTarget;
    else for (const f of G.ents) {
      if (!hostileTo(c, f)) continue;
      if (f.kind === 'den' && G.cmd !== 'engage') continue;
      const da = Math.hypot(f.x - anchor.x, f.y - anchor.y); if (da > radius) continue;
      if (stance === 'guard' && !(f.target && f.target.team === 'hero') && da > 110) continue;
      if (G.cmd === 'follow' && f.kind === 'enemy' && !(f.target && f.target.team === 'hero') && da > 150) continue;
      const d = Math.hypot(f.x - c.x, f.y - c.y); if (d < bd) { bd = d; best = f; }
    }
    c.target = best;
  }
  if (stance === 'guard' && valid(c.target) && Math.hypot(c.target.x - p.x, c.target.y - p.y) > 240) c.target = null;
  if (valid(c.target) && hostileTo(c, c.target)) { fight(c, c.target, dt, sp); return; }
  c.wind = 0;
  // pet fetches loot
  if (c.kind === 'pet') {
    let l = null, ld = 220;
    for (const it of G.loot) { const d = Math.hypot(it.x - c.x, it.y - c.y); if (d < ld && it.t > 0.4) { ld = d; l = it; } }
    if (l) { moveTo(c, l.x, l.y, sp * 1.2, dt, 4); return; }
  }
  const s = slotPos(c), ds = Math.hypot(s.x - c.x, s.y - c.y);
  if (ds > 14) followTo(c, s.x, s.y, ds > 140 ? sp * 1.45 : ds > 40 ? sp : sp * 0.6, dt, 10);
  else { c.moving = false; c.path = null; if (!p.moving) c.face = p.face; }
}
// v0.9: steer straight at the goal; if that stops getting closer, find a way round with A* and walk it
export function followTo(e, x, y, sp, dt, stop) {
  if (e.path && e.path.length) {
    const end = e.path[e.path.length - 1];
    if (Math.hypot(end.x - x, end.y - y) > 3 * TILE || G.t > e.pathUntil) e.path = null; // the goal moved on, or the path is old
    else {
      const wp = e.path[0];
      if (moveTo(e, wp.x, wp.y, sp, dt, 8)) e.path.shift();
      if (!e.path.length) e.path = null;
      return;
    }
  }
  moveTo(e, x, y, sp, dt, stop);
  // every 0.7 s: if the goal held still but we got no closer, steering is stuck behind something
  e.chkT = (e.chkT || 0) - dt;
  if (e.chkT > 0) return;
  e.chkT = 0.7; e.noPath = e.noPath || 0;
  const now = Math.hypot(x - e.x, y - e.y), goalMoved = e.chkGX == null ? 0 : Math.hypot(x - e.chkGX, y - e.chkGY);
  if (now > 60 && e.chkD != null && e.chkD - now < 12 && goalMoved < 40 && G.t > (e.pathRetry || 0)) {
    e.pathRetry = G.t + 1.2;
    const t0 = performance.now(), path = findPath(G.world, e.x, e.y, x, y, caps(e), G.world.isDungeon ? 2500 : 1200);
    G.pathMs = (G.pathMs || 0) + performance.now() - t0; G.pathMax = Math.max(G.pathMax || 0, performance.now() - t0);
    if (path) { e.path = path; e.pathUntil = G.t + 6; e.noPath = 0; G.pathCount = (G.pathCount || 0) + 1; }
    else if (++e.noPath >= 3) { e.noPath = 0; placeNear(e, x, y, 30); burst(e.x, e.y, e.lvv, 6, '#cfe8ff', 30); } // truly cut off (shut in a vault): rejoin
  }
  e.chkD = now; e.chkGX = x; e.chkGY = y;
}
function updateVillager(e, dt) {
  const p = G.player, d = Math.hypot(p.x - e.x, p.y - e.y);
  if (e.elder || e.npc) {
    e.showName = d < 150;
    e.alertT = (e.alertT || 0) - dt;
    if (e.alertT <= 0) { e.alertT = 0.4; e.alert = npcAlert(e.elder ? 'maren' : e.npc); }
  }
  if (e.elder) { e.moving = false; e.face = Math.atan2(p.y - e.y, p.x - e.x); return; }
  if (e.npc) { if (d < 90) { e.moving = false; e.face = Math.atan2(p.y - e.y, p.x - e.x); } else wander(e, dt, 26, 0.3); return; }
  wander(e, dt, 150, 0.35);
}

// ---------------- World population ----------------
function spawnSpot(x, y, fly) {
  const W = G.world, i = tileIndex(x, y); if (i < 0) return false;
  if (W.zone[i] || W.villages.some((v) => Math.hypot(v.x - x, v.y - y) < 20 * TILE)) return false;
  return fly || !blockedAt(W, x, y, {});
}
function spawner(dt) {
  G.spawnT -= dt; if (G.spawnT > 0) return; G.spawnT = 1.2;
  const p = G.player, W = G.world, night = isNight();
  let foes = 0, beasts = 0;
  for (const e of G.ents) {
    const d = Math.hypot(e.x - p.x, e.y - p.y);
    if (e.kind === 'enemy') { if (d > 1500) removeEnt(e); else if (e.den == null && !e.markId && !e.sideId) foes++; }
    if (e.kind === 'beast') { if (d > 1500 && !e.subdued) removeEnt(e); else beasts++; }
    if (e.kind === 'den' && d > 1700) { G.world.dens[e.denId].hp = e.hp; removeEnt(e); }
    if (e.kind === 'villager' && d > 1300) removeEnt(e);
    if (e.bossAdd && d > 1500) removeEnt(e);
  }
  const inVillage = W.villages.some((v) => Math.hypot(v.x - p.x, v.y - p.y) < 14 * TILE);
  if (foes < (night ? 11 : 8) && !inVillage) {
    for (let k = 0; k < 6; k++) {
      const a = R() * TAU, d = 640 + R() * 320, x = p.x + Math.cos(a) * d, y = p.y + Math.sin(a) * d;
      const i = tileIndex(x, y); if (i < 0) continue;
      const list = SPAWN[W.biome[i]]; if (!list) continue;
      let key = night && R() < 0.35 ? 'skeleton' : pick(R, list);
      if (!spawnSpot(x, y, ENEMIES[key].fly)) continue;
      const lvl = levelFor(x, y) + (night ? 1 : 0), n = key === 'wolf' ? 2 + (R() < 0.5 ? 1 : 0) : R() < 0.3 ? 2 : 1;
      for (let j = 0; j < n; j++) { const e = makeEnemy(key, x, y, lvl, { elite: lvl >= 2 && R() < 0.06 }); placeNear(e, x, y, 10); e.hx = e.x; e.hy = e.y; G.ents.push(e); }
      break;
    }
  }
  if (beasts < 3 && R() < 0.35) {
    const a = R() * TAU, d = 560 + R() * 300, x = p.x + Math.cos(a) * d, y = p.y + Math.sin(a) * d, i = tileIndex(x, y);
    if (i >= 0) {
      const b = W.biome[i], opts = Object.keys(BEASTS).filter((k) => BEASTS[k].biomes.includes(b));
      if (opts.length) { const key = pick(R, opts); if (spawnSpot(x, y, BEASTS[key].fly)) { const e = makeBeast(key, x, y, levelFor(x, y)); e.lvv = levelAtXY(x, y); G.ents.push(e); } }
    }
  }
  // dens near the player come alive
  for (const den of W.dens) {
    if (G.cleared.has(den.id)) continue;
    const d = Math.hypot(den.x - p.x, den.y - p.y);
    if (d < 1200 && !G.ents.some((e) => e.kind === 'den' && e.denId === den.id && !e.removed)) G.ents.push(makeDen(den));
  }
  // wardens wake when you come near
  for (const w of W.wardens || []) {
    if (G.wardensDown.has(w.id)) continue;
    const d = Math.hypot(w.x - p.x, w.y - p.y), ent = G.ents.find((e) => e.kind === 'boss' && e.wid === w.id && !e.removed);
    if (!ent && d < 1300) G.ents.push(makeBoss(w));
    else if (ent && d > 1900) { removeEnt(ent); if (G.boss === ent) G.boss = null; }
  }
  // marked bounty targets
  for (const bt of G.bounties) {
    if (bt.type !== 'mark' || bt.done) continue;
    const d = Math.hypot(bt.x - p.x, bt.y - p.y);
    if (d < 1100 && !G.ents.some((e) => e.markId === bt.id && !e.removed)) {
      const e = makeEnemy(bt.key, bt.x, bt.y, bt.lvl, { elite: true }); e.name = bt.name; e.markId = bt.id; placeNear(e, bt.x, bt.y, 0); e.hx = e.x; e.hy = e.y; G.ents.push(e);
      for (let k = 0; k < 2; k++) { const f = makeEnemy(bt.key, bt.x, bt.y, Math.max(1, bt.lvl - 1)); placeNear(f, bt.x, bt.y, 30); f.hx = f.x; f.hy = f.y; G.ents.push(f); }
    }
  }
  sideSpawns(p);
  // the elder keeps her spot by the well
  const v0 = W.villages[0];
  if (Math.hypot(v0.x - p.x, v0.y - p.y) < 1000 && !G.ents.some((e) => e.elder && !e.removed)) {
    const e = actor({ kind: 'villager', team: 'npc', elder: true, vid: 0, art: 'elder', name: ELDER.name, x: v0.x + 1.6 * TILE, y: v0.y + 1.1 * TILE, spd: 0, r: 10, hp: 1, maxHp: 1 });
    e.lvv = levelAtXY(e.x, e.y); G.ents.push(e);
  }
  // villagers
  for (const v of W.villages) {
    if (Math.hypot(v.x - p.x, v.y - p.y) > 1000) continue;
    for (const n of NPCS) {
      if (n.vid !== v.id || G.ents.some((e) => e.npc === n.id && !e.removed)) continue;
      const e = actor({ kind: 'villager', team: 'npc', npc: n.id, vid: v.id, art: 'npc_' + n.id, name: n.name, role: n.role, x: v.x + n.at[0] * TILE, y: v.y + n.at[1] * TILE, spd: 50, r: 10, hp: 1, maxHp: 1 });
      placeNear(e, e.x, e.y, 0); e.hx = e.x; e.hy = e.y; e.face = Math.PI / 2; G.ents.push(e);
    }
    if (G.ents.some((e) => e.kind === 'villager' && e.vid === v.id && !e.npc && !e.elder && !e.removed)) continue;
    for (let k = 0; k < 4; k++) {
      const e = actor({ kind: 'villager', team: 'npc', vid: v.id, art: 'villager' + ((k + v.id) % 4), name: 'Villager', x: v.x + (R() - 0.5) * 120, y: v.y + 40 + R() * 60, spd: 60, r: 10, hp: 1, maxHp: 1 });
      e.hx = v.x; e.hy = v.y + 50; placeNear(e, e.x, e.y, 0); G.ents.push(e);
    }
  }
}

// ---------------- Discovery & quests ----------------
function discovery(dt) {
  G.discT -= dt; if (G.discT > 0) return; G.discT = 0.25;
  const p = G.player, W = G.world, tx = Math.floor(p.x / TILE), ty = Math.floor(p.y / TILE), rad = p.riding ? 15 : 13;
  for (let y = ty - rad; y <= ty + rad; y++) for (let x = tx - rad; x <= tx + rad; x++) {
    if (x < 0 || y < 0 || x >= WW || y >= WH) continue;
    if ((x - tx) ** 2 + (y - ty) ** 2 <= rad * rad) G.fog[y * WW + x] = 1;
  }
  UI.markFog();
  for (const v of W.villages) if (!G.villages.has(v.id) && Math.hypot(v.x - p.x, v.y - p.y) < 15 * TILE) {
    G.villages.add(v.id); UI.toast(`Discovered ${v.name}`, '#f2c14e'); sfx('open'); questEvent('villages', G.villages.size, true);
  }
  for (const d of W.dens) if (!G.seenDens.has(d.id) && Math.hypot(d.x - p.x, d.y - p.y) < 15 * TILE) G.seenDens.add(d.id);
  for (const s of W.shrines) if (!G.seenShrines.has(s.id) && Math.hypot(s.x - p.x, s.y - p.y) < 15 * TILE) G.seenShrines.add(s.id);
}
export function questGoal(q) { return q.id === 'villages' ? G.world.villages.length : q.goal || 1; }
export function questEvent(id, n = 1, absolute = false) {
  const q = QUESTS.find((x) => x.id === id), s = G.quests[id]; if (!q || !s || s.done) return;
  s.n = absolute ? n : s.n + n;
  if (s.n >= questGoal(q)) {
    s.done = true; G.player.gold += q.reward.gold; gainXp(q.reward.xp);
    UI.toast(`Quest complete: ${q.name} (+${q.reward.gold}g, +${q.reward.xp} XP)`, '#f2c14e'); sfx('level');
  }
}

// ---------------- Interaction ----------------
export function findInteract() {
  const p = G.ctrl && !G.ctrl.removed ? G.ctrl : G.player, me = G.player, W = G.world; let best = null, bd = 1e9;
  const consider = (d, o) => { if (d < bd) { bd = d; best = o; } };
  for (const v of W.villages) {
    if (Math.hypot(v.x - p.x, v.y - p.y) > 400) continue;
    for (const b of v.bld) {
      const d = Math.hypot(p.x - b.x, p.y - (b.y + 10));
      if (b.door && d < 48) consider(d, { type: b.type, v, label: { inn: `Enter the ${v.name} Inn`, stable: `Visit the ${v.name} Stable`, shop: `Browse the ${v.name} Market`, board: 'Read the bounty board' }[b.type] });
      if (b.type === 'well' && Math.hypot(p.x - b.x, p.y - b.y) < 48) consider(Math.hypot(p.x - b.x, p.y - b.y), { type: 'well', label: 'Drink from the well' });
    }
  }
  if (G.scene === 'world') for (const dn of W.dens) {
    if (!G.cleared.has(dn.id)) continue;
    const d = Math.hypot(dn.x - p.x, dn.y - p.y); if (d < 56) consider(d, { type: 'descend', den: dn, label: G.delved.has(dn.id) ? `Return to the ${DUNGEON_NAMES[dn.type]}` : `Descend into the ${DUNGEON_NAMES[dn.type]}` });
  }
  for (const ex of W.exits || []) { const d = Math.hypot(ex.x - p.x, ex.y - p.y); if (d < 50) consider(d - 5, { type: 'ascend', kind: ex.kind, label: ex.kind === 'down' ? 'Descend to the lower floor' : ex.kind === 'rise' ? 'Climb back up the stairs' : 'Climb back to the surface' }); }
  for (const lv of W.levers || []) { const d = Math.hypot(lv.x - p.x, lv.y + 10 - p.y); if (d < 50 && !lv.pulled) consider(d - 4, { type: 'lever', lv, label: 'Pull the lever' }); }
  for (const rs of W.rests || []) { const d = Math.hypot(rs.x - p.x, rs.y - p.y); if (d < 54) consider(d, { type: 'rest', s: rs, label: 'Rest at the Deep Shrine' }); }
  for (const n of W.nodes || []) { if (Math.abs(n.x - p.x) > 60 || Math.abs(n.y - p.y) > 60 || !nodeReady(n)) continue; const d = Math.hypot(n.x - p.x, n.y - p.y); if (d < 42) consider(d, { type: 'gather', n, label: `Gather ${MATS[n.kind].name}` }); }
  for (const c of W.chests) if (!G.opened.has(c.id)) { const d = Math.hypot(c.x - p.x, c.y - p.y); if (d < 46) consider(d, { type: 'chest', c, label: 'Open the chest' }); }
  for (const s of W.shrines) { const d = Math.hypot(s.x - p.x, s.y - p.y); if (d < 54) consider(d, { type: 'shrine', s, label: G.shrines.has(s.id) ? `Rest at the ${s.name}` : `Awaken the ${s.name}` }); }
  for (const e of G.ents) {
    if (e.removed) continue;
    const d = Math.hypot(e.x - p.x, e.y - p.y);
    if (e.downed && d < 46) consider(d - 10, { type: 'revive', e, label: `Revive ${e.name}` });
    else if (e.kind === 'ally' && e !== p && e.alert && d < 50) consider(d - 6, { type: 'talk', e, label: `Talk to ${e.name}` });
    else if (e.kind === 'beast' && e.subdued && d < 60) consider(d - 10, { type: 'tame', e, label: me.treats > 0 ? `Tame the ${BEASTS[e.key].name} (Treat ×${me.treats})` : 'You need a Treat to tame it' });
    else if (e.kind === 'mount' && !me.riding && p === me && d < 56) consider(d, { type: 'mount', e, label: `Ride your ${e.name}` });
    else if (e.kind === 'villager' && d < (e.elder || e.npc ? 52 : 40)) consider(d + (e.elder || e.npc ? -14 : 8), { type: 'talk', e, label: e.elder || e.npc ? `Talk to ${e.name}` : 'Talk' });
  }
  return best;
}
export function doInteract(it) {
  const p = G.player;
  switch (it.type) {
    case 'inn': case 'stable': case 'shop': case 'board': UI.openPanel(it.type, it.v); sfx('ui'); break;
    case 'gather': gather(it.n); break;
    case 'descend': enterDungeon(it.den); break;
    case 'ascend': if (it.kind === 'down' || it.kind === 'rise') changeFloor(it.kind); else exitDungeon(false); break;
    case 'lever': pullLever(it.lv); break;
    case 'rest': restAtDeepShrine(it.s); break;
    case 'well': heal(p, Math.round(p.maxHp * 0.25)); for (const c of companions()) heal(c, Math.round(c.maxHp * 0.25)); sfx('heal'); break;
    case 'chest': openChest(it.c); break;
    case 'shrine': {
      const s = it.s, first = !G.shrines.has(s.id);
      G.shrines.add(s.id); G.respawn = { x: s.x, y: s.y + 40, name: s.name };
      p.hp = p.maxHp; p.mp = p.maxMp; for (const c of companions()) { c.downed = false; c.hp = c.maxHp; }
      ring(s.x, s.y, levelAtXY(s.x, s.y), 10, 120, '#7fe8ff'); sfx('open');
      UI.toast(first ? `${s.name} awakened. You can travel here from the map.` : `Rested at the ${s.name}`, '#7fe8ff'); saveGame();
      break;
    }
    case 'revive': it.e.downed = false; it.e.hp = Math.round(it.e.maxHp * 0.5); float(it.e, 'revived', '#7ef08a'); sfx('heal'); break;
    case 'tame': tame(it.e); break;
    case 'mount': mountUp(it.e); break;
    case 'talk':
      it.e.face = Math.atan2(p.y - it.e.y, p.x - it.e.x);
      if (it.e.elder) { if (!talkNpc('maren')) talkElder(); break; }
      if (it.e.npc) { talkNpc(it.e.npc); break; }
      if (it.e.kind === 'ally') { talkNpc('ally:' + it.e.key); break; }
      UI.toast(`“${R() < 0.4 ? fillText(pick(R, RUMOURS)) : pick(R, TIPS)}”`, '#e8dcc0'); break;
  }
}
function tame(e) {
  const p = G.player;
  if (p.treats <= 0) { UI.toast('You need a Treat. Markets and stables sell them.'); sfx('deny'); return; }
  p.treats--;
  const used = new Set(G.party.pets.map((x) => x.name));
  const name = PET_NAMES.find((n) => !used.has(n) && R() < 0.5) || PET_NAMES.find((n) => !used.has(n)) || 'Buddy';
  G.party.pets.push({ key: e.key, name });
  if (G.party.activePet < 0) G.party.activePet = G.party.pets.length - 1;
  removeEnt(e); ring(e.x, e.y, e.lvv, 6, 60, '#ff9ab0'); burst(e.x, e.y, e.lvv, 14, '#ffb0c4', 50);
  UI.toast(`${name} the ${BEASTS[e.key].name} joined you!${G.party.activePet === G.party.pets.length - 1 ? '' : ' Swap pets from the Party menu (P).'}`, '#ff9ab0'); sfx('tame');
  questEvent('pet');
  G.ents = G.ents.filter((x) => !x.removed); syncParty(); saveGame();
}
function openChest(c) {
  G.opened.add(c.id); sfx('open');
  const lvl = c.lvl ?? levelFor(c.x, c.y) + (c.cat === 'wild' ? 0 : 2);
  dropGold(c.x, c.y + 10, c.cat === 'wild' ? 20 + lvl * 8 : 120 + lvl * 20);
  dropItem(c.x, c.y + 10, makeItem(R, lvl, null, c.minRar ?? (c.cat === 'wild' ? 0 : 2)));
  if (c.cat === 'vault') { dropLoot(c.x, c.y + 10, 'potion', 2); dropGold(c.x + 12, c.y + 6, 60 + lvl * 15); }
  if (c.cat === 'secret') { dropLoot(c.x, c.y + 10, 'treat', 1); dropGold(c.x - 12, c.y + 6, 80 + lvl * 20); G.stats.secretChests = (G.stats.secretChests || 0) + 1; }
  if (R() < 0.5) dropLoot(c.x, c.y + 10, 'potion', 1);
  if (R() < 0.4) dropLoot(c.x, c.y + 10, 'treat', 1);
  ring(c.x, c.y, levelAtXY(c.x, c.y), 4, 40, c.cat === 'secret' ? '#c792ff' : '#f2d45a');
  if (c.cat === 'peak') questEvent('peak'); if (c.cat === 'island') questEvent('island');
  saveGame();
}

// ---------------- Panel actions (called from UI) ----------------
export function buyMount(key) {
  const p = G.player, m = MOUNTS[key];
  if (G.party.mounts.includes(key) || m.earned) return;
  if (p.gold < m.price) { UI.toast('Not enough gold'); sfx('deny'); return; }
  p.gold -= m.price; G.party.mounts.push(key); G.party.mountHp[key] = mountMaxHp(key);
  if (!G.party.activeMount) G.party.activeMount = key;
  UI.toast(`You bought a ${m.name}! Press R to ride.`, '#f2c14e'); sfx('coin');
  if (key === 'horse') questEvent('horse');
  saveGame();
}
export function setActiveMount(key) { G.party.activeMount = key; syncParty(); sfx('ui'); }
export function recruit(key) {
  const p = G.player, a = ALLIES[key];
  if (G.party.allies.includes(key)) return;
  if (p.gold < a.price) { UI.toast('Not enough gold'); sfx('deny'); return; }
  p.gold -= a.price; G.party.allies.push(key);
  if (G.party.active.length < 2) G.party.active.push(key);
  syncParty(); UI.toast(`${a.name} the ${a.cls} joins your party!`, '#9fc4ff'); sfx('level');
  questEvent('ally'); saveGame();
}
export function toggleAlly(key) {
  const A = G.party.active;
  if (A.includes(key)) A.splice(A.indexOf(key), 1);
  else { if (A.length >= 2) { UI.toast('Up to two companions travel with you'); sfx('deny'); return; } A.push(key); }
  syncParty(); sfx('ui');
}
export function setActivePet(i) { G.party.activePet = G.party.activePet === i ? -1 : i; syncParty(); sfx('ui'); }
export function equip(id) {
  const p = G.player, i = p.bag.findIndex((x) => x.id === id); if (i < 0) return;
  const it = p.bag[i], old = p.gear[it.slot];
  p.bag.splice(i, 1); if (old) p.bag.push(old); p.gear[it.slot] = it; recalc(p); sfx('ui');
}
export function sell(id) {
  const p = G.player, i = p.bag.findIndex((x) => x.id === id); if (i < 0) return;
  p.gold += p.bag[i].value; p.bag.splice(i, 1); sfx('coin');
}
export function shopStock(v) {
  const s = G.shopStock[v.id], L = G.player.lv;
  if (s && s.day === G.day && Math.abs(s.lvl - L) < 2) return s;
  const r = rng(G.seed * 31 + v.id * 977 + G.day * 13 + L);
  return (G.shopStock[v.id] = { day: G.day, lvl: L, items: [makeItem(r, L + 1, 'weapon', 1), makeItem(r, L + 1, 'armor', 1), makeItem(r, L, 'charm', 0)] });
}
export function buy(kind, v, id) {
  const p = G.player;
  const price = kind === 'potion' ? 25 : kind === 'treat' ? 15 : 0;
  if (kind === 'item') {
    const s = shopStock(v), i = s.items.findIndex((x) => x.id === id); if (i < 0) return;
    const it = s.items[i], cost = it.value * 3;
    if (p.gold < cost) { UI.toast('Not enough gold'); sfx('deny'); return; }
    if (p.bag.length >= 24) { UI.toast('Your bag is full'); sfx('deny'); return; }
    p.gold -= cost; p.bag.push(it); s.items.splice(i, 1); sfx('coin'); return;
  }
  if (p.gold < price) { UI.toast('Not enough gold'); sfx('deny'); return; }
  p.gold -= price; if (kind === 'potion') p.potions++; else p.treats++; sfx('coin');
}
export function restInn(v) {
  const p = G.player;
  p.hp = p.maxHp; p.mp = p.maxMp; for (const c of companions()) { c.downed = false; c.hp = c.maxHp; }
  for (const k of G.party.mounts) G.party.mountHp[k] = mountMaxHp(k); G.party.mountCd = 0;
  if (G.clock > 0.75 || G.clock < 0.22) { if (G.clock > 0.75) G.day++; G.clock = 0.27; }
  G.respawn = { x: v.x, y: v.y + 3 * TILE, name: v.name };
  UI.toast('You rest and wake refreshed. Journey saved.', '#bfe0ff'); sfx('heal'); saveGame();
}
export function canTravel() {
  if (G.scene === 'dungeon') return false;
  if (G.boss && G.boss.engaged && !G.boss.removed) return false;
  return !G.ents.some((e) => e.team === 'foe' && e.kind === 'enemy' && e.target && e.target.team === 'hero' && Math.hypot(e.x - G.player.x, e.y - G.player.y) < 420);
}
export function travelTo(x, y, name) {
  if (!canTravel()) { UI.toast(G.scene === 'dungeon' ? 'Find your way back to the surface first' : 'You can’t travel while enemies are on you'); sfx('deny'); return false; }
  const p = G.player;
  for (const e of G.ents) if (e.kind === 'enemy' || e.kind === 'beast' || e.kind === 'boss') removeEnt(e);
  G.boss = null; G.marks = [];
  if (G.mountEnt) { removeEnt(G.mountEnt); G.mountEnt = null; }
  p.x = x; p.y = y; p.lvv = levelAtXY(x, y); p.kbx = p.kby = 0;
  for (const c of companions()) { placeNear(c, x, y, 40); c.target = null; }
  G.ents = G.ents.filter((e) => !e.removed);
  G.cam.x = x; G.cam.y = y; G.holdAt = null; if (G.cmd === 'hold') G.cmd = 'follow';
  UI.toast(`Travelled to ${name}`); sfx('whistle');
  return true;
}
export function respawn() {
  const p = G.player;
  if (G.scene === 'dungeon') exitDungeon(true);
  p.dead = false; p.hp = p.maxHp; p.mp = p.maxMp; p.riding = null;
  const lost = Math.floor(p.gold * 0.1); p.gold -= lost;
  G.mode = 'play';
  travelForce(G.respawn.x, G.respawn.y);
  for (const c of companions()) { c.downed = false; c.hp = c.maxHp; }
  UI.toast(`You wake at ${G.respawn.name}${lost ? `, ${lost} gold lighter` : ''}.`, '#ffb070');
}
function travelForce(x, y) {
  const p = G.player;
  for (const e of G.ents) if (e.kind === 'enemy' || e.kind === 'beast' || e.kind === 'boss') removeEnt(e);
  G.boss = null; G.marks = [];
  if (G.mountEnt) { removeEnt(G.mountEnt); G.mountEnt = null; }
  p.x = x; p.y = y; p.lvv = levelAtXY(x, y); p.kbx = p.kby = 0;
  for (const c of companions()) placeNear(c, x, y, 40);
  G.ents = G.ents.filter((e) => !e.removed); G.cam.x = x; G.cam.y = y;
}

// ---------------- Frame update ----------------
function tickCommon(e, dt) {
  e.animT += dt * (e.moving ? 1 : 0.7); e.animClock += dt;
  if (e.hitT > 0) e.hitT -= dt; if (e.atkT > 0) e.atkT -= dt;
  e.cd -= dt; e.cd2 -= dt; if (e.tauntT > 0) e.tauntT -= dt; if (e.slowT > 0) e.slowT -= dt;
  if (e.stunT > 0) e.stunT -= dt;
  if (e.poisonT > 0) { e.poisonT -= dt; e.poisonAcc = (e.poisonAcc || 0) + dt; if (e.poisonAcc >= 1) { e.poisonAcc = 0; damage(e, e.poisonDmg, null, { noDef: true, col: e.dotCol || '#9be15d' }); } }
  const soaring = e.riding && MOUNTS[e.riding] && MOUNTS[e.riding].fly;
  e.z += ((soaring ? 20 + Math.sin(e.animT * 3) * 3 : 0) - e.z) * Math.min(1, dt * 6);
  if (e.kbx || e.kby) {
    moveActor(e, e.kbx * dt, e.kby * dt);
    const f = Math.pow(0.002, dt); e.kbx *= f; e.kby *= f;
    if (Math.abs(e.kbx) + Math.abs(e.kby) < 6) e.kbx = e.kby = 0;
  }
  const i = tileIndex(e.x, e.y);
  if (i >= 0) {
    const W = G.world, b = W.biome[i];
    e.lvv += (W.level[i] - e.lvv) * Math.min(1, dt * 12);
    e.swimming = !(e.fly && !e.riding) && !soaring && e.kind !== 'den' && e.kind !== 'boss' && (b === B.DEEP || b === B.SHALLOW) && !W.road[i];
  }
  const nx = e.x, ny = e.y; e.vx = (nx - (e.px ?? nx)) / Math.max(dt, 1e-3); e.vy = (ny - (e.py ?? ny)) / Math.max(dt, 1e-3); e.px = nx; e.py = ny;
  const a = e.downed ? 'down' : e.rollT > 0 ? 'roll' : e.atkT > 0 || e.wind > 0 ? 'attack' : e.hitT > 0 ? 'hurt' : e.moving ? 'walk' : 'idle';
  if (a !== e.anim) { e.anim = a; e.animClock = 0; }
  // one-shot animations follow the action itself (v0.12): a combo's next swing starts its frames again, and a
  // short or long swing still shows every frame
  e.animProg = a === 'roll' ? 1 - e.rollT / (e.rollDur || 0.3) : a === 'attack' ? (e.wind > 0 ? 0 : 1 - e.atkT / (e.atkDur || 0.25)) : a === 'hurt' ? 1 - e.hitT / 0.16 : null;
}
function separate() {
  const a = G.ents;
  for (let i = 0; i < a.length; i++) {
    const e = a[i]; if (e.removed || (e.fly && !e.riding) || e.downed) continue;
    for (let j = i + 1; j < a.length; j++) {
      const f = a[j]; if (f.removed || (f.fly && !f.riding) || f.downed) continue;
      const dx = f.x - e.x, dy = f.y - e.y; if (Math.abs(dx) > 50 || Math.abs(dy) > 50) continue;
      const d = Math.hypot(dx, dy) || 0.01, m = (e.r + f.r) * 0.8; if (d >= m) continue;
      const ux = dx / d, uy = dy / d, push = m - d;
      if (e.kind === 'den' || e.kind === 'boss') { if (f.kind !== 'boss' && !f.hidden) moveActor(f, ux * push, uy * push); }
      else if (f.kind === 'den' || f.kind === 'boss') { if (!f.hidden) moveActor(e, -ux * push, -uy * push); }
      else {
        if (e.kind !== 'player') moveActor(e, -ux * push * 0.5, -uy * push * 0.5);
        if (f.kind !== 'player') moveActor(f, ux * push * 0.5, uy * push * 0.5);
      }
    }
  }
}
function updateCamera(dt) {
  const p = Pilot.camFocus(), base = Math.max(1.2, Math.min(G.W, G.H * 1.5) / 760);
  G.zoomMul = clamp(G.cam.zt, 0.55, 1.9); G.cam.zt = G.zoomMul;
  const zt = base * G.zoomMul * (G.player.riding ? 0.9 : 1) * Pilot.camZoom();
  G.cam.z += (zt - G.cam.z) * Math.min(1, dt * 4);
  const look = p.moving ? 34 : 0, tx = p.x + Math.cos(p.mvFace) * look, ty = p.y + Math.sin(p.mvFace) * look * 0.6 - (p.lvv * LVL) / YSQ;
  const k = 1 - Math.exp(-dt * 6);
  G.cam.x += (tx - G.cam.x) * k; G.cam.y += (ty - G.cam.y) * k;
  if (!Number.isFinite(G.cam.x) || !Number.isFinite(G.cam.y)) { G.cam.x = G.player.x; G.cam.y = G.player.y; } // never get stuck on NaN
}
export function update(dt) {
  if (Input.pressed('zoomIn')) G.cam.zt *= 1.15; if (Input.pressed('zoomOut')) G.cam.zt /= 1.15;
  G.t += dt;
  if (G.mode !== 'play') { if (G.player) updateCamera(dt); return; }
  const prev = G.clock; G.clock = (G.clock + dt / DAY_LEN) % 1; if (G.clock < prev) G.day++;
  G.shake = Math.max(0, G.shake - dt * 22);
  if (G.party.mountCd > 0) G.party.mountCd -= dt;
  const p = G.player;
  Pilot.tick(dt);
  const list = G.ents.slice();
  for (const e of list) tickCommon(e, dt);
  updatePlayer(p, dt);
  for (const e of list) {
    if (e === p || e.removed) continue;
    switch (e.kind) {
      case 'enemy': updateEnemy(e, dt); break;
      case 'den': updateDen(e, dt); break;
      case 'ally': case 'pet': updateCompanion(e, dt); break;
      case 'mount': updateMountEnt(e, dt); break;
      case 'beast': updateBeast(e, dt); break;
      case 'villager': updateVillager(e, dt); break;
      case 'boss': updateBoss(e, dt); break;
    }
  }
  updateMarks(dt);
  for (const k in G.buffs) G.buffs[k] = Math.max(0, G.buffs[k] - dt);
  if (G.scene === 'dungeon') dungeonTick(dt); else updateWeather(dt);
  separate();
  updateProjs(dt); updateParts(dt); updateLoot(dt);
  G.ents = G.ents.filter((e) => !e.removed);
  if (G.scene === 'world') spawner(dt);
  discovery(dt);
  G.prompt = findInteract();
  G.sideT = (G.sideT || 0) - dt; if (G.sideT <= 0) { G.sideT = 0.5; sideCheck(); }
  partyTick(dt);
  if (G.dlgQ.length && G.t >= G.dlgQ[0].at && !G.panel) { const q = G.dlgQ.shift(); UI.openDialog(q.lines, q.who, q.onEnd); }
  G.saveT += dt; if (G.saveT > 40) { G.saveT = 0; saveGame(); }
  updateCamera(dt);
}
export const regionName = () => {
  const p = G.player, W = G.world;
  if (W.isDungeon) return W.floors > 1 ? `${W.name} · Depth ${W.floor}` : W.name;
  const v = W.villages.find((v) => Math.hypot(v.x - p.x, v.y - p.y) < 11 * TILE);
  if (v) return v.name;
  const i = tileIndex(p.x, p.y); return i < 0 ? 'Open Sea' : BIOME[W.biome[i]].name;
};

// =====================================================================
// v0.2 systems: talents, ground markers, Warden bosses, companion skills,
// pet bonds and the Elder's story.
// =====================================================================

// ---------------- Talents ----------------
export function T(id) { return (G.talents && G.talents[id]) || 0; }
export const treeSpent = (tree) => TALENTS.filter((t) => t.tree === tree).reduce((n, t) => n + T(t.id), 0);
export function canLearn(t) { return G.player.tp > 0 && T(t.id) < t.max && (!t.cap || treeSpent(t.tree) >= CAP_COST); }
export function learnTalent(id) {
  const t = TALENTS.find((x) => x.id === id); if (!t || !canLearn(t)) { sfx('deny'); return; }
  G.talents[id] = T(id) + 1; G.player.tp--; recalc(G.player);
  for (const c of companions()) scaleComp(c);
  sfx('level'); UI.toast(`${t.name} ${T(id) > 1 ? 'rank ' + T(id) : 'learned'}`, '#f2c14e');
}
export function resetTalents() {
  const spent = Object.values(G.talents).reduce((a, b) => a + b, 0);
  const cost = 50 * G.player.lv;
  if (!spent) return;
  if (G.player.gold < cost) { UI.toast(`Resetting costs ${cost}g`); sfx('deny'); return; }
  G.player.gold -= cost; G.player.tp += spent; G.talents = {}; recalc(G.player);
  for (const c of companions()) scaleComp(c);
  UI.toast(`Skills reset for ${cost}g`); sfx('coin');
}

// ---------------- Ground markers: telegraphed area hits ----------------
// team is taken from the owner. col 'hero' draws gold instead of red.
function mark(x, y, lv, r, delay, dmg, owner, o = {}) {
  G.marks.push({ x, y, lv, r, t: delay, max: delay, dmg, owner, kb: o.kb || 200, hero: owner.team === 'hero', team: owner.team, poison: o.poison, stun: o.stun, fx: o.fx });
}
function updateMarks(dt) {
  for (const m of G.marks) {
    m.t -= dt;
    if (m.t > 0) continue;
    for (const e of G.ents) {
      if (!hostileTo(m.owner, e) || (m.hero && e.team === 'wild' && !e.provoked)) continue;
      if (Math.hypot(e.x - m.x, e.y - m.y) > m.r + e.r * 0.5) continue;
      damage(e, m.dmg, m.owner, { kb: m.kb, canCrit: m.owner.kind === 'player' });
      if (m.poison) { e.poisonT = 3.1; e.poisonDmg = Math.max(1, Math.round(m.dmg * 0.15)); e.dotCol = '#9be15d'; }
      if (m.stun && e.kind !== 'boss') e.stunT = m.stun;
    }
    const col = m.hero ? '#ffe08a' : m.fx === 'ice' ? '#bfeaff' : m.fx === 'acid' ? '#9be15d' : m.fx === 'storm' ? '#cfe0ff' : '#e0c49a';
    ring(m.x, m.y, m.lv, m.r * 0.3, m.r, col); burst(m.x, m.y, m.lv, 10, col, 70, m.fx === 'storm');
    if (!m.hero || m.r > 50) { G.shake = Math.max(G.shake, m.r > 90 ? 7 : 3); sfx('boom'); }
  }
  G.marks = G.marks.filter((m) => m.t > 0);
}

// ---------------- Wardens ----------------
function makeBoss(w) {
  const d = w.def, lvl = w.lvl ?? Math.max(4, levelFor(w.x, w.y) + 2), hm = 3 * (1 + 0.26 * (lvl - 1));
  const e = actor({
    kind: 'boss', team: 'foe', wid: w.id, wd: d, art: d.art, name: d.name, x: w.x, y: w.y, hx: w.x, hy: w.y, r: d.r, size: d.size, lvl,
    maxHp: Math.round(d.hp * hm), hp: Math.round(d.hp * hm), atk: d.atk * 1.2 * (1 + 0.13 * (lvl - 1)), def: d.def + lvl * 0.5, spd: d.spd, fly: !!d.fly,
    aggro: 430, engaged: false, phase: 0, qi: 0, cd: 1.5, busy: 0, range: 60, xp: 260 + lvl * 60,
  });
  e.lvv = levelAtXY(w.x, w.y); return e;
}
function engageBoss(b) {
  if (b.engaged) return;
  b.engaged = true; G.boss = b; b.cd = 1.2;
  UI.banner(b.wd.short, b.wd.title || (b.mini ? 'Den Lord' : 'Warden')); UI.toast(`${b.wd.name} awakens!`, '#ff8a6a'); sfx('den'); G.shake = 8;
}
function bossTarget(b) {
  const p = G.player;
  if (valid(p) && Math.hypot(p.x - b.hx, p.y - b.hy) < 760 && R() < 0.65) return p;
  let best = null, bd = 1e9;
  for (const h of G.ents) {
    if (!hostileTo(b, h) || h.kind === 'mount') continue;
    if (Math.hypot(h.x - b.hx, h.y - b.hy) > 760) continue;
    const d = Math.hypot(h.x - b.x, h.y - b.y); if (d < bd) { bd = d; best = h; }
  }
  return best;
}
function updateBoss(b, dt) {
  const p = G.player;
  if (b.warded) { b.moving = false; b.face = Math.atan2(G.player.y - b.y, G.player.x - b.x); return; }
  if (!b.engaged) {
    b.hp = Math.min(b.maxHp, b.hp + b.maxHp * 0.05 * dt);
    if (valid(p) && Math.hypot(p.x - b.x, p.y - b.y) < b.aggro) engageBoss(b);
    else { if (!b.wd.fly) wander(b, dt, 60, 0.3); return; }
  }
  // you ran away: the Warden goes home and recovers
  if (!valid(p) || Math.hypot(p.x - b.hx, p.y - b.hy) > 900 || G.mode !== 'play') {
    b.engaged = false; b.hidden = false; b.wind = 0; b.dash = 0; b.busy = 0; b.phase = 0; b.qi = 0; b.hp = b.maxHp;
    b.x = b.hx; b.y = b.hy; if (G.boss === b) G.boss = null;
    G.marks = G.marks.filter((m) => m.owner !== b);
    UI.toast(`${b.wd.short} retreats into its lair`); return;
  }
  // phases
  const r = b.hp / b.maxHp, ph = r > 0.66 ? 0 : r > 0.33 ? 1 : 2;
  if (ph > b.phase) {
    b.phase = ph; b.qi = 0; b.busy = Math.max(b.busy, 0.8);
    UI.toast(ph === 1 ? `${b.wd.short} is enraged!` : `${b.wd.short} makes a last stand!`, '#ff8a6a');
    ring(b.x, b.y, b.lvv, 20, 200, b.wd.col); G.shake = 10; sfx('den');
  }
  if (b.dash > 0) { updateDash(b, dt); return; }
  if (b.burrowT > 0) {
    b.burrowT -= dt;
    const t = valid(b.target) ? b.target : p;
    moveTo(b, t.x, t.y, 240, dt, 8);
    if (R() < 0.8) G.parts.push({ x: b.x + (R() - 0.5) * 30, y: b.y + (R() - 0.5) * 16, z: 2, lv: b.lvv, col: 'rgba(214,170,100,.8)', size: 6, life: 0.6, max: 0.6, grow: 1.2 });
    if (b.burrowT <= 0) { mark(b.x, b.y, b.lvv, 95, 0.65, b.atk * 1.7, b, { kb: 380 }); b.emergeT = 0.65; }
    return;
  }
  if (b.emergeT > 0) { b.emergeT -= dt; if (b.emergeT <= 0) { b.hidden = false; b.busy = 0.6; } return; }
  if (b.wind > 0) {
    b.wind -= dt; b.moving = false;
    if (valid(b.target)) b.face = Math.atan2(b.target.y - b.y, b.target.x - b.x);
    if (b.wind <= 0) bossStrike(b);
    return;
  }
  if (b.busy > 0) { b.busy -= dt; b.moving = false; return; }
  if (!valid(b.target) || R() < dt * 0.4) b.target = bossTarget(b);
  const t = b.target; if (!t) return;
  const d = Math.hypot(t.x - b.x, t.y - b.y), a = Math.atan2(t.y - b.y, t.x - b.x);
  b.face = a;
  if (Math.hypot(b.x - b.hx, b.y - b.hy) > 380) moveTo(b, b.hx, b.hy, b.spd, dt, 20);
  else if (d > 150) step(b, a, b.spd * (1 + 0.15 * b.phase), dt);
  else b.moving = false;
  if (b.cd <= 0) startPattern(b);
}
function startPattern(b) {
  const pats = b.wd.patterns[b.phase], name = pats[b.qi % pats.length]; b.qi++;
  const t = valid(b.target) ? b.target : G.player, fast = 1 - 0.12 * b.phase;
  const fx = b.wd.fx ?? { matriarch: 'ice', hydra: 'acid', wyrm: 'acid', titan: 'storm' }[b.wid];
  b.cd = (1.8 - 0.3 * b.phase);
  switch (name) {
    case 'slam':
      mark(b.x, b.y, b.lvv, 125, 1.0 * fast, b.atk * 1.6, b, { kb: 380, fx: b.wid === 'titan' ? 'storm' : null, poison: b.wid === 'hydra' });
      b.busy = 1.2 * fast; b.atkT = b.atkDur = 1.0; break;
    case 'roots': {
      const a = Math.atan2(t.y - b.y, t.x - b.x), n = 7 + b.phase * 2;
      for (let k = 0; k < n; k++) mark(b.x + Math.cos(a) * (60 + k * 46), b.y + Math.sin(a) * (60 + k * 46), b.lvv, 34, 0.7 + k * 0.09, b.atk * 1.2, b, { kb: 240 });
      if (b.phase >= 1) for (const off of [-0.5, 0.5]) for (let k = 0; k < 5; k++) mark(b.x + Math.cos(a + off) * (60 + k * 46), b.y + Math.sin(a + off) * (60 + k * 46), b.lvv, 30, 0.9 + k * 0.09, b.atk, b, {});
      b.busy = 1.0; break;
    }
    case 'rain': {
      const heroes = G.ents.filter((h) => hostileTo(b, h) && h.kind !== 'mount' && Math.hypot(h.x - b.hx, h.y - b.hy) < 760);
      const n = 5 + b.phase * 3;
      for (let k = 0; k < n; k++) {
        const h = heroes[k % Math.max(1, heroes.length)] || G.player, ang = R() * TAU, rr = k < heroes.length ? 0 : 40 + R() * 110;
        mark(h.x + Math.cos(ang) * rr, h.y + Math.sin(ang) * rr, h.lvv, 48, 1.15 * fast + R() * 0.3, b.atk * 1.3, b, { fx, poison: fx === 'acid', kb: 200 });
      }
      b.busy = 0.8; break;
    }
    case 'summon': b.wind = b.windMax = 0.6; b.windKind = 'summon'; b.busy = 0.6; break;
    case 'spit': b.wind = b.windMax = 0.55 * fast; b.windKind = 'spit'; b.busy = 0.6; break;
    case 'nova': b.wind = b.windMax = 0.85 * fast; b.windKind = 'nova'; b.busy = 0.8; break;
    case 'charge': b.wind = b.windMax = 0.8 * fast; b.windKind = 'charge'; b.busy = 0.5; break;
    case 'burrow': b.hidden = true; b.burrowT = 1.5; b.wind = 0; burst(b.x, b.y, b.lvv, 20, '#d6aa64', 80); sfx('boom'); break;
  }
}
function bossStrike(b) {
  const t = valid(b.target) ? b.target : G.player, a = Math.atan2(t.y - b.y, t.x - b.x);
  const proj = b.wd.proj || { wyrm: 'acid', hydra: 'acid', matriarch: 'ice', titan: 'ice', treant: 'feather' }[b.wid] || 'arrow';
  switch (b.windKind) {
    case 'spit': {
      const n = 3 + 2 * b.phase;
      for (let k = 0; k < n; k++) fire(b, proj, a + (k - (n - 1) / 2) * 0.16, 0.85);
      b.atkT = b.atkDur = 0.3; break;
    }
    case 'nova': {
      const n = 12 + 4 * b.phase, off = R() * TAU;
      for (let k = 0; k < n; k++) fire(b, proj, off + (k / n) * TAU, 0.75);
      ring(b.x, b.y, b.lvv, 10, 70, b.wd.col); break;
    }
    case 'charge': b.dash = 0.7; b.dashA = b.face; b.dashHit = new Set(); break;
    case 'summon': {
      const alive = G.ents.filter((e) => e.bossAdd === b.wid && !e.removed).length;
      for (let k = 0; k < Math.min(2 + b.phase, 5 - alive); k++) {
        const e = makeEnemy(b.wd.adds, b.x, b.y, Math.max(1, b.lvl - 2)); placeNear(e, b.x, b.y, b.r + 20);
        e.hx = b.hx; e.hy = b.hy; e.bossAdd = b.wid; e.target = t; e.aggro = 400; G.ents.push(e); burst(e.x, e.y, e.lvv, 8, b.wd.col, 50);
      }
      ring(b.x, b.y, b.lvv, 10, 80, b.wd.col); break;
    }
  }
  b.windKind = null;
}
function bossDefeated(b) {
  if (b.mini) { denLordDefeated(b); return; }
  if (b.wid === 'hunger') { hungerDefeated(b); return; }
  const p = G.player;
  G.wardensDown.add(b.wid); if (G.boss === b) G.boss = null;
  G.marks = G.marks.filter((m) => m.owner !== b);
  for (const e of G.ents) if (e.bossAdd === b.wid) { e.stunT = 0; e.hp = 1; }
  for (let k = 0; k < 4; k++) setTimeout(() => ring(b.x, b.y, b.lvv, 10, 80 + k * 50, k % 2 ? '#fff3c0' : b.wd.col), k * 160);
  burst(b.x, b.y, b.lvv, 40, b.wd.col, 140, true); G.shake = 14; sfx('den'); setTimeout(() => sfx('level'), 400);
  gainXp(b.xp); p.tp++;
  dropGold(b.x, b.y, 220 + b.lvl * 35);
  dropItem(b.x, b.y, makeItem(R, b.lvl + 1, null, 3)); dropItem(b.x, b.y, makeItem(R, b.lvl, null, 2));
  dropLoot(b.x, b.y, 'potion', 2); dropLoot(b.x, b.y, 'treat', 1);
  UI.banner(b.wd.sigil, `${G.wardensDown.size} of 5`);
  UI.toast(`${b.wd.short} is broken. You claim the ${b.wd.sigil} and a skill point.`, '#f2c14e');
  if (b.wd.reward === 'gryphon' && !G.party.mounts.includes('gryphon')) {
    G.party.mounts.push('gryphon'); G.party.mountHp.gryphon = MOUNTS.gryphon.hp;
    setTimeout(() => UI.toast('A gryphon circles down and bows to you. Make it your active mount from Party (P).', '#c9e4ff'), 1800);
  }
  if (G.wardensDown.size >= 5) setTimeout(() => UI.toast('All five sigils. Return to Elder Maren in Hearthmoor.', '#f2c14e'), 3000);
  G.lore.add(b.wid); queueEcho(b.wid, 2.6);
  sideCheck(); saveGame();
}

// ---------------- Companion signature skills ----------------
function partyMembers() { return [G.player, ...companions()].filter((h) => !h.downed && !h.dead); }
export function companionSkill(c, dt, force = false) {
  c.skillCd = (c.skillCd ?? 4 + R() * 4) - dt;
  if (c.skillCd > 0) return;
  if (force) c.target = Pilot.aimTarget(c, 340);
  const t = valid(c.target) && hostileTo(c, c.target) ? c.target : null, party = partyMembers();
  const foesNear = G.ents.filter((f) => f.team === 'foe' && f.kind !== 'den' && !f.hidden && Math.hypot(f.x - G.player.x, f.y - G.player.y) < 260).length;
  const say = (txt, col) => { float(c, txt, col, true); };
  if (c.kind === 'ally') {
    const sk = ALLY_SKILLS[c.key];
    if (c.key === 'bran' && (force || foesNear >= 3 || party.some((h) => h.hp / h.maxHp < 0.6) || (G.boss && G.boss.engaged))) {
      G.buffs.shield = 5; for (const h of party) ring(h.x, h.y, h.lvv, 8, 26, '#9fc4ff'); say('Shield Wall!', '#9fc4ff'); sfx('heal');
    } else if (c.key === 'isla' && t && Math.hypot(t.x - c.x, t.y - c.y) < 320) {
      mark(t.x, t.y, t.lvv, 72, 0.55, c.atk * 2.4, c, { kb: 120 });
      for (let k = 0; k < 10; k++) G.parts.push({ x: t.x + (R() - 0.5) * 120, y: t.y + (R() - 0.5) * 70, z: 120 + R() * 60, vz: -260, lv: t.lvv, col: '#e8d8b0', size: 3, life: 0.5, max: 0.5 });
      say('Volley!', '#ffe08a'); sfx('shoot');
    } else if (c.key === 'mira' && (force || party.filter((h) => h.hp / h.maxHp < 0.6).length >= 2 || party.some((h) => h.hp / h.maxHp < 0.35))) {
      for (const h of party) { heal(h, Math.round(h.maxHp * 0.35)); h.poisonT = 0; }
      ring(c.x, c.y, c.lvv, 20, 220, '#a8ffb4'); say('Sanctuary!', '#a8ffb4'); sfx('heal');
    } else if (c.key === 'thorne' && t && Math.hypot(t.x - c.x, t.y - c.y) < 320 && t.kind !== 'den') {
      burst(c.x, c.y, c.lvv, 10, '#8a5aa8', 40);
      const a = Math.atan2(t.y - G.player.y, t.x - G.player.x); c.x = t.x + Math.cos(a) * (t.r + 14); c.y = t.y + Math.sin(a) * (t.r + 14);
      c.face = a + Math.PI; burst(c.x, c.y, c.lvv, 10, '#8a5aa8', 40);
      damage(t, c.atk * 2.6, c, { forceCrit: true, kb: 120 }); c.atkT = c.atkDur = 0.22; say('Shadowstep!', '#c99aff');
    } else { c.skillCd = 1; return; }
    c.skillCd = sk.cd; return;
  }
  if (c.kind === 'pet') {
    if ((c.bond || 1) < 3 || (!t && !(force && (c.key === 'wolf' || c.key === 'crab')))) { c.skillCd = 1; return; }
    const sk = PET_SKILLS[c.key], d = Math.hypot(t.x - c.x, t.y - c.y);
    if (c.key === 'wolf') { G.buffs.howl = 6; ring(c.x, c.y, c.lvv, 10, 160, '#ffd0a0'); say('Howl!', '#ffd0a0'); }
    else if (c.key === 'crab') {
      let n = 0; for (const f of G.ents) if (f.team === 'foe' && f.kind !== 'den' && f.kind !== 'boss' && Math.hypot(f.x - c.x, f.y - c.y) < 220) { f.tauntBy = c; f.tauntT = 5; f.target = c; n++; }
      if (!n) { c.skillCd = 1; return; }
      c.shellT = 5; ring(c.x, c.y, c.lvv, 8, 220, '#ffb08a'); say('Shell Guard!', '#ffb08a');
    }
    else if (c.key === 'toad' && d < 260 && d > 40) {
      const a = Math.atan2(t.y - c.y, t.x - c.x);
      for (let k = 0; k < 8; k++) G.parts.push({ x: c.x + Math.cos(a) * d * k / 8, y: c.y + Math.sin(a) * d * k / 8, z: 8, lv: c.lvv, col: '#e88aa0', size: 3, life: 0.3, max: 0.3 });
      if (t.kind !== 'boss') { t.x = c.x + Math.cos(a) * (c.r + t.r + 4); t.y = c.y + Math.sin(a) * (c.r + t.r + 4); t.stunT = 1.5; } else t.slowT = 3;
      damage(t, c.atk * 1.5, c, {}); say('Tongue Snare!', '#c8e07a');
    }
    else if (c.key === 'ram' && d < 300 && d > 50) {
      c.dash = 0.5; c.dashA = Math.atan2(t.y - c.y, t.x - c.x); c.dashHit = new Set(); say('Charge!', '#e8e0d0');
    }
    else if (d < 240 && ['boar', 'owl', 'lynx'].includes(c.key)) {
      const a = Math.atan2(t.y - c.y, t.x - c.x); c.x = t.x - Math.cos(a) * (t.r + c.r); c.y = t.y - Math.sin(a) * (t.r + c.r);
      if (c.key === 'boar') { damage(t, c.atk * 2, c, { kb: 300 }); if (t.kind !== 'boss') t.stunT = 1.5; say('Gore!', '#ffb080'); }
      else if (c.key === 'owl') { damage(t, c.atk * 2.2, c, {}); if (t.kind !== 'boss') t.stunT = 1.5; say('Dive!', '#e8d0a0'); }
      else if (c.key === 'lynx') { damage(t, c.atk * 1.6, c, {}); t.poisonT = 4.1; t.poisonDmg = Math.max(1, Math.round(c.atk * 0.45)); t.dotCol = '#ff5a5a'; say('Pounce!', '#ffc080'); }
      burst(t.x, t.y, t.lvv, 10, '#fff', 50);
    } else { c.skillCd = 1; return; }
    c.skillCd = sk.cd;
  }
}

// Mira's heal and Bran's taunt run whether the AI or a player is driving them
export function companionPassives(c, stance = 'balanced') {
  const p = G.player;
  // cleric: heal whoever needs it most
  if (c.healer && c.healCd <= 0) {
    let best = null, br = stance === 'guard' ? 0.85 : 0.68;
    for (const h of [p, ...companions()]) { if (h.downed || h.dead) continue; const r = h.hp / h.maxHp; if (r < br && Math.hypot(h.x - c.x, h.y - c.y) < 280) { br = r; best = h; } }
    if (best) { heal(best, Math.round(c.atk * 2.4 + 12 + best.maxHp * 0.08), c); c.healCd = 4.5; c.atkT = c.atkDur = 0.35; ring(best.x, best.y, best.lvv, 6, 30, '#a8ffb4'); sfx('heal'); }
  }
  // knight: taunt nearby foes that are hitting someone else
  if (c.taunt && c.tauntCd <= 0) {
    let n = 0;
    for (const f of G.ents) if (f.team === 'foe' && f.kind !== 'den' && Math.hypot(f.x - c.x, f.y - c.y) < 170 && f.target && f.target !== c) { f.tauntBy = c; f.tauntT = 4; f.target = c; n++; }
    if (n) { c.tauntCd = 7; ring(c.x, c.y, c.lvv, 10, 170, '#9fc4ff'); float(c, 'Taunt!', '#9fc4ff'); }
  }
}

// ---------------- Pet bonds ----------------
function bondXp(n) {
  const P = G.party, pet = companions().find((e) => e.kind === 'pet' && !e.downed);
  if (!pet || P.activePet < 0 || !P.pets[P.activePet]) return;
  if (Math.hypot(pet.x - G.player.x, pet.y - G.player.y) > 700) return;
  const rec = P.pets[P.activePet], before = bondLevel(rec.bond || 0);
  rec.bond = (rec.bond || 0) + n * (T('beastbond') ? 2 : 1);
  const after = bondLevel(rec.bond);
  if (after > before) {
    scaleComp(pet); pet.hp = pet.maxHp; ring(pet.x, pet.y, pet.lvv, 6, 40, '#ff9ab0');
    UI.toast(after === 3 ? `${rec.name} trusts you completely and learned ${PET_SKILLS[rec.key].name}!` : `Your bond with ${rec.name} deepened (bond ${after})`, '#ff9ab0');
    sfx('tame');
  }
}

// ---------------- The Elder ----------------
function talkElder() {
  const st = G.story, n = G.wardensDown.size;
  if (st.stage === 0) {
    UI.openDialog(STORY.intro, ELDER, () => {
      st.stage = 1; UI.toast('Main quest: The Five Wardens. Their lairs are marked on your map.', '#f2c14e'); sfx('open'); saveGame();
    });
  } else if (st.stage === 1 && n >= 5) {
    UI.openDialog(STORY.ending, ELDER, () => {
      st.stage = 2; G.player.gold += 500; gainXp(800);
      UI.banner('The Wilds Are Quiet', 'Sigilward'); UI.toast('Main quest complete (+500g, +800 XP). The world is yours to roam.', '#f2c14e'); sfx('level'); saveGame();
    });
  } else if (st.stage === 1) UI.openDialog(fl(STORY.progress(n)), ELDER);
  else if (st.stage === 2 && !G.side.hunger) UI.openDialog(fl(STORY.hook), ELDER, () => startSide('hunger'));
  else if (st.stage === 2) UI.openDialog(fl(STORY.hungerWait), ELDER);
  else UI.openDialog(fl(st.stage >= 3 ? STORY.after2 : STORY.after), ELDER);
}
export const mainQuest = () => {
  const st = G.story, n = G.wardensDown ? G.wardensDown.size : 0;
  if (!st || st.stage === 0) return { name: 'Seek the Elder', desc: 'Elder Maren waits by the well in Hearthmoor.' };
  if (st.stage === 1 && n < 5) return { name: 'The Five Wardens', desc: 'Break the Wardens and claim their sigils.', n, goal: 5 };
  if (st.stage === 1) return { name: 'Return to the Elder', desc: 'Bring all five sigils to Elder Maren.' };
  if (st.stage === 2 && !G.side.hunger) return { name: 'Quiet, for Now', desc: 'Elder Maren wants a word in Hearthmoor.' };
  return null;
};


// =====================================================================
// v0.3 systems: gathering, alchemy, reforging, bounties, weather
// =====================================================================

// ---------------- Gathering ----------------
export function nodeReady(n) { const h = G.harvested[n.id]; return h == null || G.day - h >= NODE_REGROW_DAYS; }
function gather(n) {
  const p = G.player, m = MATS[n.kind], amt = n.kind === 'ironore' ? 1 + (R() < 0.4 ? 1 : 0) : 1 + Math.floor(R() * 3);
  p.mats[n.kind] = (p.mats[n.kind] || 0) + amt; G.harvested[n.id] = G.day;
  float(p, `+${amt} ${m.name}`, m.col); burst(n.x, n.y, levelAtXY(n.x, n.y), 8, m.col, 40);
  sfx(n.kind === 'ironore' ? 'hit' : 'coin'); p.atkT = p.atkDur = 0.25;
  checkGatherBounties();
}

// ---------------- Alchemy & elixirs ----------------
export const recipeNeeds = (r) => (r.id === 'potion' && G.flags.alchemist ? { sunleaf: 1 } : r.needs);
export const canBrew = (r) => Object.entries(recipeNeeds(r)).every(([k, n]) => (G.player.mats[k] || 0) >= n);
export function brew(id) {
  const r = RECIPES.find((x) => x.id === id), p = G.player;
  if (!r || !canBrew(r)) { UI.toast('Missing ingredients'); sfx('deny'); return; }
  for (const [k, n] of Object.entries(recipeNeeds(r))) p.mats[k] -= n;
  if (r.makes === 'potion') p.potions++; else if (r.makes === 'treat') p.treats++; else p.elix[r.makes] = (p.elix[r.makes] || 0) + 1;
  UI.toast(`Brewed ${r.name}`, '#c0ff8a'); sfx('heal');
}
export function useElixir(k) {
  const p = G.player;
  if (!(p.elix[k] > 0)) return;
  p.elix[k]--; G.buffs[k] = ELIXIRS[k].dur;
  ring(p.x, p.y, p.lvv, 6, 50, ELIXIRS[k].col); UI.toast(`${ELIXIRS[k].name}: ${ELIXIRS[k].desc}`, ELIXIRS[k].col); sfx('heal');
}

// ---------------- Reforging ----------------
export function forgeCost(it) { const c = reforgeCost(it); return G.flags.smith ? { ore: Math.max(1, Math.ceil(c.ore * 0.75)), gold: Math.round(c.gold * 0.75) } : c; }
export function reforge(slot) {
  const p = G.player, it = p.gear[slot];
  if (!it) return;
  if ((it.plus || 0) >= REFORGE_MAX) { UI.toast('That item is fully reforged'); sfx('deny'); return; }
  const c = forgeCost(it);
  if ((p.mats.ironore || 0) < c.ore) { UI.toast(`Needs ${c.ore} Iron Ore`); sfx('deny'); return; }
  if (p.gold < c.gold) { UI.toast(`Needs ${c.gold} gold`); sfx('deny'); return; }
  p.mats.ironore -= c.ore; p.gold -= c.gold;
  for (const k of ['atk', 'def', 'hp', 'mp']) if (it[k]) it[k] = Math.round(it[k] * 1.12) + 1;
  it.plus = (it.plus || 0) + 1; it.value = Math.round(it.value * 1.15);
  recalc(p); UI.toast(`${it.name} is now +${it.plus}`, '#f2c14e'); sfx('level');
}

// ---------------- Bounties ----------------
function bountyRng(vid) { return rng(G.seed * 7 + vid * 131 + G.day * 977 + 11); }
export function bountyOffers(v) {
  const r = bountyRng(v.id), W = G.world, L = G.player.lv, out = [];
  const tag = (i) => `${v.id}-${G.day}-${i}`;
  // hunt
  const vb = W.biome[v.ty * WW + v.tx], pool = SPAWN[vb] || SPAWN[B.GRASS];
  const hk = pool[Math.floor(r() * pool.length)], goal = 6 + Math.floor(r() * 5);
  out.push({ id: tag(0), type: 'hunt', vid: v.id, key: hk, goal, n: 0, title: `Cull the ${ENEMIES[hk].name}s`, desc: `Defeat ${goal} ${ENEMIES[hk].name}s anywhere in the wilds.`, reward: { gold: Math.round(goal * 9 * (1 + 0.25 * (L - 1))), xp: goal * 14 * (1 + 0.2 * (L - 1)) | 0 } });
  // den
  const dens = W.dens.filter((d) => !G.cleared.has(d.id)).sort((a, b) => Math.hypot(a.x - v.x, a.y - v.y) - Math.hypot(b.x - v.x, b.y - v.y)).slice(0, 4);
  if (dens.length) {
    const d = dens[Math.floor(r() * dens.length)], lvl = levelFor(d.x, d.y);
    out.push({ id: tag(1), type: 'den', vid: v.id, denId: d.id, x: d.x, y: d.y, goal: 1, n: 0, title: `Break the ${d.name}`, desc: `A ${d.name.toLowerCase()} is troubling the roads. It's marked on your map.`, reward: { gold: 90 + lvl * 25, xp: 160 + lvl * 30 } });
  }
  // marked elite
  for (let k = 0; k < 60; k++) {
    const a = r() * TAU, dd = (35 + r() * 45) * TILE, x = v.x + Math.cos(a) * dd, y = v.y + Math.sin(a) * dd, i = tileIndex(x, y);
    if (i < 0 || !W.reach[i] || W.zone[i] || !spawnSpot(x, y, false)) continue;
    const list = SPAWN[W.biome[i]]; if (!list) continue;
    const key = list[Math.floor(r() * list.length)], name = MARK_NAMES[Math.floor(r() * MARK_NAMES.length)], lvl = levelFor(x, y) + 2;
    out.push({ id: tag(2), type: 'mark', vid: v.id, key, name, lvl, x, y, goal: 1, n: 0, title: `Wanted: ${name}`, desc: `${name}, a vicious ${ENEMIES[key].name.toLowerCase()}, was last seen in the ${BIOME[W.biome[i]].name}. Marked on your map.`, reward: { gold: 130 + lvl * 25, xp: 200 + lvl * 35, item: true } });
    break;
  }
  // gather
  const mk = Object.keys(MATS)[Math.floor(r() * 5)], gg = mk === 'ironore' ? 3 : 4 + Math.floor(r() * 3);
  out.push({ id: tag(3), type: 'gather', vid: v.id, mat: mk, goal: gg, n: 0, title: `Bring ${gg} ${MATS[mk].name}`, desc: `The healer wants ${gg} ${MATS[mk].name}. Delivered automatically once you carry enough.`, reward: { gold: 30 + gg * 14, xp: 60 + gg * 12 } });
  return out;
}
export function acceptBounty(b) {
  if (G.bounties.filter((x) => !x.done).length >= BOUNTY_MAX) { UI.toast(`You can carry ${BOUNTY_MAX} bounties at a time`); sfx('deny'); return; }
  if (G.bountyTaken.has(b.id)) return;
  if (b.type === 'den' && G.cleared.has(b.denId)) { UI.toast('That den is already broken'); return; }
  G.bounties.push({ ...b }); G.bountyTaken.add(b.id); sfx('open'); UI.toast(`Bounty taken: ${b.title}`, '#f2c14e');
  checkGatherBounties(); saveGame();
}
export function abandonBounty(id) { G.bounties = G.bounties.filter((b) => b.id !== id); sfx('ui'); }
function completeBounty(b) {
  if (b.done) return;
  b.done = true; b.n = b.goal;
  const p = G.player, gold = Math.round(b.reward.gold * (G.flags.rook ? 1.25 : 1)); p.gold += gold; gainXp(b.reward.xp); G.stats.bounties++;
  if (b.reward.item) { const it = makeItem(R, p.lv + 1, null, 2); if (p.bag.length < 24) p.bag.push(it); else p.gold += it.value; UI.toast(`Reward: ${it.name}`, RAR[it.rar].c); }
  UI.toast(`Bounty complete: ${b.title} (+${gold}g, +${b.reward.xp} XP)`, '#f2c14e'); sfx('level'); sideCheck();
  G.bounties = G.bounties.filter((x) => !x.done);
  saveGame();
}
function bountyKill(t) {
  for (const b of G.bounties) {
    if (b.done) continue;
    if (b.type === 'hunt' && t.kind === 'enemy' && t.key === b.key) { b.n++; if (b.n >= b.goal) completeBounty(b); }
    else if (b.type === 'mark' && t.markId === b.id) completeBounty(b);
    else if (b.type === 'den' && t.kind === 'den' && t.denId === b.denId) completeBounty(b);
  }
}
function checkGatherBounties() {
  const p = G.player;
  for (const b of G.bounties) {
    if (b.done || b.type !== 'gather') continue;
    b.n = Math.min(b.goal, p.mats[b.mat] || 0);
    if ((p.mats[b.mat] || 0) >= b.goal) { p.mats[b.mat] -= b.goal; completeBounty(b); }
  }
}

// ---------------- Weather & mood ----------------
function updateWeather(dt) {
  const w = G.weather, p = G.player, i = tileIndex(p.x, p.y), b = i < 0 ? 0 : G.world.biome[i];
  w.t += dt;
  if (w.t > w.dur) {
    const tbl = WEATHER_BY_BIOME[b] || { clear: 1 }, tot = Object.values(tbl).reduce((a, c) => a + c, 0);
    let roll = R() * tot, pickd = 'clear';
    for (const [k, v] of Object.entries(tbl)) { roll -= v; if (roll <= 0) { pickd = k; break; } }
    if (pickd !== w.type) { w.next = pickd; }
    w.t = 0; w.dur = 100 + R() * 140;
  }
  // biome mismatch fades weather out (no snow in the desert)
  const fits = (WEATHER_BY_BIOME[b] || {})[w.type] || w.type === 'clear';
  if (w.next && w.k <= 0.02) { w.type = w.next; w.next = null; if (w.type !== 'clear') UI.toast(WEATHER[w.type].name, '#cfe0ff'); }
  const target = w.next || !fits || w.type === 'clear' ? 0 : 1;
  w.k += (target - w.k) * Math.min(1, dt * 0.35);
  if (w.type === 'storm' && w.k > 0.5 && R() < dt * 0.12) { G.flash = 1; setTimeout(() => thunder(), 300 + R() * 900); }
  G.flash = Math.max(0, G.flash - dt * 3);
  setRain((w.type === 'rain' || w.type === 'storm') ? w.k : 0, w.type === 'sand' ? w.k : 0);
  // music mood
  const vill = G.world.villages.some((v) => Math.hypot(v.x - p.x, v.y - p.y) < 12 * TILE);
  const mood = G.boss && G.boss.engaged ? 'boss' : vill ? 'village' : isNight() ? 'night'
    : { 0: 'sea', 1: 'sea', 2: 'sea', 3: 'meadow', 4: 'forest', 5: 'swamp', 6: 'desert', 7: 'snow', 8: 'highland', 9: 'highland' }[b] || 'meadow';
  setMood(mood);
}


// =====================================================================
// v0.4 systems: dungeons below broken dens, Den Lords, traps
// =====================================================================
const trapOwner = { team: 'foe', kind: 'trap', x: 0, y: 0, atk: 0 };
export function enterDungeon(den) {
  const p = G.player;
  if (G.scene !== 'world') return;
  const lvl = levelFor(den.x, den.y) + 1, floors = DEEP_DENS.has(den.type) ? 2 : 1;
  if (G.mountEnt) { removeEnt(G.mountEnt); G.mountEnt = null; }
  if (p.riding) p.riding = null;
  for (const c of companions()) c.riding = null;
  G.dungeon = { den, lvl, floors, floor: 0, cache: {}, D: null, returnX: den.x, returnY: den.y + 70, surface: { world: G.world, fog: G.fog, loot: G.loot }, fog: null, brood: 0 };
  G.scene = 'dungeon';
  G.ents = G.ents.filter(isPartyBody);
  G.holdAt = null; if (G.cmd === 'hold') G.cmd = 'follow';
  goFloor(1, 'entry');
  const D = G.world;
  UI.banner(D.name, G.delved.has(den.id) ? 'Cleared · The Depths' : floors > 1 ? 'The Depths · two floors' : 'The Depths'); sfx('den');
  if (!G.delved.has(den.id)) UI.toast(floors > 1 ? 'The Den Lord waits on the lower floor. Find the way down.' : 'A rune ward shields the Den Lord. Clear every room of its brood to break it.', '#c99aff');
  setRain(0, 0); setMood('dungeon');
}
const isPartyBody = (e) => e.kind === 'player' || e.kind === 'ally' || e.kind === 'pet';
// Floors are generated once per visit and cached, so going back up finds the same foes, bars and loot (v0.9)
export function goFloor(n, arrive) {
  const dg = G.dungeon, p = G.player;
  if (dg.floor) dg.cache[dg.floor] = { D: G.world, fog: G.fog, foes: G.ents.filter((e) => !isPartyBody(e) && !e.removed), loot: G.loot };
  let c = dg.cache[n];
  if (!c) { const D = genDungeon(G.seed, dg.den, dg.lvl + n - 1, n, dg.floors); c = { D, fog: new Uint8Array(WW * WH), foes: spawnFloor(D), loot: [] }; }
  const D = c.D;
  G.world = D; G.fog = c.fog; G.loot = c.loot; dg.D = D; dg.fog = c.fog; dg.floor = n;
  G.ents = G.ents.filter(isPartyBody).concat(c.foes);
  G.projs = []; G.marks = []; G.boss = null;
  const at = arrive === 'up' && D.downAt ? D.downAt : D.entry;
  p.x = at.x; p.y = at.y; p.lvv = 0; p.kbx = p.kby = 0; p.ivx = p.ivy = 0;
  for (const e of companions()) { placeNear(e, p.x, p.y, 30); e.target = null; e.path = null; }
  for (const e of G.ents) if (isPartyBody(e) && e !== p && !companions().includes(e)) placeNear(e, p.x, p.y, 30);
  G.cam.x = p.x; G.cam.y = p.y;
  UI.buildWorldImage();
}
function spawnFloor(D) {
  const out = [], lvl = D.lvl;
  for (const f of D.foes) {
    const e = makeEnemy(f.key, f.x, f.y, lvl, { elite: f.elite }); e.hx = f.hx; e.hy = f.hy; e.dng = true; e.aggro = Math.min(e.aggro, 200); e.lvv = 0;
    out.push(e);
  }
  const L = D.lord, dn = G.dungeon.den;
  if (!L) return out;
  if (G.delved.has(dn.id)) { D.exits.push({ x: L.x, y: L.y + 2.5 * TILE, kind: 'up' }); return out; } // cleared before: no lord, a way out where it fell
  const ld = L.def, hm = 2 * (1 + 0.26 * (lvl - 1));
  out.push(actor({
    kind: 'boss', mini: true, team: 'foe', wid: 'lord-' + dn.type, wd: ld, art: ld.art, col: ld.col0 || ld.col, name: ld.name, x: L.x, y: L.y, hx: L.x, hy: L.y, r: ld.r, size: ld.size, lvl: lvl + 1,
    maxHp: Math.round(ld.hp * hm), hp: Math.round(ld.hp * hm), atk: ld.atk * 1.1 * (1 + 0.13 * lvl), def: ld.def + lvl * 0.5, spd: ld.spd, fly: !!ld.fly,
    aggro: 280, engaged: false, phase: 0, qi: 0, cd: 1.5, busy: 0, range: 50, xp: 160 + lvl * 40, elite: true, warded: true,
  }));
  return out;
}
function changeFloor(kind) {
  const dg = G.dungeon;
  if (kind === 'down') { goFloor(dg.floor + 1, 'entry'); UI.banner(G.world.name, `Depth ${dg.floor}`); sfx('den'); if (!G.delved.has(dg.den.id) && G.world.lord) UI.toast('The Den Lord’s lair. A rune ward shields it until this floor’s brood is dead.', '#c99aff'); }
  else { goFloor(dg.floor - 1, 'up'); UI.toast('You climb back up the stairs'); sfx('whistle'); }
}
export function exitDungeon(silent) {
  const dg = G.dungeon; if (!dg) return;
  const p = G.player;
  G.world = dg.surface.world; G.fog = dg.surface.fog; G.loot = dg.surface.loot;
  G.scene = 'world'; G.dungeon = null; G.boss = null; G.marks = []; G.projs = [];
  G.ents = G.ents.filter(isPartyBody);
  p.x = dg.returnX; p.y = dg.returnY; p.lvv = levelAtXY(p.x, p.y); p.kbx = p.kby = 0; p.ivx = p.ivy = 0;
  for (const c of companions()) { placeNear(c, p.x, p.y, 40); c.target = null; c.path = null; }
  G.cam.x = p.x; G.cam.y = p.y; G.spawnT = 2;
  UI.buildWorldImage();
  if (!silent) { UI.toast('You climb back into the daylight'); sfx('whistle'); saveGame(); }
}
function dungeonTick(dt) {
  const D = G.world, p = G.player;
  // the ward breaks once every room's brood is dead
  const brood = G.ents.filter((e) => e.dng && !e.removed).length;
  G.dungeon.brood = brood;
  const lord = G.ents.find((e) => e.kind === 'boss' && e.mini && !e.removed);
  if (lord && lord.warded && brood === 0) {
    lord.warded = false; ring(lord.x, lord.y, lord.lvv, 10, 160, '#c99aff'); burst(lord.x, lord.y, lord.lvv, 30, '#c99aff', 120, true);
    UI.toast(`The rune ward shatters. ${lord.wd.short} is vulnerable!`, '#c99aff'); sfx('den'); G.shake = 8;
  }
  // spike traps cycle; they only bother to fire when someone is near
  for (const t of D.traps) {
    t.t -= dt;
    if (t.t > 0) continue;
    t.t = 2.6;
    const near = G.ents.some((e) => e.team === 'hero' && Math.hypot(e.x - t.x, e.y - t.y) < 300);
    if (near) { trapOwner.x = t.x; trapOwner.y = t.y; mark(t.x, t.y, 0, 24, 0.85, 10 + D.lvl * 3.5, trapOwner, { kb: 160 }); t.fired = G.t + 1.0; }
  }
  underStoneTick(D, dt);
  setMood(G.boss && G.boss.engaged ? 'boss' : 'dungeon');
}
// ---- v0.9 Under Stone: vault bars, pressure plates, cracked walls, hazards ----
const hazOwner = { team: 'foe', kind: 'trap', x: 0, y: 0, atk: 0 };
const partyBodies = () => G.ents.filter((e) => isPartyBody(e) && !e.removed && !e.downed && !e.dead);
function underStoneTick(D, dt) {
  const v = D.vault, bodies = partyBodies();
  if (v) {
    for (const pl of D.plates) {
      const on = bodies.some((e) => Math.hypot(e.x - pl.x, e.y - pl.y) < 30)
        || (G.cmd === 'hold' && G.holdAt && Math.hypot(G.holdAt.x - pl.x, G.holdAt.y - pl.y) < 40 && companions().some((c) => !c.downed && Math.hypot(c.x - pl.x, c.y - pl.y) < 80));
      if (on && !pl.down) { sfx('open'); if (!v.open) { G.shake = 3; UI.toast('Iron bars grind upward…', '#cfd6dc'); } }
      if (on && !pl.told && !v.open) { pl.told = true; UI.toast(`The bars rise only while someone stands here, then fall ${Math.round(v.hold)}s after. Tell your companions to Hold (3) on it, or run for it.`, '#f2d45a'); }
      pl.down = on;
      if (on) v.t = v.hold;
    }
    if (D.plates.length) {
      v.t -= dt;
      const want = v.t > 0;
      if (!want && v.open) { // never drop the bars on someone standing under them
        const under = G.ents.some((e) => !e.removed && !e.fly && D.door[tileIndex(e.x, e.y)]);
        if (!under) { v.open = false; sfx('deny'); }
      } else if (want) v.open = true;
    }
    D.doorShut = !v.open;
    v.anim += ((v.open ? 1 : 0) - v.anim) * Math.min(1, dt * 6);
  }
  // cracked walls: a roll or a strike into the crack breaks it; a pet senses it from afar
  for (const ck of D.cracks) {
    if (ck.broken) continue;
    const fx = ck.x, fy = (ck.ty + 1) * TILE + 6;
    for (const e of bodies) {
      const d = Math.hypot(e.x - fx, e.y - fy);
      if (d < 34 && (e.rollT > 0 || e.atkT > 0 || e.dash > 0)) { breakCrack(D, ck); break; }
      if (!ck.sensed && e.kind === 'pet' && d < 190) { ck.sensed = true; float(e, '!', '#f2d45a'); sfx('whistle'); UI.toast(`${e.name} sniffs at a crack in the wall…`, '#f2d45a'); }
    }
  }
  // hazards, checked a few times a second
  D.hazT = (D.hazT || 0) - dt;
  if (D.hazT <= 0) {
    D.hazT = 0.5;
    for (const e of bodies) {
      if (e.fly && !e.riding) continue;
      const i = tileIndex(e.x, e.y), h = D.haz[i];
      if (h === HAZ.POISON && !(e.rollT > 0)) { hazOwner.x = e.x; hazOwner.y = e.y; const hit = damage(e, 3 + D.lvl * 1.1, hazOwner, { kb: 0 }); if (hit) float(e, 'poison', '#8fe06a'); }
      if (h === HAZ.CRUMBLE && !D.crumble.has(i)) { D.crumble.set(i, G.t + 0.8); G.shake = Math.max(G.shake, 2); sfx('roll'); }
    }
  }
  for (const [i, at] of D.crumble) {
    if (G.t < at) continue;
    D.crumble.delete(i); D.haz[i] = HAZ.HOLE;
    const cx = ((i % WW) + 0.5) * TILE, cy = (((i / WW) | 0) + 0.5) * TILE;
    burst(cx, cy, 0, 14, '#5a4a40', 90, false); G.shake = Math.max(G.shake, 5); sfx('den');
    for (const e of G.ents) {
      if (e.removed || e.dead || (e.fly && !e.riding) || Math.abs(e.x - cx) > TILE * 0.6 || Math.abs(e.y - cy) > TILE * 0.6) continue;
      hazOwner.x = cx; hazOwner.y = cy - 1; damage(e, Math.max(6, e.maxHp * 0.12), hazOwner, { kb: 220 });
      const a = Math.atan2(e.y - cy, e.x - cx) || 0; e.x = cx + Math.cos(a) * TILE * 0.8; e.y = cy + Math.sin(a) * TILE * 0.8;
    }
  }
}
function breakCrack(D, ck) {
  ck.broken = true;
  const i = ck.ty * WW + ck.tx; D.biome[i] = B.CAVE; D.level[i] = 0;
  burst(ck.x, ck.y + TILE / 2, 0, 28, '#8a7a6a', 140, false); G.shake = 9; sfx('den');
  UI.toast('The wall gives way. A hidden chamber!', '#f2d45a');
  G.stats.secrets = (G.stats.secrets || 0) + 1;
  UI.buildWorldImage();
}
function pullLever(lv) {
  const D = G.world;
  if (lv.pulled) return;
  lv.pulled = true; if (D.vault) { D.vault.open = true; D.doorShut = false; }
  G.shake = 6; sfx('open'); setTimeout(() => sfx('den'), 250);
  UI.toast('Clunk. Somewhere in the dark, iron bars grind open.', '#cfd6dc');
}
function restAtDeepShrine(s) {
  const p = G.player;
  p.hp = p.maxHp; p.mp = p.maxMp; for (const c of companions()) { c.downed = false; c.hp = c.maxHp; }
  ring(s.x, s.y, 0, 10, 120, '#7fe8ff'); sfx('heal');
  UI.toast('You rest at the Deep Shrine. Your party is restored.', '#7fe8ff');
}
function denLordDefeated(b) {
  const p = G.player, D = G.world, dg = G.dungeon;
  if (G.boss === b) G.boss = null;
  G.marks = G.marks.filter((m) => m.owner !== b);
  for (const e of G.ents) if (e.bossAdd === b.wid) e.hp = 1;
  burst(b.x, b.y, b.lvv, 36, b.wd.col, 130, true); ring(b.x, b.y, b.lvv, 10, 140, '#fff3c0'); G.shake = 12; sfx('den'); setTimeout(() => sfx('level'), 350);
  gainXp(b.xp); dropGold(b.x, b.y, 120 + b.lvl * 25); dropItem(b.x, b.y, makeItem(R, b.lvl, null, 2)); dropLoot(b.x, b.y, 'potion', 1);
  const tx = Math.floor(b.hx / TILE), ty = Math.floor(b.hy / TILE) - 2;
  D.chests.push({ id: `d${dg.den.id}-hoard`, cat: 'delve', lvl: b.lvl + 1, tx, ty, x: (tx + 0.5) * TILE, y: (ty + 0.5) * TILE });
  D.exits.push({ x: b.hx, y: b.hy + 2.5 * TILE, kind: 'up' });
  G.delved.add(dg.den.id);
  UI.banner(`${b.wd.short} falls`, D.name);
  UI.toast('The Den Lord falls. Its hoard is yours, and a way up opens nearby.', '#f2c14e');
  questEvent('delve');
  saveGame();
}


// ---------------- Save backup (v0.4) ----------------
export function exportSave() {
  saveGame();
  try { const raw = localStorage.getItem(SAVE_KEY); return raw ? 'SIGILWARD1:' + btoa(unescape(encodeURIComponent(raw))) : null; } catch (e) { return null; }
}
export function importSave(code) {
  try {
    const txt = String(code || '').trim(), body = txt.startsWith('SIGILWARD1:') ? txt.slice(11) : txt;
    const raw = body.startsWith('{') ? body : decodeURIComponent(escape(atob(body)));
    const d = JSON.parse(raw);
    if (!d || d.v !== 1 || !d.seed || !d.player) throw new Error('not a save');
    localStorage.setItem(SAVE_KEY, raw);
    if (!loadGame()) throw new Error('load failed');
    G.mode = 'play'; UI.buildWorldImage(); UI.toast('Save restored', '#7ef08a'); sfx('level');
    return true;
  } catch (e) { UI.toast('That save code could not be read'); sfx('deny'); return false; }
}

// =====================================================================
// v0.5 "Voices": named villagers, side quests, Warden echoes, Hollowmaw
// Data lives in story.js; docs/STORY.md explains the step types.
// =====================================================================
const QUEST_BY_ID = Object.fromEntries(SIDE.map((q) => [q.id, q]));
const NPC_BY_ID = Object.fromEntries(NPCS.map((n) => [n.id, n]));
const surface = () => (G.scene === 'dungeon' && G.dungeon ? G.dungeon.surface.world : G.world);
const surfaceFog = () => (G.scene === 'dungeon' && G.dungeon ? G.dungeon.surface.fog : G.fog);
export const fillText = (t) => String(t).replace(/\{v(\d)\}/g, (_, k) => surface().villages[+k]?.name || 'a distant village');
const fl = (lines) => lines.map((l) => (typeof l === 'string' ? fillText(l) : { ...l, text: fillText(l.text) }));
export const sideQuestDef = (id) => QUEST_BY_ID[id];
const allyKey = (id) => (String(id).startsWith('ally:') ? id.slice(5) : null);
export function speaker(id) {
  if (id === 'maren') return ELDER;
  const ak = allyKey(id); if (ak) { const a = ALLIES[ak]; return { name: a.name, role: a.cls, art: a.art }; }
  const n = NPC_BY_ID[id]; return { name: n.name, role: n.role, art: 'npc_' + n.id };
}
export function npcHome(id) { if (allyKey(id)) return null; const vid = id === 'maren' ? 0 : NPC_BY_ID[id]?.vid ?? 0; return surface().villages[vid]; }
function idleLines(id) {
  const ak = allyKey(id);
  if (ak) { const t = ALLY_TALK[ak]; return loyaltyLevel(G.party.loyalty[ak] || 0) >= 4 ? [...t.idle, ...t.loyal] : t.idle; }
  return NPC_BY_ID[id]?.idle || ['…'];
}
function sideReq(q) {
  const r = q.req || {};
  if (r.story != null && G.story.stage < r.story) return false;
  if (r.quest && !G.side[r.quest]?.done) return false;
  if (r.loyalty && (!G.party.allies.includes(r.loyalty[0]) || loyaltyLevel(G.party.loyalty[r.loyalty[0]] || 0) < r.loyalty[1])) return false;
  return true;
}
export function sideStep(q) { const st = G.side[q.id]; return st && !st.done ? q.steps[st.s] : null; }
const choiceKey = (q) => G.side[q.id]?.choice ?? (q.choiceFrom ? G.side[q.choiceFrom]?.choice : null);

export function startSide(id, quiet = false) {
  const q = QUEST_BY_ID[id]; if (!q || G.side[id]) return;
  G.side[id] = { s: 0, n: 0, choice: null, t: G.t };
  enterStep(q);
  if (!quiet) { UI.toast(`New quest: ${fillText(q.name)}`, '#9fe6ff'); sfx('open'); }
  sideCheck(); saveGame();
}
function enterStep(q) {
  const st = G.side[q.id], step = q.steps[st.s];
  Object.assign(st, { n: 0, base: 0, x: null, y: null, killed: false, t: G.t });
  if (step.type === 'dens') st.base = G.cleared.size;
  else if (step.type === 'delve') st.base = G.delved.size;
  else if (step.type === 'bounties') st.base = G.stats.bounties;
  else if (step.type === 'hunt') { const sp = huntSpot(q, step); st.x = sp.x; st.y = sp.y; }
}
function huntSpot(q, step) {
  const W = surface(), w = step.where, v = W.villages[w.vid] || W.villages[0];
  const r = rng(G.seed * 53 + [...q.id].reduce((a, c) => (a * 31 + c.charCodeAt(0)) % 99991, 7));
  const ok = (x, y) => { const i = tileIndex(x, y); return i >= 0 && W.reach[i] && !W.zone[i] && !blockedAt(W, x, y, {}); };
  if (w.den) {
    const d = W.dens.filter((dn) => dn.type === w.den).sort((a, b) => Math.hypot(a.x - v.x, a.y - v.y) - Math.hypot(b.x - v.x, b.y - v.y))[0];
    if (d && Math.hypot(d.x - v.x, d.y - v.y) < (w.max + 25) * TILE) for (let k = 0; k < 60; k++) {
      const a = r() * TAU, dd = (4 + r() * 4) * TILE, x = d.x + Math.cos(a) * dd, y = d.y + Math.sin(a) * dd;
      if (ok(x, y)) return { x, y };
    }
  }
  for (let k = 0; k < 400; k++) {
    const a = r() * TAU, dd = (w.min + r() * (w.max - w.min)) * TILE, x = v.x + Math.cos(a) * dd, y = v.y + Math.sin(a) * dd;
    if (ok(x, y)) return { x, y };
  }
  return { x: v.x, y: v.y + 12 * TILE };
}
let exploreCache = { t: -9, v: 0 };
export function explorePct() {
  if (G.t - exploreCache.t < 2) return exploreCache.v;
  const W = surface(), F = surfaceFog();
  if (!W._land) { let c = 0; for (let i = 0; i < W.biome.length; i++) if (W.biome[i] !== B.DEEP) c++; W._land = c; }
  let n = 0; for (let i = 0; i < F.length; i++) if (F[i] && W.biome[i] !== B.DEEP) n++;
  exploreCache = { t: G.t, v: Math.floor((n * 100) / W._land) };
  return exploreCache.v;
}
const itemNames = (items) => [...Object.entries(items.mats || {}).map(([k, n]) => [n, MATS[k].name, G.player.mats[k] || 0]), ...Object.entries(items.elix || {}).map(([k, n]) => [n, ELIXIRS[k].name, G.player.elix[k] || 0])];
const hasItems = (items) => itemNames(items).every(([n, , have]) => have >= n);
function takeItems(items) {
  const p = G.player;
  for (const [k, n] of Object.entries(items.mats || {})) p.mats[k] -= n;
  for (const [k, n] of Object.entries(items.elix || {})) p.elix[k] -= n;
}
// Progress of the current step as { n, goal }, or null for talk steps.
export function sideProgress(q) {
  const st = G.side[q.id], step = sideStep(q); if (!step) return null;
  switch (step.type) {
    case 'kill': return { n: st.n, goal: step.n };
    case 'dens': return { n: G.cleared.size - st.base, goal: step.n };
    case 'delve': return { n: G.delved.size - st.base, goal: step.n };
    case 'bounties': return { n: G.stats.bounties - st.base, goal: step.n };
    case 'shrines': return { n: G.shrines.size, goal: step.n };
    case 'sigils': return { n: G.wardensDown.size, goal: step.n };
    case 'explore': return { n: explorePct(), goal: step.n, pct: true };
    case 'hand': { const l = itemNames(step.items); return { n: l.reduce((a, [n, , h]) => a + Math.min(n, h), 0), goal: l.reduce((a, [n]) => a + n, 0) }; }
    case 'hunt': return { n: st.killed ? 1 : 0, goal: 1 };
    case 'hunger': return { n: G.flags.hunger ? 1 : 0, goal: 1 };
  }
  return null;
}
export function sideCheck() {
  if (!G.side) return;
  for (const q of SIDE) {
    const step = sideStep(q); if (!step || step.type === 'talk' || step.type === 'hand') continue;
    const pr = sideProgress(q);
    if (pr && pr.n >= pr.goal) advanceSide(q);
  }
}
function advanceSide(q) {
  const st = G.side[q.id]; st.s += 1 + (st.skip || 0); st.skip = 0;
  if (st.s >= q.steps.length) { finishSide(q); return; }
  enterStep(q);
  UI.toast(`${fillText(q.name)}: ${fillText(q.steps[st.s].desc)}`, '#9fe6ff'); sfx('open');
  sideCheck(); saveGame();
}
function finishSide(q) {
  const st = G.side[q.id], p = G.player, ck = choiceKey(q);
  st.done = true; st.t = G.t;
  const rw = { ...q.reward, ...((ck && q.byChoice?.[ck]) || {}) };
  const got = [];
  if (rw.gold) { p.gold += rw.gold; got.push(`+${rw.gold}g`); }
  if (rw.xp) { gainXp(rw.xp); got.push(`+${rw.xp} XP`); }
  if (rw.tp) { p.tp += rw.tp; got.push(`+${rw.tp} skill point`); }
  if (rw.potions) { p.potions += rw.potions; got.push(`${rw.potions} Healing Draughts`); }
  if (rw.treats) { p.treats += rw.treats; got.push(`${rw.treats} Treats`); }
  for (const [k, n] of Object.entries(rw.mats || {})) { p.mats[k] = (p.mats[k] || 0) + n; got.push(`${n} ${MATS[k].name}`); }
  if (rw.item) {
    const it = makeItem(R, p.lv + 1, rw.item.slot || null, rw.item.rar || 0);
    if (rw.item.name) it.name = rw.item.name;
    for (let k = 0; k < (rw.item.plus || 0); k++) { for (const s of ['atk', 'def', 'hp', 'mp']) if (it[s]) it[s] = Math.round(it[s] * 1.12) + 1; it.plus = (it.plus || 0) + 1; }
    if (p.bag.length < 24) p.bag.push(it); else p.gold += it.value;
    got.push(it.name + (it.plus ? ` +${it.plus}` : ''));
  }
  for (const [k, n] of Object.entries(rw.loyalty || {})) { loyaltyGain(n, k); }
  if (rw.allyItem) {
    const ai = rw.allyItem, it = makeItem(R, p.lv + 1, ai.slot, ai.rar || 2); if (ai.name) it.name = ai.name;
    const g = (G.party.allyGear[ai.ally] = G.party.allyGear[ai.ally] || {}), old = g[ai.slot];
    if (old) { if (p.bag.length < 24) p.bag.push(old); else p.gold += old.value; }
    g[ai.slot] = it; rescaleAlly(ai.ally); got.push(`${ALLIES[ai.ally].name} now carries ${it.name}`);
  }
  if (rw.flag) {
    G.flags[rw.flag] = true;
    if (rw.flag === 'cartographer') for (const s of surface().shrines) G.seenShrines.add(s.id);
  }
  if (q.id === 'hunger') { G.story.stage = 3; UI.banner('The Hunger Ends', 'Sigilward'); }
  UI.toast(`Quest complete: ${fillText(q.name)} (${got.join(', ')})`, '#f2c14e'); sfx('level');
  saveGame();
}

// What floats over a villager's head: '?' when you can hand something in, '!' when they have work for you.
export function npcAlert(id) {
  for (const q of SIDE) {
    const step = sideStep(q);
    if (step && step.npc === id && (step.type === 'talk' || (step.type === 'hand' && hasItems(step.items)))) return '?';
  }
  if (id === 'maren') { const st = G.story; return st.stage === 0 || (st.stage === 1 && G.wardensDown.size >= 5) || (st.stage === 2 && !G.side.hunger) ? '!' : null; }
  return SIDE.some((q) => q.giver === id && q.offer && !G.side[q.id] && sideReq(q)) ? '!' : null;
}
// Returns true if this villager had something quest-related to say.
export function talkNpc(id) {
  const who = speaker(id), idle = idleLines(id);
  for (const q of SIDE) {
    const step = sideStep(q);
    if (!step || step.npc !== id || (step.type !== 'talk' && step.type !== 'hand')) continue;
    if (step.type === 'hand' && !hasItems(step.items)) {
      UI.openDialog(fl([pick(R, idle), `(${fillText(step.desc)} You have ${itemNames(step.items).map(([need, name, have]) => `${Math.min(have, need)} of ${need} ${name}`).join(' and ')}.)`]), who);
      return true;
    }
    runStep(q, step, who); return true;
  }
  if (id === 'maren') return false;
  const own = SIDE.filter((q) => q.giver === id && q.offer);
  const offer = own.find((q) => !G.side[q.id] && sideReq(q));
  if (offer) {
    const o = fl(offer.offer), last = o.pop();
    UI.openDialog([...o, { text: last, choices: [{ label: 'I’ll do it', value: 'yes' }, { label: 'Not now', value: 'no', reply: ['Suit yourself. I’ll be here.'] }] }], who, (r) => { if (r.choice === 'yes') startSide(offer.id); });
    return true;
  }
  const act = own.find((q) => G.side[q.id] && !G.side[q.id].done);
  if (act) { UI.openDialog(fl([pick(R, idle), `(${fillText(sideStep(act).desc)})`]), who); return true; }
  const done = own.filter((q) => G.side[q.id]?.done).pop();
  if (done && R() < 0.6) {
    const dl = Array.isArray(done.done) ? done.done : done.done[choiceKey(done)] || [];
    if (dl.length) { UI.openDialog(fl(dl), who); return true; }
  }
  UI.openDialog(fl([pick(R, idle)]), who);
  return true;
}
function runStep(q, step, who) {
  const st = G.side[q.id], ck = choiceKey(q), p = G.player;
  let lines = fl(step.lines || []);
  if (step.byChoice && ck) lines = lines.concat(fl(step.byChoice[ck] || []));
  if (step.choice) {
    lines.push({ text: fillText(step.choice.text), choices: step.choice.options.map((o) => ({
      label: o.label, value: o.key, disabled: !!o.cost && p.gold < o.cost, note: o.cost && p.gold < o.cost ? `you have ${p.gold}g` : '', reply: fl(o.reply || []),
    })) });
  }
  if (!lines.length) lines = ['…'];
  UI.openDialog(lines, who, (r) => {
    if (step.choice) {
      if (r.cancelled || !r.choice) return;
      const o = step.choice.options.find((x) => x.key === r.choice);
      if (o.cost) p.gold -= o.cost;
      st.choice = r.choice; if (o.skip) st.skip = o.skip;
    }
    if (step.type === 'hand') { if (!hasItems(step.items)) return; takeItems(step.items); }
    advanceSide(q);
  });
}
function sideKill(t) {
  for (const q of SIDE) {
    const step = sideStep(q); if (!step) continue;
    const st = G.side[q.id];
    if (step.type === 'kill' && t.kind === 'enemy' && t.key === step.key) st.n++;
    else if (step.type === 'hunt' && t.sideId === q.id) { st.killed = true; UI.toast(`${step.name} is down.`, '#9fe6ff'); }
  }
  sideCheck();
}
// Hunt targets and Hollowmaw come alive near the player, like Warden and bounty marks.
function sideSpawns(p) {
  for (const q of SIDE) {
    const step = sideStep(q), st = G.side[q.id];
    if (step?.type === 'hunt' && !st.killed && st.x != null) {
      const d = Math.hypot(st.x - p.x, st.y - p.y);
      if (d < 1100 && !G.ents.some((e) => e.sideId === q.id && !e.removed)) {
        const lvl = levelFor(st.x, st.y) + step.lvl, e = makeEnemy(step.key, st.x, st.y, lvl, { elite: true });
        e.name = step.name; e.sideId = q.id; placeNear(e, st.x, st.y, 0); e.hx = e.x; e.hy = e.y; G.ents.push(e);
        for (let k = 0; k < 2; k++) { const f = makeEnemy(step.key, st.x, st.y, Math.max(1, lvl - 2)); placeNear(f, st.x, st.y, 34); f.hx = f.x; f.hy = f.y; f.sideAdd = q.id; G.ents.push(f); }
      }
    }
  }
  const L = G.world.lair, hq = QUEST_BY_ID.hunger;
  if (L && sideStep(hq)?.type === 'hunger' && !G.flags.hunger) {
    const d = Math.hypot(L.x - p.x, L.y - p.y), ent = G.ents.find((e) => e.wid === 'hunger' && !e.removed);
    if (!ent && d < 1300) G.ents.push(makeBoss({ id: 'hunger', def: HUNGER, x: L.x, y: L.y, lvl: Math.max(p.lv + 1, levelFor(L.x, L.y) + 3) }));
    else if (ent && d > 1900) { removeEnt(ent); if (G.boss === ent) G.boss = null; }
  }
}
function hungerDefeated(b) {
  const p = G.player;
  G.flags.hunger = true; if (G.boss === b) G.boss = null;
  G.marks = G.marks.filter((m) => m.owner !== b);
  for (const e of G.ents) if (e.bossAdd === b.wid) { e.stunT = 0; e.hp = 1; }
  for (let k = 0; k < 6; k++) setTimeout(() => ring(b.x, b.y, b.lvv, 12, 90 + k * 60, k % 2 ? '#fff3c0' : HUNGER.col), k * 140);
  burst(b.x, b.y, b.lvv, 60, HUNGER.col, 180, true); G.shake = 18; sfx('den'); setTimeout(() => sfx('level'), 400);
  gainXp(b.xp); p.tp++;
  dropGold(b.x, b.y, 400 + b.lvl * 40);
  dropItem(b.x, b.y, makeItem(R, b.lvl + 1, null, 3)); dropItem(b.x, b.y, makeItem(R, b.lvl + 1, null, 3));
  dropLoot(b.x, b.y, 'potion', 3);
  UI.banner('Hollowmaw Falls', 'The Hunger Beneath');
  UI.toast('Hollowmaw is gone. You gain a skill point. Return to Elder Maren.', '#f2c14e');
  G.lore.add('hunger'); queueEcho('hunger', 2.4);
  sideCheck(); saveGame();
}
function queueEcho(id, delay = 0) {
  const ec = ECHOES[id]; if (!ec) return;
  const art = id === 'hunger' ? 'hollowmaw' : WARDENS.find((w) => w.id === id)?.art || id;
  G.dlgQ.push({ lines: ec.lines, who: { name: ec.who, art, role: id === 'hunger' ? '' : 'a Warden’s last words' }, at: G.t + delay });
}
export function replayEcho(id) { const ec = ECHOES[id]; if (!ec || !G.lore.has(id)) return; UI.closePanel(); queueEcho(id, 0); }
// Journal rows for the UI
export function journal() {
  const W = surface();
  const rows = SIDE.map((q) => {
    const st = G.side[q.id], step = sideStep(q), ak = allyKey(q.giver), giver = q.giver === 'maren' ? ELDER : ak ? { name: ALLIES[ak].name, role: ALLIES[ak].cls } : NPC_BY_ID[q.giver];
    const home = ak ? null : W.villages[q.giver === 'maren' ? 0 : giver.vid];
    return {
      id: q.id, name: fillText(q.name), main: !!q.main, ally: ak, giver: giver.name, role: giver.role, village: ak ? 'travels with you' : home?.name,
      state: st?.done ? 'done' : st ? 'active' : q.offer && sideReq(q) && (ak || G.villages.has(home?.id)) ? 'open' : 'hidden',
      desc: step ? fillText(step.desc) : '', prog: step ? sideProgress(q) : null, ready: !!step && (step.type === 'talk' || (step.type === 'hand' && hasItems(step.items))), choice: st?.choice ? q.steps.flatMap((s) => s.choice?.options || []).find((o) => o.key === st.choice)?.label : null, t: st?.t || 0,
    };
  });
  return rows;
}

// Map markers for quest targets: hunt spots, the lair, and villages with someone waiting to talk.
export function questMarks() {
  const out = [], W = surface();
  for (const q of SIDE) {
    const step = sideStep(q), st = G.side[q.id]; if (!step) continue;
    if (step.type === 'hunt' && !st.killed && st.x != null) out.push({ x: st.x, y: st.y, col: '#9fe6ff', label: step.name });
    else if (step.type === 'hunger' && W.lair) out.push({ x: W.lair.x, y: W.lair.y, col: HUNGER.col, label: 'Hollowmaw' });
    else if (step.type === 'talk' || step.type === 'hand') { const v = npcHome(step.npc); if (v && G.villages.has(v.id)) out.push({ x: v.x + 26, y: v.y - 26, col: '#9fe6ff', label: '' }); }
  }
  return out;
}

// =====================================================================
// v0.6 "Kinship": ally gear and loyalty, stances, second skills, mount upgrades, banter
// =====================================================================
const upgBonus = (key, kind) => { const n = (G.party.mountUp[key] || {})[kind] || 0; return n ? MOUNT_UPGRADES[kind].tiers[n - 1].bonus : 0; };
export const mountUpgradeLevel = (key, kind) => ((G.party && G.party.mountUp[key]) || {})[kind] || 0;
export function mountSpd(key) { return MOUNTS[key].spd * (1 + (G.party ? upgBonus(key, 'saddle') : 0)); }
export function mountMaxHp(key) { return Math.round(MOUNTS[key].hp * (1 + (G.party ? upgBonus(key, 'barding') : 0))); }
export function buyUpgrade(key, kind) {
  const P = G.party, p = G.player, cur = mountUpgradeLevel(key, kind), U = MOUNT_UPGRADES[kind];
  if (!P.mounts.includes(key) || cur >= U.tiers.length) return;
  const tier = U.tiers[cur];
  if (p.gold < tier.price) { UI.toast('Not enough gold'); sfx('deny'); return; }
  p.gold -= tier.price; P.mountUp[key] = { ...(P.mountUp[key] || {}), [kind]: cur + 1 };
  P.mountHp[key] = mountMaxHp(key);
  if (G.mountEnt && G.mountEnt.mountKey === key) { G.mountEnt.maxHp = mountMaxHp(key); G.mountEnt.hp = G.mountEnt.maxHp; G.mountEnt.spd = 150 * mountSpd(key); }
  UI.toast(`${MOUNTS[key].name}: ${U.name} ${'I'.repeat(cur + 1)} (${U.desc(tier.bonus)})`, '#f2c14e'); sfx('coin'); saveGame();
}

// ---- Loyalty ----
function rescaleAlly(key) { const e = G.ents.find((x) => x.kind === 'ally' && x.key === key && !x.removed); if (e) scaleComp(e); }
// Adds loyalty to one ally (key) or to every active ally fighting near you (no key).
function loyaltyGain(n, key = null) {
  const P = G.party, p = G.player;
  const keys = key ? [key] : companions().filter((c) => c.kind === 'ally' && !c.downed && Math.hypot(c.x - p.x, c.y - p.y) < 700).map((c) => c.key);
  for (const k of keys) {
    const before = loyaltyLevel(P.loyalty[k] || 0);
    P.loyalty[k] = (P.loyalty[k] || 0) + n;
    const after = loyaltyLevel(P.loyalty[k]);
    if (after > before) {
      rescaleAlly(k); const a = ALLIES[k];
      const e = G.ents.find((x) => x.kind === 'ally' && x.key === k && !x.removed); if (e) ring(e.x, e.y, e.lvv, 6, 44, '#9fc4ff');
      UI.toast(after === 2 ? `${a.name} trusts you more (loyalty 2). ${a.name} has something to tell you.` : after === 3 ? `${a.name} is loyal to you (loyalty 3) and learned ${ALLY_SKILLS2[k].name}!` : `${a.name}'s loyalty grew to ${after}`, '#9fc4ff');
      sfx('tame');
    }
  }
}
export const allyLoyalty = (k) => { const xp = G.party.loyalty[k] || 0, l = loyaltyLevel(xp), next = LOYALTY_XP[l] ?? null, prev = LOYALTY_XP[l - 1]; return { xp, level: l, pct: next == null ? 100 : Math.round(((xp - prev) / (next - prev)) * 100) }; };

// ---- Ally gear and stances ----
export function giveAllyItem(key, id) {
  const p = G.player, i = p.bag.findIndex((x) => x.id === id); if (i < 0 || !G.party.allies.includes(key)) return;
  const it = p.bag[i]; if (it.slot !== 'weapon' && it.slot !== 'armor') { UI.toast('Companions can use weapons and armour'); sfx('deny'); return; }
  const g = (G.party.allyGear[key] = G.party.allyGear[key] || {});
  p.bag.splice(i, 1); if (g[it.slot]) p.bag.push(g[it.slot]); g[it.slot] = it;
  rescaleAlly(key); UI.toast(`${ALLIES[key].name} takes the ${it.name}`, '#9fc4ff'); sfx('ui');
}
export function takeAllyItem(key, slot) {
  const p = G.player, g = G.party.allyGear[key] || {}, it = g[slot]; if (!it) return;
  if (p.bag.length >= 24) { UI.toast('Your pack is full'); sfx('deny'); return; }
  p.bag.push(it); delete g[slot]; rescaleAlly(key); sfx('ui');
}
export function setStance(key, st) { if (!STANCES[st]) return; G.party.stance[key] = st; sfx('ui'); }
export function talkToAlly(key) { if (!G.party.allies.includes(key)) return; UI.closePanel(); talkNpc('ally:' + key); }

// ---- Second skills (loyalty 3) ----
export function companionSkill2(c, dt, force = false) {
  if (c.kind !== 'ally' || (c.loyal || 1) < 3) return;
  c.skill2Cd = (c.skill2Cd ?? 5) - dt; if (c.skill2Cd > 0) return;
  if (force) c.target = Pilot.aimTarget(c, 360);
  const p = G.player, t = valid(c.target) && hostileTo(c, c.target) ? c.target : null, sk = ALLY_SKILLS2[c.key];
  const say = (txt, col) => float(c, txt, col, true);
  if (c.key === 'bran' && (force || p.hp / p.maxHp < 0.4) && !p.dead) {
    G.buffs.intercept = 5; G.interceptBy = c; placeNear(c, p.x + 20, p.y, 10); ring(p.x, p.y, p.lvv, 8, 40, '#9fc4ff'); say('Intercept!', '#9fc4ff'); sfx('heal');
  } else if (c.key === 'isla' && t && Math.hypot(t.x - c.x, t.y - c.y) < 340) {
    damage(t, c.atk * 2.2, c, {}); if (t.kind === 'boss') t.slowT = 4; else t.stunT = 2;
    ring(t.x, t.y, t.lvv, 4, 26, '#ffe08a'); say('Pinning Shot!', '#ffe08a'); sfx('shoot');
  } else if (c.key === 'mira') {
    const down = companions().find((x) => x.downed && Math.hypot(x.x - c.x, x.y - c.y) < 320);
    if (!down) { c.skill2Cd = 1; return; }
    down.downed = false; down.hp = Math.round(down.maxHp * 0.6); ring(down.x, down.y, down.lvv, 8, 60, '#a8ffb4'); burst(down.x, down.y, down.lvv, 14, '#fff3c0', 50, true); say('Second Wind!', '#a8ffb4'); sfx('heal');
  } else if (c.key === 'thorne') {
    const near = G.ents.filter((f) => hostileTo(c, f) && f.kind !== 'den' && Math.hypot(f.x - c.x, f.y - c.y) < 120);
    if (near.length < (force ? 1 : 2)) { c.skill2Cd = 1; return; }
    for (const f of near) { damage(f, c.atk * 1.6, c, { kb: 120 }); f.poisonT = 4.1; f.poisonDmg = Math.max(1, Math.round(c.atk * 0.4)); f.dotCol = '#ff5a5a'; }
    for (let k = 0; k < 12; k++) { const a = (k / 12) * TAU; G.parts.push({ x: c.x + Math.cos(a) * 20, y: c.y + Math.sin(a) * 12, z: 10, vz: 0, lv: c.lvv, col: '#d8d0e8', size: 2.5, life: 0.35, max: 0.35 }); }
    say('Fan of Knives!', '#d8d0e8'); sfx('crit');
  } else { c.skill2Cd = 1; return; }
  c.skill2Cd = sk.cd;
}

// ---- Travel loyalty and banter ----
function partyTick(dt) {
  const p = G.player;
  if (p.moving && companions().some((c) => c.kind === 'ally')) { G.loyT += dt; if (G.loyT >= 60) { G.loyT = 0; loyaltyGain(LOYALTY_GAIN.travelMinute); } }
  // speech bubbles waiting to play
  while (G.sayQ.length && G.t >= G.sayQ[0].at) {
    const q = G.sayQ.shift(), e = banterSpeaker(q.w);
    if (e) e.say = { text: q.txt, t: 3.2 };
  }
  for (const c of companions()) if (c.say && (c.say.t -= dt) <= 0) c.say = null;
  G.banterT -= dt; if (G.banterT > 0 || G.sayQ.length) return;
  const calm = !G.boss && !G.ents.some((f) => f.team === 'foe' && f.kind !== 'den' && Math.hypot(f.x - p.x, f.y - p.y) < 450);
  if (!calm) { G.banterT = 12; return; }
  const seen = (G.stats.banter = G.stats.banter || []);
  let opts = BANTER.map((b, i) => [b, i]).filter(([b]) => b.who.every((w) => banterSpeaker(w)));
  if (!opts.length) { G.banterT = 60; return; }
  if (opts.every(([, i]) => seen.includes(i))) { G.stats.banter = []; G.banterT = 120; return; }
  opts = opts.filter(([, i]) => !seen.includes(i));
  const most = Math.max(...opts.map(([b]) => b.who.length)), pool = opts.filter(([b]) => b.who.length === most || R() < 0.3);
  const [b, i] = pick(R, pool); G.stats.banter.push(i);
  b.lines.forEach(([w, txt], k) => G.sayQ.push({ w, txt, at: G.t + 0.4 + k * 2.8 }));
  G.banterT = 110 + R() * 90;
}
function banterSpeaker(w) { return companions().find((c) => !c.downed && (w === 'pet' ? c.kind === 'pet' : c.kind === 'ally' && c.key === w)); }
