import { TILE, WW, WH } from './config.js';
import { B, DEN_BY_BIOME, DEN_TYPES, VILLAGE_NAMES, SHRINE_NAMES, WARDENS, MATS, DUNGEON_NAMES, DEN_LORDS } from './data.js';
import { rng, makeNoise, hash2, clamp, pick } from './util.js';

// Prop ids
export const P = { NONE: 0, TREE: 1, PINE: 2, PALM: 3, CACTUS: 4, ROCK: 5, BUSH: 6, FLOWERS: 7, DEAD: 8, SNOWPINE: 9, REEDS: 10, BRAZIER: 11, CRYSTAL: 12, BONES: 13, SHROOMS: 14, CRATE: 15 };
export const PROP_NAMES = ['', 'tree', 'pine', 'palm', 'cactus', 'rock', 'bush', 'flowers', 'deadtree', 'snowpine', 'reeds', 'brazier', 'crystal', 'bones', 'shrooms', 'crate'];
export const SOLID = [0, 1, 1, 1, 1, 1, 0, 0, 1, 1, 0, 1, 1, 0, 0, 1];

const idx = (x, y) => y * WW + x;
const inB = (x, y) => x >= 0 && y >= 0 && x < WW && y < WH;

export function genWorld(seed) {
  const R = rng(seed);
  const nE = makeNoise(seed * 3 + 1), nR = makeNoise(seed * 3 + 2), nT = makeNoise(seed * 5 + 3), nM = makeNoise(seed * 7 + 4);
  const N = WW * WH;
  const elev = new Float32Array(N), temp = new Float32Array(N), moist = new Float32Array(N);
  const biome = new Uint8Array(N), level = new Uint8Array(N), prop = new Uint8Array(N), road = new Uint8Array(N), zone = new Uint8Array(N);
  const clear = new Uint8Array(N);

  for (let y = 0; y < WH; y++) for (let x = 0; x < WW; x++) {
    const i = idx(x, y), nx = x / WW - 0.5, ny = y / WH - 0.5, d = Math.sqrt(nx * nx + ny * ny) * 2;
    let e = nE(x / 60, y / 60, 5);
    const rn = clamp((nR(x / 46, y / 46, 3) - 0.5) * 3.2, -1, 1);
    e += Math.pow(1 - Math.abs(rn), 6) * 0.11;       // ridgelines -> mountain ranges
    e -= Math.max(0, d - 0.5) * 0.75;                  // ocean ring at the map edge
    elev[i] = e;
    temp[i] = nT(x / 95, y / 95, 3) + (y / WH - 0.5) * 0.3; // south is warmer
    moist[i] = nM(x / 70, y / 70, 4);
  }
  // Percentile thresholds keep the mix stable whatever the noise does
  const pct = (arr) => { const s = Float32Array.from(arr).sort(); return (p) => s[Math.floor(p * (s.length - 1))]; };
  const qe = pct(elev), qt = pct(temp), qm = pct(moist);
  const tDeep = qe(0.19), tShal = qe(0.225), tSand = qe(0.255), tL1 = qe(0.5), tL2 = qe(0.7), tL3 = qe(0.855), tPeak = qe(0.95);
  const cold = qt(0.17), chill = qt(0.4), hot = qt(0.76), dry = qm(0.5), wet = qm(0.74), lush = qm(0.52);

  for (let i = 0; i < N; i++) {
    const e = elev[i], t = temp[i], m = moist[i];
    let b, l;
    if (e < tDeep) { b = B.DEEP; l = 0; }
    else if (e < tShal) { b = B.SHALLOW; l = 0; }
    else if (e < tSand) { b = B.SAND; l = 0; }
    else {
      l = e < tL1 ? 0 : e < tL2 ? 1 : e < tL3 ? 2 : e < tPeak ? 3 : 4;
      if (l === 4) b = B.PEAK;
      else if (t < cold || (l >= 2 && t < chill)) b = B.SNOW;
      else if (l === 3) b = B.ROCK;
      else if (t > hot && m < dry) b = B.DESERT;
      else if (m > wet && l <= 1) b = B.SWAMP;
      else if (m > lush) b = B.FOREST;
      else b = B.GRASS;
    }
    biome[i] = b; level[i] = l;
  }

  // ---- Far-shore isles out at sea (the Shellback's reason to exist)
  let isles = 0;
  for (let tries = 0; tries < 4000 && isles < 7; tries++) {
    const cx = 10 + Math.floor(R() * (WW - 20)), cy = 10 + Math.floor(R() * (WH - 20)), rad = 3 + Math.floor(R() * 3);
    let ok = true;
    for (let y = cy - rad - 6; y <= cy + rad + 6 && ok; y++) for (let x = cx - rad - 6; x <= cx + rad + 6; x++) {
      if (!inB(x, y) || biome[idx(x, y)] !== B.DEEP) { ok = false; break; }
    }
    if (!ok) continue;
    for (let y = cy - rad - 1; y <= cy + rad + 1; y++) for (let x = cx - rad - 1; x <= cx + rad + 1; x++) {
      const d = Math.hypot(x - cx, y - cy) + (hash2(x, y, seed) - 0.5) * 1.2, i = idx(x, y);
      if (d < rad - 1.2) { biome[i] = B.GRASS; level[i] = d < rad - 2.6 ? 1 : 0; }
      else if (d < rad) { biome[i] = B.SAND; level[i] = 0; }
      else if (d < rad + 1) { biome[i] = B.SHALLOW; level[i] = 0; }
    }
    isles++;
  }

  const W = { seed, biome, level, prop, road, zone, villages: [], buildings: [], dens: [], chests: [], shrines: [], start: null };

  // ---- Reachability on foot (|dlevel|<=1, no deep water unless road, no peaks)
  const footOK = (i) => (biome[i] !== B.DEEP || road[i]) && biome[i] !== B.PEAK;
  function reach(sx, sy) {
    const seen = new Uint8Array(N), q = new Int32Array(N);
    let h = 0, t = 0; const s = idx(sx, sy); seen[s] = 1; q[t++] = s;
    while (h < t) {
      const i = q[h++], x = i % WW, y = (i / WW) | 0;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = x + dx, ny = y + dy; if (!inB(nx, ny)) continue;
        const j = idx(nx, ny); if (seen[j] || !footOK(j) || Math.abs(level[j] - level[i]) > 1) continue;
        seen[j] = 1; q[t++] = j;
      }
    }
    return seen;
  }
  const cleanAround = (cx, cy, r) => {
    for (let y = cy - r; y <= cy + r; y++) for (let x = cx - r; x <= cx + r; x++) {
      if (!inB(x, y)) return false; const b = biome[idx(x, y)];
      if (b === B.DEEP || b === B.SHALLOW || b === B.PEAK) return false;
    }
    return true;
  };

  // ---- Start village: nearest good spot to map centre
  let start = null;
  for (let r = 0; r < 120 && !start; r++) {
    for (let k = 0; k < 8 * Math.max(1, r) && !start; k++) {
      const a = (k / (8 * Math.max(1, r))) * Math.PI * 2;
      const x = Math.round(WW / 2 + Math.cos(a) * r), y = Math.round(WH / 2 + Math.sin(a) * r);
      if (!inB(x, y)) continue; const b = biome[idx(x, y)];
      if ((b === B.GRASS || b === B.FOREST) && level[idx(x, y)] <= 2 && cleanAround(x, y, 8)) start = { x, y };
    }
  }
  if (!start) start = { x: WW >> 1, y: WH >> 1 };
  const reach0 = reach(start.x, start.y);

  // ---- Villages
  const vt = [start];
  for (let tries = 0; tries < 6000 && vt.length < 6; tries++) {
    const x = 14 + Math.floor(R() * (WW - 28)), y = 14 + Math.floor(R() * (WH - 28));
    const i = idx(x, y); if (!reach0[i] || level[i] > 2) continue;
    if (vt.some((v) => Math.hypot(v.x - x, v.y - y) < 62)) continue;
    if (!cleanAround(x, y, 6)) continue;
    vt.push({ x, y });
  }
  vt.forEach((v, n) => {
    const vl = level[idx(v.x, v.y)], vb = biome[idx(v.x, v.y)];
    for (let y = v.y - 9; y <= v.y + 9; y++) for (let x = v.x - 9; x <= v.x + 9; x++) {
      if (!inB(x, y) || Math.hypot(x - v.x, y - v.y) > 9.2) continue;
      const i = idx(x, y);
      level[i] = vl; zone[i] = 1; prop[i] = 0; clear[i] = 1;
      const b = biome[i];
      if (b === B.DEEP || b === B.SHALLOW || b === B.PEAK || b === B.FOREST || b === B.SWAMP || b === B.ROCK) biome[i] = vb === B.DESERT || vb === B.SNOW ? vb : B.GRASS;
    }
    const cx = (v.x + 0.5) * TILE, cy = (v.y + 0.5) * TILE;
    const pool = vb === B.DESERT ? ['Dunecrest', 'Sunwell'] : vb === B.SNOW ? ['Frostholm', 'Rimewatch'] : VILLAGE_NAMES;
    const free = (nm) => !W.villages.some((o) => o.name === nm);
    const name = n === 0 ? 'Hearthmoor' : pool.find(free) || VILLAGE_NAMES.find(free) || 'Outpost ' + n;
    const vill = { id: n, name, x: cx, y: cy, tx: v.x, ty: v.y, biome: vb, bld: [] };
    const add = (type, ox, oy, w, d, h, door) => {
      const b = { type, x: cx + ox * TILE, y: cy + oy * TILE, w: w * TILE, d: d * TILE, h, door, v: n };
      vill.bld.push(b); W.buildings.push(b);
    };
    add('inn', -4.2, -1.6, 5, 3, 64, true);
    add('stable', 4.4, -1.6, 5, 3, 46, true);
    add('shop', -3.6, 4.6, 4, 2.6, 54, true);
    add('house', 3.8, 4.6, 3.4, 2.4, 50, false);
    add('well', 0, 0.6, 1.2, 1.0, 26, false);
    add('board', -1.9, 1.5, 1.5, 0.35, 34, true);
    W.villages.push(vill);
  });
  W.start = { x: W.villages[0].x, y: W.villages[0].y + TILE * 2.5 };

  // ---- Roads between villages (2 tiles wide, level-smoothed, bridges over water)
  function carve(ax, ay, bx, by) {
    let x = ax, y = ay, prev = level[idx(x, y)], steps = 0;
    while ((Math.abs(x - bx) + Math.abs(y - by)) > 1 && steps++ < 3000) {
      const dx = bx - x, dy = by - y, wob = (nR(x / 9, y / 9, 2) - 0.5) * 1.6;
      if (dx !== 0 && (dy === 0 || Math.abs(dx) > Math.abs(dy) * (1 + wob))) x += Math.sign(dx); else y += Math.sign(dy);
      const isWater = biome[idx(x, y)] === B.DEEP || biome[idx(x, y)] === B.SHALLOW;
      const lv = isWater ? clamp(0, prev - 1, prev + 1) : clamp(level[idx(x, y)], prev - 1, prev + 1);
      for (const [ox, oy] of [[0, 0], [1, 0], [0, 1], [1, 1]]) {
        const tx = x + ox, ty = y + oy; if (!inB(tx, ty)) continue; const i = idx(tx, ty);
        if (zone[i]) continue;
        const b = biome[i];
        road[i] = b === B.DEEP || b === B.SHALLOW ? 2 : 1;
        if (b === B.PEAK) biome[i] = B.ROCK;
        if (!(b === B.DEEP || b === B.SHALLOW)) level[i] = lv;
        prop[i] = 0; clear[i] = 1;
      }
      prev = lv;
    }
  }
  for (let i = 1; i < W.villages.length; i++) {
    let best = 0, bd = 1e9;
    for (let j = 0; j < i; j++) { const d = Math.hypot(vt[i].x - vt[j].x, vt[i].y - vt[j].y); if (d < bd) { bd = d; best = j; } }
    carve(vt[i].x, vt[i].y + 3, vt[best].x, vt[best].y + 3);
  }
  // Village approach paths connect the plaza to the road ends
  for (const v of vt) for (let y = v.y + 1; y <= v.y + 4; y++) { road[idx(v.x, y)] = 1; road[idx(v.x + 1, y)] = 1; }

  const reach1 = reach(start.x, start.y);
  const farFromVillages = (x, y, r) => W.villages.every((v) => Math.hypot(v.tx - x, v.ty - y) > r);
  const spaced = (list, x, y, r) => list.every((o) => Math.hypot(o.tx - x, o.ty - y) > r);
  const markClear = (x, y, r) => { for (let yy = y - r; yy <= y + r; yy++) for (let xx = x - r; xx <= x + r; xx++) if (inB(xx, yy)) clear[idx(xx, yy)] = 1; };
  const land = (b) => b !== B.DEEP && b !== B.SHALLOW;

  // ---- Monster dens
  for (let tries = 0; tries < 8000 && W.dens.length < 34; tries++) {
    const x = 6 + Math.floor(R() * (WW - 12)), y = 6 + Math.floor(R() * (WH - 12)), i = idx(x, y), b = biome[i];
    if (!land(b) || b === B.PEAK || zone[i] || road[i] || !reach1[i]) continue;
    if (!farFromVillages(x, y, 20) || !spaced(W.dens, x, y, 22)) continue;
    const type = pick(R, DEN_BY_BIOME[b] || ['camp']);
    W.dens.push({ id: W.dens.length, type, name: DEN_TYPES[type].name, tx: x, ty: y, x: (x + 0.5) * TILE, y: (y + 0.5) * TILE, biome: b });
    markClear(x, y, 2);
  }
  // ---- Shrines
  for (let tries = 0; tries < 6000 && W.shrines.length < 10; tries++) {
    const x = 8 + Math.floor(R() * (WW - 16)), y = 8 + Math.floor(R() * (WH - 16)), i = idx(x, y), b = biome[i];
    if (!land(b) || b === B.PEAK || zone[i] || !reach1[i]) continue;
    if (!farFromVillages(x, y, 26) || !spaced(W.shrines, x, y, 42) || !spaced(W.dens, x, y, 8)) continue;
    W.shrines.push({ id: W.shrines.length, name: SHRINE_NAMES[W.shrines.length], tx: x, ty: y, x: (x + 0.5) * TILE, y: (y + 0.5) * TILE });
    markClear(x, y, 1);
  }
  // ---- Chests: summit chests (need climbing), far-shore chests (need swimming), and wild chests
  const addChest = (x, y, cat) => {
    W.chests.push({ id: W.chests.length, cat, tx: x, ty: y, x: (x + 0.5) * TILE, y: (y + 0.5) * TILE });
    markClear(x, y, 1);
  };
  let n = 0;
  for (let tries = 0; tries < 20000 && n < 12; tries++) {
    const x = 4 + Math.floor(R() * (WW - 8)), y = 4 + Math.floor(R() * (WH - 8)), i = idx(x, y);
    if (biome[i] !== B.PEAK || !spaced(W.chests, x, y, 18)) continue;
    addChest(x, y, 'peak'); n++;
  }
  n = 0;
  for (let tries = 0; tries < 30000 && n < 10; tries++) {
    const x = 4 + Math.floor(R() * (WW - 8)), y = 4 + Math.floor(R() * (WH - 8)), i = idx(x, y), b = biome[i];
    if (!land(b) || b === B.PEAK || reach1[i] || !spaced(W.chests, x, y, 16)) continue;
    addChest(x, y, 'island'); n++;
  }
  n = 0;
  for (let tries = 0; tries < 20000 && n < 26; tries++) {
    const x = 6 + Math.floor(R() * (WW - 12)), y = 6 + Math.floor(R() * (WH - 12)), i = idx(x, y), b = biome[i];
    if (!land(b) || b === B.PEAK || zone[i] || road[i] || !reach1[i] || !spaced(W.chests, x, y, 20) || !farFromVillages(x, y, 14)) continue;
    addChest(x, y, 'wild'); n++;
  }

  // ---- Props
  for (let y = 0; y < WH; y++) for (let x = 0; x < WW; x++) {
    const i = idx(x, y); if (clear[i] || zone[i] || road[i]) continue;
    const b = biome[i], r = hash2(x, y, seed + 99), cl = nM(x / 11, y / 11, 2);
    let p = 0;
    switch (b) {
      case B.GRASS: p = r < 0.045 + (cl > 0.58 ? 0.12 : 0) ? P.TREE : r < 0.2 ? (r < 0.11 ? P.FLOWERS : P.BUSH) : r < 0.215 ? P.ROCK : 0; break;
      case B.FOREST: p = r < 0.3 + (cl > 0.55 ? 0.15 : 0) ? (hash2(x, y, 7) < 0.6 ? P.TREE : P.PINE) : r < 0.55 ? P.BUSH : 0; break;
      case B.SWAMP: p = r < 0.08 ? P.DEAD : r < 0.3 ? P.REEDS : r < 0.36 ? P.BUSH : 0; break;
      case B.DESERT: p = r < 0.035 ? P.CACTUS : r < 0.06 ? P.ROCK : r < 0.07 ? P.DEAD : 0; break;
      case B.SNOW: p = r < 0.12 + (cl > 0.6 ? 0.15 : 0) ? P.SNOWPINE : r < 0.15 ? P.ROCK : 0; break;
      case B.ROCK: p = r < 0.08 ? P.ROCK : r < 0.13 ? P.PINE : r < 0.18 ? P.BUSH : 0; break;
      case B.SAND: p = r < 0.025 ? P.PALM : r < 0.035 ? P.ROCK : 0; break;
      case B.PEAK: p = r < 0.06 ? P.ROCK : 0; break;
    }
    prop[i] = p;
  }
  W.reach = reach1;
  placeWardens(W, seed, farFromVillages, spaced, start);
  placeNodes(W, seed);
  placeLair(W, seed, farFromVillages, start);
  return W;
}

