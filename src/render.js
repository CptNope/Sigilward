// 2.5D renderer: oblique ground plane (Y squashed by YSQ), elevation levels drawn as raised tiles
// with cliff faces, and everything drawn row by row so cliffs, buildings and actors occlude correctly.
import { G } from './state.js';
import { TILE, WW, WH, YSQ, LVL, TAU } from './config.js';
import { B, BIOME } from './data.js';
import { hash2, shade } from './util.js';
import { artFrame, scaledTile, drawProp, drawEntity, drawOverhead, drawTelegraph, drawBuilding, drawDen, drawChest, drawShrine, drawProjectile, groundShadow, entityHeight, drawNode, tileSprite, drawEntrance, drawExit, drawTrap, drawGate, drawLever, drawPlate, drawCrackFace, drawHazardTile } from './art.js';
import { MATS } from './data.js';
import { nodeReady } from './game.js';
import { S, danger } from './settings.js';

// Precomputed tile colours: [biome][level][variant]
const TOP = [], FACE = [], FACE2 = [];
for (let b = 0; b < BIOME.length; b++) {
  TOP[b] = []; FACE[b] = shade(BIOME[b].face, 0); FACE2[b] = shade(BIOME[b].face, -0.18);
  for (let l = 0; l < 5; l++) TOP[b][l] = [shade(BIOME[b].c, l * 0.035), shade(BIOME[b].c2, l * 0.035)];
}
// Optional ground textures from the sprite manifest: tile_deep, tile_grass, ...
const TILE_KEYS = ['deep', 'shallow', 'sand', 'grass', 'forest', 'swamp', 'desert', 'snow', 'rock', 'peak', 'cave', 'cavewall'];
const TEX = [];
const ROAD = '#b99d6c', ROAD2 = '#a98d5c', PLAZA = '#c8b48a', PLANK = '#8a6238';

const visLevel = (W, i) => { const b = W.biome[i]; return b === B.DEEP && !W.road[i] ? -0.45 : b === B.SHALLOW && !W.road[i] ? -0.25 : W.level[i]; };

export function worldToScreen(x, y, h) {
  const z = G.cam.z;
  return [(x - G.cam.x) * z + G.W / 2, (y - G.cam.y) * z * YSQ + G.H / 2 - h * z];
}
export function screenToWorld(sx, sy, h = 0) {
  const z = G.cam.z;
  return [(sx - G.W / 2) / z + G.cam.x, (sy - G.H / 2 + h * z) / (z * YSQ) + G.cam.y];
}

let darkCv = null, darkCtx = null;
const teleQ = [];

