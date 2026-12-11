#!/usr/bin/env node
// Prints a fingerprint of every placed world feature for a set of seeds.
// Run it before and after touching src/world.js: the "frozen" lines must not change
// (see docs/adr/0006-separate-rng-streams.md). "added" lines may change when a new feature lands.
// Usage: node tools/world-fingerprint.mjs [seed ...]
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const { genWorld } = await import(join(root, 'src/world.js'));
const seeds = process.argv.slice(2).map(Number).filter(Boolean);
const list = seeds.length ? seeds : [1, 42, 777, 123456];
const h = (v) => createHash('sha1').update(JSON.stringify(v)).digest('hex').slice(0, 12);

for (const seed of list) {
  const W = genWorld(seed);
  const pos = (arr) => arr.map((o) => [o.tx, o.ty, o.type || o.cat || o.kind || o.id]);
  const frozen = {
    terrain: h([...W.biome].concat([...W.level])),
    villages: h(W.villages.map((v) => [v.tx, v.ty, v.name])),
    dens: h(pos(W.dens)), shrines: h(pos(W.shrines)), chests: h(pos(W.chests)),
  };
  // Props are allowed to change where later features clear an area (Warden arenas clear a 6.5-tile radius).
  const added = { props: h([...W.prop]), wardens: h((W.wardens || []).map((w) => [w.id, w.tx, w.ty])), nodes: h(pos(W.nodes || [])), lair: h(W.lair ? [W.lair.tx, W.lair.ty] : null) };
  console.log(`seed ${seed}`);
  for (const [k, v] of Object.entries(frozen)) console.log(`  frozen ${k.padEnd(9)} ${v}`);
  for (const [k, v] of Object.entries(added)) console.log(`  added  ${k.padEnd(9)} ${v}`);
}