// ---------- Warden arenas (v0.2) ----------
// Placed last, from their own RNG stream, so every earlier placement (and old saves) stays identical.
function placeWardens(W, seed, farFromVillages, spaced, start) {
  const R = rng(seed * 13 + 7);
  const { biome, prop, zone, road } = W;
  W.wardens = [];
  for (const wd of WARDENS) {
    let spot = null;
    for (let pass = 0; pass < 2 && !spot; pass++) {
      for (let tries = 0; tries < 12000; tries++) {
        const x = 10 + Math.floor(R() * (WW - 20)), y = 10 + Math.floor(R() * (WH - 20)), i = idx(x, y), b = biome[i];
        const okBiome = pass === 0 ? wd.biomes.includes(b) : (wd.id === 'titan' ? b === B.PEAK || b === B.ROCK : b !== B.DEEP && b !== B.SHALLOW && b !== B.PEAK);
        if (!okBiome || zone[i] || road[i]) continue;
        if (Math.hypot(x - start.x, y - start.y) < (pass === 0 ? 55 : 40)) continue;
        if (!farFromVillages(x, y, 26) || !spaced(W.dens, x, y, 12) || !spaced(W.wardens, x, y, 45)) continue;
        if (wd.id !== 'titan' && !W.reach[i]) continue;
        spot = { x, y }; break;
      }
    }
    if (!spot) continue;
    for (let yy = spot.y - 6; yy <= spot.y + 6; yy++) for (let xx = spot.x - 6; xx <= spot.x + 6; xx++) {
      if (inB(xx, yy) && Math.hypot(xx - spot.x, yy - spot.y) <= 6.5) prop[idx(xx, yy)] = 0;
    }
    W.wardens.push({ id: wd.id, def: wd, tx: spot.x, ty: spot.y, x: (spot.x + 0.5) * TILE, y: (spot.y + 0.5) * TILE });
  }
}

