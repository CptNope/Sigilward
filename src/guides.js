// Pose guides (v0.11, ADR-0024). Every actor's vector art is drawn frame by frame, in every direction the
// game asks for, so ComfyUI can repaint the poses instead of inventing them. The same frames, packed in the
// manifest's row order, are also a ready "vector-baked" sprite sheet.
//
//   guideSpec(key)            layout: frame size, anchor, pixels per world unit, directions, animations
//   renderFrame(spec, a, d, i, k, opts)   one frame at k times the sprite resolution
//   buildGuides(key, opts)    every frame (low and high resolution), duplicates marked, a turnaround,
//                             the vector-baked sheet and its manifest entry
//
// Used by the Sprite Workshop (in the game) and tools/pose-guides.mjs (headless, for the whole cast).
import { drawEntity, drawRider, withVector, isHumanoid, isQuad, quadGait, entityHeight, lookOf } from './art.js';
import { TAU } from './config.js';
import { ENEMIES, BEASTS, MOUNTS as MOUNT_DATA } from './data.js';

export const DIRS = ['down', 'left', 'right', 'up'];
const FACE = { down: Math.PI / 2, left: Math.PI, right: 0, up: -Math.PI / 2 };
export const FPS = { idle: 6, walk: 10, attack: 14, hurt: 10, roll: 14, ride: 4, down: 1 };
const ONCE = new Set(['attack', 'hurt', 'roll', 'down']);
export const MAGENTA = '#ff00ff';
export const OUTLINE = '#150f0b'; // the polished style's outline colour

const ALLIES = ['knight', 'ranger', 'cleric', 'rogue'];
const FOES = ['bandit', 'banditArcher', 'skeleton'];
const PETS = ['wolf', 'boar', 'owl', 'lynx', 'toad', 'ram', 'crab'];
const MOUNTS = ['horse', 'goat', 'turtle', 'gryphon'];
const BOSSES = ['treant', 'wyrm', 'matriarch', 'hydra', 'titan', 'hollowmaw'];
// Animations each kind of actor plays (game.js picks idle, walk, attack, hurt, roll, ride or down)
const SETS = {
  player: { idle: 4, walk: 6, attack: 4, hurt: 2, roll: 4, ride: 2 },
  ally: { idle: 4, walk: 6, attack: 4, hurt: 2, ride: 2, down: 1 },
  foe: { idle: 4, walk: 6, attack: 4, hurt: 2 },
  folk: { idle: 4, walk: 6 },
  pet: { idle: 4, walk: 6, attack: 4, hurt: 2, down: 1 },
  beast: { idle: 4, walk: 6, attack: 4, hurt: 2 },
  mount: { idle: 4, walk: 6 },
  boss: { idle: 4, walk: 6, attack: 4 },
};
// Walk-cycle speed of each vector creature (radians of animT per cycle step), so walk frames loop cleanly
const RATE = { slime: 8, owl: 9, imp: 8, scorpion: 16, lurker: 5, golem: 6, turtle: 6, gryphon: 9, toad: 8, crab: 16,
  treant: 4, wyrm: 2.2, matriarch: 2, hydra: 2.4, titan: 5, hollowmaw: 2 };

export function roleOf(key) {
  if (key === 'hero') return 'player';
  if (ALLIES.includes(key)) return 'ally';
  if (FOES.includes(key)) return 'foe';
  if (isHumanoid(key)) return 'folk';
  if (PETS.includes(key)) return 'pet';
  if (MOUNTS.includes(key)) return 'mount';
  if (BOSSES.includes(key)) return 'boss';
  return 'beast';
}

// Pixels per world unit: a person is about 34 units tall, so 1.25 gives the 48 px frames of the art slice
const PPU = { player: 1.25, ally: 1.25, foe: 1.25, folk: 1.25, pet: 1.25, beast: 1.25, mount: 1.1, boss: 1 };