export function render(ctx) {
  const Wd = G.world, z = G.cam.z, W = G.W, H = G.H, t = G.t;
  let cx = G.cam.x, cy = G.cam.y;
  if (G.shake > 0 && S.shake > 0) { const k = G.shake * S.shake; cx += (Math.random() - 0.5) * k / z; cy += (Math.random() - 0.5) * k / z; }
  const ox = W / 2 - cx * z, oy = H / 2 - cy * z * YSQ;
  const SX = (x) => x * z + ox, SY = (y, h) => y * z * YSQ + oy - h * z;

  ctx.fillStyle = '#1b4a75'; ctx.fillRect(0, 0, W, H);
  if (!Wd) return;
  artFrame();

  const tw = TILE * z, th = TILE * z * YSQ;
  for (let b = 0; b < TILE_KEYS.length; b++) TEX[b] = tileSprite('tile_' + TILE_KEYS[b]);
  const c0 = Math.max(0, Math.floor((cx - W / 2 / z) / TILE) - 1), c1 = Math.min(WW - 1, Math.ceil((cx + W / 2 / z) / TILE) + 1);
  const r0 = Math.max(0, Math.floor((cy - H / 2 / (z * YSQ)) / TILE) - 1);
  const r1 = Math.min(WH - 1, Math.ceil((cy + H / 2 / (z * YSQ)) / TILE) + Math.ceil(5 * LVL / (TILE * YSQ)) + 2);
  const night = darkness();

  // ---- bucket dynamic + structural items by row
  const rows = new Map();
  const put = (row, item) => { if (row < r0 || row > r1) return; let a = rows.get(row); if (!a) rows.set(row, (a = [])); a.push(item); };
  const margin = 120;
  const visible = (x, y) => x > cx - W / 2 / z - margin && x < cx + W / 2 / z + margin && y > cy - H / 2 / (z * YSQ) - margin && y < cy + H / 2 / (z * YSQ) + margin * 3;
  for (const e of G.ents) if (visible(e.x, e.y) && !e.hidden) put(Math.floor(e.y / TILE), { k: 'e', y: e.y, o: e });
  for (const p of G.projs) if (visible(p.x, p.y)) put(Math.floor(p.y / TILE), { k: 'p', y: p.y, o: p });
  for (const l of G.loot) if (visible(l.x, l.y)) put(Math.floor(l.y / TILE), { k: 'l', y: l.y - 1, o: l });
  for (const b of Wd.buildings) if (visible(b.x, b.y)) put(Math.floor((b.y - 1) / TILE), { k: 'b', y: b.y - 1, o: b });
  for (const c of Wd.chests) if (visible(c.x, c.y)) put(Math.floor(c.y / TILE), { k: 'c', y: c.y, o: c });
  for (const s of Wd.shrines) if (visible(s.x, s.y)) put(Math.floor(s.y / TILE), { k: 's', y: s.y, o: s });
  for (const n of Wd.nodes || []) if (visible(n.x, n.y)) put(n.ty, { k: 'n', y: n.y, o: n });
  if (!Wd.isDungeon) for (const d of Wd.dens) if (G.cleared.has(d.id) && visible(d.x, d.y)) put(d.ty, { k: 'x', y: d.y - 2, o: d });
  for (const ex of Wd.exits || []) if (visible(ex.x, ex.y)) put(Math.floor(ex.y / TILE), { k: 'u', y: ex.y - 4, o: ex });
  for (const tr of Wd.traps || []) if (visible(tr.x, tr.y)) put(tr.ty, { k: 't', y: tr.y - 16, o: tr });
  if (Wd.isDungeon) { // v0.9 Under Stone
    for (const d of Wd.doors || []) if (visible(d.x, d.y)) put(d.ty, { k: 'g', y: d.y + 6, o: d });
    for (const lv of Wd.levers || []) if (visible(lv.x, lv.y)) put(lv.ty, { k: 'v', y: lv.y - 8, o: lv });
    for (const pl of Wd.plates || []) if (visible(pl.x, pl.y)) put(pl.ty, { k: 'pl', y: pl.y - 16, o: pl });
    for (const ck of Wd.cracks || []) if (!ck.broken && visible(ck.x, ck.y)) put(ck.ty, { k: 'ck', y: ck.y - 16, o: ck });
    for (const rs of Wd.rests || []) if (visible(rs.x, rs.y)) put(rs.ty, { k: 'rs', y: rs.y, o: rs });
  }

  ctx.lineCap = 'butt';
  const pl = G.player, prow = pl ? Math.floor(pl.y / TILE) : -99;
  const hides = (x, y, wTiles, hTiles) => pl && G.mode !== 'title' && y > pl.y && y - pl.y < hTiles * TILE && Math.abs(x - pl.x) < wTiles * TILE;
  for (let r = r0; r <= r1; r++) {
    // ---- ground tiles for this row
    for (let c = c0; c <= c1; c++) {
      const i = r * WW + c, b = Wd.biome[i], L = visLevel(Wd, i), lv = Wd.level[i];
      const x = Math.floor(SX(c * TILE)), y = Math.floor(SY(r * TILE, L * LVL));
      const w = Math.ceil(tw) + 1, h = Math.ceil(th) + 1;
      const v = hash2(c, r, 3) > 0.5 ? 1 : 0;
      const water = (b === B.DEEP || b === B.SHALLOW) && !Wd.road[i];
      const tex = TEX[b];
      if (tex) {
        const m = tex.meta, n = m.variants || 1, vi = Math.floor(hash2(c, r, 4) * n);
        if (m.painted) { const sc = scaledTile(tex, w, h); ctx.drawImage(sc.cv, vi * w, 0, w, h, x, y, w, h); }
        else ctx.drawImage(tex.img, vi * m.frameW, 0, m.frameW, m.frameH, x, y, w, h);
        if (lv) { ctx.fillStyle = `rgba(255,255,255,${lv * 0.035})`; ctx.fillRect(x, y, w, h); }
      } else {
        ctx.fillStyle = TOP[b][Math.max(0, Math.min(4, lv))][v];
        ctx.fillRect(x, y, w, h);
      }
      if (Wd.tint) { ctx.fillStyle = Wd.tint; ctx.fillRect(x, y, w, h); }
      if (Wd.haz && Wd.haz[i]) drawHazardTile(ctx, Wd.haz[i], x, y, w, h, z, t, hash2(c, r, 31), Wd.crumble && Wd.crumble.has(i));
      if (water) {
        const sh = Math.sin(t * 1.6 + c * 0.9 + r * 0.6);
        if (sh > 0.55) { ctx.fillStyle = 'rgba(255,255,255,.18)'; ctx.fillRect(x + tw * 0.2, y + th * 0.45, tw * 0.4, Math.max(1, z)); }
        // foam where water meets land to the north
        const n = r > 0 ? Wd.biome[i - WW] : b;
        if (n !== B.DEEP && n !== B.SHALLOW) { ctx.fillStyle = 'rgba(255,255,255,.28)'; ctx.fillRect(x, y, w, Math.max(1, 1.5 * z)); }
      } else if (Wd.zone[i] && !Wd.road[i]) {
        ctx.fillStyle = PLAZA; ctx.fillRect(x, y, w, h);
        const hv = hash2(c, r, 21);
        if (hv < 0.5) { ctx.fillStyle = 'rgba(90,70,40,.10)'; ctx.fillRect(x + tw * 0.1, y + th * 0.15, tw * 0.45, th * 0.4); ctx.fillRect(x + tw * 0.55, y + th * 0.6, tw * 0.35, th * 0.3); }
      } else if (z > 1.2) {
        const hv = hash2(c, r, 11);
        if (hv < 0.35) {
          const dx = x + hv * 2.6 * tw, dy = y + hash2(c, r, 12) * th;
          ctx.fillStyle = shade(TOP[b][0][0], b === B.SNOW || b === B.DESERT || b === B.SAND ? -0.08 : -0.16);
          if (b === B.GRASS || b === B.FOREST || b === B.SWAMP) { ctx.fillRect(dx, dy, 1.2 * z, 3 * z); ctx.fillRect(dx + 2.2 * z, dy + z, 1.2 * z, 2.4 * z); }
          else ctx.fillRect(dx, dy, 2 * z, 1.4 * z);
        }
      }
      if (Wd.road[i]) {
        if (Wd.road[i] === 2) {
          ctx.fillStyle = PLANK; ctx.fillRect(x, y, w, h);
          ctx.fillStyle = 'rgba(0,0,0,.25)'; for (let k = 1; k < 4; k++) ctx.fillRect(x + (tw * k) / 4, y, Math.max(1, z * 0.6), h);
        } else {
          ctx.fillStyle = (c + r) % 3 ? ROAD : ROAD2; ctx.fillRect(x, y, w, h);
          if (hash2(c, r, 5) < 0.3) { ctx.fillStyle = 'rgba(90,70,40,.35)'; ctx.fillRect(x + tw * 0.3, y + th * 0.5, 2 * z, 1.5 * z); }
        }
      }
      // plateau edge shading (west/east)
      if (c > 0 && Wd.level[i - 1] < lv) { ctx.fillStyle = 'rgba(0,0,0,.14)'; ctx.fillRect(x, y, Math.max(1, 1.5 * z), h); }
      if (c < WW - 1 && Wd.level[i + 1] < lv) { ctx.fillStyle = 'rgba(0,0,0,.14)'; ctx.fillRect(x + w - 1.5 * z, y, Math.max(1, 1.5 * z), h); }
      if (r > 0 && Wd.level[i - WW] < lv) { ctx.fillStyle = 'rgba(255,255,255,.16)'; ctx.fillRect(x, y, w, Math.max(1, 1.2 * z)); }
      // cliff face toward the viewer
      if (r < WH - 1) {
        const Ls = visLevel(Wd, i + WW);
        if (Ls < L) {
          const fh = (L - Ls) * LVL * z;
          ctx.fillStyle = water ? '#173f63' : FACE[b]; ctx.fillRect(x, y + h - 1, w, fh + 1);
          if (!water) {
            ctx.fillStyle = FACE2[b];
            for (let k = 1; k <= Math.round(L - Ls); k++) ctx.fillRect(x, y + h - 1 + k * LVL * z - 2 * z, w, 2 * z);
            if (b === B.SNOW || b === B.PEAK) { ctx.fillStyle = '#f2f6fa'; ctx.fillRect(x, y + h - 1, w, 2.2 * z); }
            else if (b === B.GRASS || b === B.FOREST) { ctx.fillStyle = shade(TOP[b][0][0], -0.1); ctx.fillRect(x, y + h - 1, w, 2.2 * z); }
          }
        }
      }
    }
    // ---- objects standing in this row (props + bucketed items), sorted by y
    const items = rows.get(r) || [];
    for (let c = c0; c <= c1; c++) {
      const i = r * WW + c, p = Wd.prop[i];
      if (p) items.push({ k: 'prop', y: r * TILE + TILE / 2, c, i, p });
    }
    if (!items.length) continue;
    items.sort((a, b) => a.y - b.y);
    for (const it of items) {
      if (it.k === 'prop') {
        if (it.p === 7 && z < 1.3) continue;
        const L = Wd.level[it.i];
        const fade = it.p !== 7 && it.p !== 10 && it.p !== 6 && hides(it.c * TILE + TILE / 2, r * TILE + TILE / 2, 0.9, 2.2);
        if (fade) ctx.globalAlpha = 0.42;
        drawProp(ctx, it.p, SX(it.c * TILE + TILE / 2 + (hash2(it.c, r, 8) - 0.5) * 8), SY(r * TILE + TILE / 2, L * LVL), z, hash2(it.c, r, 9), t, night);
        ctx.globalAlpha = 1;
      } else if (it.k === 'e') drawActor(ctx, it.o, SX, SY, z, t);
      else if (it.k === 'p') {
        const p = it.o; const lv = p.lv ?? 0;
        groundShadow(ctx, SX(p.x), SY(p.y, lv * LVL), 4, z, 0.18);
        drawProjectile(ctx, p, SX(p.x), SY(p.y, lv * LVL + p.z), z, t);
      } else if (it.k === 'l') drawLoot(ctx, it.o, SX, SY, z, t);
      else if (it.k === 'b') {
        const bo = it.o, fade = pl && pl.y < bo.y && pl.y > bo.y - bo.d - 3 * TILE && Math.abs(pl.x - bo.x) < bo.w / 2 + 8;
        if (fade) ctx.globalAlpha = 0.5;
        drawBuilding(ctx, it.o, SX(it.o.x), SY(it.o.y, Wd.level[Math.floor(it.o.y / TILE - 0.5) * WW + Math.floor(it.o.x / TILE)] * LVL), z, t, night > 0.25);
        ctx.globalAlpha = 1;
      } else if (it.k === 'c') drawChest(ctx, it.o, SX(it.o.x), SY(it.o.y, Wd.level[it.o.ty * WW + it.o.tx] * LVL), z, G.opened.has(it.o.id), t);
      else if (it.k === 'x') drawEntrance(ctx, SX(it.o.x), SY(it.o.y, Wd.level[it.o.ty * WW + it.o.tx] * LVL), z, t, G.delved.has(it.o.id));
      else if (it.k === 'u') drawExit(ctx, SX(it.o.x), SY(it.o.y, 0), z, t, it.o.kind);
      else if (it.k === 'g') drawGate(ctx, SX(it.o.x), SY(it.o.y, 0), z, Wd.vault ? Wd.vault.anim : 0, t);
      else if (it.k === 'v') drawLever(ctx, SX(it.o.x), SY(it.o.y - 10, 0), z, it.o.pulled, t);
      else if (it.k === 'pl') drawPlate(ctx, SX(it.o.x), SY(it.o.y, 0), z, it.o.down, t);
      else if (it.k === 'ck') { const o = it.o, L = Wd.level[o.ty * WW + o.tx]; drawCrackFace(ctx, SX(o.tx * TILE), SY((o.ty + 1) * TILE, L * LVL), tw, L * LVL * z, z, o.sensed, t); }
      else if (it.k === 'rs') drawShrine(ctx, it.o, SX(it.o.x), SY(it.o.y, 0), z, true, t);
      else if (it.k === 't') drawTrap(ctx, SX(it.o.x), SY(it.o.y, 0), z, t, (it.o.fired || 0) > t, it.o.t);
      else if (it.k === 'n') drawNode(ctx, it.o, SX(it.o.x), SY(it.o.y, Wd.level[it.o.ty * WW + it.o.tx] * LVL), z, t, nodeReady(it.o), MATS[it.o.kind].col);
      else if (it.k === 's') drawShrine(ctx, it.o, SX(it.o.x), SY(it.o.y, Wd.level[it.o.ty * WW + it.o.tx] * LVL), z, G.shrines.has(it.o.id), t);
    }
  }

  // ---- ground markers (area attacks that land after a delay)
  for (const m of G.marks || []) {
    const k = 1 - m.t / m.max, x = SX(m.x), y = SY(m.y, (m.lv || 0) * LVL);
    ctx.save(); ctx.translate(x, y); ctx.scale(1, YSQ);
    const rgb = m.hero ? '255,214,110' : danger();
    ctx.beginPath(); ctx.arc(0, 0, m.r * z, 0, TAU); ctx.fillStyle = `rgba(${rgb},${m.hero ? 0.1 : 0.14})`; ctx.fill();
    ctx.lineWidth = 2 * z; ctx.strokeStyle = `rgba(${rgb},.75)`; if (S.cbTelegraph && !m.hero) ctx.setLineDash([6 * z, 4 * z]); ctx.stroke(); ctx.setLineDash([]);
    ctx.beginPath(); ctx.arc(0, 0, m.r * z * k, 0, TAU); ctx.fillStyle = `rgba(${rgb},${0.18 + k * 0.3})`; ctx.fill();
    ctx.restore();
  }
  // ---- attack warnings sit on top of the ground so later rows never hide them
  for (const [e, x, y] of teleQ) drawTelegraph(ctx, e, x, y, z);
  teleQ.length = 0;
  // ---- particles & ground fx
  for (const p of G.parts) {
    const k = p.life / p.max;
    const x = SX(p.x), y = SY(p.y, (p.lv || 0) * LVL + (p.z || 0));
    if (p.type === 'ring') {
      ctx.save(); ctx.translate(x, y); ctx.scale(1, YSQ);
      ctx.beginPath(); ctx.arc(0, 0, (p.r0 + (p.r1 - p.r0) * (1 - k)) * z, 0, TAU);
      ctx.lineWidth = 3 * z * k; ctx.strokeStyle = p.col; ctx.globalAlpha = k; ctx.stroke(); ctx.restore(); ctx.globalAlpha = 1;
    } else if (p.type === 'slash') {
      ctx.save(); ctx.translate(x, y); ctx.scale(1, YSQ);
      ctx.beginPath(); ctx.arc(0, 0, p.r * z, p.a - p.arc / 2, p.a + p.arc / 2);
      ctx.lineWidth = (p.big ? 7 : 5) * z * k; ctx.strokeStyle = p.col; ctx.globalAlpha = Math.min(1, k * 1.5); ctx.stroke(); ctx.restore(); ctx.globalAlpha = 1;
    } else {
      ctx.globalAlpha = Math.min(1, k * 1.4); ctx.fillStyle = p.col;
      const s = p.size * z * (p.grow ? 1 + (1 - k) * p.grow : 1);
      ctx.fillRect(x - s / 2, y - s / 2, s, s); ctx.globalAlpha = 1;
    }
  }
  // ---- floating text
  ctx.textAlign = 'center';
  for (const f of G.floats) {
    const k = f.life / f.max, x = SX(f.x), y = SY(f.y, (f.lv || 0) * LVL + f.z);
    ctx.globalAlpha = Math.min(1, k * 2);
    ctx.font = `800 ${Math.round((f.big ? 17 : 13) * Math.min(1.6, z * 0.62))}px "Alegreya Sans", sans-serif`;
    ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(10,10,14,.8)'; ctx.strokeText(f.txt, x, y); ctx.fillStyle = f.col; ctx.fillText(f.txt, x, y);
  }
  ctx.globalAlpha = 1;

  // ---- night
  if (night > 0.02) drawNight(ctx, SX, SY, night, z);
  if (G.weather && G.weather.k > 0.02 && !Wd.isDungeon) drawWeather(ctx, W, H, z, t);
  if (G.flash > 0 && S.flash) { ctx.fillStyle = `rgba(235,240,255,${G.flash * 0.55})`; ctx.fillRect(0, 0, W, H); }
  // vignette
  const g = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.35, W / 2, H / 2, Math.max(W, H) * 0.75);
  g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,.35)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
}

