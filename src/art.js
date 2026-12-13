// All placeholder art is vector, drawn in code. Every drawable has a string key.
// If assets/sprites/manifest.json provides a sprite for that key, the sprite is drawn instead.
import { S, setSetting, danger } from './settings.js';
import { YSQ, TAU } from './config.js';
import { shade, rng } from './util.js';
import { BIOME } from './data.js';

// ---------------- Art style (v0.8) ----------------
// classic: the original vector art. polished: vector with outlines, cel shading, painted tiles and detailed
// buildings (the "D" candidate). sprites: sheets from the manifest wherever they exist, polished elsewhere.
export const ART = { mode: 'classic', saved: false, noOutline: false, noTiles: false, noBld: false }; // no* flags: profiling only
export const ART_MODES = ['classic', 'polished', 'sprites'];
if (ART_MODES.includes(S.art)) { ART.mode = S.art; ART.saved = true; }
export function setArtMode(m) {
  if (!ART_MODES.includes(m)) return;
  ART.mode = m; ART.saved = true;
  setSetting('art', m);
}

// ---------------- Sprite override layer ----------------
const SPR = {};
const SP = (k) => (ART.mode === 'sprites' ? SPR[k] : undefined);
export const spriteCount = () => Object.keys(SPR).length;
export const spriteKeys = () => Object.keys(SPR);
export const tileSprite = (key) => (ART.mode === 'sprites' && SPR[key]) || (ART.mode !== 'classic' && !ART.noTiles ? paintedTile(key) : null);
export async function loadSprites(base = 'assets/sprites/') {
  try {
    const r = await fetch(base + 'manifest.json', { cache: 'no-cache' });
    if (!r.ok) return;
    const m = await r.json();
    await Promise.all(Object.entries(m.sprites || {}).map(async ([k, meta]) => {
      if (!meta || !meta.src) return;
      const img = new Image(); img.src = base + meta.src;
      try { await img.decode(); SPR[k] = { img, meta }; } catch (e) { console.warn('[sprites] could not load', k, meta.src); }
    }));
  } catch (e) { /* no manifest: vector art only */ }
}
// v0.11: the Sprite Workshop swaps sheets in and out while the game runs (img may be a canvas)
export function setSprite(key, img, meta) { SPR[key] = { img, meta }; }
export function dropSprite(key) { delete SPR[key]; }
export const getSprite = (key) => SPR[key];
const dir4 = (f) => { const c = Math.cos(f), s = Math.sin(f); return Math.abs(c) > Math.abs(s) ? (c > 0 ? 2 : 1) : (s > 0 ? 0 : 3); }; // down,left,right,up
function drawSprite(ctx, sp, e, x, y, s) {
  const m = sp.meta, anims = m.anims || {};
  const name = anims[e.anim] ? e.anim : 'idle', an = anims[name] || { row: 0, frames: 1, fps: 1 };
  const fw = m.frameW, fh = m.frameH, sc = s * (m.scale || 1) * (e.size || 1);
  let row = an.row || 0, flip = false, dir = 0;
  if ((m.dirs || 1) === 4) { dir = dir4(e.face ?? Math.PI / 2); row += dir; }
  else { const left = Math.cos(e.face ?? 0) < 0; flip = m.facesLeft ? !left : left; }
  const t = e.animClock ?? 0, n = an.frames || 1;
  const prog = an.loop === false && e.animProg != null && e.anim === name ? Math.max(0, Math.min(0.999, e.animProg)) : null;
  const fr = prog != null ? Math.floor(prog * n) : an.loop === false ? Math.min(n - 1, Math.floor(t * (an.fps || 8))) : Math.floor(t * (an.fps || 8)) % n;
  const hero = e.art === 'hero';
  ctx.save(); ctx.imageSmoothingEnabled = !m.pixel; ctx.translate(x, y); if (flip) ctx.scale(-1, 1);
  const ox = -(m.anchorX ?? fw / 2) * sc, oy = -(m.anchorY ?? fh) * sc;
  ctx.drawImage(hero ? heroSheet(sp) : sp.img, fr * fw, row * fh, fw, fh, ox, oy, fw * sc, fh * sc);
  // the player's sigil on the cape, where the pose guides say the cape is (seen from behind only)
  const at = hero && dir === 3 && SIGIL && m.sigil && m.sigil.at?.[name]?.[fr];
  if (at) { const z = m.sigil.size * sc; ctx.imageSmoothingEnabled = false; ctx.drawImage(SIGIL, ox + at[0] * sc - z / 2, oy + at[1] * sc - z / 2, z, z); }
  ctx.restore();
}

// ---------------- The player's look (v0.11 Wardrobe) ----------------
// Colours and a 16 × 16 sigil, saved with the journey. Vector styles repaint the hero from HUM.hero; sprite
// sheets are recoloured through the manifest's "swap" ramps (made by the ComfyUI build step).
export const LOOK_PARTS = ['tunic', 'cape', 'hair', 'skin', 'trim', 'pants'];
let HERO0 = null, LOOK = {}, lookSig = '', SIGIL = null;
export const heroLookDefaults = () => ({ ...(HERO0 || HUM.hero) });
export function setHeroLook(look = {}) {
  HERO0 = HERO0 || { ...HUM.hero };
  LOOK = look || {};
  for (const k of LOOK_PARTS) HUM.hero[k] = /^#[0-9a-f]{6}$/i.test(LOOK[k] || '') ? LOOK[k] : HERO0[k];
  SIGIL = sigilCanvas(LOOK.sigil);
  HUM.hero.sigil = SIGIL;
  lookSig = JSON.stringify(LOOK);
}
export const sigilImage = () => SIGIL;
// A sigil is 16 rows of 16 cells, each a digit 0–8: 0 is clear, 1–8 index SIGIL_COLOURS
export const SIGIL_COLOURS = ['#f2c14e', '#f4efe4', '#e04a3f', '#4fa3f0', '#7ef08a', '#b48cf0', '#1a1408', '#8a6238'];
export function sigilCanvas(code) {
  if (typeof code !== 'string' || !/^[0-8]{256}$/.test(code) || /^0+$/.test(code) || typeof document === 'undefined') return null;
  const c = document.createElement('canvas'); c.width = c.height = 16;
  const x = c.getContext('2d');
  for (let i = 0; i < 256; i++) { const v = +code[i]; if (v) { x.fillStyle = SIGIL_COLOURS[v - 1]; x.fillRect(i % 16, i >> 4, 1, 1); } }
  return c;
}
const hexRgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
function hsl([r, g, b]) {
  r /= 255; g /= 255; b /= 255; const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, d = mx - mn;
  if (!d) return [0, 0, l];
  const s = d / (1 - Math.abs(2 * l - 1)), h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [(h * 60 + 360) % 360, s, l];
}
function rgbOf([h, s, l]) {
  const c = (1 - Math.abs(2 * l - 1)) * s, x = c * (1 - Math.abs(((h / 60) % 2) - 1)), m = l - c / 2;
  const [r, g, b] = h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x] : h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x];
  return [r, g, b].map((v) => Math.round((v + m) * 255));
}
// Each colour of a part's ramp keeps its distance in lightness and saturation from the part's base colour
function heroSheet(sp) {
  const sw = sp.meta.swap;
  if (!sw || !sw.colours || !Object.keys(LOOK).some((k) => LOOK_PARTS.includes(k) && LOOK[k])) return sp.img;
  if (sp._lookSig === lookSig && sp._lookImg) return sp._lookImg;
  const map = new Map();
  for (const [part, ramp] of Object.entries(sw.colours)) {
    const want = LOOK[part], base = sw.base?.[part]; if (!want || !base || want.toLowerCase() === base.toLowerCase()) continue;
    const B = hsl(hexRgb(base)), T = hsl(hexRgb(want));
    for (const c of ramp) {
      const C = hsl(hexRgb(c)), clamp = (v) => Math.max(0, Math.min(1, v));
      map.set(parseInt(c.slice(1), 16), rgbOf([T[0], clamp(T[1] * (B[1] > 0.05 ? 0.5 + 0.5 * C[1] / B[1] : 1)), clamp(T[2] + C[2] - B[2])]));
    }
  }
  const w = sp.img.width, h = sp.img.height, cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  const x = cv.getContext('2d'); x.drawImage(sp.img, 0, 0);
  if (map.size) {
    const im = x.getImageData(0, 0, w, h), d = im.data;
    for (let p = 0; p < d.length; p += 4) { if (!d[p + 3]) continue; const to = map.get((d[p] << 16) | (d[p + 1] << 8) | d[p + 2]); if (to) { d[p] = to[0]; d[p + 1] = to[1]; d[p + 2] = to[2]; } }
    x.putImageData(im, 0, 0);
  }
  sp._lookSig = lookSig; sp._lookImg = cv;
  return cv;
}

// ---------------- helpers ----------------
let FL = false; // hit flash
let NOSHADOW = false; // polished prop cache draws shadows live, not into the cache
const C = (c) => (FL ? '#ffffff' : c);
function ell(ctx, x, y, rx, ry, fill) { ctx.beginPath(); ctx.ellipse(x, y, Math.max(0.1, rx), Math.max(0.1, ry), 0, 0, TAU); ctx.fillStyle = fill; ctx.fill(); }
function circ(ctx, x, y, r, fill) { ell(ctx, x, y, r, r, fill); }
function rr(ctx, x, y, w, h, r) { ctx.beginPath(); ctx.roundRect ? ctx.roundRect(x, y, w, h, r) : ctx.rect(x, y, w, h); }
function poly(ctx, pts, fill) { ctx.beginPath(); ctx.moveTo(pts[0], pts[1]); for (let i = 2; i < pts.length; i += 2) ctx.lineTo(pts[i], pts[i + 1]); ctx.closePath(); ctx.fillStyle = fill; ctx.fill(); }
function line(ctx, x1, y1, x2, y2, w, col) { ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.lineWidth = w; ctx.strokeStyle = col; ctx.lineCap = 'round'; ctx.stroke(); }
export function groundShadow(ctx, x, y, r, s, a = 0.26) { if (NOSHADOW) return; ell(ctx, x, y, r * s, r * s * YSQ * 0.55, `rgba(10,14,20,${a})`); }

// ---------------- Humanoids ----------------
const HUM = {
  hero:   { skin: '#f0c8a0', tunic: '#2f6fb0', trim: '#f2c14e', pants: '#383c52', boots: '#4a3020', hair: '#5a3a22', cape: '#b8343a', weapon: 'sword' },
  knight: { skin: '#e8b890', tunic: '#98a2ad', trim: '#e2d8bd', pants: '#4f5660', boots: '#3a3f48', helm: '#bcc3cb', plume: '#c23b3b', weapon: 'sword', shield: '#2f5a94' },
  ranger: { skin: '#d9a878', tunic: '#4f7a3a', trim: '#c9a35a', pants: '#5a4630', boots: '#3b2b1c', hood: '#355d2b', weapon: 'bow', cape: '#2f5226' },
  cleric: { skin: '#f3d3b3', tunic: '#ece6d8', trim: '#d6a63a', pants: '#cfc6b2', boots: '#8b6b45', hood: '#f7f2e6', weapon: 'staff', orb: '#ffe27a' },
  rogue:  { skin: '#c99772', tunic: '#3b3448', trim: '#8a3d5a', pants: '#2a2533', boots: '#1e1a24', hood: '#2d2738', mask: true, weapon: 'daggers' },
  bandit: { skin: '#d8a47c', tunic: '#8a3d2f', trim: '#c9a35a', pants: '#4a3a2c', boots: '#2e2219', hair: '#2a1c14', band: '#5a1d16', weapon: 'axe' },
  banditArcher: { skin: '#d8a47c', tunic: '#6b4a2f', pants: '#3e352a', boots: '#2e2219', hood: '#5a3b24', weapon: 'bow' },
  skeleton: { skin: '#ebe5cf', tunic: '#d8d1b8', pants: '#c7bfa4', boots: '#b5ad92', bones: true, weapon: 'sword', eye: '#ff4a3a' },
  villager0: { skin: '#f0c8a0', tunic: '#b5654a', pants: '#5a4a3a', hair: '#7a4a2a', weapon: null, apron: '#e9dcc0' },
  villager1: { skin: '#c99772', tunic: '#4a7aa0', pants: '#3e3a44', hair: '#1f1a18', weapon: null },
  villager2: { skin: '#e4b58e', tunic: '#7f8c3f', pants: '#4b3d2c', hair: '#c9a35a', weapon: null, apron: '#e9dcc0' },
  villager3: { skin: '#a8754f', tunic: '#a0477a', pants: '#3a3030', hair: '#e8e2d6', weapon: null },
  elder: { skin: '#e8c4a0', tunic: '#5f4a8a', trim: '#d6a63a', pants: '#5f4a8a', boots: '#3a2a20', hair: '#efece6', weapon: 'staff', orb: '#9ad4ff', robe: true, belt: '#d6a63a' },
};
// v0.5: named villagers register their looks from story.js as 'npc_<id>'
export function addLooks(list) { for (const n of list) HUM['npc_' + n.id] = n.look; }

function weapon(ctx, e, o, H) {
  const sh = { x: 3, y: -20 + H };
  const p = e.atkT > 0 ? 1 - e.atkT / (e.atkDur || 0.25) : -1;
  const w = o.weapon;
  if (!w) { line(ctx, sh.x, sh.y, sh.x + 2, sh.y + 8, 3, C(o.tunic)); circ(ctx, sh.x + 2, sh.y + 9, 1.8, C(o.skin)); return; }
  if (w === 'bow') {
    const draw = p >= 0 ? Math.sin(p * Math.PI) : 0;
    line(ctx, sh.x, sh.y, sh.x + 8, sh.y - 1, 3, C(o.tunic));
    ctx.beginPath(); ctx.arc(sh.x + 6, sh.y - 1, 9, -1.25, 1.25); ctx.lineWidth = 2; ctx.strokeStyle = C('#7a4f28'); ctx.stroke();
    const sx = sh.x + 6 + Math.cos(1.25) * 9;
    line(ctx, sx, sh.y - 1 - Math.sin(1.25) * 9, sh.x + 6 - draw * 6 + 0.5, sh.y - 1, 0.8, '#eee');
    line(ctx, sh.x + 6 - draw * 6 + 0.5, sh.y - 1, sx, sh.y - 1 + Math.sin(1.25) * 9, 0.8, '#eee');
    circ(ctx, sh.x + 8, sh.y - 1, 1.9, C(o.skin));
    return;
  }
  if (w === 'staff') {
    const lift = p >= 0 ? Math.sin(p * Math.PI) * 6 : 0;
    line(ctx, sh.x, sh.y, sh.x + 5, sh.y + 3 - lift, 3, C(o.tunic));
    line(ctx, sh.x + 6, sh.y + 14 - lift, sh.x + 6, sh.y - 16 - lift, 2.2, C('#8a6238'));
    circ(ctx, sh.x + 6, sh.y - 17 - lift, 3.2, C(o.orb || '#9ad4ff'));
    circ(ctx, sh.x + 5.2, sh.y - 18 - lift, 1.1, '#fff');
    circ(ctx, sh.x + 5, sh.y + 3 - lift, 1.9, C(o.skin));
    return;
  }
  // swung weapons
  const ang = p >= 0 ? -2.0 + (1 - (1 - p) * (1 - p)) * 3.4 : 1.15 + Math.sin((e.animT || 0) * 2) * 0.05;
  const hx = sh.x + Math.cos(ang) * 6, hy = sh.y + Math.sin(ang) * 6;
  line(ctx, sh.x, sh.y, hx, hy, 3, C(o.tunic));
  const L = w === 'daggers' ? 8 : w === 'axe' ? 13 : 15;
  const tx = hx + Math.cos(ang) * L, ty = hy + Math.sin(ang) * L;
  if (p >= 0 && p < 0.9 && !e.guide) { // the swoosh is an effect: pose guides leave it out
    ctx.beginPath(); ctx.arc(sh.x, sh.y, L + 6, -2.0, ang); ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(255,255,255,0.45)'; ctx.stroke();
  }
  if (w === 'axe') {
    line(ctx, hx, hy, tx, ty, 2.2, C('#7a5230'));
    ctx.save(); ctx.translate(tx, ty); ctx.rotate(ang);
    poly(ctx, [-3, -1, 2, -6, 4, 0, 2, 6, -3, 1], C('#c9cfd6')); ctx.restore();
  } else {
    line(ctx, hx, hy, tx, ty, w === 'daggers' ? 1.8 : 2.4, C('#e2e8ef'));
    line(ctx, hx + Math.cos(ang + 1.57) * 3, hy + Math.sin(ang + 1.57) * 3, hx - Math.cos(ang + 1.57) * 3, hy - Math.sin(ang + 1.57) * 3, 1.6, C('#c9a35a'));
    if (w === 'daggers') line(ctx, -3, -14 + H, -6, -8 + H, 1.8, C('#e2e8ef'));
  }
  circ(ctx, hx, hy, 1.9, C(o.skin));
}