// The actor the vector art draws for one frame of one animation
function poseActor(key, anim, dir, i, n) {
  const humanoid = isHumanoid(key);
  const rate = humanoid ? 11 : isQuad(key) ? quadGait(key) : RATE[key] || 6;
  const d = ENEMIES[key] || BEASTS[key] || MOUNT_DATA[key] || {}; // the colours the game gives this creature
  const e = { art: key, face: FACE[dir], animT: 0, moving: false, hitT: 0, atkT: 0, atkDur: 0.25, wind: 0, size: 1, kind: 'guide', guide: true, col: d.col, mane: d.mane };
  const u = n > 1 ? i / n : 0;
  let tilt = 0, spin = 0, seated = false;
  if (anim === 'idle') e.animT = 1 + u * (TAU / 2.2);                       // one slow breath across the loop
  else if (anim === 'walk' || anim === 'roll') {
    e.moving = true; e.animT = 1 + u * (TAU / rate);
    // Guides exaggerate the stride: the vector legs swing too little for an edit model to copy, and it
    // paints its own generic stride in every frame instead (the first real run, 2026-12-12)
    if (anim === 'walk' && (humanoid || isQuad(key))) e.stride = humanoid ? 2.2 : 1.6;
  }
  else if (anim === 'attack') {
    if (humanoid) { e.atkT = e.atkDur * (1 - (i + 0.5) / n); }                // wind-up → swing → follow-through
    else if (i < n / 2) e.wind = 0.3; else e.atkT = e.atkDur * (1 - (i + 0.5 - n / 2) / (n / 2));
    e.animT = 1;
  } else if (anim === 'hurt') { e.animT = 1; tilt = i === 0 ? -0.22 : -0.1; } // recoil, then recover
  else if (anim === 'down') { e.animT = 1; if (humanoid) e.downed = true; else tilt = 'flat'; } // creatures lie flat, not on end
  else if (anim === 'ride') { seated = true; e.animT = 1 + u * 1.5; }
  if (anim === 'roll') spin = TAU * ((i + 0.5) / n);
  // Most creatures have no vector attack pose, so the guide adds a crouch, a lunge and a recovery
  let lunge = null;
  if (anim === 'attack' && !humanoid) lunge = [[-2, 0.95, -0.05], [3, 1, 0.14], [4, 1.02, 0.1], [1, 1, 0]][Math.min(3, Math.floor((i / n) * 4))];
  return { e, tilt, spin, seated, lunge };
}

// Draw one pose into ctx with its anchor (the feet) at x, y and k pixels per world unit
function drawPose(ctx, key, anim, dir, i, n, x, y, k) {
  const { e, tilt, spin, seated, lunge } = poseActor(key, anim, dir, i, n);
  const left = Math.cos(e.face) < 0;
  withVector('classic', () => {
    ctx.save(); ctx.translate(x, y);
    if (lunge) { ctx.translate((left ? -lunge[0] : lunge[0]) * k, 0); ctx.scale(1, lunge[1]); ctx.rotate(left ? -lunge[2] : lunge[2]); }
    if (tilt === 'flat') { ctx.scale(1.08, 0.55); ctx.rotate(left ? 0.08 : -0.08); }
    else if (tilt) ctx.rotate(left ? -tilt : tilt);
    if (spin) { const h = (entityHeight(e) * k) / 2; ctx.translate(0, -h * 0.8); ctx.rotate(left ? -spin : spin); ctx.scale(0.82, 0.82); ctx.translate(0, h * 0.8); }
    if (seated) drawRider(ctx, e, 0, 0, k); else drawEntity(ctx, e, 0, 0, k);
    ctx.restore();
  });
}

// Where the vector art puts the middle of the cape (the player's sigil) in a back view, in frame pixels
function sigilPoint(spec, anim, i) {
  const { e, tilt, spin } = poseActor(spec.key, anim, 'up', i, spec.anims[anim].frames);
  if (spin || anim === 'down' || typeof tilt !== 'number') return null;
  const t = e.animT || 0, run = e.moving ? Math.sin(t * 11) : 0, bob = e.moving ? Math.abs(Math.cos(t * 11)) * 1.6 : Math.sin(t * 2.2) * 0.5;
  let x = -run * 0.5, y = -17 - bob;
  if (tilt) { const c = Math.cos(tilt), s = Math.sin(tilt); [x, y] = [x * c - y * s, x * s + y * c]; }
  return [+(spec.anchorX + x * spec.ppu).toFixed(1), +(spec.anchorY + y * spec.ppu).toFixed(1)];
}

const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.ceil(w)); c.height = Math.max(1, Math.ceil(h)); return c; };
function alphaBox(c, cut = 128) {
  const { width: w, height: h } = c, d = c.getContext('2d').getImageData(0, 0, w, h).data;
  let x0 = w, y0 = h, x1 = -1, y1 = -1;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (d[(y * w + x) * 4 + 3] >= cut) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  return x1 < 0 ? null : [x0, y0, x1 - x0 + 1, y1 - y0 + 1];
}