function drawActor(ctx, e, SX, SY, z, t) {
  const L = e.lvv ?? 0;
  const x = SX(e.x), base = SY(e.y, L * LVL);
  const y = base - (e.z || 0) * z;
  if (e.kind === 'den') { drawDen(ctx, e, x, base, z, t); drawOverhead(ctx, e, x, base, z, t); return; }
  if (e.wind > 0 && e.team === 'foe') teleQ.push([e, x, base]);
  const flying = e.fly && !e.riding;
  groundShadow(ctx, x, base, e.riding ? 16 : e.r * (flying ? 0.8 : 1.0), z * (e.size || 1), flying ? 0.16 : 0.26);
  // swimming: clip the lower part
  if (e.swimming) {
    ctx.save(); ctx.beginPath(); ctx.rect(x - 60 * z, y - 120 * z, 120 * z, 120 * z - 5 * z); ctx.clip();
    drawEntity(ctx, e, x, y + 4 * z, z); ctx.restore();
    ctx.fillStyle = 'rgba(255,255,255,.35)'; ctx.fillRect(x - 14 * z, y - 5 * z, 28 * z, 1.4 * z);
  } else drawEntity(ctx, e, x, y, z);
  if (e.warded) {
    const rr = (e.r + 14) * z;
    ctx.save(); ctx.beginPath(); ctx.ellipse(x, y - rr * 0.9, rr, rr * 1.1, 0, 0, TAU);
    ctx.fillStyle = 'rgba(170,110,255,.12)'; ctx.fill(); ctx.lineWidth = 2 * z; ctx.strokeStyle = `rgba(200,150,255,${0.5 + Math.sin(t * 4) * 0.25})`; ctx.stroke();
    ctx.font = `700 ${Math.round(12 * z)}px "Alegreya SC", serif`; ctx.textAlign = 'center'; ctx.fillStyle = 'rgba(220,190,255,.9)';
    for (let k = 0; k < 5; k++) { const a = t * 0.8 + (k * TAU) / 5; ctx.fillText('ᚠᚢᚦᚨᚱ'[k], x + Math.cos(a) * rr, y - rr * 0.9 + Math.sin(a) * rr * 0.5); }
    ctx.restore();
  }
  if (G.buffs && G.buffs.shield > 0 && e.team === 'hero' && (e.kind === 'player' || e.kind === 'ally' || e.kind === 'pet') && !e.downed) {
    ctx.beginPath(); ctx.ellipse(x, y - 18 * z, 18 * z, 24 * z, 0, 0, TAU);
    ctx.fillStyle = 'rgba(140,190,255,.10)'; ctx.fill(); ctx.lineWidth = 1.5 * z; ctx.strokeStyle = `rgba(160,200,255,${0.4 + Math.sin(t * 6) * 0.2})`; ctx.stroke();
  }
  if (e.kind === 'player' && G.cmd === 'hold' && G.holdAt) {
    const hx = SX(G.holdAt.x), hy = SY(G.holdAt.y, levelOf(G.holdAt) * LVL);
    ctx.save(); ctx.translate(hx, hy); ctx.scale(1, YSQ); ctx.beginPath(); ctx.arc(0, 0, 14 * z, 0, TAU); ctx.setLineDash([4 * z, 4 * z]); ctx.lineWidth = 1.5 * z; ctx.strokeStyle = 'rgba(242,193,78,.8)'; ctx.stroke(); ctx.restore();
  }
  drawOverhead(ctx, e, x, y, z, t);
}
const levelOf = (o) => { const W = G.world, tx = Math.floor(o.x / TILE), ty = Math.floor(o.y / TILE); return tx < 0 || ty < 0 || tx >= WW || ty >= WH ? 0 : W.level[ty * WW + tx]; };