function humanoid(ctx, e, o) {
  const t = e.animT || 0, mv = e.moving, run = mv ? Math.sin(t * 11) * (e.stride || 1) : 0; // stride: pose guides only (v0.11)
  const bob = mv ? Math.abs(Math.cos(t * 11)) * 1.6 : Math.sin(t * 2.2) * 0.5;
  const back = Math.sin(e.face) < -0.5, front = Math.sin(e.face) > 0.6;
  const H = -bob;
  if (o.robe && !o.seated) {
    poly(ctx, [-5.5, -14 + H, 5.5, -14 + H, 8, -1, -8, -1], C(o.tunic));
    ctx.fillStyle = C(shade(o.tunic, -0.2)); ctx.fillRect(-8, -3, 16, 2);
    ctx.fillStyle = C(o.boots); ctx.fillRect(-5 + run * 2, -1.5, 4, 1.5); ctx.fillRect(1 - run * 2, -1.5, 4, 1.5);
  } else if (!o.seated) {
    line(ctx, -2.2, -11 + H, -2.2 + run * 3, -1.5, 3.4, C(o.pants));
    line(ctx, 2.2, -11 + H, 2.2 - run * 3, -1.5, 3.4, C(o.pants));
    ctx.fillStyle = C(o.boots || '#3a2a20'); ctx.fillRect(-4.2 + run * 3, -2.6, 4.2, 2.6); ctx.fillRect(0.2 - run * 3, -2.6, 4.2, 2.6);
  } else {
    line(ctx, -1, -11 + H, 4, -6 + H, 3.4, C(o.pants)); line(ctx, 4, -6 + H, 3, 0 + H, 3.2, C(o.pants));
  }
  if (o.cape && !back) poly(ctx, [-4, -23 + H, 3, -23 + H, 3 - run, -8 + H, -7 - run * 1.5, -8 + H], C(o.cape));
  if (o.shield && back) { rr(ctx, -7, -22 + H, 9, 11, 3); ctx.fillStyle = C(o.shield); ctx.fill(); }
  // torso
  rr(ctx, -5.5, -24 + H, 11, 14, 3); ctx.fillStyle = C(o.tunic); ctx.fill();
  if (o.bones) { for (let k = 0; k < 3; k++) line(ctx, -4, -21 + k * 3 + H, 4, -21 + k * 3 + H, 1.2, C('#a39b82')); }
  if (o.apron) { rr(ctx, -4, -17 + H, 8, 8, 2); ctx.fillStyle = C(o.apron); ctx.fill(); }
  if (o.trim) { ctx.fillStyle = C(o.trim); ctx.fillRect(-0.9, -24 + H, 1.8, 10); }
  ctx.fillStyle = C(o.belt || '#5a3b22'); ctx.fillRect(-5.5, -13.5 + H, 11, 2);
  // head
  const hy = -29 + H;
  circ(ctx, 0, hy, 5.3, C(o.skin));
  if (o.helm) {
    ctx.beginPath(); ctx.arc(0, hy - 0.8, 6.1, Math.PI, 0); ctx.lineTo(6.1, hy + 2); ctx.lineTo(-6.1, hy + 2); ctx.closePath(); ctx.fillStyle = C(o.helm); ctx.fill();
    if (!back) { ctx.fillStyle = C('#20242a'); ctx.fillRect(front ? -3.5 : 0.5, hy - 0.5, front ? 7 : 5.4, 1.6); }
    poly(ctx, [-1, hy - 6.6, 1, hy - 6.6, -3 - (e.moving ? run : 0), hy - 11, -5, hy - 9], C(o.plume));
  } else if (o.hood) {
    ctx.beginPath(); ctx.arc(0, hy - 0.5, 6.4, Math.PI * 0.85, Math.PI * 2.15); ctx.lineTo(back ? 6 : 2.5, hy + 5); ctx.lineTo(-6.3, hy + 5); ctx.closePath(); ctx.fillStyle = C(o.hood); ctx.fill();
    if (back) circ(ctx, 0, hy, 6, C(o.hood));
    if (o.mask && !back) { ctx.fillStyle = C('#1a161f'); ctx.fillRect(front ? -4 : -1, hy + 1, front ? 8 : 6.5, 3); }
  } else if (o.hair) {
    ctx.beginPath(); ctx.arc(0, hy - 0.6, 5.7, Math.PI, 0); ctx.fillStyle = C(o.hair); ctx.fill();
    if (back) circ(ctx, 0, hy, 5.5, C(o.hair)); else ctx.fillRect(-5.7, hy - 1, 2.6, 4.5);
    if (o.band) { ctx.fillStyle = C(o.band); ctx.fillRect(-5.7, hy - 3.2, 11.4, 1.8); }
  }
  if (!back) {
    ctx.fillStyle = C(o.eye || '#1b1b1b');
    if (front) { ctx.fillRect(-2.6, hy - 0.8, 1.5, 1.8); ctx.fillRect(1.1, hy - 0.8, 1.5, 1.8); }
    else { ctx.fillRect(1.7, hy - 0.8, 1.5, 1.8); ctx.fillRect(3.9, hy - 0.8, 1.3, 1.8); }
  }
  if (o.cape && back) {
    poly(ctx, [-5, -24 + H, 5, -24 + H, 6 - run, -9 + H, -6 - run, -9 + H], C(o.cape));
    if (o.sigil && !FL) { ctx.save(); ctx.imageSmoothingEnabled = false; ctx.drawImage(o.sigil, -3.5 - run * 0.5, -20.5 + H, 7, 7); ctx.restore(); } // v0.11: the player's sigil
  }
  if (o.shield && !back) { rr(ctx, -9, -22 + H, 8, 11, 3); ctx.fillStyle = C(o.shield); ctx.fill(); circ(ctx, -5, -16.5 + H, 1.6, C('#d9c27a')); }
  weapon(ctx, e, o, H);
}

// ---------------- Quadrupeds ----------------
const QUAD = {
  horse: { len: 28, h: 12, leg: 13, hr: 4.6, neck: 9, ears: 'point', tail: 'long', gait: 13 },
  goat:  { len: 22, h: 12, leg: 10, hr: 4.2, neck: 6, ears: 'flop', tail: 'short', horns: true, beard: true, gait: 12 },
  boar:  { len: 23, h: 13, leg: 6, hr: 5, neck: 1, ears: 'point', tail: 'curl', tusks: true, bristle: true, gait: 14 },
  wolf:  { len: 22, h: 9, leg: 10, hr: 4.2, neck: 3, ears: 'point', tail: 'bushy', snout: 1.3, gait: 15 },
  lynx:  { len: 21, h: 9, leg: 10, hr: 4.4, neck: 3, ears: 'tuft', tail: 'short', spots: true, gait: 15 },
  ram:   { len: 24, h: 13, leg: 9, hr: 4.8, neck: 4, ears: 'flop', tail: 'short', horns: true, gait: 12 },
};
function quad(ctx, e, q, col, mane) {
  const t = e.animT || 0, mv = e.moving, ph = t * q.gait;
  const L = q.len, Hh = q.h, lg = q.leg;
  const by = -lg - Hh * 0.45 + (mv ? -Math.abs(Math.sin(ph)) * 1.4 : Math.sin(t * 2) * 0.3);
  const dark = shade(col, -0.35), belly = shade(col, 0.25);
  const legX = [-L * 0.33, L * 0.3];
  const sw = (k) => (mv ? Math.sin(ph + k) * 4 * (e.stride || 1) : 0);
  // far legs
  for (let i = 0; i < 2; i++) line(ctx, legX[i] + 2, by + Hh * 0.2, legX[i] + 2 + sw(i ? 0 : Math.PI), -1, q.leg > 8 ? 2.8 : 3.4, C(dark));
  // tail
  const tx = -L / 2, ty = by - Hh * 0.2, wag = Math.sin(t * 6) * 2;
  if (q.tail === 'long') { ctx.beginPath(); ctx.moveTo(tx, ty); ctx.quadraticCurveTo(tx - 7, ty + 2, tx - 5 + wag * 0.4, ty + 13); ctx.lineWidth = 3.5; ctx.strokeStyle = C(mane); ctx.lineCap = 'round'; ctx.stroke(); }
  else if (q.tail === 'bushy') ell(ctx, tx - 5, ty + 1 + wag * 0.3, 6, 2.8, C(col));
  else if (q.tail === 'curl') { ctx.beginPath(); ctx.arc(tx - 2, ty, 2.5, 0, 5); ctx.lineWidth = 1.5; ctx.strokeStyle = C(dark); ctx.stroke(); }
  else ell(ctx, tx - 2, ty - 1, 3, 2, C(col));
  // body
  ell(ctx, 0, by, L / 2, Hh / 2, C(col));
  ell(ctx, 1, by + Hh * 0.22, L * 0.36, Hh * 0.22, C(belly));
  if (q.spots) for (let k = 0; k < 5; k++) circ(ctx, -8 + k * 4, by - 2 + (k % 2) * 3, 1.1, C(dark));
  if (q.bristle) for (let k = 0; k < 6; k++) line(ctx, -8 + k * 3, by - Hh / 2 + 1, -9 + k * 3, by - Hh / 2 - 2.5, 1.4, C(dark));
  // near legs
  for (let i = 0; i < 2; i++) line(ctx, legX[i], by + Hh * 0.2, legX[i] + sw(i ? Math.PI : 0), -1, q.leg > 8 ? 3 : 3.6, C(shade(col, -0.15)));
  // neck & head
  const nx = L / 2 - 3, ny = by - Hh * 0.2, hx = L / 2 + 3, hy = by - q.neck - 3;
  if (q.neck > 2) { ctx.beginPath(); ctx.moveTo(nx - 4, ny + 3); ctx.lineTo(nx + 1, ny - 4); ctx.lineTo(hx + 1, hy - 1); ctx.lineTo(hx + 3, hy + 4); ctx.closePath(); ctx.fillStyle = C(col); ctx.fill(); }
  if (mane && (q.neck > 6)) line(ctx, nx - 3, ny - 1, hx - 1, hy - 3, 3, C(mane));
  ell(ctx, hx, hy, q.hr * 1.1, q.hr, C(col));
  ell(ctx, hx + q.hr * (q.snout || 1), hy + 1.4, q.hr * 0.85, q.hr * 0.6, C(belly));
  circ(ctx, hx + q.hr * (q.snout || 1) + q.hr * 0.7, hy + 0.8, 1, C('#222'));
  circ(ctx, hx + 1.2, hy - 1.2, 1.1, C(e.team === 'foe' ? '#ffd23a' : '#151515'));
  if (q.ears === 'point' || q.ears === 'tuft') { poly(ctx, [hx - 2.5, hy - q.hr + 1, hx - 0.5, hy - q.hr - 4.5, hx + 1, hy - q.hr + 1], C(dark)); if (q.ears === 'tuft') line(ctx, hx - 0.5, hy - q.hr - 4.5, hx - 0.2, hy - q.hr - 7, 1, C('#222')); }
  if (q.ears === 'flop') ell(ctx, hx - 2.5, hy - 1, 3, 1.4, C(dark));
  if (q.horns) { ctx.beginPath(); ctx.arc(hx - 2, hy - q.hr + 1, 4.5, Math.PI * 1.1, Math.PI * 1.9); ctx.lineWidth = 2.2; ctx.strokeStyle = C('#8a7a62'); ctx.stroke(); }
  if (q.beard) poly(ctx, [hx + 2, hy + 3, hx + 4, hy + 3, hx + 3, hy + 7], C('#f5f0e6'));
  if (q.tusks) { line(ctx, hx + q.hr + 1, hy + 2.5, hx + q.hr + 3, hy - 0.5, 1.4, C('#f3ecd8')); }
}

function turtle(ctx, e, col, rim) {
  const t = e.animT || 0, mv = e.moving, sw = mv ? Math.sin(t * 8) * 2.5 : 0;
  const skin = '#8aa070';
  for (const [lx, k] of [[-9, 1], [9, -1]]) { ell(ctx, lx + sw * k, -2, 3.5, 2.6, C(shade(skin, -0.2))); }
  ell(ctx, 18 + sw * 0.3, -8, 5, 4, C(skin)); circ(ctx, 20.5, -9, 1.1, C('#111'));
  ctx.beginPath(); ctx.ellipse(0, -5, 17, 13, 0, Math.PI, 0); ctx.closePath(); ctx.fillStyle = C(col); ctx.fill();
  ctx.fillStyle = C(rim); ctx.fillRect(-17, -6, 34, 3);
  ctx.strokeStyle = C(shade(col, -0.3)); ctx.lineWidth = 1.2;
  ctx.beginPath(); ctx.moveTo(-8, -6); ctx.lineTo(-5, -15); ctx.lineTo(5, -15); ctx.lineTo(8, -6); ctx.moveTo(-5, -15); ctx.lineTo(-12, -11); ctx.moveTo(5, -15); ctx.lineTo(12, -11); ctx.stroke();
  for (const [lx, k] of [[-11, -1], [11, 1]]) ell(ctx, lx + sw * k, 0, 3.8, 2.8, C(skin));
}