// ---------- Hollowmaw's lair (v0.5) ----------
// Own stream and no edits to the map: it looks for a spot that is already clear.
function placeLair(W, seed, farFromVillages, start) {
  const R = rng(seed * 43 + 17), { biome, prop, zone, road, reach } = W;
  const clearAround = (x, y, r) => { for (let yy = y - r; yy <= y + r; yy++) for (let xx = x - r; xx <= x + r; xx++) { if (!inB(xx, yy)) return false; const i = idx(xx, yy); if (prop[i] || zone[i] || biome[i] === B.DEEP || biome[i] === B.SHALLOW || biome[i] === B.PEAK) return false; } return true; };
  W.lair = null;
  for (let pass = 0; pass < 3 && !W.lair; pass++) {
    const minStart = [90, 70, 50][pass], r = [5, 4, 3][pass];
    for (let tries = 0; tries < 8000; tries++) {
      const x = 12 + Math.floor(R() * (WW - 24)), y = 12 + Math.floor(R() * (WH - 24)), i = idx(x, y);
      if (!reach[i] || road[i] || Math.hypot(x - start.x, y - start.y) < minStart) continue;
      if (!farFromVillages(x, y, 36) || (W.wardens || []).some((w) => Math.hypot(w.tx - x, w.ty - y) < 42)) continue;
      if (W.dens.some((d) => Math.hypot(d.tx - x, d.ty - y) < 10) || !clearAround(x, y, r)) continue;
      W.lair = { tx: x, ty: y, x: (x + 0.5) * TILE, y: (y + 0.5) * TILE }; break;
    }
  }
  if (W.lair) return;
  // Crowded or watery seeds: take the reachable open tile farthest from every village.
  let best = null, bs = -1;
  for (let tries = 0; tries < 6000; tries++) {
    const x = 8 + Math.floor(R() * (WW - 16)), y = 8 + Math.floor(R() * (WH - 16)), i = idx(x, y);
    if (!reach[i] || road[i] || zone[i] || prop[i] || biome[i] === B.PEAK) continue;
    const score = Math.min(...W.villages.map((v) => Math.hypot(v.tx - x, v.ty - y)));
    if (score > bs) { bs = score; best = { x, y }; }
  }
  if (best) W.lair = { tx: best.x, ty: best.y, x: (best.x + 0.5) * TILE, y: (best.y + 0.5) * TILE };
}