function drawLoot(ctx, l, SX, SY, z, t) {
  const L = levelOf(l), x = SX(l.x), y = SY(l.y, L * LVL) - (3 + Math.sin(t * 4 + l.x) * 2) * z;
  groundShadow(ctx, x, SY(l.y, L * LVL), 5, z, 0.2);
  ctx.save(); ctx.translate(x, y); ctx.scale(z, z);
  if (l.type === 'gold') { ctx.beginPath(); ctx.ellipse(0, 0, 4, 4, 0, 0, TAU); ctx.fillStyle = '#e8b830'; ctx.fill(); ctx.fillStyle = '#ffe27a'; ctx.fillRect(-1, -2.5, 2, 5); }
  else if (l.type === 'potion') { ctx.fillStyle = '#e34a5a'; ctx.beginPath(); ctx.arc(0, 0, 4, 0, TAU); ctx.fill(); ctx.fillStyle = '#d8d2c4'; ctx.fillRect(-1.5, -7, 3, 3.5); }
  else if (l.type === 'treat') { ctx.fillStyle = '#c98a4a'; ctx.fillRect(-4, -2, 8, 4); ctx.beginPath(); ctx.arc(-4, -2, 2, 0, TAU); ctx.arc(-4, 2, 2, 0, TAU); ctx.arc(4, -2, 2, 0, TAU); ctx.arc(4, 2, 2, 0, TAU); ctx.fill(); }
  else { // item bag, rarity glow
    ctx.beginPath(); ctx.arc(0, 0, 9, 0, TAU); ctx.fillStyle = l.glow + '55'; ctx.fill();
    ctx.fillStyle = '#8a6238'; ctx.beginPath(); ctx.ellipse(0, 1, 5, 4.5, 0, 0, TAU); ctx.fill(); ctx.fillRect(-2, -5, 4, 3); ctx.fillStyle = l.glow; ctx.fillRect(-3, -3, 6, 1.4);
  }
  ctx.restore();
}