// ---------------- Creatures ----------------
function slime(ctx, e, col) {
  const t = e.animT || 0, sq = Math.sin(t * (e.moving ? 9 : 3)) * 0.12;
  const w = 13 * (1 + sq), h = 12 * (1 - sq);
  ctx.beginPath(); ctx.moveTo(-w, 0); ctx.bezierCurveTo(-w, -h * 1.4, w, -h * 1.4, w, 0); ctx.closePath();
  ctx.fillStyle = C(col); ctx.globalAlpha = FL ? 1 : 0.9; ctx.fill(); ctx.globalAlpha = 1;
  ell(ctx, -4, -h * 0.75, 3.5, 2, 'rgba(255,255,255,.55)');
  const side = Math.cos(e.face) >= 0 ? 1 : -1;
  ctx.fillStyle = C('#1b2a1f'); ctx.fillRect(1 * side - 1, -h * 0.55, 2, 3); ctx.fillRect(5 * side - 1, -h * 0.55, 2, 3);
}
// v0.6 pets
function toad(ctx, e, col) {
  const t = e.animT || 0, hop = e.moving ? Math.abs(Math.sin(t * 9)) * 6 : 0, puff = 1 + Math.sin(t * 2.4) * 0.05, dk = shade(col, -0.3);
  ctx.save(); ctx.translate(0, -hop);
  ell(ctx, -9, -2, 6, 3, C(dk)); ell(ctx, 9, -2, 6, 3, C(dk));
  ell(ctx, 0, -8, 13 * puff, 9 * puff, C(col)); ell(ctx, 3, -5, 8, 4, C(shade(col, 0.35)));
  for (const [x, y] of [[-6, -12], [1, -14], [-2, -8]]) circ(ctx, x, y, 1.6, C(dk));
  circ(ctx, 7, -15, 3.6, C(col)); circ(ctx, 12, -14, 3.2, C(col));
  circ(ctx, 7.6, -16, 1.8, C('#f2e15a')); circ(ctx, 12.4, -15, 1.6, C('#f2e15a')); circ(ctx, 8, -16, 0.8, C('#141414')); circ(ctx, 12.7, -15, 0.7, C('#141414'));
  ctx.beginPath(); ctx.arc(11, -9, 4, 0.1, 1.6); ctx.lineWidth = 1.2; ctx.strokeStyle = C(dk); ctx.stroke();
  if (e.atkT > 0) line(ctx, 14, -9, 14 + 50 * Math.sin((e.atkT / (e.atkDur || 0.25)) * Math.PI), -8, 2.4, C('#e88aa0'));
  ctx.restore();
}
function crab(ctx, e, col) {
  const t = e.animT || 0, mv = e.moving, sc = mv ? Math.sin(t * 16) * 2 : 0, dk = shade(col, -0.3), sh = e.shellT > 0;
  for (let k = 0; k < 3; k++) for (const s of [-1, 1]) line(ctx, s * (6 + k * 2), -4, s * (13 + k * 2) + (k % 2 ? sc : -sc), 0, 1.8, C(dk));
  ell(ctx, 0, -7, 13, 8, C(col)); ell(ctx, 0, -9, 10, 5, C(shade(col, 0.15)));
  if (sh) { ctx.beginPath(); ctx.ellipse(0, -8, 17, 12, 0, 0, TAU); ctx.lineWidth = 2; ctx.strokeStyle = C('rgba(255,200,160,.8)'); ctx.stroke(); }
  for (const s of [-1, 1]) {
    const up = e.atkT > 0 ? -5 : 0;
    line(ctx, s * 9, -8, s * 15, -14 + up, 2.4, C(dk));
    ell(ctx, s * 17, -16 + up, 5, 3.6, C(col)); poly(ctx, [s * 19, -18 + up, s * 24, -21 + up, s * 21, -15 + up], C(dk));
  }
  line(ctx, -3, -14, -4, -19, 1.2, C(dk)); line(ctx, 3, -14, 4, -19, 1.2, C(dk));
  circ(ctx, -4, -19.5, 1.6, C('#141414')); circ(ctx, 4, -19.5, 1.6, C('#141414'));
}
function owl(ctx, e, col) {
  const t = e.animT || 0, fl = Math.sin(t * 14) * 0.6, hov = -18 + Math.sin(t * 3) * 2;
  ctx.save(); ctx.translate(0, hov);
  ctx.save(); ctx.rotate(-0.4 - fl); ell(ctx, -7, -2, 8, 3.5, C(shade(col, -0.2))); ctx.restore();
  ctx.save(); ctx.rotate(0.4 + fl); ell(ctx, 7, -2, 8, 3.5, C(shade(col, -0.2))); ctx.restore();
  ell(ctx, 0, 0, 6.5, 8, C(col)); ell(ctx, 0, 2, 4.5, 5, C(shade(col, 0.35)));
  circ(ctx, -2.4, -3.5, 2.4, C('#fff3c0')); circ(ctx, 2.4, -3.5, 2.4, C('#fff3c0'));
  circ(ctx, -2.2, -3.4, 1.2, C('#1a1a1a')); circ(ctx, 2.6, -3.4, 1.2, C('#1a1a1a'));
  poly(ctx, [-1, -1.5, 1, -1.5, 0, 1], C('#e0a43a'));
  poly(ctx, [-5, -6, -3.5, -10, -2, -6.5], C(shade(col, -0.25))); poly(ctx, [5, -6, 3.5, -10, 2, -6.5], C(shade(col, -0.25)));
  ctx.restore();
}
function imp(ctx, e) {
  const t = e.animT || 0, fl = Math.sin(t * 16) * 0.5, hov = -16 + Math.sin(t * 3.4) * 2.5;
  ctx.save(); ctx.translate(0, hov);
  for (const k of [-1, 1]) { ctx.save(); ctx.scale(k, 1); ctx.rotate(-0.3 - fl); poly(ctx, [0, -4, 12, -10, 9, -2, 13, 1, 2, 0], C('#7fc4e8')); ctx.restore(); }
  ell(ctx, 0, 0, 5.5, 7, C('#9fdcf5')); circ(ctx, 0, -8, 4.6, C('#bfeaff'));
  poly(ctx, [-3, -11, -5, -16, -1, -12], C('#e6f7ff')); poly(ctx, [3, -11, 5, -16, 1, -12], C('#e6f7ff'));
  circ(ctx, -1.6, -8.5, 1, C('#1d4c8f')); circ(ctx, 1.8, -8.5, 1, C('#1d4c8f'));
  line(ctx, 0, 6, -2, 12, 1.4, C('#7fc4e8'));
  ctx.restore();
}
function scorpion(ctx, e) {
  const t = e.animT || 0, mv = e.moving, col = '#b5733a', dk = '#7d4a22';
  for (let k = 0; k < 3; k++) { const s = mv ? Math.sin(t * 16 + k) * 2 : 0; line(ctx, -4 + k * 4, -4, -7 + k * 4 + s, 0, 1.6, C(dk)); line(ctx, -2 + k * 4, -4, 1 + k * 4 - s, 0, 1.6, C(dk)); }
  ell(ctx, 0, -5, 9, 4, C(col)); ell(ctx, 9, -5, 3.5, 3, C(col));
  line(ctx, 11, -5, 17, -8, 2.2, C(dk)); ell(ctx, 18.5, -8.5, 3, 2, C(col));
  const sway = Math.sin(t * 3) * 0.15;
  ctx.save(); ctx.translate(-8, -6); ctx.rotate(sway);
  for (let k = 0; k < 4; k++) { const a = -0.4 - k * 0.55; circ(ctx, Math.cos(a) * (3 + k * 2.5) - k * 2, Math.sin(a) * (3 + k * 3.5), 3 - k * 0.3, C(k % 2 ? col : shade(col, -0.1))); }
  poly(ctx, [-4, -14, -1, -17, 1, -13], C('#2b1a10'));
  ctx.restore();
  circ(ctx, 11, -6.5, 0.9, C('#200'));
}
function lurker(ctx, e) {
  const t = e.animT || 0, p = Math.sin(t * 2.5) * 1.5;
  for (let k = 0; k < 4; k++) { const a = k * 1.6 + t; line(ctx, -10 + k * 7, -2, -12 + k * 7 + Math.sin(a) * 4, 2, 2.4, C('#3d4a2c')); }
  ctx.beginPath(); ctx.moveTo(-16, 0); ctx.bezierCurveTo(-16, -22 - p, 16, -22 - p, 16, 0); ctx.closePath(); ctx.fillStyle = C('#4b5a36'); ctx.fill();
  for (let k = 0; k < 5; k++) circ(ctx, -9 + k * 4.5, -9 - (k % 2) * 4, 2.2, C('#6b7d45'));
  circ(ctx, -4, -12 - p * 0.5, 2.6, C('#f0e050')); circ(ctx, 4, -12 - p * 0.5, 2.6, C('#f0e050'));
  circ(ctx, -4, -12 - p * 0.5, 1, C('#222')); circ(ctx, 4, -12 - p * 0.5, 1, C('#222'));
}
function golem(ctx, e) {
  const t = e.animT || 0, mv = e.moving, st = mv ? Math.sin(t * 6) * 2 : 0, rock = '#7d7a70', dk = '#5c5a52', glow = e.wind > 0 ? '#ffde6a' : '#ff9a3a';
  rr(ctx, -10, -14 + Math.max(0, st), 7, 14, 2); ctx.fillStyle = C(dk); ctx.fill();
  rr(ctx, 3, -14 + Math.max(0, -st), 7, 14, 2); ctx.fillStyle = C(dk); ctx.fill();
  rr(ctx, -14, -38, 28, 26, 5); ctx.fillStyle = C(rock); ctx.fill();
  ctx.strokeStyle = C(glow); ctx.lineWidth = 1.3; ctx.beginPath(); ctx.moveTo(-6, -30); ctx.lineTo(-2, -24); ctx.lineTo(-5, -18); ctx.moveTo(6, -34); ctx.lineTo(3, -27); ctx.stroke();
  rr(ctx, -7, -48, 14, 11, 3); ctx.fillStyle = C(shade(rock, 0.1)); ctx.fill();
  ctx.fillStyle = C(glow); ctx.fillRect(-4.5, -44, 3, 2.2); ctx.fillRect(1.5, -44, 3, 2.2);
  const arm = e.wind > 0 ? -10 : 0;
  ell(ctx, -18, -26 + arm + st, 6, 9, C(dk)); ell(ctx, 18, -26 + arm - st, 6, 9, C(dk));
}

// ---------------- Gryphon ----------------
function gryphon(ctx, e, col = '#c99a5a', head = '#f4efe4') {
  const t = e.animT || 0, air = (e.z || 0) > 4, mv = e.moving, ph = t * (air ? 9 : mv ? 13 : 2);
  const flap = air ? Math.sin(ph) : mv ? Math.sin(ph) * 0.3 - 0.2 : -0.5;
  const dark = shade(col, -0.3), by = -14;
  // far wing
  ctx.save(); ctx.translate(-2, by - 6); ctx.rotate(-0.4 - flap * 0.8);
  poly(ctx, [0, 0, -6, -26, 6, -32, 20, -24, 22, -10, 10, -2], C(shade(head, -0.15))); ctx.restore();
  const sw = (k) => (mv && !air ? Math.sin(ph + k) * 4 : air ? 2 : 0);
  line(ctx, -9, by + 3, -9 + sw(0), -1, 3.2, C(dark)); line(ctx, 9, by + 3, 9 + sw(Math.PI), -1, 3.2, C(dark));
  ctx.beginPath(); ctx.moveTo(-14, by); ctx.quadraticCurveTo(-24, by - 6, -24 + Math.sin(t * 5) * 2, by + 6); ctx.lineWidth = 2.5; ctx.strokeStyle = C(dark); ctx.stroke();
  circ(ctx, -24 + Math.sin(t * 5) * 2, by + 7, 2.5, C(dark));
  ell(ctx, 0, by, 15, 7.5, C(col)); ell(ctx, 3, by + 3, 10, 3.5, C(shade(col, 0.2)));
  line(ctx, -7, by + 3, -7 - sw(Math.PI), -1, 3.4, C(shade(col, -0.12))); line(ctx, 10, by + 3, 11 - sw(0), -1, 3, C('#e0b040'));
  // eagle chest + head
  ell(ctx, 13, by - 4, 6, 7, C(head)); ell(ctx, 17, by - 12, 5.5, 5, C(head));
  poly(ctx, [21, by - 13, 27, by - 11, 21, by - 9], C('#e8a830')); circ(ctx, 18.5, by - 13.5, 1.1, C('#141414'));
  poly(ctx, [14, by - 16, 12, by - 21, 16, by - 17], C(head));
  // near wing
  ctx.save(); ctx.translate(2, by - 5); ctx.rotate(-0.25 - flap);
  poly(ctx, [0, 0, -4, -28, 8, -36, 24, -28, 27, -12, 12, -2], C(head));
  ctx.strokeStyle = C(shade(head, -0.25)); ctx.lineWidth = 1; for (let k = 0; k < 3; k++) { ctx.beginPath(); ctx.moveTo(4 + k * 6, -4); ctx.lineTo(4 + k * 7, -26 + k * 2); ctx.stroke(); }
  ctx.restore();
}

// ---------------- Warden bosses ----------------
function treant(ctx, e) {
  const t = e.animT || 0, sw = Math.sin(t * 1.5) * 2, up = e.wind > 0 || e.atkT > 0 ? -16 : 0, st = e.moving ? Math.sin(t * 4) * 3 : 0;
  const bark = '#6b4a2e', dk = '#4e3520';
  poly(ctx, [-22, 0, -12, -28, -2, -28, -8 + st, 0], C(dk)); poly(ctx, [8 - st, 0, 2, -28, 12, -28, 22, 0], C(dk));
  for (let k = 0; k < 3; k++) line(ctx, -26 + k * 20, 0, -34 + k * 26, 2, 3, C(dk));
  poly(ctx, [-22, -24, 22, -24, 17, -76, -17, -76], C(bark));
  for (let k = 0; k < 4; k++) line(ctx, -12 + k * 8, -28, -10 + k * 7, -70, 1.5, C(dk));
  ell(ctx, -12, -40, 6, 4, C('#5a8a3a')); ell(ctx, 10, -66, 5, 3, C('#5a8a3a'));
  for (const k of [-1, 1]) {
    const ax = k * 40, ay = -50 + up + sw * k;
    line(ctx, k * 15, -62, ax, ay, 8, C(bark)); line(ctx, ax, ay, ax + k * 8, ay - 16, 4.5, C(bark)); line(ctx, ax, ay, ax + k * 12, ay + 4, 3.5, C(bark));
    circ(ctx, ax + k * 8, ay - 20, 10, C('#2f6b34')); circ(ctx, ax + k * 12, ay - 24, 5, C('#4b8f39'));
  }
  const glow = e.wind > 0 || e.phase > 0 ? '#f2ff6a' : '#c8f060';
  circ(ctx, -7, -58, 3.4, C(glow)); circ(ctx, 7, -58, 3.4, C(glow));
  ctx.beginPath(); ctx.arc(0, -47, 6, 0.2, Math.PI - 0.2); ctx.lineWidth = 2.5; ctx.strokeStyle = C('#2a1a10'); ctx.stroke();
  circ(ctx, -16, -82, 17, C('#2f6b34')); circ(ctx, 14, -84, 18, C('#2f6b34')); circ(ctx, sw, -98, 19, C('#3f8a40')); circ(ctx, -5 + sw, -102, 9, C('#5aa64f'));
  for (let k = 0; k < 5; k++) circ(ctx, -18 + k * 9, -88 - (k % 2) * 10, 2, C(k % 2 ? '#f07aa0' : '#f2e15a'));
}
function wyrm(ctx, e) {
  const t = e.animT || 0, sway = Math.sin(t * 2.2) * 4, lunge = e.wind > 0 ? 10 : 0;
  ell(ctx, 0, -2, 40, 11, C('#d9b06a')); ell(ctx, 0, -3, 30, 7, C('#b98a4a'));
  let hx = 0, hy = 0;
  for (let k = 0; k < 7; k++) {
    const f = k / 6, x = -14 + f * 26 + Math.sin(t * 2 + k * 0.8) * 2.5 + lunge * f + sway * f, y = -4 - f * 62 + Math.sin(t * 3 + k) * 1.5, r = 15 - f * 3.5;
    circ(ctx, x, y, r, C(k % 2 ? '#c9963a' : '#b07d34'));
    ctx.fillStyle = C('#8a5f28'); ctx.fillRect(x - r * 0.8, y - 1, r * 1.6, 2);
    hx = x; hy = y;
  }
  ell(ctx, hx + 8, hy - 2, 15, 11, C('#d0a048'));
  const open = e.wind > 0 ? 6 : 2;
  poly(ctx, [hx + 16, hy - 6, hx + 30, hy - 10 - open, hx + 22, hy - 2], C('#f0e0b0'));
  poly(ctx, [hx + 16, hy + 2, hx + 30, hy + 6 + open, hx + 22, hy - 1], C('#f0e0b0'));
  ell(ctx, hx + 20, hy - 2, 5, open * 0.7, C('#3a1a10'));
  circ(ctx, hx + 6, hy - 7, 2.6, C('#ff5a2a')); circ(ctx, hx + 12, hy - 8, 2, C('#ff5a2a'));
}
function matriarch(ctx, e) {
  const t = e.animT || 0, hov = -16 + Math.sin(t * 2) * 3, up = e.wind > 0 ? -10 : 0;
  ctx.save(); ctx.translate(0, hov);
  for (const k of [-1, 1]) { ctx.save(); ctx.scale(k, 1); ctx.rotate(-0.2 + Math.sin(t * 3) * 0.1); poly(ctx, [4, -40, 34, -62, 30, -40, 38, -30, 8, -28], C('rgba(190,234,255,.8)')); ctx.restore(); }
  poly(ctx, [-14, -24, 14, -24, 20, 4, -20, 4], C('#bfe6fa')); poly(ctx, [-8, -24, 8, -24, 10, 4, -10, 4], C('#e6f7ff'));
  rr(ctx, -9, -44, 18, 22, 5); ctx.fillStyle = C('#9fd6f0'); ctx.fill();
  for (const k of [-1, 1]) { line(ctx, k * 8, -40, k * 18, -52 + up, 3.5, C('#9fd6f0')); circ(ctx, k * 18, -53 + up, 2.6, C('#e6f7ff')); }
  circ(ctx, 0, -52, 7.5, C('#dff4ff'));
  for (let k = 0; k < 5; k++) poly(ctx, [-8 + k * 4, -58, -6 + k * 4, -68 - (k === 2 ? 6 : k % 2 ? 0 : 3), -4 + k * 4, -58], C('#ffffff'));
  circ(ctx, -2.5, -52, 1.3, C('#1d4c8f')); circ(ctx, 2.8, -52, 1.3, C('#1d4c8f'));
  for (let k = 0; k < 4; k++) { const a = t * 1.6 + (k * TAU) / 4, sx = Math.cos(a) * 30, sy = -34 + Math.sin(a) * 10; poly(ctx, [sx, sy - 7, sx + 3.5, sy, sx, sy + 7, sx - 3.5, sy], C('#e6f7ff')); }
  ctx.restore();
}
function hydra(ctx, e) {
  const t = e.animT || 0, col = '#557a38', belly = '#9ab060', dk = '#3d5a28';
  for (let k = 0; k < 4; k++) line(ctx, -22 + k * 14, -4, -26 + k * 14 + Math.sin(t * 3 + k) * 4, 2, 5, C(dk));
  ell(ctx, 0, -14, 34, 16, C(col)); ell(ctx, 4, -8, 24, 7, C(belly));
  const heads = [[-18, -48, 0], [4, -62, 1.3], [22, -46, 2.6]];
  for (const [hx0, hy0, ph] of heads) {
    const bob = Math.sin(t * 2.4 + ph) * 4, lunge = e.wind > 0 ? 6 : 0, hx = hx0 + lunge, hy = hy0 + bob;
    ctx.beginPath(); ctx.moveTo(hx0 * 0.4, -22); ctx.quadraticCurveTo(hx0 * 0.6 - 6, (hy - 22) / 2 - 8, hx, hy); ctx.lineWidth = 9; ctx.strokeStyle = C(col); ctx.lineCap = 'round'; ctx.stroke();
    ell(ctx, hx + 4, hy, 9, 6, C(col)); poly(ctx, [hx + 8, hy - 3, hx + 18, hy + (e.wind > 0 ? -2 : 0), hx + 8, hy + 3], C(dk));
    circ(ctx, hx + 5, hy - 2.5, 1.8, C('#f0e050'));
    poly(ctx, [hx - 2, hy - 5, hx - 6, hy - 11, hx + 1, hy - 6], C(dk));
  }
  for (let k = 0; k < 6; k++) circ(ctx, -20 + k * 8, -22 - (k % 2) * 4, 2.4, C('#6f8f45'));
}
function titan(ctx, e) {
  const t = e.animT || 0, st = e.moving ? Math.sin(t * 5) * 3 : 0, rock = '#7d8494', dk = '#5a606e', glow = e.wind > 0 || e.dash > 0 ? '#ffffff' : '#bcd4ff';
  rr(ctx, -16, -22 + Math.max(0, st), 12, 22, 3); ctx.fillStyle = C(dk); ctx.fill();
  rr(ctx, 4, -22 + Math.max(0, -st), 12, 22, 3); ctx.fillStyle = C(dk); ctx.fill();
  rr(ctx, -22, -66, 44, 46, 8); ctx.fillStyle = C(rock); ctx.fill();
  rr(ctx, -30, -72, 18, 14, 5); ctx.fillStyle = C(shade(rock, 0.1)); ctx.fill(); rr(ctx, 12, -72, 18, 14, 5); ctx.fill();
  ctx.strokeStyle = C(glow); ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(-8, -60); ctx.lineTo(-2, -48); ctx.lineTo(-8, -38); ctx.lineTo(0, -28); ctx.moveTo(10, -62); ctx.lineTo(5, -52); ctx.lineTo(12, -44); ctx.stroke();
  rr(ctx, -10, -86, 20, 16, 4); ctx.fillStyle = C(shade(rock, 0.15)); ctx.fill();
  for (let k = 0; k < 3; k++) poly(ctx, [-9 + k * 7, -86, -6 + k * 7, -96 - (k === 1 ? 5 : 0), -3 + k * 7, -86], C(dk));
  ctx.fillStyle = C(glow); ctx.fillRect(-6, -80, 4, 3); ctx.fillRect(2, -80, 4, 3);
  const arm = e.wind > 0 ? -16 : 0;
  ell(ctx, -30, -44 + arm + st, 9, 14, C(dk)); ell(ctx, 30, -44 + arm - st, 9, 14, C(dk));
  if (e.wind > 0 && Math.floor(t * 20) % 2) { line(ctx, 30, -60 + arm, 38, -80, 1.5, '#fff'); line(ctx, -30, -60 + arm, -40, -76, 1.5, '#fff'); }
}