// ---------- Gathering nodes (v0.3) ----------
// Own RNG stream again: older worlds keep everything else in place.
function placeNodes(W, seed) {
  const R = rng(seed * 17 + 3), { biome, prop, zone, road } = W;
  W.nodes = [];
  const kinds = Object.entries(MATS);
  for (let tries = 0; tries < 20000 && W.nodes.length < 300; tries++) {
    const x = 4 + Math.floor(R() * (WW - 8)), y = 4 + Math.floor(R() * (WH - 8)), i = idx(x, y), b = biome[i];
    if (zone[i] || road[i] || prop[i] || b === B.DEEP || b === B.SHALLOW) continue;
    const opts = kinds.filter(([, m]) => m.biomes.includes(b)); if (!opts.length) continue;
    if (W.nodes.some((n) => Math.abs(n.tx - x) < 4 && Math.abs(n.ty - y) < 4)) continue;
    if ((W.wardens || []).some((w) => Math.hypot(w.tx - x, w.ty - y) < 7)) continue;
    const [kind] = opts[Math.floor(R() * opts.length)];
    W.nodes.push({ id: W.nodes.length, kind, tx: x, ty: y, x: (x + 0.5) * TILE, y: (y + 0.5) * TILE });
  }
}

// ---------- Queries ----------
export const tileIndex = (x, y) => {
  const tx = Math.floor(x / TILE), ty = Math.floor(y / TILE);
  return tx < 0 || ty < 0 || tx >= WW || ty >= WH ? -1 : ty * WW + tx;
};
export function levelAt(W, x, y) { const i = tileIndex(x, y); return i < 0 ? 0 : W.level[i]; }
export function biomeAt(W, x, y) { const i = tileIndex(x, y); return i < 0 ? B.DEEP : W.biome[i]; }

