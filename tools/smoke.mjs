#!/usr/bin/env node
// Browser smoke test (v0.10): plays a short session in headless Chromium and fails on any page error.
// Run: npm run smoke   (CI: after `npx playwright install --with-deps chromium`)
// Locally you can point it at an installed Chrome: CHROME_PATH=/usr/bin/google-chrome npm run smoke
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { join, extname, normalize, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.woff2': 'font/woff2', '.txt': 'text/plain' };
const server = createServer(async (req, res) => {
  const path = normalize(decodeURIComponent(new URL(req.url, 'http://x').pathname)).replace(/^([/\\])+/, '') || 'index.html';
  try { const body = await readFile(join(root, path.endsWith('/') ? path + 'index.html' : path)); res.writeHead(200, { 'content-type': TYPES[extname(path)] || 'application/octet-stream' }); res.end(body); }
  catch { res.writeHead(404); res.end('not found'); }
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const base = `http://127.0.0.1:${server.address().port}/index.html?nosw`;

const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined, args: ['--no-sandbox'] });
const steps = [], errors = [];
const step = async (name, fn) => {
  const t0 = Date.now();
  try { const note = await fn(); steps.push(['PASS', name, note, Date.now() - t0]); }
  catch (e) { steps.push(['FAIL', name, e.message.split('\n')[0], Date.now() - t0]); }
};
const watch = (page) => {
  page.on('pageerror', (e) => errors.push('page error: ' + e.message));
  page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errors.push('console: ' + m.text()); });
};
const expect = (cond, msg) => { if (!cond) throw new Error(msg); };