// ---------------- Hollowmaw (v0.5 post-game) ----------------
const SIGIL_COLS = ['#7fd05a', '#e0b050', '#9fdcff', '#8aa04a', '#c8d4ff'];
function hollowmaw(ctx, e) {
  const t = e.animT || 0, hov = -22 + Math.sin(t * 1.6) * 4, open = e.wind > 0 ? 1 : 0.35 + Math.sin(t * 2.3) * 0.1;
  // tendrils
  for (let k = 0; k < 7; k++) {
    const x0 = -26 + k * 8.5, sw = Math.sin(t * 2.4 + k * 1.3) * 6;
    ctx.beginPath(); ctx.moveTo(x0, hov - 6); ctx.quadraticCurveTo(x0 + sw, hov + 14, x0 - sw * 0.6, 0 - (k % 2) * 3);
    ctx.lineWidth = 5 - (k % 3); ctx.lineCap = 'round'; ctx.strokeStyle = C(k % 2 ? '#2a1c3a' : '#3a2650'); ctx.stroke();
  }
  ctx.save(); ctx.translate(0, hov);
  // body
  ell(ctx, 0, -40, 38, 42, C('#241830')); ell(ctx, -4, -46, 30, 32, C('#33224a'));
  for (let k = 0; k < 5; k++) { ctx.beginPath(); ctx.arc(0, -36, 18 + k * 4.5, Math.PI * 1.15, Math.PI * 1.85); ctx.lineWidth = 1.6; ctx.strokeStyle = C('rgba(160,120,220,.35)'); ctx.stroke(); }
  // maw
  const mh = 10 + open * 16;
  ell(ctx, 4, -30, 20, mh, C('#0c0610'));
  for (let k = 0; k < 7; k++) {
    const tx = -12 + k * 5.5;
    poly(ctx, [tx, -30 - mh + 2, tx + 2.6, -30 - mh + 9, tx + 5, -30 - mh + 2], C('#e8dcf0'));
    poly(ctx, [tx, -30 + mh - 2, tx + 2.6, -30 + mh - 9, tx + 5, -30 + mh - 2], C('#d8cce4'));
  }
  if (e.wind > 0) circ(ctx, 4, -30, 6 + Math.sin(t * 30) * 2, C('#b080ff'));
  // eyes
  for (const [ex, ey, r] of [[-18, -62, 3.4], [-4, -70, 4.2], [12, -66, 3.2], [22, -54, 2.4]]) { circ(ctx, ex, ey, r + 2.5, C('rgba(176,128,255,.35)')); circ(ctx, ex, ey, r, C('#d8b8ff')); circ(ctx, ex + 0.6, ey, r * 0.4, C('#1a0a24')); }
  // the five stolen sigils, orbiting (one dims per phase)
  for (let k = 0; k < 5; k++) {
    const a = t * 0.9 + (k * TAU) / 5, x = Math.cos(a) * 50, y = -40 + Math.sin(a) * 14, lit = k >= (e.phase || 0);
    circ(ctx, x, y, lit ? 7 : 4, C(lit ? SIGIL_COLS[k] + '55' : 'rgba(80,70,90,.4)'));
    poly(ctx, [x, y - 5, x + 3.5, y, x, y + 5, x - 3.5, y], C(lit ? SIGIL_COLS[k] : '#5a5064'));
  }
  ctx.restore();
}

// ---------------- Entity dispatcher ----------------
const ENTITY_H = { toad: 22, crab: 22, ram: 30, hollowmaw: 112, treant: 104, wyrm: 80, matriarch: 92, hydra: 74, titan: 100, gryphon: 36, slime: 22, owl: 34, imp: 34, golem: 52, lurker: 26, scorpion: 22, turtle: 22, horse: 34, goat: 30, boar: 22, wolf: 24, lynx: 24, den: 40 };
export const entityHeight = (e) => (e.riding ? 50 : ENTITY_H[e.art] || 38) * (e.size || 1);

// v0.11: pose guides (guides.js) and the Sprite Workshop draw the vector art on purpose, whatever the
// art style or the manifest says. withVector() switches the style for one call and always restores it.
export function withVector(mode, fn) { const keep = ART.mode; ART.mode = mode; try { return fn(); } finally { ART.mode = keep; } }
export const isHumanoid = (k) => !!HUM[k];
export const isQuad = (k) => !!QUAD[k];
export const quadGait = (k) => QUAD[k]?.gait;
export const humanoidKeys = () => Object.keys(HUM);
export const lookOf = (k) => HUM[k];
// A rider on its own (the mount is a separate sheet): the seated pose drawEntityRaw uses on a mount
export function drawRider(ctx, e, x, y, s) {
  ctx.save(); ctx.translate(x, y); ctx.scale(Math.cos(e.face) < 0 ? -s : s, s);
  humanoid(ctx, { ...e, moving: false }, { ...HUM[e.art], seated: true });
  ctx.restore();
}

const MOUNT_LOOK = { horse: ['#8a5a3b', '#2b1d14'], goat: ['#ddd6c6', '#6a6156'], turtle: ['#5f8f5a', '#8a6b3e'], gryphon: ['#c99a5a', '#f4efe4'] };
const ALLY_HORSE = { knight: ['#e6e1d6', '#8a8070'], ranger: ['#6b4a30', '#2a1d12'], cleric: ['#f2ece0', '#c9b98e'], rogue: ['#2e2a30', '#151316'] };
export function drawMountBody(ctx, e, key, col, mane) {
  if (key === 'turtle') turtle(ctx, e, col, mane);
  else if (key === 'gryphon') gryphon(ctx, e, col, mane);
  else quad(ctx, e, QUAD[key], col, mane);
}
const SEAT = { horse: 22, goat: 19, turtle: 16, gryphon: 21 };

function drawEntityRaw(ctx, e, x, y, s) {
  const sp = SP(e.art);
  if (sp && !e.riding) { drawSprite(ctx, sp, e, x, y, s); return; }
  FL = e.hitT > 0 && (S.flash ? Math.floor(e.hitT * 30) % 2 === 0 : e.hitT > 0.1);
  ctx.save(); ctx.translate(x, y);
  const sz = s * (e.size || 1);
  const left = Math.cos(e.face) < 0;
  if (e.downed) { ctx.scale(sz, sz); ctx.rotate(-1.4); ctx.translate(10, 4); ctx.globalAlpha = 0.85; }
  else ctx.scale(left ? -sz : sz, sz);
  if (e.riding) {
    const mk = e.riding, look = e.kind === 'ally' && mk === 'horse' ? ALLY_HORSE[e.art] || MOUNT_LOOK[mk] : MOUNT_LOOK[mk];
    const msp = SP(mk);
    if (msp) { ctx.restore(); drawSprite(ctx, msp, e, x, y, s); ctx.save(); ctx.translate(x, y); ctx.scale(left ? -sz : sz, sz); }
    else drawMountBody(ctx, e, mk, look[0], look[1]);
    ctx.translate(-1, -SEAT[mk]);
    const rsp = SP(e.art);
    if (rsp) { ctx.restore(); drawSprite(ctx, rsp, { ...e, anim: 'ride' in (rsp.meta.anims || {}) ? 'ride' : 'idle' }, x, y - SEAT[mk] * s, s); FL = false; return; }
    humanoid(ctx, { ...e, moving: false }, { ...HUM[e.art], seated: true });
  } else if (HUM[e.art]) humanoid(ctx, e, HUM[e.art]);
  else if (QUAD[e.art]) quad(ctx, e, QUAD[e.art], e.col || MOUNT_LOOK[e.art]?.[0] || '#888', e.mane || MOUNT_LOOK[e.art]?.[1] || '#333');
  else switch (e.art) {
    case 'turtle': turtle(ctx, e, '#5f8f5a', '#8a6b3e'); break;
    case 'gryphon': gryphon(ctx, e); break;
    case 'treant': treant(ctx, e); break;
    case 'wyrm': wyrm(ctx, e); break;
    case 'matriarch': matriarch(ctx, e); break;
    case 'hydra': hydra(ctx, e); break;
    case 'titan': titan(ctx, e); break;
    case 'hollowmaw': hollowmaw(ctx, e); break;
    case 'slime': slime(ctx, e, e.col || '#7bd389'); break;
    case 'owl': owl(ctx, e, e.col || '#a58463'); break;
    case 'toad': toad(ctx, e, e.col || '#6f8a3a'); break;
    case 'crab': crab(ctx, e, e.col || '#d0603a'); break;
    case 'imp': imp(ctx, e); break;
    case 'scorpion': scorpion(ctx, e); break;
    case 'lurker': lurker(ctx, e); break;
    case 'golem': golem(ctx, e); break;
  }
  if (e.elite && !FL) { // crown
    const h = -(ENTITY_H[e.art] || 38) - 4;
    poly(ctx, [-5, h, -5, h - 5, -2.5, h - 2.5, 0, h - 6, 2.5, h - 2.5, 5, h - 5, 5, h], '#f2c14e');
  }
  ctx.restore();
  FL = false;
}

// Polished style: draw the vector art to a scratch canvas, shade it, then stamp a dark outline around it.
let scr = null, scrC = null, sil = null, silC = null, budget = 4;
export function artFrame() { budget = 4; } // render() calls this once per frame
function scratch(w, h) {
  if (!scr || scr.width < w || scr.height < h) {
    const W = Math.max(w, scr ? scr.width : 0, 64), H = Math.max(h, scr ? scr.height : 0, 64);
    scr = document.createElement('canvas'); scr.width = W; scr.height = H; scrC = scr.getContext('2d');
    sil = document.createElement('canvas'); sil.width = W; sil.height = H; silC = sil.getContext('2d');
  }
}
export function drawEntity(ctx, e, x, y, s) {
  if (ART.mode === 'classic' || ART.noOutline || typeof document === 'undefined' || (SP(e.art) && !e.riding)) { drawEntityRaw(ctx, e, x, y, s); return; }
  // Each actor keeps its outlined image and redraws it at most 20 times a second (sprite-like timing);
  // the position still updates every frame. Throwaway objects (portraits) just render once.
  const now = performance.now(), oc = e._oc;
  const fresh = oc && Math.abs(oc.s - s) < s * 0.02 && oc.hit === (e.hitT > 0);
  if (fresh && (now - oc.t < 66 || (budget <= 0 && e.kind !== 'player'))) { ctx.drawImage(oc.cv, 0, 0, oc.W, oc.H, x - oc.W / 2, y - (oc.H - oc.foot), oc.W, oc.H); return; }
  if (e.kind !== 'player') budget--;
  const h = entityHeight(e) * s, foot = Math.ceil(10 * s), wide = e.riding || e.kind === 'boss' || e.art === 'gryphon' || e.art === 'hollowmaw';
  const W = Math.ceil(Math.max((wide ? 110 : 60) * s, h * (wide ? 1.7 : 1.25))), H = Math.ceil(h + (wide ? 34 : 20) * s + foot);
  scratch(W, H);
  scrC.clearRect(0, 0, W, H);
  drawEntityRaw(scrC, e, W / 2, H - foot, s);
  // cel shading: warm light from above, cool shade at the feet
  scrC.save(); scrC.globalCompositeOperation = 'source-atop';
  const g = scrC.createLinearGradient(0, H - foot - h, 0, H - foot);
  g.addColorStop(0, 'rgba(255,240,205,.20)'); g.addColorStop(0.5, 'rgba(255,255,255,0)'); g.addColorStop(1, 'rgba(24,18,44,.26)');
  scrC.fillStyle = g; scrC.fillRect(0, 0, W, H); scrC.restore();
  // silhouette for the outline
  silC.clearRect(0, 0, W, H); silC.globalCompositeOperation = 'source-over'; silC.drawImage(scr, 0, 0, W, H, 0, 0, W, H);
  silC.globalCompositeOperation = 'source-in'; silC.fillStyle = '#150f0b'; silC.fillRect(0, 0, W, H); silC.globalCompositeOperation = 'source-over';
  // compose into the actor's own cache
  let c = oc;
  if (!c || c.cv.width < W || c.cv.height < H) { const cv = document.createElement('canvas'); cv.width = W; cv.height = H; c = e._oc = { cv, cx: cv.getContext('2d') }; }
  const o = Math.max(1.5, 0.75 * s), X = c.cx;
  X.clearRect(0, 0, c.cv.width, c.cv.height);
  for (const [dx, dy] of [[o, 0], [-o, 0], [0, o], [0, -o]]) X.drawImage(sil, 0, 0, W, H, dx, dy, W, H);
  X.drawImage(scr, 0, 0, W, H, 0, 0, W, H);
  Object.assign(c, { s, t: now, W, H, foot, hit: e.hitT > 0 });
  ctx.drawImage(c.cv, 0, 0, W, H, x - W / 2, y - (H - foot), W, H);
}