// Layout for a key: measured from every frame it will need, so nothing is ever clipped
const specCache = new Map();
export function guideSpec(key) {
  if (specCache.has(key)) return specCache.get(key);
  const role = roleOf(key), dirs = isHumanoid(key) ? 4 : 1, ppu = PPU[role];
  const anims = {}; let row = 0;
  for (const [a, frames] of Object.entries(SETS[role])) { anims[a] = { row, frames, fps: FPS[a], ...(ONCE.has(a) ? { loop: false } : {}) }; row += dirs; }
  // measure on a roomy scratch canvas, anchor at (S/2, S*0.75)
  const S = Math.ceil(Math.max(256, (entityHeight({ art: key }) + 40) * ppu * 2.2)), ax = S / 2, ay = Math.round(S * 0.75);
  let L = 0, R = 0, T = 0, B = 0;
  const scratch = canvas(S, S), sc = scratch.getContext('2d');
  for (const [a, an] of Object.entries(anims)) for (const d of dirs === 4 ? DIRS : ['right']) for (let i = 0; i < an.frames; i++) {
    sc.clearRect(0, 0, S, S); drawPose(sc, key, a, d, i, an.frames, ax, ay, ppu);
    const b = alphaBox(scratch, 40); if (!b) continue;
    L = Math.max(L, ax - b[0]); R = Math.max(R, b[0] + b[2] - ax); T = Math.max(T, ay - b[1]); B = Math.max(B, b[1] + b[3] - ay);
  }
  const half = Math.ceil(Math.max(L, R)), up = Math.ceil(T) + 1, foot = Math.max(3, Math.ceil(B) + 1);
  const r8 = (v) => Math.ceil(v / 8) * 8;
  const minW = role === 'boss' ? 96 : dirs === 4 ? 48 : 48, minH = role === 'boss' ? 96 : 48;
  const frameW = Math.max(minW, r8(half * 2)), frameH = Math.max(minH, r8(up + foot));
  const spec = { key, role, dirs, ppu, frameW, frameH, anchorX: frameW / 2, anchorY: frameH - foot, anims, mirrorRight: dirs === 4 };
  specCache.set(key, spec);
  return spec;
}

// One frame at k times sprite resolution. opts.bg fills the cell; opts.outline draws a dark outline around the figure.
export function renderFrame(spec, anim, dir, i, k = 1, opts = {}) {
  const c = canvas(spec.frameW * k, spec.frameH * k), x = c.getContext('2d');
  const n = spec.anims[anim].frames;
  if (opts.outline) {
    const fig = canvas(c.width, c.height), f = fig.getContext('2d');
    drawPose(f, spec.key, anim, dir, i, n, spec.anchorX * k, spec.anchorY * k, spec.ppu * k);
    const sil = canvas(c.width, c.height), s = sil.getContext('2d');
    s.drawImage(fig, 0, 0); s.globalCompositeOperation = 'source-in'; s.fillStyle = OUTLINE; s.fillRect(0, 0, c.width, c.height);
    if (opts.bg) { x.fillStyle = opts.bg; x.fillRect(0, 0, c.width, c.height); }
    const o = Math.max(1, Math.round(k * 0.9));
    for (const [dx, dy] of [[o, 0], [-o, 0], [0, o], [0, -o], [o, o], [-o, -o], [o, -o], [-o, o]]) x.drawImage(sil, dx, dy);
    x.drawImage(fig, 0, 0);
    return c;
  }
  if (opts.bg) { x.fillStyle = opts.bg; x.fillRect(0, 0, c.width, c.height); }
  drawPose(x, spec.key, anim, dir, i, n, spec.anchorX * k, spec.anchorY * k, spec.ppu * k);
  return c;
}

