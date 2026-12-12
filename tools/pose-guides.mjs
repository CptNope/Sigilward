#!/usr/bin/env node
// Pose guides for ComfyUI (v0.11, ADR-0024): draws every actor's vector art frame by frame in a headless
// browser and writes, for each key, art/guides/<key>/:
//   guide.json        frame size, anchor, scale, animations, every frame's box, duplicates and mirrors
//   hi/<anim>_<dir>_<i>.png   1024 × 1024 guides on magenta, one per frame that needs painting
//   turnaround.png    the idle pose from every side (the reference the hero image is painted from)
//   vector-sheet.png  the vector art baked into a working sprite sheet (manifest layout)
//
// Usage: node tools/pose-guides.mjs hero wolf          (or --all, or --list)
//        CHROME_PATH=/path/to/chrome node tools/pose-guides.mjs --all --hi 1024
// The Sprite Workshop in the game (F9, or ?workshop) exports the same files as a zip for one key.
import { createServer } from 'node:http';
import { readFile, mkdir, writeFile, rm } from 'node:fs/promises';
import { join, extname, normalize, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const opt = (name, def) => { const i = args.indexOf(name); return i >= 0 ? args.splice(i, 2)[1] : def; };
const hi = +opt('--hi', 1024), outDir = opt('--out', join(root, 'art/guides'));
const all = args.includes('--all'), list = args.includes('--list');
let keys = args.filter((a) => !a.startsWith('--'));
if (!keys.length && !all && !list) { console.log('Usage: node tools/pose-guides.mjs <key> [key…] | --all | --list  [--hi 1024] [--out art/guides]'); process.exit(1); }

const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json' };
const server = createServer(async (req, res) => {
  const path = normalize(decodeURIComponent(new URL(req.url, 'http://x').pathname)).replace(/^([/\\])+/, '') || 'index.html';
  try { const body = await readFile(join(root, path)); res.writeHead(200, { 'content-type': TYPES[extname(path)] || 'application/octet-stream' }); res.end(body); }
  catch { res.writeHead(404); res.end('not found'); }
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined, args: ['--no-sandbox'] });
let failed = 0;
try {
  const page = await browser.newPage();
  page.on('pageerror', (e) => console.error('page error:', e.message));
  await page.goto(`http://127.0.0.1:${server.address().port}/index.html?nosw`);
  await page.waitForSelector('#newgame', { state: 'visible' });
  const known = await page.evaluate(async () => { const g = await import('./src/guides.js'), a = await import('./src/art.js'); return [...new Set([...g.GUIDE_KEYS, ...a.humanoidKeys()])]; });
  if (list) { console.log(known.join('\n')); process.exit(0); }
  if (all) keys = known;
  for (const key of keys) {
    if (!known.includes(key)) { console.log(`✗ ${key}: no vector art draws this key (try --list)`); failed++; continue; }
    const t0 = Date.now();
    const g = await page.evaluate(async ({ key, hi }) => {
      const G = await import('./src/guides.js');
      const g = G.buildGuides(key, { hi });
      return { json: G.guideJSON(g), files: [
        ...g.frames.filter((f) => f.hi).map((f) => [f.file, f.hi.toDataURL('image/png')]),
        ['turnaround.png', g.turnaround.toDataURL('image/png')], ['vector-sheet.png', g.sheet.toDataURL('image/png')]] };
    }, { key, hi });
    const dir = join(outDir, key);
    await rm(join(dir, 'hi'), { recursive: true, force: true });
    await mkdir(join(dir, 'hi'), { recursive: true });
    for (const [name, url] of g.files) await writeFile(join(dir, name), Buffer.from(url.split(',')[1], 'base64'));
    await writeFile(join(dir, 'guide.json'), JSON.stringify(g.json, null, 1) + '\n');
    const fr = g.json.frames, paint = fr.filter((f) => f.file).length;
    console.log(`✓ ${key}: ${g.json.frameW}×${g.json.frameH} frames, ${fr.length} in the sheet, ${paint} to paint (${fr.filter((f) => f.same).length} repeats, ${fr.filter((f) => f.mirrorOf).length} mirrored) · ${Date.now() - t0} ms`);
  }
} finally { await browser.close(); server.close(); }
process.exit(failed ? 1 : 0);