// Painted ground textures for the polished style: 4 variants per biome, generated once
const PAINTED = {};
function paintedTile(key) {
  if (key in PAINTED) return PAINTED[key];
  const b = { tile_sand: 2, tile_grass: 3, tile_forest: 4, tile_swamp: 5, tile_desert: 6, tile_snow: 7, tile_rock: 8, tile_peak: 9, tile_cave: 10, tile_cavewall: 11 }[key];
  if (b == null || typeof document === 'undefined') return (PAINTED[key] = null); // water stays animated in code
  const FW = 64, FH = 48, N = 4, cv = document.createElement('canvas'); cv.width = FW * N; cv.height = FH;
  const c = cv.getContext('2d'), base = BIOME[b].c, alt = BIOME[b].c2, R = rng(9000 + b * 31);
  for (let v = 0; v < N; v++) {
    const ox = v * FW;
    c.save(); c.beginPath(); c.rect(ox, 0, FW, FH); c.clip();
    c.fillStyle = base; c.fillRect(ox, 0, FW, FH);
    // soft colour blobs
    for (let k = 0; k < 9; k++) { c.globalAlpha = 0.22 + R() * 0.18; c.fillStyle = R() < 0.5 ? alt : shade(base, (R() - 0.5) * 0.12); c.beginPath(); c.ellipse(ox + R() * FW, R() * FH, 8 + R() * 14, 5 + R() * 9, 0, 0, TAU); c.fill(); }
    c.globalAlpha = 1;
    const dk = shade(base, -0.22), lt = shade(base, 0.16), px = () => ox + 3 + R() * (FW - 6), py = () => 3 + R() * (FH - 6);
    if (b === 3 || b === 4 || b === 5) { // grass, forest, fen: blades and tufts
      for (let k = 0; k < (b === 4 ? 10 : 16); k++) { const x = px(), y = py(), hgt = 3 + R() * 4; c.strokeStyle = R() < 0.6 ? dk : lt; c.lineWidth = 1.2; c.beginPath(); c.moveTo(x, y); c.lineTo(x - 1 + R() * 2, y - hgt); c.moveTo(x + 2, y); c.lineTo(x + 2.5 + R() * 2, y - hgt * 0.8); c.stroke(); }
      if (b === 3 && R() < 0.7) for (let k = 0; k < 3; k++) { c.fillStyle = ['#f6f0dc', '#f2d24a', '#e88aa0'][Math.floor(R() * 3)]; c.beginPath(); c.arc(px(), py(), 1.3, 0, TAU); c.fill(); }
      if (b === 4) for (let k = 0; k < 6; k++) { c.fillStyle = R() < 0.5 ? '#6b5a32' : shade(base, -0.3); c.beginPath(); c.ellipse(px(), py(), 2 + R() * 2, 1 + R(), R() * 3, 0, TAU); c.fill(); }
      if (b === 5) for (let k = 0; k < 2; k++) { const x = px(), y = py(); c.fillStyle = shade(base, -0.35); c.beginPath(); c.ellipse(x, y, 6 + R() * 5, 2.5 + R() * 2, 0, 0, TAU); c.fill(); c.fillStyle = 'rgba(200,230,255,.25)'; c.fillRect(x - 3, y - 1, 4, 1); }
    } else if (b === 2 || b === 6) { // sand, desert: speckles and wind ripples
      for (let k = 0; k < 28; k++) { c.fillStyle = R() < 0.5 ? dk : lt; c.fillRect(px(), py(), 1.2, 1.2); }
      c.strokeStyle = shade(base, -0.12); c.lineWidth = 1.1;
      for (let k = 0; k < (b === 6 ? 4 : 2); k++) { const y = py(), x = ox + R() * 20; c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + 14, y - 3, x + 30 + R() * 10, y); c.stroke(); }
    } else if (b === 7) { // snow: blue shadows and glints
      for (let k = 0; k < 5; k++) { c.fillStyle = 'rgba(120,150,200,.16)'; c.beginPath(); c.ellipse(px(), py(), 6 + R() * 8, 2 + R() * 3, 0, 0, TAU); c.fill(); }
      for (let k = 0; k < 7; k++) { c.fillStyle = '#ffffff'; c.fillRect(px(), py(), 1.4, 1.4); }
    } else { // rock, peak, cave: cracks and pebbles
      c.strokeStyle = shade(base, -0.3); c.lineWidth = 1;
      for (let k = 0; k < 3; k++) { let x = px(), y = py(); c.beginPath(); c.moveTo(x, y); for (let j = 0; j < 3; j++) { x += (R() - 0.5) * 14; y += (R() - 0.3) * 8; c.lineTo(x, y); } c.stroke(); }
      for (let k = 0; k < 8; k++) { const x = px(), y = py(), r = 1 + R() * 2.2; c.fillStyle = dk; c.beginPath(); c.ellipse(x, y + 0.6, r, r * 0.7, 0, 0, TAU); c.fill(); c.fillStyle = lt; c.beginPath(); c.ellipse(x - 0.4, y, r * 0.8, r * 0.55, 0, 0, TAU); c.fill(); }
      if (b === 9) for (let k = 0; k < 3; k++) { c.fillStyle = 'rgba(240,246,255,.75)'; c.beginPath(); c.ellipse(px(), py(), 5 + R() * 6, 2 + R() * 2, 0, 0, TAU); c.fill(); }
    }
    c.restore();
  }
  return (PAINTED[key] = { img: cv, meta: { frameW: FW, frameH: FH, variants: N, pixel: false, painted: true } });
}
// The painted atlas pre-scaled to the on-screen tile size, so each tile is a plain copy (rebuilt when zoom settles elsewhere)
export function scaledTile(tex, w, h) {
  const m = tex.meta, sc = tex.scaled;
  if (sc && sc.w === w && sc.h === h) return sc;
  const cv = document.createElement('canvas'); cv.width = w * m.variants; cv.height = h;
  const c = cv.getContext('2d'); c.imageSmoothingQuality = 'high';
  for (let v = 0; v < m.variants; v++) c.drawImage(tex.img, v * m.frameW, 0, m.frameW, m.frameH, v * w, 0, w, h);
  return (tex.scaled = { w, h, cv });
}

// Companion banter (v0.6): a word-wrapped bubble that fades in and out
function speech(ctx, say, x, y, s) {
  const a = Math.min(1, say.t * 3, (3.2 - say.t) * 5); if (a <= 0) return;
  const fs = Math.max(12, Math.min(15, Math.round(9 * s))), maxW = fs * 15;
  ctx.save(); ctx.globalAlpha = a; ctx.font = `500 ${fs}px "Alegreya Sans", sans-serif`;
  const words = say.text.split(' '), lines = []; let cur = '';
  for (const w of words) { const tryL = cur ? cur + ' ' + w : w; if (ctx.measureText(tryL).width > maxW && cur) { lines.push(cur); cur = w; } else cur = tryL; }
  if (cur) lines.push(cur);
  const lh = fs * 1.2, w = Math.max(...lines.map((l) => ctx.measureText(l).width)) + 14, h = lines.length * lh + 8, bx = x - w / 2, by = y - h - 8;
  ctx.fillStyle = 'rgba(250,246,234,.95)'; ctx.strokeStyle = 'rgba(40,32,20,.55)'; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.roundRect(bx, by, w, h, 8); ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(x - 5, by + h); ctx.lineTo(x, by + h + 7); ctx.lineTo(x + 5, by + h); ctx.fill();
  ctx.fillStyle = '#2a2418'; ctx.textAlign = 'center'; ctx.textBaseline = 'top';
  lines.forEach((l, i) => ctx.fillText(l, x, by + 4 + i * lh));
  ctx.restore();
}

// Status bits drawn above an actor (screen space)
export function drawOverhead(ctx, e, x, y, s, t) {
  const top = y - entityHeight(e) * s - 8 * s;
  if (e.alert) {
    const by = top - (e.showName ? 14 : 6) * s + Math.sin(t * 4) * 3 * s, g = e.alert === '?' ? '?' : '!';
    ctx.font = `900 ${Math.round(20 * s)}px "Alegreya SC", serif`; ctx.textAlign = 'center'; ctx.lineWidth = 3 * s; ctx.strokeStyle = '#3a2a10'; ctx.strokeText(g, x, by); ctx.fillStyle = g === '?' ? '#9fe6ff' : '#f2c14e'; ctx.fillText(g, x, by);
  }
  if (e.showName) {
    ctx.font = `600 ${Math.round(10 * s)}px "Alegreya Sans", sans-serif`; ctx.textAlign = 'center'; ctx.lineWidth = 3 * s; ctx.strokeStyle = 'rgba(16,22,30,.8)';
    ctx.strokeText(e.name, x, top + 2 * s); ctx.fillStyle = '#f6efdc'; ctx.fillText(e.name, x, top + 2 * s);
  }
  if (e.pilotMark) { // v0.7: who a player is driving
    const col = e.pilotMark === 'P2' ? '#7fe8ff' : '#f2c14e';
    ctx.save(); ctx.strokeStyle = col; ctx.lineWidth = 2.2 * s; ctx.globalAlpha = 0.85;
    ctx.beginPath(); ctx.ellipse(x, y, (e.r || 11) * 1.6 * s, (e.r || 11) * 0.8 * s, 0, 0, TAU); ctx.stroke(); ctx.restore();
    const ty = top - (e.alert ? 26 : e.showName ? 12 : 4) * s;
    ctx.font = `900 ${Math.round(11 * s)}px "Alegreya Sans", sans-serif`; ctx.textAlign = 'center'; ctx.lineWidth = 3 * s; ctx.strokeStyle = 'rgba(16,22,30,.85)';
    ctx.strokeText(e.pilotMark, x, ty); ctx.fillStyle = col; ctx.fillText(e.pilotMark, x, ty);
  }
  if (e.say && e.say.t > 0) speech(ctx, e.say, x, top - 8 * s, s);
  if (e.stunT > 0) for (let k = 0; k < 3; k++) { const a = t * 5 + (k * TAU) / 3; ctx.fillStyle = '#ffe27a'; ctx.beginPath(); ctx.arc(x + Math.cos(a) * 9 * s, top - 4 * s + Math.sin(a) * 3 * s, 2.2 * s, 0, TAU); ctx.fill(); }
  if (e.kind === 'boss') return;
  const showBar = (e.kind === 'enemy' || e.kind === 'den' || e.kind === 'beast') ? (e.hp < e.maxHp || e.elite) : (e.kind !== 'player' && e.kind !== 'villager' && e.hp < e.maxHp && !e.downed);
  if (showBar) {
    const w = (e.kind === 'den' ? 44 : e.elite ? 36 : 26) * s, h = 3.2 * s;
    ctx.fillStyle = 'rgba(10,12,16,.75)'; ctx.fillRect(x - w / 2 - 1, top - 1, w + 2, h + 2);
    ctx.fillStyle = e.team === 'hero' ? '#62d26f' : e.team === 'wild' ? '#e0b64a' : '#e5483f';
    ctx.fillRect(x - w / 2, top, w * Math.max(0, e.hp / e.maxHp), h);
    if (e.lvl && e.kind !== 'den') { ctx.font = `600 ${Math.round(8 * s)}px "Alegreya Sans", sans-serif`; ctx.fillStyle = '#f6f0dc'; ctx.textAlign = 'right'; ctx.fillText(e.lvl, x - w / 2 - 3, top + h); }
  }
  if (e.subdued) { // pulsing heart: tameable
    const k = 1 + Math.sin(t * 6) * 0.12, hx = x, hy = top - 10 * s;
    ctx.save(); ctx.translate(hx, hy); ctx.scale(s * k, s * k);
    ctx.beginPath(); ctx.moveTo(0, 5); ctx.bezierCurveTo(-9, -2, -4, -9, 0, -4); ctx.bezierCurveTo(4, -9, 9, -2, 0, 5); ctx.fillStyle = '#ff7a9a'; ctx.fill();
    ctx.restore();
  }
  if (e.downed) {
    ctx.beginPath(); ctx.arc(x, top, 7 * s, -Math.PI / 2, -Math.PI / 2 + TAU * (1 - e.downT / 20)); ctx.lineWidth = 2 * s; ctx.strokeStyle = '#f2c14e'; ctx.stroke();
  }
  if (e.wind > 0 && e.team === 'foe') {
    ctx.font = `800 ${Math.round(14 * s)}px "Alegreya Sans", sans-serif`; ctx.textAlign = 'center'; ctx.fillStyle = '#ff5a3a'; ctx.fillText('!', x, top - 2 * s);
  }
}

// Ground-plane warning shape for a winding-up attack (screen space, centred on feet)
export function drawTelegraph(ctx, e, x, y, s) {
  const k = 1 - e.wind / (e.windMax || 0.4);
  ctx.save(); ctx.translate(x, y); ctx.scale(1, YSQ);
  const dg = danger(); ctx.fillStyle = `rgba(${dg},${0.12 + k * 0.25})`; ctx.strokeStyle = `rgba(${dg},.75)`; ctx.lineWidth = 1.5; if (S.cbTelegraph) ctx.setLineDash([5, 3]);
  ctx.beginPath();
  if (e.windKind === 'slam') ctx.arc(0, 0, (e.range + 28) * s, 0, TAU);
  else if (e.windKind === 'charge') { ctx.rotate(e.face); ctx.rect(0, -e.r * s, (e.kind === 'boss' ? 270 : 190) * s, e.r * 2 * s); }
  else if (e.windKind === 'spit') { const w = 0.22 + 0.16 * (e.phase || 0); ctx.moveTo(0, 0); ctx.arc(0, 0, 260 * s, e.face - w, e.face + w); ctx.closePath(); }
  else if (e.windKind === 'nova') { ctx.arc(0, 0, (60 + 140 * k) * s, 0, TAU); ctx.moveTo((40) * s, 0); ctx.arc(0, 0, 40 * s, 0, TAU); }
  else if (e.windKind === 'summon') { ctx.arc(0, 0, (e.r + 30) * s, 0, TAU); }
  else if (e.ai === 'ranged') { ctx.rotate(e.face); ctx.rect(0, -2 * s, Math.min(e.range, 160) * s, 4 * s); }
  else { ctx.moveTo(0, 0); ctx.arc(0, 0, (e.range + 10) * s, e.face - 0.8, e.face + 0.8); ctx.closePath(); }
  ctx.fill(); ctx.stroke(); ctx.restore();
}