// caps: {swim, climb, fly, fromLevel}
export function blockedAt(W, x, y, caps) {
  const i = tileIndex(x, y);
  if (i < 0) return true;
  const b = W.biome[i];
  if (b === B.CAVEWALL) return true; // cave walls stop everyone, fliers and climbers included
  if (caps.fly) return false;
  if (b === B.DEEP && !W.road[i] && !caps.swim) return true;
  if (b === B.PEAK && !caps.climb) return true;
  if (caps.fromLevel != null && !caps.climb && Math.abs(W.level[i] - caps.fromLevel) > 1) return true;
  const p = W.prop[i];
  if (p && SOLID[p]) {
    const tx = i % WW, ty = (i / WW) | 0, cx = (tx + 0.5) * TILE, cy = (ty + 0.5) * TILE;
    if ((x - cx) ** 2 + (y - cy) ** 2 < 11 * 11) return true;
  }
  for (const bd of W.buildings) {
    if (x > bd.x - bd.w / 2 && x < bd.x + bd.w / 2 && y > bd.y - bd.d && y < bd.y) return true;
  }
  return false;
}

// Is this a place someone on foot could stand?
export function footSpot(W, x, y) {
  const i = tileIndex(x, y); if (i < 0) return false;
  return !blockedAt(W, x, y, {});
}