// Pixel-art bake of a frame: hard alpha, colours kept, 1 px outline. Good enough to test any key as a sprite.
function bakePixel(c) {
  const w = c.width, h = c.height, x = c.getContext('2d'), im = x.getImageData(0, 0, w, h), d = im.data;
  const solid = new Uint8Array(w * h);
  for (let p = 0; p < w * h; p++) { if (d[p * 4 + 3] >= 110) { solid[p] = 1; d[p * 4 + 3] = 255; } else d[p * 4 + 3] = 0; }
  const [or, og, ob] = [0x15, 0x0f, 0x0b];
  for (let y = 0; y < h; y++) for (let X = 0; X < w; X++) {
    const p = y * w + X; if (solid[p]) continue;
    if ((X > 0 && solid[p - 1]) || (X < w - 1 && solid[p + 1]) || (y > 0 && solid[p - w]) || (y < h - 1 && solid[p + w])) { d[p * 4] = or; d[p * 4 + 1] = og; d[p * 4 + 2] = ob; d[p * 4 + 3] = 255; }
  }
  x.putImageData(im, 0, 0); return c;
}

function frameDiff(a, b) { // mean absolute RGBA difference of two same-size frames, 0..255
  const da = a.getContext('2d').getImageData(0, 0, a.width, a.height).data, db = b.getContext('2d').getImageData(0, 0, b.width, b.height).data;
  let s = 0; for (let p = 0; p < da.length; p++) s += Math.abs(da[p] - db[p]);
  return s / da.length;
}

export const frameName = (a, d, i) => `${a}_${d}_${i}`;

// One line per frame for the prompt, so each painting gets its own pose instead of a generic one
function poseWords(key, anim, i, n) {
  const u = n > 1 ? i / n : 0;
  if (anim === 'walk') {
    const humanoid = isHumanoid(key), rate = humanoid ? 11 : isQuad(key) ? quadGait(key) : RATE[key] || 6;
    const r = Math.sin(rate * 1 + u * TAU); // the leg phase poseActor draws (animT starts at 1)
    if (!humanoid && !isQuad(key)) return `step ${i + 1} of a ${n}-step walk cycle, body in exactly the sketch's position`;
    if (Math.abs(r) > 0.6) return humanoid ? 'a long stride: one leg reaching far forward, the other pushed far back, feet wide apart, exactly as in the sketch'
      : 'a long stride: front and back legs reaching far apart, exactly as in the sketch';
    return humanoid ? 'the passing pose: legs close together under the body, one knee lifted, exactly as in the sketch'
      : 'the gathered pose: legs gathered under the body, exactly as in the sketch';
  }
  if (anim === 'attack') return ['winding up, weapon drawn back', 'mid-swing, weapon sweeping through', 'follow-through, weapon fully extended', 'recovering, weapon coming back'][Math.min(3, Math.floor((i / n) * 4))];
  if (anim === 'roll') return ['diving into the roll', 'tucked and tumbling', 'upside down mid-roll', 'coming out of the roll'][Math.min(3, Math.floor((i / n) * 4))];
  if (anim === 'hurt') return i === 0 ? 'recoiling hard from a hit, leaning back' : 'recovering from the hit';
  return '';
}