// 0 by day, up to ~0.6 at midnight
export function darkness() {
  if (G.world && G.world.isDungeon) return 0.6;
  const c = G.clock; // 0..1, 0.5 = noon
  const d = Math.cos((c - 0.5) * TAU); // 1 noon, -1 midnight
  return Math.max(0, Math.min(0.62, (0.15 - d) * 0.85));
}
export const isNight = () => darkness() > 0.3;

function drawNight(ctx, SX, SY, dk, z) {
  const W = G.W, H = G.H;
  if (!darkCv || darkCv.width !== W || darkCv.height !== H) { darkCv = document.createElement('canvas'); darkCv.width = W; darkCv.height = H; darkCtx = darkCv.getContext('2d'); }
  const d = darkCtx;
  d.globalCompositeOperation = 'source-over'; d.clearRect(0, 0, W, H);
  d.fillStyle = `rgba(12,16,44,${dk})`; d.fillRect(0, 0, W, H);
  d.globalCompositeOperation = 'destination-out';
  const light = (x, y, r, a = 1) => {
    const g = d.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, `rgba(0,0,0,${a})`); g.addColorStop(0.5, `rgba(0,0,0,${a * 0.6})`); g.addColorStop(1, 'rgba(0,0,0,0)');
    d.fillStyle = g; d.fillRect(x - r, y - r, r * 2, r * 2);
  };
  const p = G.player, Wd = G.world;
  if (p) light(SX(p.x), SY(p.y, (p.lvv || 0) * LVL + 14), 190 * z);
  for (const v of Wd.villages) for (const b of v.bld) if (b.door) light(SX(b.x), SY(b.y + 6, Wd.level[v.ty * WW + v.tx] * LVL + 20), 90 * z, 0.9);
  for (const s of Wd.shrines) if (G.shrines.has(s.id)) light(SX(s.x), SY(s.y, Wd.level[s.ty * WW + s.tx] * LVL + 36), 80 * z, 0.9);
  for (const e of G.ents) if (e.kind === 'den' && e.denType === 'camp') light(SX(e.x), SY(e.y + 6, (e.lvv || 0) * LVL + 6), 110 * z, 0.9);
  for (const pr of G.projs) if (pr.type === 'fire' || pr.type === 'holy') light(SX(pr.x), SY(pr.y, pr.z), 70 * z, 0.8);
  for (const tc of Wd.torches || []) light(SX(tc.x), SY(tc.y, 18), (110 + Math.sin(G.t * 9 + tc.x) * 6) * z, 0.95);
  for (const ex of Wd.exits || []) light(SX(ex.x), SY(ex.y, 20), (ex.kind === 'down' ? 70 : 120) * z, 0.9);
  for (const rs of Wd.rests || []) light(SX(rs.x), SY(rs.y, 30), 110 * z, 0.9);
  for (const pl of Wd.plates || []) if (pl.down) light(SX(pl.x), SY(pl.y, 4), 60 * z, 0.7);
  if (!Wd.isDungeon) for (const d of Wd.dens) if (G.cleared.has(d.id) && !G.delved.has(d.id)) light(SX(d.x), SY(d.y, Wd.level[d.ty * WW + d.tx] * LVL + 6), 60 * z, 0.6);
  for (const pt of G.parts) if (pt.glow) light(SX(pt.x), SY(pt.y, pt.z || 0), 40 * z * (pt.life / pt.max), 0.7);
  ctx.drawImage(darkCv, 0, 0);
  // warm/cool dusk tint
  const c = G.clock, dusk = Math.max(0, 1 - Math.abs(c - 0.77) * 14) + Math.max(0, 1 - Math.abs(c - 0.23) * 14);
  if (dusk > 0) { ctx.fillStyle = `rgba(255,120,60,${dusk * 0.1})`; ctx.fillRect(0, 0, W, H); }
}