try {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 760 } });
  const page = await ctx.newPage(); watch(page);
  const E = (fn, arg) => page.evaluate(fn, arg);
  const wait = (ms) => page.waitForTimeout(ms);

  await step('Title screen', async () => { await page.goto(base); await page.waitForSelector('#newgame', { state: 'visible' }); return await page.textContent('#tcoop'); });
  await step('New journey (seed 42)', async () => {
    await page.fill('#seed', '42'); await page.click('#newgame'); await wait(1200);
    const r = await E(() => [__G.mode, __G.world.villages.length, __G.world.dens.length]);
    expect(r[0] === 'play' && r[1] === 6 && r[2] === 34, 'unexpected world: ' + r); return `villages ${r[1]}, dens ${r[2]}`;
  });
  await step('Walk and fight', async () => {
    const x0 = await E(() => __G.player.x);
    await page.keyboard.down('KeyD'); await wait(700); await page.keyboard.up('KeyD');
    await page.keyboard.press('KeyJ'); await wait(300); await page.keyboard.press('Space'); await wait(400);
    const x1 = await E(() => __G.player.x); expect(Math.abs(x1 - x0) > 20, 'the hero did not move'); return `moved ${Math.round(x1 - x0)}`;
  });
  await step('Every panel opens', async () => {
    for (const k of ['bag', 'party', 'talents', 'journal', 'map', 'help']) { await E((k) => { __G.panel = null; }, k); await page.keyboard.press({ bag: 'KeyI', party: 'KeyP', talents: 'KeyT', journal: 'KeyO', map: 'KeyM', help: 'Escape' }[k]); await wait(150); expect(await E(() => __G.panel) === k, k + ' did not open'); await page.keyboard.press('Escape'); await wait(100); }
    return '6 panels';
  });
  await step('Settings panel, all tabs', async () => {
    await page.keyboard.press('Escape'); await wait(150); await page.click('[data-a="opensettings"]'); await wait(150);
    for (const t of ['display', 'controls', 'coop', 'sound']) { await page.click(`[data-a="stab"][data-k="${t}"]`); await wait(80); }
    await page.click('[data-a="stab"][data-k="display"]'); await page.click('[data-a="set"][data-k="textScale"][data-v="1.3"]'); await wait(80);
    const st = await E(() => JSON.parse(localStorage.getItem('sigilward.settings.v1')));
    expect(st.textScale === 1.3, 'setting not saved'); await page.click('[data-a="set"][data-k="textScale"][data-v="1"]'); await page.click('[data-a="close"]'); return 'saved';
  });
  await step('Art styles cycle', async () => {
    const seen = []; for (let i = 0; i < 3; i++) { await page.keyboard.press('KeyV'); await wait(250); seen.push(await E(() => import('./src/art.js').then((m) => m.ART.mode))); }
    expect(new Set(seen).size === 3, 'styles: ' + seen); return seen.join(' → ');
  });
  await step('Dungeon, two floors', async () => {
    const r = await E(() => { const G = __G, d = G.world.dens.find((d) => d.type === 'tomb' || d.type === 'pit' || d.type === 'crag'); G.cleared.add(d.id); G.player.x = d.x; G.player.y = d.y + 30; __Game.enterDungeon(d); const f1 = G.world.floor; __Game.doInteract({ type: 'ascend', kind: 'down' }); const out = [f1, G.world.floor, !!G.ents.find((e) => e.kind === 'boss')]; __Game.exitDungeon(true); return out; });
    await wait(300); expect(r[0] === 1 && r[1] === 2 && r[2], 'floors: ' + r); return 'floor 1 → 2, lord present';
  });
  await step('Wardrobe (0.11)', async () => {
    await page.keyboard.press('Escape'); await wait(150); await page.click('[data-a="openwardrobe"]'); await wait(200);
    await page.click('[data-w="preset"][data-k="Crown"]'); await page.click('[data-w="col"][data-k="cape"][data-v="#2f5a94"]'); await wait(150);
    const box = await page.locator('#wsigil').boundingBox(); await page.mouse.click(box.x + 8, box.y + box.height - 8); await wait(100);
    const L = await E(() => __G.look); expect(L.cape === '#2f5a94' && /^[0-8]{256}$/.test(L.sigil) && L.sigil[15 * 16] !== '0' && L.sigil[15 * 16 + 15] !== '0', 'look: ' + JSON.stringify(L).slice(0, 80));
    expect(await E(() => !document.getElementById('crest').hidden), 'no crest on the HUD'); await page.keyboard.press('Escape'); return 'cape, mirrored sigil, crest';
  });
  await step('Sprite Workshop (0.11)', async () => {
    await page.keyboard.press('F9'); await page.waitForSelector('#workshop'); await wait(300);
    const r = await E(async () => { const a = await import('./src/art.js'); return [a.getSprite('hero')?.meta.frameW, a.ART.mode]; });
    expect(r[0] > 0 && r[1] === 'sprites', 'baked hero not in the world: ' + r);
    await page.selectOption('[data-ws="anim"]', 'walk'); const ed = await page.locator('#wedit').boundingBox();
    await page.mouse.click(ed.x + 20, ed.y + 20); await page.keyboard.press('Control+KeyZ'); await wait(100);
    await page.keyboard.press('F9'); await wait(200); expect(!(await page.$('#workshop')), 'workshop did not close');
    const after = await E(async () => (await import('./src/art.js')).ART.mode); expect(after !== 'sprites' || r[1] === after, 'art style not restored'); return `hero ${r[0]} px frames, edit + undo, closed`;
  });
  await step('Pose guides (0.11)', async () => {
    const r = await E(async () => { const g = await import('./src/guides.js'); const out = {}; for (const k of ['hero', 'wolf', 'treant']) { const b = g.buildGuides(k, { hi: 128 }); out[k] = [b.frames.length, b.frames.filter((f) => f.hi).length, b.entry.frameW]; } return out; });
    expect(r.hero[0] === 88 && r.wolf[0] === 17 && r.treant[2] >= 96, 'guides: ' + JSON.stringify(r)); return Object.entries(r).map(([k, v]) => `${k} ${v[1]}/${v[0]}`).join(', ');
  });
  await step('Save and continue', async () => {
    await E(() => { __G.player.gold = 4321; __Game.saveGame(); }); await page.reload(); await page.waitForSelector('#continue', { state: 'visible' });
    await page.click('#continue'); await wait(1000); const g = await E(() => [__G.player.gold, __G.look.cape]); expect(g[0] === 4321 && g[1] === '#2f5a94', 'after load: ' + g); return 'gold and look kept';
  });
  await step('Phone viewport', async () => {
    const m = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }); const p = await m.newPage(); watch(p);
    await p.goto(base); await p.fill('#seed', '7'); await p.click('#newgame'); await p.waitForTimeout(1000);
    expect(await p.isVisible('#touch'), 'touch controls hidden'); await m.close(); return 'touch controls shown';
  });
} finally {
  await browser.close(); server.close();
}
if (errors.length) steps.push(['FAIL', 'No page or console errors', errors.slice(0, 5).join(' | '), 0]);
else steps.push(['PASS', 'No page or console errors', '', 0]);
let failed = 0;
for (const [s, name, note, ms] of steps) { console.log(`${s}  ${name}${note ? '  ·  ' + note : ''}${ms ? `  (${ms} ms)` : ''}`); if (s === 'FAIL') failed++; }
console.log(failed ? `\n${failed} step(s) failed` : '\nSmoke test passed');
process.exit(failed ? 1 : 0);
