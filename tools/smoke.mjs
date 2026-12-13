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
  await step('Controller through the menus (0.12)', async () => {
    // a virtual standard-mapping gamepad: A0 B1 X2 Y3 LB4 RB5 LT6 RT7 Back8 Start9, D-pad 12-15
    const c = await browser.newContext({ viewport: { width: 1280, height: 760 } }); const p = await c.newPage(); watch(p);
    await p.addInitScript(() => {
      const pad = { id: 'virtual pad', index: 0, connected: true, mapping: 'standard', axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })) };
      window.__pad = pad; navigator.getGamepads = () => [pad, null, null, null];
    });
    const tap = async (b, n = 1) => { for (let i = 0; i < n; i++) { await p.evaluate((b) => { __pad.buttons[b] = { pressed: true, value: 1 }; }, b); await p.waitForTimeout(90); await p.evaluate((b) => { __pad.buttons[b] = { pressed: false, value: 0 }; }, b); await p.waitForTimeout(90); } };
    const at = () => p.evaluate(() => { const f = document.querySelector('.padfocus'); return f ? (f.id || f.dataset.k || f.dataset.a || f.textContent.trim()) : null; });
    const panel = () => p.evaluate(() => __G.panel);
    await p.goto(base); await p.waitForSelector('#newgame', { state: 'visible' });
    await tap(13); expect(await at(), 'no highlight on the title screen');
    let guard = 0; while ((await at()) !== 'newgame' && guard++ < 6) await tap(12);
    expect((await at()) === 'newgame', 'could not reach New journey: ' + await at());
    await tap(0); await p.waitForTimeout(1200); expect(await p.evaluate(() => __G.mode) === 'play', 'A did not start a journey');
    await tap(9); expect(await panel() === 'help', 'Start did not open the menu');
    expect((await at()) === 'bag', 'menu focus starts on ' + await at());
    await tap(15); expect((await at()) === 'party', 'right went to ' + await at());
    await tap(0); expect(await panel() === 'party', 'A did not open Party');
    await tap(7); expect(await panel() === 'talents', 'RT did not go to Skills');
    await tap(7, 2); expect(await panel() === 'map', 'RT did not reach the map');
    const travel = await p.evaluate(() => document.querySelectorAll('#panel [data-a="travel"]').length); expect(travel >= 1, 'no travel buttons on the map');
    await tap(6); expect(await panel() === 'journal', 'LT did not go back');
    await tap(1); expect(await panel() === null, 'B did not close the panel');
    await tap(9); guard = 0; while ((await at()) !== 'opensettings' && guard++ < 8) await tap(13);
    await tap(0); expect(await panel() === 'settings', 'could not open Settings');
    const t0 = await p.evaluate(() => document.querySelector('#panel .tabs .on')?.dataset.k); await tap(5);
    const t1 = await p.evaluate(() => document.querySelector('#panel .tabs .on')?.dataset.k); expect(t0 !== t1, 'RB did not switch tabs');
    await tap(1); expect(await panel() === null, 'B did not close Settings');
    await p.evaluate(() => __UI.openPanel('wardrobe')); await p.waitForTimeout(150);
    const fx = () => p.evaluate(() => { const f = document.querySelector('.padfocus'); return f ? f.getBoundingClientRect().x : 0; });
    await tap(13); guard = 0; // the sigil is in the right-hand column: go right, then up
    while ((await at()) !== 'wsigil' && guard++ < 30) await tap((await fx()) < 560 ? 15 : 12);
    expect((await at()) === 'wsigil', 'could not reach the sigil');
    const before = await p.evaluate(() => __G.look.sigil); await tap(0); await tap(12, 3); await tap(0); await tap(1);
    const after = await p.evaluate(() => __G.look.sigil); expect(before !== after, 'painting with A did not change the sigil');
    await tap(1); expect(await panel() === null, 'B did not leave the Wardrobe');
    await p.evaluate(() => { window.__said = null; __UI.openDialog(['Well met.', { text: 'Which road?', choices: [{ label: 'North', value: 'n' }, { label: 'South', value: 's' }] }], { name: 'Tester', art: 'villager' }, (r) => { window.__said = r.choice; }); });
    await p.waitForTimeout(120); await tap(0); // Next
    expect((await at()) === '0', 'dialogue focus is on ' + await at());
    await tap(13); expect(await panel() === 'dialog' && (await at()) === '1', 'D-pad picked a choice instead of moving');
    await tap(0); await tap(0); expect(await p.evaluate(() => __said) === 's', 'chose ' + await p.evaluate(() => __said));
    await p.evaluate(() => __UI.openPanel('dead')); await p.waitForTimeout(120); await tap(1);
    expect(await panel() === 'dead', 'B closed the death screen'); expect((await at()) === 'respawn', 'death focus on ' + await at());
    await tap(0); expect(await panel() === null, 'A did not rise again');
    await p.evaluate(() => import('./src/workshop.js').then((w) => w.openWorkshop())); await p.waitForTimeout(400);
    await tap(13); expect(await at(), 'no highlight in the Workshop'); await tap(1); await p.waitForTimeout(100);
    expect(!(await p.evaluate(() => !!document.getElementById('workshop'))), 'B did not close the Workshop');
    await c.close(); return `title → menus → tabs → map (${travel} travel) → sigil → dialogue → death → workshop`;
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
