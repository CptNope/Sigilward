#!/usr/bin/env node
// Fast checks that need no browser (v0.10). Run: node tools/check.mjs   (CI runs it on every PR)
// Each check prints one line; the script exits 1 if any fails.
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { execFileSync, spawnSync } from 'node:child_process';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const results = [];
const check = (name, fn) => {
  try { const note = fn(); results.push([true, name, note || '']); } catch (e) { results.push([false, name, e.message.split('\n').slice(0, 6).join('\n    ')]); }
};
const run = (args) => spawnSync(process.execPath, args, { cwd: root, encoding: 'utf8' });

// 1. Every module parses
check('JavaScript parses', () => {
  const files = [...readdirSync(join(root, 'src')).filter((f) => f.endsWith('.js')).map((f) => 'src/' + f), 'sw.js',
    ...readdirSync(join(root, 'tools')).filter((f) => f.endsWith('.mjs')).map((f) => 'tools/' + f)];
  const bad = files.filter((f) => run(['--experimental-default-type=module', '--check', f]).status !== 0);
  if (bad.length) throw new Error('syntax errors in ' + bad.join(', '));
  return `${files.length} files`;
});

// 2. The world is unchanged (ADR-0006): every hash matches tools/fingerprint.expected.txt
check('World fingerprint', () => {
  const now = execFileSync(process.execPath, ['tools/world-fingerprint.mjs'], { cwd: root, encoding: 'utf8' });
  const want = readFileSync(join(root, 'tools/fingerprint.expected.txt'), 'utf8');
  if (now !== want) {
    const a = want.split('\n'), b = now.split('\n'), diff = a.map((l, i) => (l !== b[i] ? `- ${l}\n    + ${b[i]}` : null)).filter(Boolean);
    throw new Error('world generation changed (if on purpose, see ADR-0006 and refresh the file):\n    ' + diff.slice(0, 4).join('\n    '));
  }
  return 'seeds 1 and 42 identical';
});

// 3. Generated docs are current
check('DATA-TABLES.md current', () => { const r = run(['tools/gen-data-tables.mjs', '--check']); if (r.status !== 0) throw new Error(r.stdout.trim()); });

// 4. Sprite manifest is valid
check('Sprite manifest', () => { const r = run(['tools/lint-sprites.mjs']); if (r.status !== 0) throw new Error(r.stdout.trim() + r.stderr.trim()); return r.stdout.trim().split('\n')[0]; });

// 5. Dungeons: every floor reachable end to end, vaults sealed but openable (ADR-0022)
const dungeons = async () => {
  const w = await import(join(root, 'src/world.js'));
  const types = ['camp', 'lair', 'bog', 'tomb', 'ice', 'crag', 'pit'];
  let floors = 0, vaults = 0, secrets = 0;
  for (const seed of [1, 42, 7]) for (let id = 0; id < 34; id++) {
    const den = { id, type: types[id % types.length], x: 0, y: 0 }, n = w.DEEP_DENS.has(den.type) ? 2 : 1;
    for (let f = 1; f <= n; f++) {
      const D = w.genDungeon(seed, den, 5, f, n); floors++;
      const deep = D.rooms[D.bossRoom], to = (r) => [(r.cx + 0.5) * 32, (r.cy + 0.5) * 32];
      if (!w.findPath(D, D.entry.x, D.entry.y, ...to(deep), {}, 4000)) throw new Error(`seed ${seed} den ${id} floor ${f}: no path to the deepest room`);
      if (D.vault) {
        vaults++;
        if (w.findPath(D, D.entry.x, D.entry.y, ...to(D.rooms[D.vault.room]), {}, 4000)) throw new Error(`seed ${seed} den ${id} floor ${f}: vault reachable while barred`);
        D.doorShut = false;
        if (!w.findPath(D, D.entry.x, D.entry.y, ...to(D.rooms[D.vault.room]), {}, 4000)) throw new Error(`seed ${seed} den ${id} floor ${f}: vault unreachable when open`);
      }
      if (D.cracks.length) secrets++;
      if (f < n && (D.lord || !D.exits.some((e) => e.kind === 'down'))) throw new Error(`seed ${seed} den ${id}: floor 1 of 2 has a lord or no stairs`);
    }
  }
  return `${floors} floors, ${vaults} vaults, ${secrets} secrets`;
};
try { results.push([true, 'Dungeon invariants', await dungeons()]); } catch (e) { results.push([false, 'Dungeon invariants', e.message]); }

// 6. Offline: the service worker caches every file the game loads, and nothing loads from elsewhere
check('Offline shell', () => {
  const sw = readFileSync(join(root, 'sw.js'), 'utf8');
  const shell = JSON.parse('[' + sw.slice(sw.indexOf('const SHELL = [') + 15, sw.indexOf('];', sw.indexOf('const SHELL = ['))).replace(/'/g, '"').replace(/,\s*$/, '') + ']');
  const missing = shell.filter((f) => f !== './' && !existsSync(join(root, f)));
  if (missing.length) throw new Error('in SHELL but not on disk: ' + missing.join(', '));
  const need = [...readdirSync(join(root, 'src')).map((f) => 'src/' + f), ...readdirSync(join(root, 'assets/fonts')).filter((f) => f.endsWith('.woff2')).map((f) => 'assets/fonts/' + f)];
  const absent = need.filter((f) => !shell.includes(f));
  if (absent.length) throw new Error('not cached by sw.js: ' + absent.join(', '));
  const html = readFileSync(join(root, 'index.html'), 'utf8') + readFileSync(join(root, 'css/style.css'), 'utf8');
  const ext = html.match(/(?:href|src)=["']https?:\/\/[^"']+|url\(["']?https?:[^)]+/g);
  if (ext) throw new Error('external resources: ' + ext.join(', '));
  return `${shell.length} files cached`;
});

let failed = 0;
for (const [ok, name, note] of results) { console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${note ? '  ·  ' + note : ''}`); if (!ok) failed++; }
console.log(failed ? `\n${failed} check(s) failed` : '\nAll checks passed');
process.exit(failed ? 1 : 0);