// Everything the ComfyUI run needs for one key. hi: size of the square high-resolution guides.
// How alike two frames of one strip may be before the second reuses the first's painting. Idle and ride frames
// differ only by breathing, which the build step adds back by fitting each frame to its own guide box.
const SAME = { idle: 8, ride: 8 };
export function buildGuides(key, { hi = 1024, dedupe = 1.2 } = {}) {
  const spec = guideSpec(key), dirs = spec.dirs === 4 ? DIRS : ['right'];
  const K = hi / Math.max(spec.frameW, spec.frameH);
  const cols = Math.max(...Object.values(spec.anims).map((a) => a.frames));
  const sheet = canvas(cols * spec.frameW, Object.keys(spec.anims).length * spec.dirs * spec.frameH), sx = sheet.getContext('2d');
  const frames = [];
  for (const [a, an] of Object.entries(spec.anims)) dirs.forEach((d, di) => {
    const seen = [];
    for (let i = 0; i < an.frames; i++) {
      const lo = renderFrame(spec, a, d, i, 1), box = alphaBox(lo, 40);
      sx.drawImage(bakePixel(renderFrame(spec, a, d, i, 1)), i * spec.frameW, (an.row + di) * spec.frameH);
      // a frame that looks like an earlier one in the same strip reuses its picture (idle loops, mirrored legs)
      let same = null;
      for (const s of seen) if (frameDiff(s.lo, lo) < (SAME[a] ?? dedupe)) { same = s.name; break; }
      const f = { anim: a, dir: d, i, name: frameName(a, d, i), box, same, mirrorOf: spec.mirrorRight && d === 'right' ? frameName(a, 'left', i) : null, pose: poseWords(key, a, i, an.frames) };
      if (!same && !f.mirrorOf) { f.hi = centreSquare(renderFrame(spec, a, d, i, K, { bg: MAGENTA, outline: true }), hi); f.file = `hi/${f.name}.png`; }
      seen.push({ name: f.name, lo }); frames.push(f);
    }
  });
  // A turnaround: the idle pose from every direction side by side (characters), or idle, walk and attack (creatures)
  const views = spec.dirs === 4 ? DIRS.map((d) => ['idle', d, 0]) : [['idle', 'right', 0], ['walk', 'right', 1], ...(spec.anims.attack ? [['attack', 'right', Math.floor(spec.anims.attack.frames / 2)]] : [])];
  const cell = Math.round(hi * 0.5), tk = cell / Math.max(spec.frameW, spec.frameH);
  const turn = canvas(cell * views.length, cell), tx = turn.getContext('2d');
  tx.fillStyle = MAGENTA; tx.fillRect(0, 0, turn.width, turn.height);
  views.forEach(([a, d, i], n) => { const f = renderFrame(spec, a, d, i, tk, { outline: true }); tx.drawImage(f, n * cell + (cell - f.width) / 2, cell - f.height); });
  const entry = { src: `${key}.png`, frameW: spec.frameW, frameH: spec.frameH, anchorX: spec.anchorX, anchorY: spec.anchorY,
    scale: +(1 / spec.ppu).toFixed(4), pixel: true, dirs: spec.dirs, anims: spec.anims };
  if (key === 'hero' && lookOf(key)?.cape) { // the Wardrobe's sigil goes on the cape in back views
    const at = {};
    for (const [a, an] of Object.entries(spec.anims)) { const pts = [...Array(an.frames)].map((_, i) => sigilPoint(spec, a, i)); if (pts.every(Boolean)) at[a] = pts; }
    entry.sigil = { size: +(7 * spec.ppu).toFixed(2), at };
  }
  return { spec, K, hi, frames, sheet, turnaround: turn, views: views.map(([a, d]) => `${a} ${d}`), entry };
}

function centreSquare(c, size) { // pad or crop a canvas to size × size, centred, magenta around
  const out = canvas(size, size), x = out.getContext('2d');
  x.fillStyle = MAGENTA; x.fillRect(0, 0, size, size);
  x.drawImage(c, Math.round((size - c.width) / 2), Math.round((size - c.height) / 2));
  return out;
}

// One frame's guide (for repainting a single frame from the Sprite Workshop)
export function frameGuide(key, anim, dir, i, hi = 1024) {
  const spec = guideSpec(key), K = hi / Math.max(spec.frameW, spec.frameH);
  const box = alphaBox(renderFrame(spec, anim, dir, i, 1), 40);
  return { spec, box, hi: centreSquare(renderFrame(spec, anim, dir, i, K, { bg: MAGENTA, outline: true }), hi) };
}

// The data written to art/guides/<key>/guide.json, without the canvases
export function guideJSON(g) {
  const { spec, K, hi, frames, entry, views } = g;
  const off = [(hi - spec.frameW * K) / 2, (hi - spec.frameH * K) / 2];
  return {
    key: spec.key, role: spec.role, ppu: spec.ppu, frameW: spec.frameW, frameH: spec.frameH, anchorX: spec.anchorX, anchorY: spec.anchorY,
    dirs: spec.dirs, mirrorRight: spec.mirrorRight, anims: spec.anims, hi, K: +K.toFixed(4), hiOffset: off.map((v) => +v.toFixed(2)),
    turnaround: 'turnaround.png', views, vectorSheet: 'vector-sheet.png',
    frames: frames.map(({ anim, dir, i, name, box, same, mirrorOf, file, pose }) => ({ anim, dir, i, name, box, ...(same ? { same } : {}), ...(mirrorOf ? { mirrorOf } : {}), ...(file ? { file } : {}), ...(pose ? { pose } : {}) })),
    manifest: entry,
  };
}

// Every key the pose guides can draw, in the order a sprite pass would go
export const GUIDE_KEYS = ['hero', ...ALLIES, ...FOES, 'elder', 'villager0', 'villager1', 'villager2', 'villager3',
  ...PETS, 'slime', 'scorpion', 'lurker', 'imp', 'golem', ...MOUNTS, ...BOSSES];