// ---------------- Props ----------------
// Polished props come from a small cache: 4 variant buckets × 3 sway poses × day/night, per zoom level
const PROPC = new Map(); let propScale = 0;
export function drawProp(ctx, id, x, y, s, v, t, night) {
  const sp = SP('prop_' + id);
  if (sp) { drawSprite(ctx, sp, { face: 0, animClock: t }, x, y, s); return; }
  if (ART.mode === 'classic' || typeof document === 'undefined') { drawPropRaw(ctx, id, x, y, s, v, t, night); return; }
  if (Math.abs(propScale - s) > s * 0.03) { PROPC.clear(); propScale = s; }
  const vb = Math.min(3, Math.floor(v * 4)), sb = Math.round(Math.sin(t * 1.3 + v * 20) + 1), key = id * 100 + vb * 10 + sb * 2 + (night ? 1 : 0);
  let c = PROPC.get(key);
  if (!c) {
    const W = Math.ceil(64 * propScale), H = Math.ceil(74 * propScale), foot = Math.ceil(10 * propScale);
    scratch(W, H); scrC.clearRect(0, 0, W, H);
    NOSHADOW = true; drawPropRaw(scrC, id, W / 2, H - foot, propScale, (vb + 0.5) / 4, 0, night, (sb - 1) * 0.8); NOSHADOW = false;
    silC.clearRect(0, 0, W, H); silC.globalCompositeOperation = 'source-over'; silC.drawImage(scr, 0, 0, W, H, 0, 0, W, H);
    silC.globalCompositeOperation = 'source-in'; silC.fillStyle = '#150f0b'; silC.fillRect(0, 0, W, H); silC.globalCompositeOperation = 'source-over';
    const cv = document.createElement('canvas'); cv.width = W; cv.height = H; const X = cv.getContext('2d'), o = Math.max(1.2, 0.6 * propScale);
    for (const [dx, dy] of [[o, 0], [-o, 0], [0, o], [0, -o]]) X.drawImage(sil, 0, 0, W, H, dx, dy, W, H);
    X.drawImage(scr, 0, 0, W, H, 0, 0, W, H);
    c = { cv, W, H, foot }; PROPC.set(key, c);
  }
  // shadow drawn live (never outlined), then the cached prop
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s); groundShadow(ctx, 0, 0, id <= 3 || id === 8 || id === 9 ? 13 : 8, 1, 0.2); ctx.restore();
  ctx.drawImage(c.cv, 0, 0, c.W, c.H, x - c.W / 2, y - (c.H - c.foot), c.W, c.H);
}
function drawPropRaw(ctx, id, x, y, s, v, t, night, swayOverride) {
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
  const sway = swayOverride ?? Math.sin(t * 1.3 + v * 20) * 0.8;
  switch (id) {
    case 1: { // tree
      groundShadow(ctx, 0, 0, 13, 1, 0.22);
      ctx.fillStyle = '#6b4a2e'; ctx.fillRect(-2.5, -14, 5, 14);
      const g = v > 0.5 ? ['#2f6b34', '#3f8a40', '#5aa64f'] : ['#356f2f', '#4b8f39', '#6aae4a'];
      const sc = 0.9 + v * 0.3;
      circ(ctx, -6 * sc + sway * 0.5, -20 * sc, 8 * sc, g[0]); circ(ctx, 6 * sc + sway * 0.5, -21 * sc, 8 * sc, g[0]);
      circ(ctx, sway, -28 * sc, 10 * sc, g[1]); circ(ctx, -3 * sc + sway, -31 * sc, 5.5 * sc, g[2]);
      if (v > 0.8) { circ(ctx, 4, -24, 1.6, '#d84a3a'); circ(ctx, -5, -22, 1.6, '#d84a3a'); }
      break;
    }
    case 2: case 9: { // pine / snowpine
      groundShadow(ctx, 0, 0, 10, 1, 0.22);
      ctx.fillStyle = '#5a3d26'; ctx.fillRect(-2, -8, 4, 8);
      const g = id === 9 ? '#2f5a4a' : '#2a5d37', sc = 0.9 + v * 0.35;
      for (let k = 0; k < 3; k++) {
        const yy = (-8 - k * 9) * sc, w = (12 - k * 3) * sc;
        poly(ctx, [-w + sway * k * 0.3, yy, w + sway * k * 0.3, yy, sway * k * 0.4, yy - 14 * sc], k === 2 ? shade(g, 0.12) : g);
        if (id === 9) poly(ctx, [-w * 0.55 + sway * k * 0.3, yy - 6 * sc, w * 0.55 + sway * k * 0.3, yy - 6 * sc, sway * k * 0.4, yy - 14 * sc], '#eef4f8');
      }
      break;
    }
    case 3: { // palm
      groundShadow(ctx, 0, 0, 9, 1, 0.2);
      ctx.beginPath(); ctx.moveTo(-2, 0); ctx.quadraticCurveTo(-1, -18, 5 + sway, -30); ctx.lineWidth = 3.5; ctx.strokeStyle = '#8a6a42'; ctx.stroke();
      for (let k = 0; k < 5; k++) { const a = -Math.PI / 2 + (k - 2) * 0.75; ctx.beginPath(); ctx.moveTo(5 + sway, -30); ctx.quadraticCurveTo(5 + sway + Math.cos(a) * 9, -34 + Math.sin(a) * 5, 5 + sway + Math.cos(a) * 15, -27 + Math.sin(a) * 4 + 6); ctx.lineWidth = 3; ctx.strokeStyle = '#3f8a3a'; ctx.stroke(); }
      circ(ctx, 4 + sway, -28, 1.8, '#6a4a22');
      break;
    }
    case 4: { // cactus
      groundShadow(ctx, 0, 0, 7, 1, 0.2);
      const g = '#4f8a3a'; rr(ctx, -3.5, -22, 7, 22, 3.5); ctx.fillStyle = g; ctx.fill();
      rr(ctx, -9, -16, 4, 9, 2); ctx.fill(); ctx.fillRect(-7, -9, 4, 3);
      rr(ctx, 5, -19, 4, 8, 2); ctx.fill(); ctx.fillRect(3, -13, 4, 3);
      ctx.fillStyle = '#6aa84f'; ctx.fillRect(-1, -20, 1.5, 18);
      if (v > 0.6) circ(ctx, 0, -23, 2, '#e85a8a');
      break;
    }
    case 5: { // rock
      groundShadow(ctx, 0, 0, 10, 1, 0.22);
      const c = v > 0.5 ? '#8d8a80' : '#7b796f', sc = 0.8 + v * 0.5;
      poly(ctx, [-10 * sc, 0, -8 * sc, -7 * sc, -2 * sc, -11 * sc, 6 * sc, -9 * sc, 10 * sc, -2 * sc, 8 * sc, 0], c);
      poly(ctx, [-6 * sc, -7 * sc, -2 * sc, -10 * sc, 4 * sc, -8 * sc, 0, -5 * sc], shade(c, 0.22));
      break;
    }
    case 6: { // bush
      const g = v > 0.5 ? '#3f7f3a' : '#4a8d3f';
      circ(ctx, -5, -4, 5, g); circ(ctx, 4, -4, 5.5, g); circ(ctx, 0, -7, 5.5, shade(g, 0.12));
      if (v > 0.75) { circ(ctx, -3, -8, 1.3, '#6a6ad8'); circ(ctx, 3, -6, 1.3, '#6a6ad8'); }
      break;
    }
    case 7: { // flowers
      const cols = ['#f2e15a', '#f07aa0', '#ffffff', '#b48cf0'];
      for (let k = 0; k < 5; k++) { const fx = Math.cos(k * 2.4 + v * 9) * 8, fy = Math.sin(k * 2.4 + v * 9) * 5; line(ctx, fx, fy, fx, fy - 3, 1, '#3f7a35'); circ(ctx, fx, fy - 3.5, 1.6, cols[(k + Math.floor(v * 4)) % 4]); }
      break;
    }
    case 8: { // dead tree
      groundShadow(ctx, 0, 0, 7, 1, 0.18);
      const c = '#6a5a48';
      line(ctx, 0, 0, 1, -22, 3.5, c); line(ctx, 0.5, -12, -7, -19, 2, c); line(ctx, 1, -17, 8, -24, 2, c); line(ctx, -4, -16, -5, -24, 1.5, c);
      break;
    }
    case 11: { // brazier (dungeon light)
      groundShadow(ctx, 0, 0, 8, 1, 0.25);
      ctx.fillStyle = '#4a4048'; ctx.fillRect(-1.5, -14, 3, 14); poly(ctx, [-7, -14, 7, -14, 5, -19, -5, -19], '#5a5058');
      for (let k = 0; k < 3; k++) { const f = Math.sin(t * 13 + k * 2 + v * 9) * 1.6; poly(ctx, [-5 + k * 3, -19, -1 + k * 2, -30 - f - (k === 1 ? 4 : 0), 1 + k * 2, -19], k === 1 ? '#ffe27a' : '#ff8a2a'); }
      break;
    }
    case 12: { // crystal cluster
      groundShadow(ctx, 0, 0, 9, 1, 0.22);
      const c = v > 0.5 ? '#8fd8ff' : '#c49aff';
      poly(ctx, [-8, 0, -6, -16, -3, 0], shade(c, -0.2)); poly(ctx, [-3, 0, 1, -24, 5, 0], c); poly(ctx, [4, 0, 8, -14, 10, 0], shade(c, -0.1));
      poly(ctx, [-1, -2, 1, -22, 2, -2], 'rgba(255,255,255,.55)');
      break;
    }
    case 13: { // bones
      ctx.lineCap = 'round';
      line(ctx, -8, -2, 4, 1, 2.2, '#e8e2cc'); circ(ctx, -9, -2.5, 1.8, '#e8e2cc'); circ(ctx, 5, 1, 1.8, '#e8e2cc');
      if (v > 0.4) { circ(ctx, 6, -5, 3.6, '#ece6d0'); ctx.fillStyle = '#2a2420'; ctx.fillRect(4.6, -6, 1.2, 1.2); ctx.fillRect(7, -6, 1.2, 1.2); }
      break;
    }
    case 14: { // glowing mushrooms
      for (const [ox, h, r] of [[-5, 5, 3.5], [2, 8, 4.5], [7, 4, 2.5]]) { ctx.fillStyle = '#d8d0c0'; ctx.fillRect(ox - 0.9, -h, 1.8, h); ctx.beginPath(); ctx.ellipse(ox, -h, r, r * 0.6, 0, Math.PI, 0); ctx.fillStyle = v > 0.5 ? '#7ef0c0' : '#c08aff'; ctx.fill(); }
      break;
    }
    case 15: { // crate
      groundShadow(ctx, 0, 0, 10, 1, 0.25);
      ctx.fillStyle = '#7a5532'; ctx.fillRect(-8, -14, 16, 14); ctx.fillStyle = '#8f6740'; ctx.fillRect(-8, -18, 16, 4);
      ctx.strokeStyle = '#4e3520'; ctx.lineWidth = 1.2; ctx.strokeRect(-8, -14, 16, 14); ctx.beginPath(); ctx.moveTo(-8, -14); ctx.lineTo(8, 0); ctx.stroke();
      break;
    }
    case 10: { // reeds
      for (let k = 0; k < 6; k++) { const rx = -7 + k * 2.8, h = 10 + ((k * 7 + v * 13) % 6); line(ctx, rx, 0, rx + sway * 0.6, -h, 1.2, '#6f8a45'); if (k % 2 === 0) line(ctx, rx + sway * 0.6, -h, rx + sway * 0.6, -h - 4, 2.4, '#6a4a2a'); }
      break;
    }
  }
  ctx.restore();
}