// ---------------- Weather (screen space) ----------------
const drops = [];
let lastT = 0;
function drawWeather(ctx, W, H, z, t) {
  const w = G.weather, k = w.k, dt = Math.min(0.05, Math.max(0, t - lastT)); lastT = t;
  const want = Math.round((w.type === 'snow' ? 260 : w.type === 'sand' ? 220 : w.type === 'fog' ? 0 : 420) * k * (W * H) / (1600 * 900));
  while (drops.length < want) drops.push({ x: Math.random() * W, y: Math.random() * H, s: 0.6 + Math.random() * 0.8, p: Math.random() * 6 });
  if (drops.length > want) drops.length = want;
  if (w.type === 'rain' || w.type === 'storm') {
    ctx.fillStyle = `rgba(30,40,60,${0.18 * k})`; ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = `rgba(190,210,235,${0.45 * k})`; ctx.lineWidth = Math.max(1, z * 0.6); ctx.beginPath();
    const vx = (w.type === 'storm' ? -260 : -120) * z, vy = 900 * z;
    for (const d of drops) {
      d.x += vx * dt * d.s; d.y += vy * dt * d.s;
      if (d.y > H) { d.y -= H + 20; d.x = Math.random() * W; } if (d.x < -20) d.x += W + 40;
      ctx.moveTo(d.x, d.y); ctx.lineTo(d.x + vx * 0.018 * d.s, d.y + vy * 0.018 * d.s);
    }
    ctx.stroke();
  } else if (w.type === 'snow') {
    ctx.fillStyle = `rgba(220,230,245,${0.12 * k})`; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = `rgba(255,255,255,${0.85 * k})`;
    for (const d of drops) {
      d.y += 60 * z * d.s * dt; d.x += Math.sin(t * 1.3 + d.p) * 20 * z * dt;
      if (d.y > H) { d.y -= H + 10; d.x = Math.random() * W; }
      const r = (1 + d.s * 1.6) * Math.min(2, z * 0.7); ctx.fillRect(d.x, d.y, r, r);
    }
  } else if (w.type === 'sand') {
    ctx.fillStyle = `rgba(214,170,100,${0.28 * k})`; ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = `rgba(240,210,150,${0.5 * k})`; ctx.lineWidth = Math.max(1, z * 0.8); ctx.beginPath();
    for (const d of drops) {
      d.x += 700 * z * d.s * dt; d.y += Math.sin(t * 2 + d.p) * 30 * z * dt;
      if (d.x > W) { d.x -= W + 40; d.y = Math.random() * H; }
      ctx.moveTo(d.x, d.y); ctx.lineTo(d.x + 26 * z * d.s, d.y + 1);
    }
    ctx.stroke();
  } else if (w.type === 'fog') {
    const g = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.12, W / 2, H / 2, Math.max(W, H) * 0.6);
    g.addColorStop(0, `rgba(215,222,228,${0.05 * k})`); g.addColorStop(1, `rgba(215,222,228,${0.62 * k})`);
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  }
}