// ---------- Dungeons (v0.4) ----------
// Each broken den opens onto a dungeon generated from (world seed, den id). It is built in a
// world-sized grid so the renderer, collision and minimap work unchanged; only a 56×56 corner is used.
const DW = 56, DH = 56, DOX = 6, DOY = 6;
const DECOR = { camp: [P.CRATE, P.BONES], lair: [P.BONES, P.BONES], bog: [P.SHROOMS, P.SHROOMS], tomb: [P.BONES, P.CRATE], ice: [P.CRYSTAL, P.BONES], crag: [P.CRYSTAL, P.CRATE], pit: [P.SHROOMS, P.BONES] };
export function genDungeon(seed, den, lvl) {
  const R = rng(seed * 31 + den.id * 101 + 5), N = WW * WH;
  const biome = new Uint8Array(N).fill(B.CAVEWALL), level = new Uint8Array(N).fill(3), prop = new Uint8Array(N), road = new Uint8Array(N), zone = new Uint8Array(N);
  const room = new Int16Array(N).fill(-1);
  const floor = (x, y, r = -1) => { if (x < DOX + 1 || y < DOY + 1 || x >= DOX + DW - 1 || y >= DOY + DH - 1) return; const i = idx(x, y); biome[i] = B.CAVE; level[i] = 0; if (r >= 0) room[i] = r; };
  // rooms
  const rooms = [];
  for (let tries = 0; tries < 400 && rooms.length < 11; tries++) {
    const w = 7 + Math.floor(R() * 5), h = 6 + Math.floor(R() * 4);
    const x = DOX + 2 + Math.floor(R() * (DW - w - 4)), y = DOY + 2 + Math.floor(R() * (DH - h - 4));
    if (rooms.some((o) => x < o.x + o.w + 3 && x + w + 3 > o.x && y < o.y + o.h + 3 && y + h + 3 > o.y)) continue;
    rooms.push({ x, y, w, h, cx: x + (w >> 1), cy: y + (h >> 1) });
  }
  rooms.forEach((r, k) => { for (let yy = r.y; yy < r.y + r.h; yy++) for (let xx = r.x; xx < r.x + r.w; xx++) floor(xx, yy, k); });
  // connect with a minimum spanning tree (Prim) plus a couple of loops
  const d2 = (a, b) => (a.cx - b.cx) ** 2 + (a.cy - b.cy) ** 2;
  const inTree = new Set([0]), edges = [];
  while (inTree.size < rooms.length) {
    let best = null;
    for (const a of inTree) for (let b = 0; b < rooms.length; b++) if (!inTree.has(b)) { const d = d2(rooms[a], rooms[b]); if (!best || d < best[2]) best = [a, b, d]; }
    inTree.add(best[1]); edges.push(best);
  }
  for (let k = 0; k < 2; k++) { const a = Math.floor(R() * rooms.length), b = Math.floor(R() * rooms.length); if (a !== b) edges.push([a, b, 0]); }
  const corridor = (a, b) => {
    let x = a.cx, y = a.cy; const horizFirst = R() < 0.5;
    const stepTo = (tx, ty) => { while (x !== tx || y !== ty) { if (x !== tx) x += Math.sign(tx - x); else y += Math.sign(ty - y); for (let o = -1; o <= 1; o++) { if (x === tx && y !== ty) floor(x + o, y); else floor(x, y + o); } } };
    if (horizFirst) { stepTo(b.cx, y); stepTo(b.cx, b.cy); } else { stepTo(x, b.cy); stepTo(b.cx, b.cy); }
  };
  for (const [a, b] of edges) corridor(rooms[a], rooms[b]);
  // graph distance from the entrance picks the boss room (the deepest)
  const adj = rooms.map(() => []); for (const [a, b] of edges) { adj[a].push(b); adj[b].push(a); }
  const entrance = 0, dist = rooms.map(() => 1e9); dist[entrance] = 0; const q = [entrance];
  while (q.length) { const a = q.shift(); for (const b of adj[a]) if (dist[b] > dist[a] + 1) { dist[b] = dist[a] + 1; q.push(b); } }
  let bossRoom = 1; for (let k = 1; k < rooms.length; k++) if (dist[k] > dist[bossRoom] || (dist[k] === dist[bossRoom] && d2(rooms[k], rooms[0]) > d2(rooms[bossRoom], rooms[0]))) bossRoom = k;
  const wc = (tx, ty) => ({ x: (tx + 0.5) * TILE, y: (ty + 0.5) * TILE });
  // props: braziers in room corners, themed clutter inside rooms
  const torches = [], decor = DECOR[den.type] || DECOR.lair;
  rooms.forEach((r, k) => {
    for (const [tx, ty] of [[r.x, r.y], [r.x + r.w - 1, r.y], [r.x, r.y + r.h - 1], [r.x + r.w - 1, r.y + r.h - 1]]) {
      if (R() < (k === bossRoom || k === entrance ? 1 : 0.6)) { prop[idx(tx, ty)] = P.BRAZIER; torches.push(wc(tx, ty)); }
    }
    for (let yy = r.y + 1; yy < r.y + r.h - 1; yy++) for (let xx = r.x + 1; xx < r.x + r.w - 1; xx++) {
      if (Math.abs(xx - r.cx) < 2 && Math.abs(yy - r.cy) < 2) continue;
      const v = R(); if (v < 0.07) prop[idx(xx, yy)] = decor[R() < 0.7 ? 0 : 1];
    }
  });
  // traps on corridor tiles (floor that belongs to no room)
  const traps = [];
  for (let tries = 0; tries < 4000 && traps.length < 7; tries++) {
    const x = DOX + Math.floor(R() * DW), y = DOY + Math.floor(R() * DH), i = idx(x, y);
    if (biome[i] !== B.CAVE || room[i] >= 0 || prop[i]) continue;
    if (traps.some((t) => Math.abs(t.tx - x) + Math.abs(t.ty - y) < 6)) continue;
    traps.push({ tx: x, ty: y, ...wc(x, y), t: R() * 2.6 });
  }
  // foes: a pack in every room except the entrance and the lair
  const spawn = (DEN_TYPES[den.type] || DEN_TYPES.lair).spawn, foes = [];
  rooms.forEach((r, k) => {
    if (k === entrance || k === bossRoom) return;
    const n = 1 + Math.floor(R() * 3);
    for (let j = 0; j < n; j++) {
      const tx = r.x + 1 + Math.floor(R() * (r.w - 2)), ty = r.y + 1 + Math.floor(R() * (r.h - 2));
      prop[idx(tx, ty)] = 0;
      foes.push({ key: spawn[Math.floor(R() * spawn.length)], ...wc(tx, ty), hx: (r.cx + 0.5) * TILE, hy: (r.cy + 0.5) * TILE, elite: R() < 0.1, room: k });
    }
  });
  const br = rooms[bossRoom], e0 = rooms[entrance];
  for (let yy = br.cy - 2; yy <= br.cy + 2; yy++) for (let xx = br.cx - 2; xx <= br.cx + 2; xx++) prop[idx(xx, yy)] = prop[idx(xx, yy)] === P.BRAZIER ? P.BRAZIER : 0;
  for (let yy = e0.cy - 2; yy <= e0.cy + 2; yy++) for (let xx = e0.cx - 2; xx <= e0.cx + 2; xx++) prop[idx(xx, yy)] = prop[idx(xx, yy)] === P.BRAZIER ? P.BRAZIER : 0;
  const lord = DEN_LORDS[den.type] || DEN_LORDS.lair;
  return {
    seed, isDungeon: true, denId: den.id, denType: den.type, name: DUNGEON_NAMES[den.type] || 'The Depths', lvl,
    biome, level, prop, road, zone, villages: [], buildings: [], dens: [], shrines: [], nodes: [], wardens: [], chests: [],
    rooms, bossRoom, traps, torches, foes, rect: { x: DOX, y: DOY, w: DW, h: DH },
    entry: { x: (e0.cx + 0.5) * TILE, y: (e0.cy + 2) * TILE }, exits: [{ x: (e0.cx + 0.5) * TILE, y: (e0.cy - 0.5) * TILE, kind: 'up' }],
    lord: { def: lord, x: (br.cx + 0.5) * TILE, y: (br.cy + 0.5) * TILE },
    start: { x: (e0.cx + 0.5) * TILE, y: (e0.cy + 2) * TILE }, reach: new Uint8Array(N).fill(1),
  };
}