// ---------------- Structures ----------------
// Polished style: texture and detail laid over the same building geometry
function polishWall(ctx, b, x, y, w, h, s, wall) {
  const L = x - w / 2, R = x + w / 2, rs = rng(b.v * 97 + Math.round(b.x));
  // plaster or plank texture
  ctx.save(); ctx.beginPath(); ctx.rect(L, y - h, w, h); ctx.clip();
  if (b.type === 'stable') { ctx.fillStyle = shade(wall, -0.18); for (let yy = y - h + 6 * s; yy < y; yy += 6 * s) ctx.fillRect(L, yy, w, 0.9 * s); }
  else for (let k = 0; k < 14; k++) { ctx.fillStyle = `rgba(90,70,40,${0.05 + rs() * 0.06})`; ctx.beginPath(); ctx.ellipse(L + rs() * w, y - rs() * h, 3 * s + rs() * 6 * s, 1.5 * s + rs() * 3 * s, 0, 0, TAU); ctx.fill(); }
  // stone foundation
  const fh = 7 * s; ctx.fillStyle = '#8c877c'; ctx.fillRect(L, y - fh, w, fh);
  for (let xx = L, row = 0; xx < R; row++) { const sw = (7 + rs() * 6) * s; ctx.fillStyle = shade('#8c877c', (rs() - 0.5) * 0.25); ctx.fillRect(xx + 0.6 * s, y - fh + 0.6 * s, sw - 1.2 * s, fh / 2 - 0.9 * s); ctx.fillRect(xx + sw / 2 + 0.6 * s, y - fh / 2 + 0.3 * s, sw - 1.2 * s, fh / 2 - 0.9 * s); xx += sw; }
  // the eave throws a shadow down the wall
  const g = ctx.createLinearGradient(0, y - h, 0, y - h + 16 * s); g.addColorStop(0, 'rgba(20,14,10,.38)'); g.addColorStop(1, 'rgba(20,14,10,0)');
  ctx.fillStyle = g; ctx.fillRect(L, y - h, w, 16 * s);
  ctx.restore();
  // outline
  ctx.strokeStyle = 'rgba(28,20,14,.85)'; ctx.lineWidth = Math.max(1, 1.2 * s); ctx.strokeRect(L, y - h, w, h);
}
function polishRoof(ctx, b, x, y, w, h, s, L, R, eave, ridge, back, roof, night) {
  const rs = rng(b.v * 131 + Math.round(b.x)), front = [L - 6 * s, eave + 4 * s, R + 6 * s, eave + 4 * s, R + 4 * s, ridge, L - 4 * s, ridge];
  ctx.save(); ctx.beginPath(); ctx.moveTo(front[0], front[1]); for (let i = 2; i < 8; i += 2) ctx.lineTo(front[i], front[i + 1]); ctx.closePath(); ctx.clip();
  // staggered shingles, lighter toward the ridge
  const rows = 6, rh = (eave + 4 * s - ridge) / rows;
  for (let r = 0; r < rows; r++) {
    const yy = ridge + r * rh, sw = 9 * s, off = (r % 2) * sw / 2;
    ctx.fillStyle = shade(roof, 0.1 - r * 0.04); ctx.fillRect(L - 8 * s, yy, w + 16 * s, rh);
    ctx.fillStyle = shade(roof, -0.32);
    ctx.fillRect(L - 8 * s, yy + rh - 1 * s, w + 16 * s, 1 * s);
    for (let xx = L - 8 * s + off; xx < R + 8 * s; xx += sw) { ctx.fillRect(xx, yy, 0.9 * s, rh); if (rs() < 0.08) { ctx.fillStyle = shade(roof, -0.15); ctx.fillRect(xx + 1 * s, yy + 1 * s, sw - 2 * s, rh - 2 * s); ctx.fillStyle = shade(roof, -0.32); } }
  }
  ctx.restore();
  // ridge cap and outlines
  ctx.fillStyle = shade(roof, -0.4); ctx.fillRect(L - 4 * s, ridge - 1.5 * s, w + 8 * s, 3 * s);
  ctx.strokeStyle = 'rgba(28,20,14,.9)'; ctx.lineWidth = Math.max(1, 1.2 * s);
  ctx.beginPath(); ctx.moveTo(front[0], front[1]); for (let i = 2; i < 8; i += 2) ctx.lineTo(front[i], front[i + 1]); ctx.closePath(); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(L - 2 * s, back); ctx.lineTo(R + 2 * s, back); ctx.lineTo(R + 4 * s, ridge); ctx.lineTo(L - 4 * s, ridge); ctx.closePath(); ctx.stroke();
  if (b.type === 'stable') return;
  // window shutters, sills and boxes; a framed plank door
  for (const k of [-1, 1]) {
    const wx = x + k * w * 0.3, wy = y - h * 0.68;
    ctx.fillStyle = shade(roof, -0.1); ctx.fillRect(wx - 12 * s, wy - 1 * s, 4.5 * s, 13 * s); ctx.fillRect(wx + 7.5 * s, wy - 1 * s, 4.5 * s, 13 * s);
    ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.fillRect(wx - 12 * s, wy + 5 * s, 4.5 * s, 0.8 * s); ctx.fillRect(wx + 7.5 * s, wy + 5 * s, 4.5 * s, 0.8 * s);
    ctx.fillStyle = '#6b4a2e'; ctx.fillRect(wx - 8 * s, wy + 12 * s, 16 * s, 2 * s);
    if (b.type === 'inn' || b.type === 'house') { ctx.fillStyle = '#5a3a22'; ctx.fillRect(wx - 7 * s, wy + 14 * s, 14 * s, 3 * s); for (let f = 0; f < 4; f++) { ctx.fillStyle = ['#e85a5a', '#f2d24a', '#f6f0dc', '#e88aa0'][f]; ctx.beginPath(); ctx.arc(wx - 5 * s + f * 3.4 * s, wy + 13.5 * s, 1.3 * s, 0, TAU); ctx.fill(); } }
    if (night) { ctx.fillStyle = 'rgba(255,210,110,.18)'; ctx.beginPath(); ctx.ellipse(wx, wy + 5 * s, 14 * s, 10 * s, 0, 0, TAU); ctx.fill(); }
  }
  ctx.strokeStyle = 'rgba(30,18,10,.6)'; ctx.lineWidth = 0.8 * s;
  for (let k = -1; k <= 1; k++) { ctx.beginPath(); ctx.moveTo(x + k * 4.5 * s, y - 22 * s); ctx.lineTo(x + k * 4.5 * s, y); ctx.stroke(); }
  ctx.fillStyle = '#3a2614'; ctx.fillRect(x - 9 * s, y - 26 * s, 18 * s, 2.2 * s);
  if (b.type === 'inn') { // a hanging lantern by the door and a barrel
    ctx.fillStyle = '#3a2a1a'; ctx.fillRect(x - 14 * s, y - 30 * s, 1.2 * s, 8 * s);
    ctx.fillStyle = night ? '#ffd86a' : '#e8c070'; ctx.fillRect(x - 15.5 * s, y - 22 * s, 4.5 * s, 5.5 * s);
    if (night) { ctx.fillStyle = 'rgba(255,210,110,.22)'; ctx.beginPath(); ctx.arc(x - 13 * s, y - 19 * s, 12 * s, 0, TAU); ctx.fill(); }
    const bx = L + 10 * s; ctx.fillStyle = '#7a5230'; ctx.beginPath(); ctx.ellipse(bx, y - 6 * s, 5 * s, 7 * s, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = '#4a3220'; ctx.fillRect(bx - 5 * s, y - 9 * s, 10 * s, 1 * s); ctx.fillRect(bx - 5 * s, y - 4 * s, 10 * s, 1 * s);
  }
}
export function drawBuilding(ctx, b, x, y, s, t, night) {
  const sp = SP('bld_' + b.type);
  if (sp) { drawSprite(ctx, sp, { face: 0, animClock: t }, x, y, s); return; }
  const w = b.w * s, d = b.d * s * YSQ, h = b.h * s;
  const L = x - w / 2, R = x + w / 2;
  if (b.type === 'well') {
    ell(ctx, x, y - d / 2, w / 2, d / 2 + 2 * s, '#7d7a70'); ell(ctx, x, y - d / 2 - 2 * s, w / 2 - 3 * s, d / 2 - 2 * s, '#2d4f6a');
    ctx.fillStyle = '#6b4a2e'; ctx.fillRect(L + 2 * s, y - d / 2 - h, 3 * s, h); ctx.fillRect(R - 5 * s, y - d / 2 - h, 3 * s, h);
    poly(ctx, [L - 4 * s, y - d / 2 - h + 4 * s, R + 4 * s, y - d / 2 - h + 4 * s, x, y - d / 2 - h - 10 * s], '#9a3b2f');
    return;
  }
  if (b.type === 'board') {
    ctx.fillStyle = '#5a3a22'; ctx.fillRect(L + 3 * s, y - h, 3 * s, h); ctx.fillRect(R - 6 * s, y - h, 3 * s, h);
    rr(ctx, L, y - h, w, h * 0.62, 2 * s); ctx.fillStyle = '#8a6238'; ctx.fill();
    rr(ctx, L + 3 * s, y - h + 3 * s, w - 6 * s, h * 0.62 - 6 * s, 1.5 * s); ctx.fillStyle = '#c9a874'; ctx.fill();
    const notes = ['#f4ecd6', '#e8d9b0', '#f4ecd6', '#ffe8a0'];
    for (let k = 0; k < 4; k++) { const nx = L + 6 * s + k * (w - 12 * s) / 4, ny = y - h + 6 * s + (k % 2) * 4 * s; ctx.fillStyle = notes[k]; ctx.fillRect(nx, ny, 8 * s, 9 * s); ctx.fillStyle = '#c23b3b'; ctx.fillRect(nx + 3 * s, ny - 1 * s, 2 * s, 2 * s); }
    poly(ctx, [L - 4 * s, y - h, R + 4 * s, y - h, x, y - h - 9 * s], '#7a3a2f');
    return;
  }
  const wall = { inn: '#d8c3a0', stable: '#9a6b42', shop: '#cfd6c8', house: '#e0cfae' }[b.type];
  const roof = { inn: '#a3403a', stable: '#6f4a2c', shop: '#2f6a8a', house: '#7a5a3a' }[b.type];
  ctx.fillStyle = 'rgba(10,14,20,.22)'; ctx.fillRect(L - 3 * s, y - 3 * s, w + 9 * s, 7 * s);
  const pol = ART.mode !== 'classic' && !ART.noBld;
  // front wall
  ctx.fillStyle = wall; ctx.fillRect(L, y - h, w, h);
  ctx.fillStyle = shade(wall, -0.25); ctx.fillRect(L, y - 4 * s, w, 4 * s);
  if (pol) polishWall(ctx, b, x, y, w, h, s, wall);
  // timber frame
  ctx.fillStyle = shade(wall, -0.45);
  ctx.fillRect(L, y - h, 3 * s, h); ctx.fillRect(R - 3 * s, y - h, 3 * s, h); ctx.fillRect(L, y - h, w, 3 * s);
  if (b.type === 'stable') {
    ctx.fillStyle = '#2a1d12'; ctx.fillRect(x - 16 * s, y - h * 0.8, 32 * s, h * 0.8);
    ctx.fillStyle = '#d9b45a'; ell(ctx, x - 8 * s, y - 4 * s, 7 * s, 3.5 * s, '#d9b45a'); ell(ctx, x + 8 * s, y - 3 * s, 6 * s, 3 * s, '#c9a54a');
    for (let k = -1; k <= 1; k += 2) { const fx = x + k * (w / 2 + 10 * s); ctx.fillStyle = '#7a5230'; ctx.fillRect(fx - 1.5 * s, y - 14 * s, 3 * s, 14 * s); }
  } else {
    // door
    ctx.fillStyle = '#5a3a22'; rr(ctx, x - 7 * s, y - 24 * s, 14 * s, 24 * s, 6 * s); ctx.fill();
    circ(ctx, x + 4 * s, y - 12 * s, 1.2 * s, '#e0c060');
    // windows
    const wc = night ? '#ffd86a' : '#7fb3d0';
    for (const k of [-1, 1]) { const wx = x + k * w * 0.3; ctx.fillStyle = shade(wall, -0.45); ctx.fillRect(wx - 7 * s, y - h * 0.68 - 1 * s, 14 * s, 13 * s); ctx.fillStyle = wc; ctx.fillRect(wx - 6 * s, y - h * 0.68, 12 * s, 11 * s); ctx.fillStyle = shade(wall, -0.45); ctx.fillRect(wx - 0.6 * s, y - h * 0.68, 1.2 * s, 11 * s); }
  }
  // roof: front and back slopes, ridge running east-west
  const eave = y - h, ridge = eave - d * 0.55 - 14 * s, back = eave - d;
  poly(ctx, [L - 2 * s, back, R + 2 * s, back, R + 4 * s, ridge, L - 4 * s, ridge], shade(roof, -0.25));
  poly(ctx, [L - 6 * s, eave + 4 * s, R + 6 * s, eave + 4 * s, R + 4 * s, ridge, L - 4 * s, ridge], roof);
  ctx.strokeStyle = shade(roof, -0.3); ctx.lineWidth = 1 * s;
  for (let k = 1; k < 4; k++) { const yy = ridge + (eave + 4 * s - ridge) * (k / 4); ctx.beginPath(); ctx.moveTo(L - 4 * s - 2 * s * (k / 4), yy); ctx.lineTo(R + 4 * s + 2 * s * (k / 4), yy); ctx.stroke(); }
  if (b.type === 'inn' || b.type === 'house') { ctx.fillStyle = '#6a5a50'; ctx.fillRect(R - 18 * s, ridge - 12 * s, 7 * s, 14 * s); }
  if (pol) polishRoof(ctx, b, x, y, w, h, s, L, R, eave, ridge, back, roof, night);
  // sign
  if (b.door) {
    const sx = x + w * 0.5 - 4 * s, sy = y - h - 2 * s;
    ctx.fillStyle = '#5a3a22'; ctx.fillRect(sx, sy, 2 * s, 18 * s); ctx.fillRect(sx - 12 * s, sy + 2 * s, 14 * s, 2 * s);
    rr(ctx, sx - 15 * s, sy + 5 * s, 14 * s, 11 * s, 2 * s); ctx.fillStyle = '#e8d9b0'; ctx.fill();
    ctx.save(); ctx.translate(sx - 8 * s, sy + 10.5 * s); ctx.scale(s, s);
    if (b.type === 'inn') { rr(ctx, -3.5, -3, 6, 6, 1); ctx.fillStyle = '#b8742a'; ctx.fill(); ctx.strokeStyle = '#b8742a'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.arc(3, 0, 2, -1.4, 1.4); ctx.stroke(); }
    else if (b.type === 'stable') { ctx.beginPath(); ctx.arc(0, 0, 3.5, 0.3, Math.PI - 0.3, true); ctx.lineWidth = 2; ctx.strokeStyle = '#555'; ctx.stroke(); }
    else { circ(ctx, 0, 0, 3.6, '#d6a63a'); circ(ctx, 0, 0, 2.2, '#f2c14e'); }
    ctx.restore();
  }
}

export function drawDen(ctx, e, x, y, s, t) {
  const sp = SP('den_' + e.denType);
  if (sp) { drawSprite(ctx, sp, e, x, y, s); return; }
  FL = e.hitT > 0 && (S.flash ? Math.floor(e.hitT * 30) % 2 === 0 : e.hitT > 0.1);
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
  groundShadow(ctx, 0, 0, 30, 1, 0.25);
  switch (e.denType) {
    case 'camp': {
      poly(ctx, [-26, 0, -4, 0, -15, -30], C('#8a5a3a')); poly(ctx, [-15, -30, -4, 0, -9, 0], C('#6a4228'));
      poly(ctx, [4, 0, 26, 0, 15, -26], C('#7a6a4a')); poly(ctx, [12, 0, 18, 0, 15, -12], C('#2a1d12'));
      line(ctx, -15, -30, -15, -44, 1.5, '#4a3a2a'); poly(ctx, [-15, -44, -3 + Math.sin(t * 5) * 1.5, -41, -15, -38], C('#a3302a'));
      fire(ctx, 0, 6, t); break;
    }
    case 'lair': case 'ice': case 'crag': {
      const c = e.denType === 'ice' ? '#a8d4ea' : e.denType === 'crag' ? '#7a776d' : '#6f6a5e';
      poly(ctx, [-30, 0, -24, -18, -10, -30, 8, -32, 24, -20, 30, 0], C(c));
      poly(ctx, [-24, -18, -10, -30, 8, -32, 0, -20], C(shade(c, 0.2)));
      ell(ctx, 0, -6, 11, 10, '#141018'); ctx.fillStyle = '#141018'; ctx.fillRect(-11, -6, 22, 6);
      circ(ctx, -4, -9, 1.3, '#ffd23a'); circ(ctx, 4, -9, 1.3, '#ffd23a');
      if (e.denType === 'ice') { poly(ctx, [-20, -14, -16, -36, -12, -16], '#dff4ff'); poly(ctx, [16, -16, 21, -40, 25, -14], '#dff4ff'); }
      if (e.denType === 'crag') { poly(ctx, [-30, 0, -26, -44, -20, 0], C('#6a675e')); poly(ctx, [20, 0, 25, -40, 30, 0], C('#6a675e')); }
      if (e.denType === 'lair') for (let k = 0; k < 3; k++) { line(ctx, -16 + k * 14, 2, -12 + k * 14, -1, 2, '#e8e2cc'); }
      break;
    }
    case 'bog': {
      ell(ctx, 0, -4, 28, 12, C('#4a3f2c')); ell(ctx, 0, -6, 22, 8, C('#5b6a3a'));
      for (let k = 0; k < 3; k++) { const ph = (t * 0.8 + k * 0.33) % 1; circ(ctx, -12 + k * 12, -8 - ph * 10, 2 + ph * 2, `rgba(150,180,90,${1 - ph})`); }
      line(ctx, -20, -6, -24, -30, 2.5, '#5a4a38'); line(ctx, -24, -22, -30, -28, 1.5, '#5a4a38');
      break;
    }
    case 'tomb': {
      ctx.fillStyle = C('#c9a56a'); ctx.fillRect(-26, -30, 52, 30); ctx.fillStyle = C('#b08a50'); ctx.fillRect(-30, -36, 60, 7);
      ctx.fillStyle = '#1a140e'; ctx.fillRect(-10, -22, 20, 22);
      ctx.fillStyle = C('#d9b878'); ctx.fillRect(-22, -30, 6, 30); ctx.fillRect(16, -30, 6, 30);
      circ(ctx, 0, -44, 4, C('#e8d9b0')); ctx.fillStyle = '#1a140e'; ctx.fillRect(-2.5, -45, 1.8, 1.8); ctx.fillRect(0.7, -45, 1.8, 1.8);
      break;
    }
    default: { // pit
      ell(ctx, 0, -2, 28, 12, C('#5a4a38')); ell(ctx, 0, -3, 22, 8.5, C('#5fc46f'));
      for (let k = 0; k < 4; k++) { const ph = (t * 0.7 + k * 0.25) % 1; circ(ctx, -12 + k * 8, -4 - ph * 6, 1.5 + ph * 2.5, `rgba(180,255,190,${0.8 - ph * 0.8})`); }
    }
  }
  ctx.restore();
  FL = false;
}
function fire(ctx, x, y, t) {
  for (let k = 0; k < 3; k++) { const f = Math.sin(t * 12 + k * 2) * 1.5; poly(ctx, [x - 5 + k * 3, y, x + k * 3 - 1, y - 12 - f - k * 2, x + 2 + k * 2, y], k === 1 ? '#ffd23a' : '#ff7a2a'); }
  line(ctx, x - 6, y + 1, x + 6, y - 1, 2, '#5a3a22');
}

export function drawChest(ctx, c, x, y, s, open, t) {
  const sp = SP(open ? 'chest_open' : 'chest');
  if (sp) { drawSprite(ctx, sp, { face: 0, animClock: t }, x, y, s); return; }
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
  groundShadow(ctx, 0, 0, 11, 1, 0.25);
  const wood = c.cat === 'wild' ? '#8a5a30' : '#5a3a7a', band = c.cat === 'wild' ? '#c9a35a' : '#e8c95a';
  ctx.fillStyle = wood; ctx.fillRect(-10, -11, 20, 11);
  ctx.fillStyle = band; ctx.fillRect(-10, -11, 20, 2); ctx.fillRect(-1.5, -11, 3, 11);
  if (open) { poly(ctx, [-10, -11, 10, -11, 8, -20, -8, -20], shade(wood, -0.2)); ell(ctx, 0, -11, 8, 2, '#f2d45a'); }
  else { ctx.beginPath(); ctx.moveTo(-10, -11); ctx.quadraticCurveTo(0, -20, 10, -11); ctx.closePath(); ctx.fillStyle = shade(wood, 0.12); ctx.fill(); circ(ctx, 0, -9, 1.8, band);
    const g = (Math.sin(t * 3 + c.id) + 1) / 2; circ(ctx, 7, -18 - g * 3, 1.2, `rgba(255,240,170,${g})`); }
  ctx.restore();
}

export function drawShrine(ctx, sh, x, y, s, active, t) {
  const sp = SP(active ? 'shrine_on' : 'shrine');
  if (sp) { drawSprite(ctx, sp, { face: 0, animClock: t }, x, y, s); return; }
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
  groundShadow(ctx, 0, 0, 16, 1, 0.25);
  ell(ctx, 0, -2, 16, 6, '#8d8a80'); ell(ctx, 0, -4, 13, 4.5, '#a7a49a');
  ctx.fillStyle = '#9c998e'; ctx.fillRect(-5, -30, 10, 26); ctx.fillStyle = '#b3b0a6'; ctx.fillRect(-5, -30, 3, 26);
  const g = active ? '#7fe8ff' : '#5a6a78', bob = Math.sin(t * 2) * 2;
  poly(ctx, [0, -48 + bob, 6, -38 + bob, 0, -30 + bob, -6, -38 + bob], g);
  poly(ctx, [0, -48 + bob, 2.5, -38 + bob, 0, -32 + bob, -2, -38 + bob], active ? '#e8fbff' : '#7d8c98');
  ctx.restore();
}

export function drawProjectile(ctx, p, x, y, s, t) {
  const sp = SP('proj_' + p.type);
  if (sp) { drawSprite(ctx, sp, { face: p.ang, animClock: t }, x, y, s); return; }
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s); ctx.rotate(p.ang);
  switch (p.type) {
    case 'arrow': line(ctx, -9, 0, 6, 0, 1.5, '#d8c8a0'); poly(ctx, [6, -2, 10, 0, 6, 2], '#cfd6dc'); line(ctx, -9, 0, -6, -2.5, 1.2, '#e8e2d6'); line(ctx, -9, 0, -6, 2.5, 1.2, '#e8e2d6'); break;
    case 'fire': circ(ctx, 0, 0, 9, 'rgba(255,140,40,.35)'); circ(ctx, 0, 0, 5.5, '#ff8a2a'); circ(ctx, 1, 0, 3, '#ffe27a'); break;
    case 'ice': poly(ctx, [-7, 0, 0, -3.5, 8, 0, 0, 3.5], '#bfeaff'); poly(ctx, [-3, 0, 0, -1.5, 5, 0, 0, 1.5], '#ffffff'); break;
    case 'holy': circ(ctx, 0, 0, 8, 'rgba(255,240,170,.35)'); circ(ctx, 0, 0, 4.5, '#fff3c0'); break;
    case 'feather': poly(ctx, [-6, 0, 2, -2.5, 7, 0, 2, 2.5], '#d9c8a8'); line(ctx, -6, 0, 7, 0, 0.8, '#8a6a42'); break;
    case 'shadow': circ(ctx, 0, 0, 11, 'rgba(140,90,230,.3)'); circ(ctx, 0, 0, 6.5, '#2a1640'); circ(ctx, 1, -1, 3, '#b080ff'); line(ctx, -12, 0, -5, 0, 2, 'rgba(176,128,255,.6)'); break;
    case 'acid': circ(ctx, 0, 0, 9, 'rgba(150,230,90,.3)'); ell(ctx, 0, 0, 6.5, 5, '#8ad04a'); circ(ctx, 1.5, -1.5, 2, '#d8ff9a'); circ(ctx, -7, 1, 1.8, '#8ad04a'); break;
  }
  ctx.restore();
}

