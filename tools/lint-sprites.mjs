#!/usr/bin/env node
// Checks assets/sprites/manifest.json against the sheets it points at, before the game ever loads them.
// Usage: node tools/lint-sprites.mjs [path/to/manifest.json]
// Exit code 1 if anything is wrong; warnings alone exit 0.
import { readFileSync, existsSync, openSync, readSync, closeSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const manifestPath = process.argv[2] || join(root, 'assets/sprites/manifest.json');
const base = dirname(manifestPath);

// Every key the game asks for (assets/sprites/SPRITES.md). Unknown keys are warnings: they load but nothing draws them.
const KEYS = new Set(['hero', 'knight', 'ranger', 'cleric', 'rogue', 'bandit', 'banditArcher', 'skeleton', 'elder', 'villager0', 'villager1', 'villager2', 'villager3',
  'treant', 'wyrm', 'matriarch', 'hydra', 'titan', 'hollowmaw', 'slime', 'wolf', 'boar', 'owl', 'lynx', 'toad', 'ram', 'crab', 'scorpion', 'lurker', 'imp', 'golem',
  'horse', 'goat', 'turtle', 'gryphon', 'entrance', 'entrance_sealed', 'exit', 'trap', 'stairs_down', 'gate', 'lever', 'plate', 'chest', 'chest_open', 'shrine', 'shrine_on',
  ...['inn', 'stable', 'shop', 'house', 'well', 'board'].map((k) => 'bld_' + k),
  ...['camp', 'lair', 'bog', 'tomb', 'ice', 'crag', 'pit'].map((k) => 'den_' + k),
  ...['arrow', 'fire', 'ice', 'holy', 'feather', 'acid', 'shadow'].map((k) => 'proj_' + k),
  ...['sunleaf', 'frostcap', 'bogroot', 'emberbloom', 'ironore'].map((k) => 'node_' + k),
  ...['deep', 'shallow', 'sand', 'grass', 'forest', 'swamp', 'desert', 'snow', 'rock', 'peak', 'cave', 'cavewall'].map((k) => 'tile_' + k),
  ...Array.from({ length: 15 }, (_, i) => 'prop_' + (i + 1)),
  ...['tamsin', 'oswin', 'wren', 'hollis', 'corwin', 'sela', 'edda', 'ilse', 'gideon', 'nell', 'rook', 'aldric'].map((k) => 'npc_' + k)]);
const ANIMS = new Set(['idle', 'walk', 'attack', 'hurt', 'roll', 'ride', 'down']);
const HUMANOID = /^(hero|knight|ranger|cleric|rogue|bandit|banditArcher|skeleton|elder|villager\d|npc_)/;

function pngSize(file) { // width and height from the IHDR chunk, without any image library
  const fd = openSync(file, 'r'), buf = Buffer.alloc(24); readSync(fd, buf, 0, 24, 0); closeSync(fd);
  if (buf.toString('hex', 0, 8) !== '89504e470d0a1a0a') return null;
  return { w: buf.readUInt32BE(16), h: buf.readUInt32BE(20) };
}

let errors = 0, warnings = 0;
const err = (k, m) => { errors++; console.log(`  ✗ ${k}: ${m}`); };
const warn = (k, m) => { warnings++; console.log(`  ! ${k}: ${m}`); };

let manifest;
try { manifest = JSON.parse(readFileSync(manifestPath, 'utf8')); } catch (e) { console.log(`✗ ${manifestPath} is not valid JSON: ${e.message}`); process.exit(1); }
const sprites = manifest.sprites || {};
const keys = Object.keys(sprites);
console.log(`${manifestPath}: ${keys.length} sprite${keys.length === 1 ? '' : 's'}`);

for (const [k, m] of Object.entries(sprites)) {
  if (!KEYS.has(k)) warn(k, 'not a key the game draws (typo?)');
  if (!m || typeof m !== 'object') { err(k, 'entry is not an object'); continue; }
  if (!m.src) { err(k, 'missing "src"'); continue; }
  const file = join(base, m.src);
  if (!existsSync(file)) { err(k, `file not found: ${m.src}`); continue; }
  const size = m.src.toLowerCase().endsWith('.png') ? pngSize(file) : null;
  if (!size) { warn(k, 'not a PNG, size not checked'); continue; }
  const fw = m.frameW, fh = m.frameH;
  if (!(fw > 0 && fh > 0)) { err(k, 'frameW and frameH must be positive numbers'); continue; }
  if (size.w % fw || size.h % fh) err(k, `sheet ${size.w}×${size.h} is not a whole number of ${fw}×${fh} frames`);
  const cols = Math.floor(size.w / fw), rows = Math.floor(size.h / fh);
  if (k.startsWith('tile_')) {
    const v = m.variants || 1;
    if (v > cols) err(k, `variants ${v} but the sheet has ${cols} columns`);
    if (fw / fh < 1.2 || fw / fh > 1.45) warn(k, `tiles are drawn 4:3 (32×24); ${fw}×${fh} will stretch`);
    continue;
  }
  if (m.anchorX != null && (m.anchorX < 0 || m.anchorX > fw)) err(k, `anchorX ${m.anchorX} is outside the frame`);
  if (m.anchorY != null && (m.anchorY < 0 || m.anchorY > fh)) err(k, `anchorY ${m.anchorY} is outside the frame`);
  if (m.scale != null && !(m.scale > 0)) err(k, 'scale must be positive');
  const dirs = m.dirs || 1;
  if (dirs !== 1 && dirs !== 4) err(k, `dirs must be 1 or 4, not ${dirs}`);
  const anims = m.anims || { idle: { row: 0, frames: cols } };
  if (!anims.idle) warn(k, 'no "idle" animation: missing animations fall back to idle');
  for (const [a, an] of Object.entries(anims)) {
    if (!ANIMS.has(a)) warn(k, `animation "${a}" is never asked for (the game uses ${[...ANIMS].join(', ')})`);
    const row = an.row || 0, n = an.frames || 1;
    if (row + dirs > rows) err(k, `${a}: rows ${row}–${row + dirs - 1} but the sheet has ${rows} rows`);
    if (n > cols) err(k, `${a}: ${n} frames but the sheet has ${cols} columns`);
    if (!(an.fps > 0)) warn(k, `${a}: no fps, the game uses 8`);
  }
  // v0.11: recolour ramps for the Wardrobe, and where the cape sits for the player's sigil
  if (m.swap) {
    const hex = /^#[0-9a-f]{6}$/i;
    if (typeof m.swap !== 'object' || !m.swap.colours) err(k, 'swap needs "base" and "colours" (made by guide_sheets.py build)');
    else for (const [part, ramp] of Object.entries(m.swap.colours)) {
      if (!hex.test(m.swap.base?.[part] || '')) err(k, `swap: no base colour for "${part}"`);
      if (!Array.isArray(ramp) || !ramp.every((c) => hex.test(c))) err(k, `swap: "${part}" must be a list of #rrggbb colours`);
    }
    if (k !== 'hero') warn(k, 'swap is only used for the hero');
  }
  if (m.sigil) {
    if (!(m.sigil.size > 0)) err(k, 'sigil.size must be positive');
    for (const [a, pts] of Object.entries(m.sigil.at || {})) {
      if (!anims[a]) warn(k, `sigil: animation "${a}" is not in the sheet`);
      else if (!Array.isArray(pts) || pts.length !== (anims[a].frames || 1)) err(k, `sigil: "${a}" needs one point per frame`);
      else if (pts.some((p) => !Array.isArray(p) || p[0] < 0 || p[0] > fw || p[1] < 0 || p[1] > fh)) err(k, `sigil: a point in "${a}" is outside the frame`);
    }
  }
  if (HUMANOID.test(k) && dirs !== 4) warn(k, 'characters look best with 4 directions');
  if (HUMANOID.test(k) && !anims.walk) warn(k, 'no "walk" animation: the character will slide');
}
console.log(errors ? `\n${errors} error${errors > 1 ? 's' : ''}, ${warnings} warning${warnings === 1 ? '' : 's'}` : `\nOK${warnings ? `, ${warnings} warning${warnings > 1 ? 's' : ''}` : ''}`);
process.exit(errors ? 1 : 0);