// ---------------- Gathering nodes (v0.3) ----------------
export function drawNode(ctx, n, x, y, s, t, ready, col) {
  const sp = SP('node_' + n.kind);
  if (sp) { ctx.globalAlpha = ready ? 1 : 0.35; drawSprite(ctx, sp, { face: 0, animClock: t }, x, y, s); ctx.globalAlpha = 1; return; }
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
  if (!ready) ctx.globalAlpha = 0.4;
  const glint = ready ? (Math.sin(t * 3 + n.id) + 1) / 2 : 0;
  if (n.kind === 'ironore') {
    groundShadow(ctx, 0, 0, 11, 1, 0.22);
    poly(ctx, [-11, 0, -9, -9, -2, -13, 7, -11, 11, -3, 9, 0], '#6f6a62');
    for (const [a, b2] of [[-5, -7], [3, -9], [5, -4]]) { poly(ctx, [a, b2, a + 2.5, b2 - 2.5, a + 5, b2, a + 2.5, b2 + 2.5], '#d8cfc0'); }
    if (glint > 0.7) circ(ctx, 4, -10, 1.6, '#ffffff');
  } else if (n.kind === 'frostcap') {
    for (const [ox, h, r] of [[-5, 7, 5], [4, 10, 6], [0, 5, 3.5]]) { ctx.fillStyle = '#e8eef4'; ctx.fillRect(ox - 1.2, -h, 2.4, h); ctx.beginPath(); ctx.ellipse(ox, -h, r, r * 0.6, 0, Math.PI, 0); ctx.fillStyle = col; ctx.fill(); circ(ctx, ox - r * 0.3, -h - r * 0.25, 0.9, '#fff'); }
  } else if (n.kind === 'bogroot') {
    for (let k = 0; k < 4; k++) line(ctx, -6 + k * 4, 0, -8 + k * 4 + Math.sin(t + k) * 1.5, -8 - (k % 2) * 3, 1.6, '#5a7a3a');
    ell(ctx, 0, -1, 6, 3.5, '#6a4a3a'); circ(ctx, -2, -10, 2.2, col); circ(ctx, 3, -12, 2.2, col);
  } else {
    for (let k = 0; k < 5; k++) { const a = (k / 5) * TAU, lx = Math.cos(a) * 5, ly = Math.sin(a) * 2.5; line(ctx, 0, 0, lx, -4 + ly, 2, '#3f7a35'); }
    line(ctx, 0, 0, 0, -11, 1.4, '#3f7a35');
    for (let k = 0; k < 5; k++) { const a = (k / 5) * TAU + t * 0.5; circ(ctx, Math.cos(a) * 3, -12 + Math.sin(a) * 1.5, 2.2, col); }
    circ(ctx, 0, -12, 1.6, '#fff3c0');
  }
  if (ready) { ctx.globalAlpha = 0.25 + glint * 0.5; circ(ctx, 0, -6, 13, 'rgba(255,240,170,.18)'); }
  ctx.restore();
}


// ---------------- Dungeon pieces (v0.4) ----------------
export function drawEntrance(ctx, x, y, s, t, delved) {
  const sp = SP(delved ? 'entrance_sealed' : 'entrance');
  if (sp) { drawSprite(ctx, sp, { face: 0, animClock: t }, x, y, s); return; }
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s * YSQ);
  ell(ctx, 0, 0, 30, 22, '#5a5048'); ell(ctx, 0, 0, 24, 17, '#1a1418');
  // v0.9: cleared dungeons stay open (you can go back for vaults and secrets); only the glow goes
  for (let k = 0; k < 4; k++) { ctx.fillStyle = shade('#7a6a5a', -k * 0.18); ctx.fillRect(-12 + k * 2, -12 + k * 6, 24 - k * 4, 4); }
  if (!delved) { const g = (Math.sin(t * 2) + 1) / 2; ell(ctx, 0, 8, 10, 6, `rgba(200,150,255,${0.15 + g * 0.2})`); }
  else for (let k = 0; k < 3; k++) { const a = k * 2.1 + 0.4; ell(ctx, Math.cos(a) * 15, Math.sin(a) * 11, 5, 3.5, '#6a6058'); }
  ctx.restore();
}
export function drawExit(ctx, x, y, s, t, kind) {
  if (kind === 'down') { drawStairsDown(ctx, x, y, s, t); return; }
  const sp = SP('exit');
  if (sp) { drawSprite(ctx, sp, { face: 0, animClock: t }, x, y, s); return; }
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
  ctx.save(); ctx.scale(1, YSQ); ell(ctx, 0, 0, 20, 20, 'rgba(255,236,170,.25)'); ell(ctx, 0, 0, 13, 13, 'rgba(255,246,210,.45)'); ctx.restore();
  for (let k = 0; k < 6; k++) { const ph = (t * 0.6 + k / 6) % 1; ctx.globalAlpha = 1 - ph; ell(ctx, Math.sin(k * 2.1) * 9, -ph * 60, 1.6, 1.6, '#fff3c0'); }
  ctx.globalAlpha = 0.35; ctx.fillStyle = '#fff3c0'; ctx.fillRect(-9, -70, 18, 70); ctx.globalAlpha = 1;
  ctx.restore();
}
// ---------- Under Stone pieces (v0.9) ----------
export function drawStairsDown(ctx, x, y, s, t) {
  const sp = SP('stairs_down');
  if (sp) { drawSprite(ctx, sp, { face: 0, animClock: t }, x, y, s); return; }
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s * YSQ);
  ctx.fillStyle = '#4a4248'; ctx.fillRect(-17, -15, 34, 30);
  for (let k = 0; k < 5; k++) { ctx.fillStyle = shade('#6a6068', -k * 0.17); ctx.fillRect(-14 + k, -13 + k * 5.6, 28 - 2 * k, 5); }
  ctx.fillStyle = '#0c0a0e'; ctx.fillRect(-9, 12, 18, 3);
  const g = (Math.sin(t * 2.2) + 1) / 2; ctx.fillStyle = `rgba(200,150,255,${0.08 + g * 0.12})`; ctx.fillRect(-14, -13, 28, 28);
  ctx.strokeStyle = '#2a2428'; ctx.lineWidth = 2; ctx.strokeRect(-17, -15, 34, 30);
  ctx.restore();
}
export function drawGate(ctx, x, y, s, open, t) {
  const sp = SP('gate');
  if (sp) { drawSprite(ctx, sp, { face: 0, animClock: t, anim: open > 0.5 ? 'attack' : 'idle' }, x, y, s); return; }
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
  const top = -46, bottom = -open * 38;
  ctx.fillStyle = '#2b2a30'; ctx.fillRect(-16, top - 4, 32, 5);
  for (let k = -3; k <= 3; k += 2) {
    ctx.fillStyle = '#4a4c55'; ctx.fillRect(k * 4.5 - 1.6, top, 3.2, bottom - top);
    ctx.fillStyle = '#8a8e99'; ctx.fillRect(k * 4.5 - 1.6, top, 1.1, bottom - top);
    if (open < 0.5) poly(ctx, [k * 4.5 - 2, bottom, k * 4.5 + 2, bottom, k * 4.5, bottom + 4], '#5a5c66');
  }
  ctx.fillStyle = '#3a3b42'; ctx.fillRect(-16, top + 12, 32, 2.5); if (bottom - top > 30) ctx.fillRect(-16, top + 30, 32, 2.5);
  ctx.restore();
}
export function drawLever(ctx, x, y, s, pulled, t) {
  const sp = SP('lever');
  if (sp) { drawSprite(ctx, sp, { face: 0, animClock: t, anim: pulled ? 'attack' : 'idle' }, x, y, s); return; }
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
  groundShadow(ctx, 0, 0, 10, 1, 0.25);
  ctx.fillStyle = '#6a6470'; ctx.fillRect(-8, -14, 16, 14); ctx.fillStyle = '#857e8a'; ctx.fillRect(-8, -14, 16, 3);
  const a = pulled ? 0.75 : -0.75;
  ctx.save(); ctx.translate(0, -10); ctx.rotate(a);
  ctx.fillStyle = '#3a3430'; ctx.fillRect(-1.6, -20, 3.2, 20);
  ell(ctx, 0, -21, 3.6, 3.6, pulled ? '#7a5a40' : '#d04a3a');
  ctx.restore();
  if (!pulled) { const g = (Math.sin(t * 3) + 1) / 2; ctx.globalAlpha = 0.25 + g * 0.35; ell(ctx, 0, -18, 14, 14, 'rgba(242,212,90,.35)'); ctx.globalAlpha = 1; }
  ctx.restore();
}
export function drawPlate(ctx, x, y, s, down, t) {
  const sp = SP('plate');
  if (sp) { drawSprite(ctx, sp, { face: 0, animClock: t, anim: down ? 'attack' : 'idle' }, x, y, s); return; }
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s * YSQ);
  ctx.fillStyle = down ? '#3e3a40' : '#5d5862'; ctx.fillRect(-15, -15, 30, 30);
  ctx.strokeStyle = '#2c282e'; ctx.lineWidth = 2; ctx.strokeRect(-15, -15, 30, 30);
  ctx.fillStyle = down ? '#2c282e' : '#77707c'; ctx.fillRect(-15, -15, 30, 3);
  const g = down ? 1 : 0.25 + 0.25 * Math.sin(t * 2.5);
  ctx.strokeStyle = `rgba(242,212,90,${g})`; ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.arc(0, 0, 9, 0, TAU); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(0, -9); ctx.lineTo(0, 9); ctx.moveTo(-9, 0); ctx.lineTo(9, 0); ctx.stroke();
  ctx.restore();
}
// cracks on the face of a wall tile: (x0, top) is the face's top-left corner on screen, w × h its size
export function drawCrackFace(ctx, x0, top, w, h, s, sensed, t) {
  ctx.save();
  if (sensed) { const g = (Math.sin(t * 3) + 1) / 2; ctx.fillStyle = `rgba(242,212,90,${0.08 + g * 0.12})`; ctx.fillRect(x0, top, w, h); }
  ctx.strokeStyle = 'rgba(20,14,12,.85)'; ctx.lineWidth = Math.max(1, 1.3 * s); ctx.lineJoin = 'round';
  const P = (fx, fy) => [x0 + fx * w, top + fy * h];
  ctx.beginPath();
  ctx.moveTo(...P(0.5, 0.05)); ctx.lineTo(...P(0.42, 0.3)); ctx.lineTo(...P(0.56, 0.5)); ctx.lineTo(...P(0.44, 0.75)); ctx.lineTo(...P(0.52, 0.98));
  ctx.moveTo(...P(0.42, 0.3)); ctx.lineTo(...P(0.2, 0.42)); ctx.moveTo(...P(0.56, 0.5)); ctx.lineTo(...P(0.82, 0.58)); ctx.moveTo(...P(0.44, 0.75)); ctx.lineTo(...P(0.25, 0.9));
  ctx.stroke();
  ctx.fillStyle = 'rgba(20,14,12,.5)';
  for (const [fx, fy] of [[0.6, 0.22], [0.3, 0.62], [0.7, 0.82]]) ctx.fillRect(x0 + fx * w, top + fy * h, 2 * s, 1.4 * s);
  ctx.restore();
}
// floor hazards, drawn over a ground tile at (x, y) of size w × h
export function drawHazardTile(ctx, kind, x, y, w, h, s, t, seed, shaking) {
  if (kind === 1) { // poison
    ctx.fillStyle = 'rgba(92,168,56,.55)'; ctx.fillRect(x, y, w, h);
    ctx.fillStyle = 'rgba(40,90,30,.35)'; ctx.fillRect(x, y, w, Math.max(1, 1.5 * s));
    const ph = (t * 0.7 + seed) % 1; ctx.globalAlpha = 1 - ph;
    ctx.beginPath(); ctx.ellipse(x + w * (0.25 + seed * 0.5), y + h * 0.55 - ph * 4 * s, 2.2 * s, 1.6 * s, 0, 0, TAU); ctx.fillStyle = '#c8f59a'; ctx.fill();
    ctx.globalAlpha = 1;
  } else if (kind === 2) { // ice
    ctx.fillStyle = 'rgba(205,236,255,.55)'; ctx.fillRect(x, y, w, h);
    ctx.fillStyle = 'rgba(255,255,255,.55)'; ctx.fillRect(x + w * (0.15 + seed * 0.4), y + h * 0.3, w * 0.35, Math.max(1, s));
  } else if (kind === 3) { // crumbling floor
    const j = shaking ? Math.sin(t * 70) * 1.2 * s : 0;
    if (shaking) { ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.fillRect(x, y, w, h); }
    ctx.strokeStyle = 'rgba(25,18,14,.7)'; ctx.lineWidth = Math.max(1, s);
    ctx.beginPath(); ctx.moveTo(x + w * 0.1 + j, y + h * 0.2); ctx.lineTo(x + w * 0.45 + j, y + h * 0.5); ctx.lineTo(x + w * 0.9 + j, y + h * 0.35);
    ctx.moveTo(x + w * 0.45 + j, y + h * 0.5); ctx.lineTo(x + w * 0.35 + j, y + h * 0.9); ctx.stroke();
  } else if (kind === 4) { // hole
    ctx.fillStyle = '#07060a'; ctx.fillRect(x, y, w, h);
    ctx.fillStyle = 'rgba(120,96,80,.6)'; ctx.fillRect(x, y, w, Math.max(1, 2 * s));
    ctx.fillStyle = 'rgba(40,30,30,.8)'; ctx.fillRect(x, y + Math.max(1, 2 * s), w, Math.max(1, 3 * s));
  }
}
export function drawTrap(ctx, x, y, s, t, firing, until) {
  const sp = SP('trap');
  if (sp) { drawSprite(ctx, sp, { face: 0, animClock: t, anim: firing ? 'attack' : 'idle' }, x, y, s); return; }
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
  ctx.save(); ctx.scale(1, YSQ); ctx.fillStyle = '#3a3640'; ctx.fillRect(-13, -13, 26, 26); ctx.strokeStyle = '#5a5462'; ctx.lineWidth = 1.5; ctx.strokeRect(-13, -13, 26, 26);
  for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) ell(ctx, i * 8, j * 8, 1.6, 1.6, '#1a181e');
  ctx.restore();
  if (firing) for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) poly(ctx, [i * 8 - 2, j * 8 * YSQ, i * 8, j * 8 * YSQ - 12, i * 8 + 2, j * 8 * YSQ], '#cfd6dc');
  else if (until < 0.9) { ctx.globalAlpha = 0.6; ell(ctx, 0, 0, 14, 10 * YSQ, `rgba(${danger()},.35)`); }
  ctx.restore();
}
