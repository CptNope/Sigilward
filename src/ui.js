// HUD, panels, minimap, world map, title and touch controls (DOM overlay on top of the canvas).
import { G } from './state.js';
import { TILE, WW, WH } from './config.js';
import { B, BIOME, MOUNTS, ALLIES, BEASTS, QUESTS, RAR, itemStats, TALENTS, CAP_COST, ALLY_SKILLS, PET_SKILLS, BOND_XP, bondLevel, MATS, ELIXIRS, RECIPES, REFORGE_MAX, BOUNTY_MAX, WEATHER, ALLY_SKILLS2, STANCES, MOUNT_UPGRADES } from './data.js';
import { ECHOES } from './story.js';
import * as Pilot from './pilot.js';
import { ART, ART_MODES, setArtMode, spriteCount } from './art.js';
import { esc, fmtTime, shade } from './util.js';
import * as Game from './game.js';
import { isNight } from './render.js';
import { sfx, toggleMute, toggleMusic, musicEnabled, muted, setCaptionHook } from './audio.js';
import { S, setSetting, resetSettings, onSetting, danger } from './settings.js';
import { Input, BINDABLE, P2_BINDABLE, keysFor, padFor, p2KeysFor, keyName, padName, bindKey, bindPad, bindP2Key, p2PadFor } from './input.js';
import { drawEntity, sigilImage } from './art.js';
import * as Wardrobe from './wardrobe.js';

const $ = (s) => document.querySelector(s);
let worldImg = null, fogCv = null, fogDirty = true, fogT = 0, hudT = 0, lastRegion = '', bannerT = 0;
let panelCtx = null, marketTab = 'trade', allyPick = null;

export function markFog() { fogDirty = true; }

export function buildWorldImage() {
  const W = G.world;
  worldImg = document.createElement('canvas'); worldImg.width = WW; worldImg.height = WH;
  const c = worldImg.getContext('2d'), img = c.createImageData(WW, WH);
  const rgb = BIOME.map((b) => { const n = parseInt(b.map.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; });
  for (let i = 0; i < WW * WH; i++) {
    let [r, g, b] = rgb[W.biome[i]];
    const l = W.level[i], k = 1 + l * 0.06 - (i >= WW && W.level[i - WW] > l ? 0.18 : 0);
    r *= k; g *= k; b *= k;
    if (W.road[i]) { r = 196; g = 168; b = 116; }
    if (W.zone[i]) { r = 214; g = 196; b = 150; }
    const o = i * 4; img.data[o] = r; img.data[o + 1] = g; img.data[o + 2] = b; img.data[o + 3] = 255;
  }
  c.putImageData(img, 0, 0);
  fogCv = document.createElement('canvas'); fogCv.width = WW; fogCv.height = WH; fogDirty = true;
}
function refreshFog() {
  if (!fogDirty || !fogCv) return; fogDirty = false;
  const c = fogCv.getContext('2d'), img = c.createImageData(WW, WH);
  for (let i = 0; i < WW * WH; i++) { const o = i * 4; img.data[o] = 16; img.data[o + 1] = 22; img.data[o + 2] = 30; img.data[o + 3] = G.fog[i] ? 0 : 228; }
  c.putImageData(img, 0, 0);
}

// ---------------- Toasts & banner ----------------
let lastToast = { msg: '', t: 0 };
export function toast(msg, col) {
  const box = $('#toasts'); if (!box) return;
  const now = performance.now();
  if (msg === lastToast.msg && now - lastToast.t < 2500) return;
  lastToast = { msg, t: now };
  const d = document.createElement('div'); d.className = 'toast'; d.textContent = msg; if (col) d.style.borderColor = col;
  box.prepend(d);
  while (box.children.length > 4) box.lastChild.remove();
  setTimeout(() => d.classList.add('out'), 3400); setTimeout(() => d.remove(), 4000);
}
export function banner(name, sub) {
  const b = $('#banner'); b.innerHTML = `<b>${esc(name)}</b><span>${esc(sub)}</span>`; b.classList.remove('show'); void b.offsetWidth; b.classList.add('show');
}

// ---------------- HUD ----------------
const bar = (el, v) => { el.style.width = Math.max(0, Math.min(100, v * 100)) + '%'; };
export function initHUD() {
  $('#abar').innerHTML = [
    ['attack', 'Slash', 'J'], ['bolt', 'Firebolt', 'K'], ['whirl', 'Whirlwind', 'Q'], ['roll', 'Roll', 'Space'],
    ['potion', 'Draught', 'F'], ['mount', 'Mount', 'R'], ['cmd', 'Orders', '1 2 3'],
  ].map(([k, n, key]) => `<div class="slot" data-slot="${k}"><i class="ic ic-${k}"></i><em></em><span class="nm">${n}</span><kbd>${key}</kbd><b class="cnt"></b></div>`).join('');
  refreshKeyLabels();
}
// v0.11: the player's sigil on the level badge
export function refreshCrest() {
  const cv = $('#crest'); if (!cv) return;
  const img = sigilImage(), x = cv.getContext('2d');
  cv.hidden = !img; x.clearRect(0, 0, cv.width, cv.height);
  if (img) { x.imageSmoothingEnabled = false; x.drawImage(img, 0, 0, cv.width, cv.height); }
}
// v0.10: key caps follow the player's bindings
export function refreshKeyLabels() {
  const L = (a) => Input.labelFor(a);
  for (const k of ['attack', 'bolt', 'whirl', 'roll', 'potion', 'mount']) { const el = document.querySelector(`[data-slot="${k}"] kbd`); if (el) el.textContent = L(k); }
  const c = document.querySelector('[data-slot="cmd"] kbd'); if (c) c.textContent = ['cmd1', 'cmd2', 'cmd3'].map(L).join(' ');
  for (const b of document.querySelectorAll('#menubtns [data-open]')) { const kb = b.querySelector('kbd'), a = { talents: 'talents', party: 'party', bag: 'bag', journal: 'journal', map: 'map' }[b.dataset.open]; if (kb && a) kb.textContent = L(a); }
}
export function updateHUD(dt) {
  hudT -= dt; if (hudT > 0) return; hudT = 0.08;
  const p = G.player; if (!p) return;
  $('#lv').textContent = p.lv;
  bar($('#hpb'), p.hp / p.maxHp); $('#hpt').textContent = `${Math.ceil(p.hp)} / ${p.maxHp}`;
  bar($('#mpb'), p.mp / p.maxMp); bar($('#stb'), p.st / p.maxSt); bar($('#xpb'), p.xp / Game.xpNeed(p.lv));
  $('#gold').textContent = p.gold; $('#pots').textContent = p.potions; $('#treats').textContent = p.treats;
  // ability slots
  const slot = (k) => $(`[data-slot="${k}"]`);
  const cd = (k, v) => slot(k).style.setProperty('--cd', Math.max(0, Math.min(1, v)));
  const nm = (k, v) => { const el = slot(k).querySelector('.nm'); if (el.textContent !== v) el.textContent = v; };
  const pi = Pilot.skillInfo(G.ctrl); // driving someone else: their moves on the bar
  document.body.classList.toggle('piloting', !!pi);
  if (pi) {
    const c = G.ctrl; nm('attack', pi.attack); nm('bolt', pi.s1 || '—'); nm('whirl', pi.s2 || '—');
    cd('attack', (c.cd || 0) / (c.cdBase || 1)); cd('bolt', pi.s1cd / pi.s1max); cd('whirl', pi.s2cd / pi.s2max);
    slot('bolt').classList.toggle('dim', pi.s1lock); slot('whirl').classList.toggle('dim', pi.s2lock);
  } else {
    nm('attack', 'Slash'); nm('bolt', 'Firebolt'); nm('whirl', 'Whirlwind');
    cd('attack', p.cd / 0.6); cd('bolt', p.boltCd / 0.45); cd('whirl', p.whirlCd / 4);
    slot('bolt').classList.toggle('dim', p.mp < 10); slot('whirl').classList.toggle('dim', p.mp < 20);
  }
  cd('potion', p.potCd);
  if (document.body.classList.contains('touch')) { // touch buttons follow whoever you drive
    const tl = (c, v) => { const el = $(`#touch .t-${c}`); if (el && el.textContent !== v) el.textContent = v; };
    tl('attack', pi ? pi.attack : 'Slash'); tl('bolt', pi ? (pi.s1 || '—').split(' ')[0] : 'Bolt'); tl('whirl', pi ? (pi.s2 || '—').split(' ')[0] : 'Whirl');
  }
  slot('potion').querySelector('.cnt').textContent = p.potions;
  slot('roll').querySelector('.nm').textContent = p.riding ? 'Gallop' : 'Roll';
  slot('mount').querySelector('.nm').textContent = p.riding ? 'Dismount' : G.party.activeMount ? (G.mountEnt ? 'Mount' : 'Whistle') : 'Mount';
  slot('mount').classList.toggle('dim', !G.party.activeMount || G.party.mountCd > 0 || !!pi);
  slot('cmd').querySelector('.nm').textContent = { follow: 'Follow', engage: 'Engage', hold: 'Hold' }[G.cmd];
  // party frames
  const comps = Game.companions();
  const tag = (e) => (e.pilotMark ? `<i class="ptag ${e.pilotMark.toLowerCase()}">${e.pilotMark}</i>` : '');
  let html = (pi ? `<div class="pm hero"><div class="pn"><b>${tag(p)}You</b><span>AI · press C</span></div><div class="pbar"><i style="width:${Math.max(0, (p.hp / p.maxHp) * 100)}%"></i></div></div>` : '')
    + comps.map((c) => `<div class="pm ${c.downed ? 'down' : ''} ${c.pilotMark ? 'driven' : ''}"><div class="pn"><b>${tag(c)}${esc(c.name)}</b><span>${esc(c.cls || '')}</span></div><div class="pbar"><i style="width:${Math.max(0, (c.hp / c.maxHp) * 100)}%"></i></div>${c.downed ? `<small>Down, ${Math.ceil(c.downT)}s</small>` : ''}</div>`).join('');
  const mk = G.party.activeMount;
  if (mk) {
    const st = G.scene === 'dungeon' ? 'Waiting outside' : p.riding ? 'Riding' : G.party.mountCd > 0 ? `Recovering ${Math.ceil(G.party.mountCd)}s` : G.mountEnt ? (G.mountEnt.called ? 'Coming' : 'Waiting nearby') : 'Whistle with R';
    html += `<div class="pm mount"><div class="pn"><b>${esc(MOUNTS[mk].name)}</b><span>${st}</span></div></div>`;
  }
  $('#party').innerHTML = html;
  // player 2 panel
  const p2el = $('#p2hud');
  if (G.p2) {
    const b2 = Pilot.bodyOf(G.p2.key), i2 = b2 ? Pilot.skillInfo(b2) : null;
    p2el.hidden = false;
    p2el.innerHTML = !b2 || !i2 ? '<b>Player 2</b><span>Bring an ally or a pet along. RB to pick.</span>'
      : `<b>Player 2 · ${esc(b2.name)}</b><div class="pbar"><i style="width:${Math.max(0, (b2.hp / b2.maxHp) * 100)}%"></i></div>${b2.downed ? '<span>Down. Waiting for a revive, or RB to switch</span>' : `<div class="p2sk"><span class="${i2.s1cd > 0 || i2.s1lock ? 'cd' : ''}"><kbd>X</kbd>${esc(i2.s1 || '—')}${i2.s1cd > 0 ? ` ${Math.ceil(i2.s1cd)}s` : ''}</span>${i2.s2 ? `<span class="${i2.s2cd > 0 || i2.s2lock ? 'cd' : ''}"><kbd>Y</kbd>${esc(i2.s2)}${i2.s2lock ? ' (loyalty 3)' : i2.s2cd > 0 ? ` ${Math.ceil(i2.s2cd)}s` : ''}</span>` : ''}</div>`}`;
  } else p2el.hidden = true;
  // boss bar
  const bb = $('#bossbar'), b = G.boss;
  if (b && b.engaged && !b.removed && !b.dead) {
    bb.hidden = false; $('#bossname').textContent = b.wd.name;
    bar($('#bosshp'), b.hp / b.maxHp);
    $('#bossph').innerHTML = [0, 1, 2].map((i) => `<i class="${i <= b.phase ? 'on' : ''}"></i>`).join('');
  } else bb.hidden = true;
  document.body.classList.toggle('bossfight', !bb.hidden);
  for (const el of document.querySelectorAll('.tpbadge')) { el.textContent = p.tp; el.hidden = !p.tp; }
  // prompt
  const pr = $('#prompt');
  if (G.prompt && G.mode === 'play') { pr.innerHTML = `<kbd>${esc(Input.labelFor('interact'))}</kbd>${esc(G.prompt.label)}`; pr.hidden = false; } else pr.hidden = true;
  // quests
  // tracker: main quest, then side quests you touched most recently, bounties, starter quests; three rows at most
  if (G.t - (hud.jT || -9) > 0.5) { hud.jT = G.t; hud.j = Game.journal(); }
  const mq = Game.mainQuest(), rows = [];
  const prog = (pr) => (pr && pr.goal > 1 ? ` <em>${Math.min(pr.n, pr.goal)}${pr.pct ? '%' : ''}/${pr.goal}${pr.pct ? '%' : ''}</em>` : '');
  if (mq) rows.push(`<div class="q main"><b>${esc(mq.name)}</b><span>${esc(mq.desc)}${mq.goal ? ` <em>${mq.n}/${mq.goal}</em>` : ''}</span></div>`);
  const act = hud.j.filter((r) => r.state === 'active').sort((a, b) => (b.main - a.main) || b.t - a.t);
  for (const r of act.slice(0, 2)) rows.push(`<div class="q side${r.main ? ' main' : ''}"><b>${esc(r.name)}</b><span>${esc(r.desc)}${prog(r.prog)}</span></div>`);
  for (const b of G.bounties.slice(0, 2)) rows.push(`<div class="q bounty"><b>${esc(b.title)}</b><span>${b.goal > 1 ? `<em>${b.n}/${b.goal}</em>` : b.type === 'den' || b.type === 'mark' ? 'Marked on your map' : ''}</span></div>`);
  for (const q of QUESTS.filter((x) => !G.quests[x.id].done)) { const g = Game.questGoal(q), n = Math.min(g, G.quests[q.id].n); rows.push(`<div class="q"><b>${esc(q.name)}</b><span>${esc(q.desc)}${g > 1 ? ` <em>${n}/${g}</em>` : ''}</span></div>`); }
  $('#quests').innerHTML = rows.length ? rows.slice(0, 3).join('') : '<div class="q"><b>Free roam</b><span>Every quest done. The wilds are yours.</span></div>';
  fitQuests();
  const ready = hud.j.filter((r) => r.state === 'active' && r.ready).length;
  for (const el of document.querySelectorAll('.jbadge')) { el.textContent = ready; el.hidden = !ready; }
  // clock & region
  const rn = Game.regionName();
  const wx = G.weather && G.weather.k > 0.4 && G.weather.type !== 'clear' ? ` · ${WEATHER[G.weather.type].name}` : '';
  $('#clock').textContent = G.scene === 'dungeon' ? (G.dungeon.brood ? `Underground · ${G.dungeon.brood} guard the ward` : 'Underground · ward broken') : `Day ${G.day} · ${fmtTime(G.clock)}${isNight() ? ' · Night' : ''}${wx}`;
  const bnames = { might: ['Might', '#ff7a5a'], ward: ['Frostward', '#8fd8ff'], swift: ['Swiftness', '#c0ff8a'], shield: ['Shield Wall', '#9fc4ff'], howl: ['Howl', '#ffd0a0'] };
  $('#buffs').innerHTML = Object.entries(G.buffs).filter(([, v]) => v > 0).map(([k, v]) => `<span style="--bc:${bnames[k][1]}">${bnames[k][0]} <b>${v >= 60 ? Math.floor(v / 60) + ':' + String(Math.floor(v % 60)).padStart(2, '0') : Math.ceil(v) + 's'}</b></span>`).join('');
  $('#region').textContent = rn;
  if (rn !== lastRegion) { if (lastRegion && G.scene !== 'dungeon' && lastRegion !== (G.dungeon && G.dungeon.D.name)) banner(rn, G.world.villages.some((v) => v.name === rn) ? 'Village' : 'Region'); lastRegion = rn; }
  drawMinimap();
}

function drawMinimap() {
  const cv = $('#mini'), c = cv.getContext('2d'), S = cv.width, p = G.player, span = 80;
  refreshFog();
  const tx = p.x / TILE - span / 2, ty = p.y / TILE - span / 2;
  c.clearRect(0, 0, S, S); c.save(); c.beginPath(); c.arc(S / 2, S / 2, S / 2 - 2, 0, Math.PI * 2); c.clip();
  c.fillStyle = '#10161e'; c.fillRect(0, 0, S, S);
  c.imageSmoothingEnabled = false;
  c.drawImage(worldImg, tx, ty, span, span, 0, 0, S, S);
  c.drawImage(fogCv, tx, ty, span, span, 0, 0, S, S);
  const k = S / span, to = (x, y) => [(x / TILE - tx) * k, (y / TILE - ty) * k];
  for (const v of G.world.villages) if (G.villages.has(v.id)) { const [x, y] = to(v.x, v.y); c.fillStyle = '#f2c14e'; c.fillRect(x - 3, y - 3, 6, 6); }
  for (const d of G.world.dens) if (G.seenDens.has(d.id) && !G.cleared.has(d.id)) { const [x, y] = to(d.x, d.y); c.fillStyle = '#e5483f'; c.beginPath(); c.arc(x, y, 3, 0, 7); c.fill(); }
  if (!G.world.isDungeon) for (const dn of G.world.dens) if (G.cleared.has(dn.id) && !G.delved.has(dn.id)) { const [x, y] = to(dn.x, dn.y); c.fillStyle = '#c99aff'; c.beginPath(); c.moveTo(x - 4, y - 3); c.lineTo(x + 4, y - 3); c.lineTo(x, y + 4); c.fill(); }
  for (const ex of G.world.exits || []) { const [x, y] = to(ex.x, ex.y); c.fillStyle = '#fff3c0'; c.fillRect(x - 3, y - 3, 6, 6); }
  for (const w of G.world.wardens || []) if (!G.wardensDown.has(w.id) && (G.story.stage >= 1 || G.fog[w.ty * WW + w.tx])) { const [x, y] = to(w.x, w.y); c.fillStyle = '#ff5a8a'; c.beginPath(); c.moveTo(x, y - 5); c.lineTo(x + 5, y + 4); c.lineTo(x - 5, y + 4); c.closePath(); c.fill(); }
  for (const s of G.world.shrines) if (G.seenShrines.has(s.id)) { const [x, y] = to(s.x, s.y); c.fillStyle = G.shrines.has(s.id) ? '#7fe8ff' : '#6a7c8a'; c.fillRect(x - 2, y - 2, 4, 4); }
  if (!G.world.isDungeon) for (const m of Game.questMarks()) { const [x, y] = to(m.x, m.y); c.fillStyle = m.col; c.beginPath(); c.moveTo(x, y - 5); c.lineTo(x + 4, y); c.lineTo(x, y + 5); c.lineTo(x - 4, y); c.closePath(); c.fill(); c.strokeStyle = '#10161e'; c.lineWidth = 1; c.stroke(); }
  for (const e of G.ents) {
    if (e.kind === 'enemy' || e.kind === 'ally' || e.kind === 'pet' || e.kind === 'mount') {
      const [x, y] = to(e.x, e.y); c.fillStyle = e.kind === 'enemy' ? '#ff6a5a' : e.kind === 'mount' ? '#f0d08a' : '#8fd0ff'; c.fillRect(x - 1.5, y - 1.5, 3, 3);
    }
  }
  c.restore();
  // player arrow
  c.save(); c.translate(S / 2, S / 2); c.rotate(p.face + Math.PI / 2);
  c.beginPath(); c.moveTo(0, -7); c.lineTo(5, 5); c.lineTo(0, 2); c.lineTo(-5, 5); c.closePath(); c.fillStyle = '#fff'; c.fill(); c.lineWidth = 1.5; c.strokeStyle = '#1a2028'; c.stroke();
  c.restore();
}

// ---------------- Panels ----------------
const hud = { j: [], jT: -9 };
export function openPanel(kind, ctx) {
  G.panel = kind; panelCtx = ctx || null;
  $('#panel').hidden = false;
  renderPanel();
}
export function closePanel() {
  if (G.panel === 'dead') return;
  if (Input.capture) { Input.capture = null; capturing = null; }
  G.panel = null; $('#panel').hidden = true; sfx('ui');
}
const money = (n) => `<span class="g">${n}g</span>`;
function itemCard(it, actions, extra = '') {
  return `<div class="item" style="--rc:${RAR[it.rar].c}"><div><b>${esc(it.name)}${it.plus ? ` <i class="plus">+${it.plus}</i>` : ''}</b><small>${RAR[it.rar].n} ${it.slot} · Lv ${it.lvl}</small><span>${esc(itemStats(it))}</span>${extra}</div><div class="acts">${actions}</div></div>`;
}
function compare(it) {
  const cur = G.player.gear[it.slot]; if (!cur) return '<em class="up">Empty slot</em>';
  const keys = ['atk', 'def', 'hp', 'mp', 'spd'], diffs = keys.map((k) => [k, (it[k] || 0) - (cur[k] || 0)]).filter(([, v]) => v);
  return diffs.length ? `<em>${diffs.map(([k, v]) => `<i class="${v > 0 ? 'up' : 'dn'}">${v > 0 ? '+' : ''}${v} ${k.toUpperCase()}</i>`).join(' ')}</em>` : '<em>Same as equipped</em>';
}
function renderPanel() {
  const k = G.panel, p = G.player, el = $('#panel');
  let title = '', sub = '', body = '';
  const v = panelCtx;
  switch (k) {
    case 'bag': {
      title = 'Pack'; sub = `${p.bag.length} / 24 items`;
      const gear = ['weapon', 'armor', 'charm'].map((s) => p.gear[s] ? itemCard(p.gear[s], '<span class="tag">Equipped</span>') : `<div class="item empty"><div><b>No ${s}</b><small>Equip one from your pack</small></div></div>`).join('');
      body = `<div class="cols"><section><h3>Equipped</h3>${gear}<h3>Stats</h3><dl class="stats"><dt>Health</dt><dd>${p.maxHp}</dd><dt>Attack</dt><dd>${Math.round(p.atk)}</dd><dt>Defence</dt><dd>${Math.round(p.def)}</dd><dt>Mana</dt><dd>${p.maxMp}</dd><dt>Speed</dt><dd>${Math.round(p.spd)}</dd><dt>Gold</dt><dd>${p.gold}</dd><dt>Draughts</dt><dd>${p.potions}</dd><dt>Treats</dt><dd>${p.treats}</dd></dl><div class="row"><button data-a="openwardrobe">Wardrobe: colours and sigil</button></div></section>
      <section><h3>Elixirs</h3>${Object.keys(ELIXIRS).some((k) => p.elix[k]) ? Object.entries(ELIXIRS).filter(([k]) => p.elix[k]).map(([k, e]) => `<div class="card" style="--rc:${e.col}"><div><b>${e.name} ×${p.elix[k]}</b><span>${e.desc}</span></div><button data-a="elixir" data-k="${k}">Drink</button></div>`).join('') : '<p class="muted">Brew elixirs at any market’s Alchemy tab.</p>'}
      <h3>Materials</h3><p class="mats">${Object.entries(MATS).map(([k, m]) => `<span style="--mc:${m.col}"><i></i>${m.name} <b>${p.mats[k] || 0}</b></span>`).join('')}</p>
      <h3>Pack</h3>${G.party.allies.length ? '<p class="muted">Companions can carry a weapon and armour too: give them from the Party menu (P).</p>' : ''}${p.bag.length ? p.bag.map((it) => itemCard(it, `<button data-a="equip" data-id="${it.id}">Equip</button>`, compare(it))).join('') : '<p class="muted">Nothing yet. Monsters, dens and chests drop gear.</p>'}</section></div>`;
      break;
    }
    case 'party': {
      title = 'Party'; sub = 'Companions, pets and mounts';
      const allies = G.party.allies.length ? G.party.allies.map((key) => {
        const a = ALLIES[key], on = G.party.active.includes(key), sk = ALLY_SKILLS[key], sk2 = ALLY_SKILLS2[key], L = Game.allyLoyalty(key);
        const g = G.party.allyGear[key] || {}, st = G.party.stance[key] || 'balanced';
        const slot = (sl) => g[sl] ? `<div class="aslot" style="--rc:${RAR[g[sl].rar].c}"><b>${esc(g[sl].name)}${g[sl].plus ? ` +${g[sl].plus}` : ''}</b><small>${esc(itemStats(g[sl]))}</small><button data-a="allytake" data-k="${key}" data-s="${sl}">Take back</button></div>`
          : `<div class="aslot empty"><small>No ${sl === 'armor' ? 'armour' : sl}</small><button data-a="allypick" data-k="${key}" data-s="${sl}">Give…</button></div>`;
        const picking = allyPick && allyPick.key === key ? p.bag.filter((it) => it.slot === allyPick.slot) : null;
        const chooser = picking ? `<div class="chooser"><small>Give ${allyPick.slot === 'armor' ? 'armour' : 'a weapon'} to ${a.name}:</small>${picking.length ? picking.map((it) => itemCard(it, `<button data-a="allygive" data-k="${key}" data-id="${it.id}">Give</button>`)).join('') : `<p class="muted">No ${allyPick.slot === 'armor' ? 'armour' : 'weapons'} in your pack.</p>`}<button data-a="allypick" data-k="">Cancel</button></div>` : '';
        const alert = Game.npcAlert('ally:' + key);
        return `<div class="card ally ${on ? 'on' : ''}"><div class="abody"><b>${a.name}${alert ? ` <i class="qmark">${alert}</i>` : ''}</b><small>${a.cls} · Loyalty ${L.level}/5</small><div class="bondbar loy"><i style="width:${L.pct}%"></i></div><span>${a.role}</span>
          <span class="skill">${sk.name}: ${sk.desc}</span><span class="skill ${L.level >= 3 ? '' : 'locked'}">${sk2.name}${L.level >= 3 ? '' : ' (loyalty 3)'}: ${sk2.desc}</span>
          <div class="agear">${slot('weapon')}${slot('armor')}</div>${chooser}
          <div class="stances">${Object.entries(STANCES).map(([sk_, sv]) => `<button data-a="stance" data-k="${key}" data-s="${sk_}" class="${st === sk_ ? 'on' : ''}" title="${esc(sv.desc)}">${sv.name}</button>`).join('')}</div>
          <small class="muted">${esc(STANCES[st].desc)}</small></div>
          <div class="acts"><button data-a="ally" data-k="${key}">${on ? 'Send to rest' : 'Bring along'}</button><button data-a="allytalk" data-k="${key}">Talk</button></div></div>`;
      }).join('') : '<p class="muted">Recruit companions at any village inn.</p>';
      const pets = G.party.pets.length ? G.party.pets.map((pt, i) => {
        const b = BEASTS[pt.key], on = G.party.activePet === i, bx = pt.bond || 0, bl = bondLevel(bx), sk = PET_SKILLS[pt.key];
        const next = BOND_XP[bl] ?? null, prev = BOND_XP[bl - 1], pc = next == null ? 100 : Math.round(((bx - prev) / (next - prev)) * 100);
        return `<div class="card ${on ? 'on' : ''}"><div><b>${esc(pt.name)}</b><small>${b.name} · Bond ${bl}/5</small><div class="bondbar"><i style="width:${pc}%"></i></div><span>${b.role}</span><span class="skill ${bl >= 3 ? '' : 'locked'}">${sk.name}${bl >= 3 ? '' : ' (bond 3)'}: ${sk.desc}</span></div><button data-a="pet" data-i="${i}">${on ? 'Leave home' : 'Bring along'}</button></div>`; }).join('') : '<p class="muted">Weaken a wild beast until it gives up, then use a Treat on it. Wolves, boars, owls, lynxes, fen toads, crag rams and tidecrabs can all be tamed.</p>';
      const mounts = G.party.mounts.length ? G.party.mounts.map((key) => { const m = MOUNTS[key], on = G.party.activeMount === key, ups = ['saddle', 'barding'].map((u) => Game.mountUpgradeLevel(key, u)).map((n, i) => (n ? `${MOUNT_UPGRADES[i ? 'barding' : 'saddle'].name} ${'I'.repeat(n)}` : '')).filter(Boolean).join(' · '); return `<div class="card ${on ? 'on' : ''}"><div><b>${m.name}</b><small>${on ? 'Active' : 'In the stable'}${ups ? ' · ' + ups : ''}</small><span>${m.role}</span></div>${on ? '<span class="tag">Active</span>' : `<button data-a="mount" data-k="${key}">Make active</button>`}</div>`; }).join('') : '<p class="muted">Buy mounts at a village stable.</p>';
      body = `<div class="orders"><button data-a="cmd" data-k="follow" class="${G.cmd === 'follow' ? 'on' : ''}"><b>1 · Follow</b><span>Stay close, defend you</span></button><button data-a="cmd" data-k="engage" class="${G.cmd === 'engage' ? 'on' : ''}"><b>2 · Engage</b><span>Hunt anything nearby, dens too</span></button><button data-a="cmd" data-k="hold" class="${G.cmd === 'hold' ? 'on' : ''}"><b>3 · Hold</b><span>Guard where you stand now</span></button></div>
      <section><h3>Companions <small>${G.party.active.length}/2 out</small></h3><div class="cards allies">${allies}</div></section><div class="cols"><section><h3>Pets</h3>${pets}</section><section><h3>Mounts</h3>${mounts}</section></div>`;
      break;
    }
    case 'inn': {
      title = `${v.name} Inn`; sub = 'Hire a blade, rest your bones';
      body = `<div class="cards">${Object.entries(ALLIES).map(([key, a]) => {
        const have = G.party.allies.includes(key), on = G.party.active.includes(key);
        const btn = !have ? `<button data-a="recruit" data-k="${key}" ${p.gold < a.price ? 'disabled' : ''}>Recruit ${money(a.price)}</button>` : `<button data-a="ally" data-k="${key}">${on ? 'Send to rest' : 'Bring along'}</button>`;
        return `<div class="card hire ${on ? 'on' : ''}"><canvas class="por" data-art="${a.art}"></canvas><div><b>${a.name}</b><small>${a.cls}</small><span>${a.role}</span></div>${btn}</div>`;
      }).join('')}</div><div class="row"><button data-a="rest" class="big">Rest until morning · heal party · save</button><button data-a="openwardrobe">Wardrobe</button><span class="muted">Gold: ${money(p.gold)}</span></div>`;
      break;
    }
    case 'stable': {
      title = `${v.name} Stable`; sub = 'Mounts take you where your feet cannot';
      body = `<div class="cards">${Object.entries(MOUNTS).map(([key, m]) => {
        const have = G.party.mounts.includes(key), on = G.party.activeMount === key;
        const btn = !have && m.earned ? '<span class="tag">Earned by breaking Kharros of the Skyspire</span>' : !have ? `<button data-a="buymount" data-k="${key}" ${p.gold < m.price ? 'disabled' : ''}>Buy ${money(m.price)}</button>` : on ? '<span class="tag">Active</span>' : `<button data-a="mount" data-k="${key}">Make active</button>`;
        return `<div class="card hire ${on ? 'on' : ''}"><canvas class="por" data-art="${key}"></canvas><div><b>${m.name}</b><small>${m.fly ? 'Flies' : m.swim ? 'Swims' : m.climb ? 'Climbs' : 'Fastest on foot'}</small><span>${m.role}</span></div>${btn}</div>`;
      }).join('')}</div>${G.party.mounts.length ? `<h3>Tack and barding</h3><div class="cards">${G.party.mounts.map((key) => {
        const m = MOUNTS[key];
        const row = (kind) => { const U = MOUNT_UPGRADES[kind], n = Game.mountUpgradeLevel(key, kind), nx = U.tiers[n]; return `<div class="upg"><span>${U.name} ${n ? 'I'.repeat(n) : '—'}${n ? ` <small>(${U.desc(U.tiers[n - 1].bonus)})</small>` : ''}</span>${nx ? `<button data-a="upgrade" data-k="${key}" data-s="${kind}" ${p.gold < nx.price ? 'disabled' : ''}>${U.name} ${'I'.repeat(n + 1)}: ${U.desc(nx.bonus)} · ${money(nx.price)}</button>` : '<span class="tag">Best there is</span>'}</div>`; };
        return `<div class="card upgrades"><div><b>${m.name}</b>${row('saddle')}${row('barding')}</div></div>`;
      }).join('')}</div>` : ''}<div class="row"><button data-a="buy" data-k="treat">Buy a Treat ${money(15)}</button><span class="muted">Treats: ${p.treats} · Gold: ${money(p.gold)} · Taming: weaken a wild beast until it gives up, then press E.</span></div>`;
      break;
    }
    case 'shop': {
      title = `${v.name} Market`; sub = 'Supplies, arms, alchemy and the forge';
      const st = Game.shopStock(v);
      const tabs = `<div class="tabs">${[['trade', 'Buy & sell'], ['alchemy', 'Alchemy'], ['forge', 'Reforge']].map(([k, n]) => `<button data-a="tab" data-k="${k}" class="${marketTab === k ? 'on' : ''}">${n}</button>`).join('')}</div>`;
      const matsLine = `<p class="mats">${Object.entries(MATS).map(([k, m]) => `<span style="--mc:${m.col}"><i></i>${m.name} <b>${p.mats[k] || 0}</b></span>`).join('')}</p>`;
      if (marketTab === 'alchemy') {
        body = tabs + matsLine + `<div class="cards">${RECIPES.map((r) => `<div class="card"><div><b>${r.name}</b><small>${Object.entries(Game.recipeNeeds(r)).map(([k, n]) => `${n} ${MATS[k].name}`).join(' + ')}</small><span>${r.desc}</span></div><button data-a="brew" data-k="${r.id}" ${Game.canBrew(r) ? '' : 'disabled'}>Brew</button></div>`).join('')}</div><p class="muted">Herbs and ore grow wild: look for glinting plants and veins and press E. They regrow after two days.</p>`;
        break;
      }
      if (marketTab === 'forge') {
        body = tabs + matsLine + ['weapon', 'armor', 'charm'].map((sl) => { const it = p.gear[sl]; if (!it) return `<div class="item empty"><div><b>No ${sl} equipped</b></div></div>`; const c = Game.forgeCost(it), max = (it.plus || 0) >= REFORGE_MAX; return itemCard(it, max ? '<span class="tag">Fully reforged</span>' : `<button data-a="reforge" data-k="${sl}" ${(p.mats.ironore || 0) >= c.ore && p.gold >= c.gold ? '' : 'disabled'}>Reforge ${c.ore} ore + ${money(c.gold)}</button>`, `<em>Each reforge adds about 12% to every stat, up to +${REFORGE_MAX}.</em>`); }).join('');
        break;
      }
      body = tabs + `<div class="row"><button data-a="buy" data-k="potion">Healing Draught ${money(25)}</button><button data-a="buy" data-k="treat">Treat ${money(15)}</button><span class="muted">Draughts: ${p.potions} · Treats: ${p.treats} · Gold: ${money(p.gold)}</span></div>
      <div class="cols"><section><h3>For sale</h3>${st.items.length ? st.items.map((it) => itemCard(it, `<button data-a="buyitem" data-id="${it.id}" ${p.gold < it.value * 3 ? 'disabled' : ''}>Buy ${money(it.value * 3)}</button>`, compare(it))).join('') : '<p class="muted">Sold out until tomorrow.</p>'}</section>
      <section><h3>Sell from your pack</h3>${p.bag.length ? p.bag.map((it) => itemCard(it, `<button data-a="equip" data-id="${it.id}">Equip</button><button data-a="sell" data-id="${it.id}">Sell ${money(it.value)}</button>`, compare(it))).join('') : '<p class="muted">Your pack is empty.</p>'}</section></div>`;
      break;
    }
    case 'board': {
      title = `${v.name} Bounty Board`; sub = `New notices every morning · carrying ${G.bounties.length}/${BOUNTY_MAX}`;
      const offers = Game.bountyOffers(v);
      const card = (b, act) => `<div class="card bounty ${b.type}"><div><b>${esc(b.title)}</b><small>${{ hunt: 'Hunt', den: 'Den', mark: 'Wanted', gather: 'Gather' }[b.type]} · ${money(b.reward.gold)} · ${b.reward.xp} XP${b.reward.item ? ' · rare gear' : ''}</small><span>${esc(b.desc)}</span>${b.goal > 1 ? `<div class="bondbar gold"><i style="width:${Math.round(100 * b.n / b.goal)}%"></i></div><small>${b.n}/${b.goal}</small>` : ''}</div>${act}</div>`;
      body = `<div class="cols"><section><h3>Today’s notices</h3>${offers.map((b) => card(b, G.bountyTaken.has(b.id) ? '<span class="tag">Taken</span>' : `<button data-a="accept" data-k="${b.id}">Accept</button>`)).join('')}</section>
      <section><h3>Your bounties</h3>${G.bounties.length ? G.bounties.map((b) => card(b, `<button data-a="abandon" data-k="${b.id}">Drop</button>`)).join('') : '<p class="muted">None yet. Rewards pay out the moment a job is done, wherever you are.</p>'}</section></div>`;
      break;
    }
    case 'map': {
      title = G.scene === 'dungeon' ? G.world.name : 'Map of the Wilds'; sub = G.scene === 'dungeon' ? 'Find the Den Lord. The way you came in is marked in gold.' : 'Click a village or awakened shrine to travel there';
      const LG = (c, n, round) => `<span><i style="background:${c}${round ? ';border-radius:50%' : ''}"></i>${n}</span>`;
      const legend = G.scene === 'dungeon' ? LG('#fff3c0', 'Way up') + LG('#c792ff', 'Hoard') + LG('#fff', 'You')
        : LG('#f2c14e', 'Village') + LG('#7fe8ff', 'Shrine') + LG('#e5483f', 'Den', true) + LG('#ff5a8a', 'Warden') + LG('#c99aff', 'Depths') + '<span><i style="border:2px solid #f2c14e;border-radius:50%;background:none"></i>Bounty</span>' + LG('#c792ff', 'Rare chest') + LG('#9fe6ff', 'Quest') + LG('#fff', 'You');
      const tp = travelPoints();
      body = `<div class="mapwrap"><canvas id="bigmap"></canvas></div><div class="legend">${legend}<span id="maptip" class="muted"></span></div>${tp.length ? `<div class="row travel"><span class="muted">Travel to</span>${tp.map((m, i) => `<button data-a="travel" data-i="${i}">${esc(m.name)}</button>`).join('')}</div>` : ''}`;
      break;
    }
    case 'talents': {
      title = 'Skills'; sub = p.tp ? `${p.tp} point${p.tp > 1 ? 's' : ''} to spend` : 'Earn points by levelling up and breaking Wardens';
      const trees = ['Blade', 'Flame', 'Kin'], blurb = { Blade: 'Sword mastery', Flame: 'Firebolt and Whirlwind', Kin: 'Companions, pets and mounts' };
      body = `<div class="cols three">${trees.map((tr) => `<section><h3>${tr} <small>${blurb[tr]} · ${Game.treeSpent(tr)} spent</small></h3>${TALENTS.filter((t) => t.tree === tr).map((t) => {
        const r = Game.T(t.id), locked = t.cap && Game.treeSpent(tr) < CAP_COST;
        return `<div class="card talent ${r ? 'on' : ''} ${locked ? 'lockd' : ''}"><div><b>${t.name}</b><small>${[...Array(t.max)].map((_, i) => `<i class="pip ${i < r ? 'on' : ''}"></i>`).join('')} ${t.cap ? '· Capstone' : ''}</small><span>${t.desc}</span>${locked ? `<span class="skill locked">Needs ${CAP_COST} points in ${tr}</span>` : ''}</div><button data-a="learn" data-k="${t.id}" ${Game.canLearn(t) ? '' : 'disabled'}>${r >= t.max ? 'Max' : 'Learn'}</button></div>`;
      }).join('')}</section>`).join('')}</div><div class="row"><button data-a="respec">Reset skills (${50 * p.lv}g)</button><span class="muted">Points come from each level and each Warden you break.</span></div>`;
      break;
    }
    case 'journal': {
      title = 'Journal'; const J = Game.journal(), mq = Game.mainQuest();
      const done = J.filter((r) => r.state === 'done'), act = J.filter((r) => r.state === 'active').sort((a, b) => (b.main - a.main) || b.t - a.t), open = J.filter((r) => r.state === 'open');
      sub = `${done.length} of ${J.length} tales told`;
      const pr = (p) => (p && p.goal > 1 ? ` <em>${Math.min(p.n, p.goal)}${p.pct ? '%' : ''} / ${p.goal}${p.pct ? '%' : ''}</em>` : '');
      const row = (r, extra = '') => `<div class="jq${r.main ? ' main' : ''}${r.state === 'done' ? ' done' : ''}"><b>${esc(r.name)}</b><small>${esc(r.giver)}${r.role ? `, ${esc(r.role)}` : ''}${r.village ? ` · ${esc(r.village)}` : ''}</small>${extra}</div>`;
      const story = mq ? `<div class="jq main"><b>${esc(mq.name)}</b><span>${esc(mq.desc)}${mq.goal ? ` <em>${mq.n} / ${mq.goal}</em>` : ''}</span></div>` : '';
      const echoes = [...G.lore].filter((id) => ECHOES[id]).map((id) => `<button class="echo" data-a="echo" data-k="${id}">${esc(ECHOES[id].who)}</button>`).join('');
      const starters = QUESTS.map((q) => `<div class="jq${G.quests[q.id].done ? ' done' : ''}"><b>${G.quests[q.id].done ? '✓ ' : ''}${esc(q.name)}</b><span>${esc(q.desc)}</span></div>`).join('');
      body = `<div class="cols journal"><section><h3>Story</h3>${story || '<p class="muted">The wilds are quiet.</p>'}
        <h3>In progress</h3>${act.length ? act.map((r) => row(r, `<span>${esc(r.desc)}${pr(r.prog)}${r.ready ? ' <em>Ready to hand in</em>' : ''}</span>`)).join('') : '<p class="muted">Nothing yet. Villagers with a gold <b>!</b> over their heads have work for you.</p>'}
        <h3>Someone needs help</h3>${open.length ? open.map((r) => row(r)).join('') : '<p class="muted">No one you’ve met is asking. Discover more villages.</p>'}</section>
        <section><h3>Completed</h3>${done.length ? done.map((r) => row(r, r.choice ? `<span>You chose: ${esc(r.choice)}</span>` : '')).join('') : '<p class="muted">No tales yet.</p>'}
        <h3>Echoes</h3>${echoes ? `<p>${echoes}</p><p class="muted">The last words of what you’ve broken. Click to hear them again.</p>` : '<p class="muted">Break a Warden and listen.</p>'}
        <h3>First steps</h3>${starters}</section></div>`;
      break;
    }
    case 'help': {
      title = 'Paused'; sub = 'How to play';
      body = `<div class="cols"><section><h3>Controls</h3><p class="muted">The defaults; change any of them in Settings → Controls.</p><dl class="keys">
      <dt>WASD / arrows</dt><dd>Move</dd><dt>Mouse</dt><dd>Aim</dd><dt>J / left click</dt><dd>Slash (three-hit combo)</dd><dt>K / right click</dt><dd>Firebolt, 10 mana</dd><dt>Q</dt><dd>Whirlwind, 20 mana</dd><dt>Space</dt><dd>Roll (on a mount: gallop and trample)</dd><dt>F</dt><dd>Healing Draught</dd><dt>R</dt><dd>Mount, dismount, or whistle your mount</dd><dt>E</dt><dd>Interact, revive, tame</dd><dt>1 2 3</dt><dd>Party: follow, engage, hold</dd><dt>C</dt><dd>Switch who you control: you, your allies, your pet</dd><dt>V</dt><dd>Art style: classic, polished, sprites</dd><dt>I · P · T · O · M</dt><dd>Pack · Party · Skills · Journal · Map</dd><dt>Wheel / + −</dt><dd>Zoom</dd><dt>N · B</dt><dd>All sound · music on/off</dd><dt>Controller</dt><dd>Start opens this menu. In any menu: D-pad or left stick to move, A to select, B to go back, LB RB for tabs, LT RT to switch between Pack, Party, Skills, Journal and Map</dd></dl></section>
      <section><h3>The journey</h3><p>Buy a horse at the stable, hire companions at the inn and tame a wild beast as a pet. They all fight beside you, and your companions ride with you whenever you are mounted.</p><p>Red flashes on the ground mean an attack is coming. Roll through it.</p><p>A Craghorn goat climbs the Skyspire Peaks. A Shellback swims the open sea. Both lead to rare chests.</p>
      <div class="row quick">${[['bag', 'Pack'], ['party', 'Party'], ['talents', 'Skills'], ['journal', 'Journal'], ['map', 'Map']].map(([k, n]) => `<button data-a="openpanel" data-k="${k}">${n}</button>`).join('')}</div>
      <div class="row"><button data-a="opensettings" class="big">Settings</button></div><p class="muted">Text size, screen shake, colour-blind telegraphs, captions, controls and co-op.</p>
      <h3>Art style <small>V</small></h3><div class="row artmodes">${ART_MODES.map((m) => `<button data-a="art" data-k="${m}" class="${ART.mode === m ? 'on' : ''}">${ART_NAMES[m]}</button>`).join('')}</div>
      <p class="muted">Comparing styles for the sprite pass. Sprites uses any sheets in the manifest${spriteCount() ? ` (${spriteCount()} loaded)` : ' (none yet)'} and polished vector for everything else.</p>
      <div class="row"><button data-a="openwardrobe">Wardrobe</button><button data-a="workshop" title="For artists: preview, touch up and repaint sprite sheets (F9)">Sprite Workshop</button></div>
      <h3>Local co-op</h3>${G.p2 ? `<p>Player 2 is playing as <b>${esc(Pilot.bodyOf(G.p2.key)?.name || 'no one yet')}</b> ${G.p2.idx === 'kb' ? 'on the keyboard' : `on controller ${G.p2.idx + 1}`}.</p><div class="row"><button data-a="p2leave">Remove Player 2</button></div>` : `<p class="muted">${S.p2keys ? 'Player 2 is set to the keyboard: press <b>Enter</b> to join.' : 'Plug in a second controller and press <b>Start</b> on it to join as Player 2, or put Player 2 on the keyboard in Settings.'} Player 2 plays one of your allies or your pet; you keep the hero.</p>`}
      <p class="muted">${S.p2keys ? `Player 2 keys: ${p2Line()}` : 'Player 2: left stick move · right stick aim · A attack · X skill · Y second skill · B roll · LB revive · LT draught · RB switch · Back leave.'}</p>
      <h3>Backup</h3><p class="muted">Your journey lives in this browser. Copy a save code to keep it safe or move it to another device.</p>
      <div class="row"><button data-a="copysave">Copy save code</button><button data-a="loadsave">Load from code</button></div>
      <textarea id="savecode" rows="3" spellcheck="false" placeholder="Paste a save code here, then press Load from code"></textarea>
      <div class="row"><button data-a="save" class="big">Save now</button><button data-a="music">Music: ${musicEnabled() ? 'on' : 'off'}</button><button data-a="resume" class="big">Resume</button></div></section></div>`;
      break;
    }
    case 'wardrobe': {
      title = 'Wardrobe'; sub = 'Your colours and your sigil';
      body = Wardrobe.body();
      break;
    }
    case 'settings': {
      title = 'Settings'; sub = 'Saved in this browser, never in your save';
      body = settingsBody();
      break;
    }
    case 'dead': {
      title = 'You have fallen'; sub = '';
      body = `<p class="center">Your companions carry you to <b>${esc(G.respawn.name)}</b>. You will lose a tenth of your gold.</p><div class="row center"><button data-a="respawn" class="big">Wake up</button></div>`;
      break;
    }
  }
  el.innerHTML = `<div class="sheet ${k}"><header><div><h2>${esc(title)}</h2>${sub ? `<p>${esc(sub)}</p>` : ''}</div>${k !== 'dead' ? '<button class="x" data-a="close" aria-label="Close">Close <kbd>Esc</kbd></button>' : ''}</header><div class="body">${body}</div></div>`;
  for (const cv of el.querySelectorAll('canvas.por')) portrait(cv, cv.dataset.art);
  if (k === 'map') drawBigMap();
  if (k === 'wardrobe') Wardrobe.init(el);
}

// tiny live portrait using the in-game vector art
function portrait(cv, art) {
  const d = Math.min(2, devicePixelRatio || 1); cv.width = 72 * d; cv.height = 72 * d;
  const c = cv.getContext('2d'); c.scale(d, d);
  const big = ['horse', 'goat', 'turtle'].includes(art);
  drawEntity(c, { art, face: 0.3, animT: 1, moving: false, hitT: 0, atkT: 0, col: MOUNTS[art]?.col, mane: MOUNTS[art]?.mane }, 36, 62, big ? 1.45 : 1.75);
}

let mapPts = [];
// Places you can travel to (v0.12: also listed as buttons under the map, for controllers and keyboards)
function travelPoints() {
  const W = G.world, out = [];
  for (const v of W.villages) if (G.villages.has(v.id)) out.push({ tx: v.x, ty: v.y + 3 * TILE, name: v.name });
  for (const s of W.shrines) if (G.seenShrines.has(s.id) && G.shrines.has(s.id)) out.push({ tx: s.x, ty: s.y + 40, name: s.name });
  return out;
}
function drawBigMap() {
  const cv = $('#bigmap'); if (!cv) return;
  refreshFog();
  const wrap = cv.parentElement, size = Math.min(wrap.clientWidth, wrap.clientHeight || wrap.clientWidth, 720);
  const d = Math.min(2, devicePixelRatio || 1);
  cv.style.width = size + 'px'; cv.style.height = size + 'px'; cv.width = size * d; cv.height = size * d;
  const c = cv.getContext('2d'); c.scale(d, d); c.imageSmoothingEnabled = false;
  const W = G.world, V = W.isDungeon ? W.rect : { x: 0, y: 0, w: WW, h: WH };
  c.drawImage(worldImg, V.x, V.y, V.w, V.h, 0, 0, size, size); c.drawImage(fogCv, V.x, V.y, V.w, V.h, 0, 0, size, size);
  const k = size / (V.w * TILE); mapPts = [];
  c.translate(-V.x * TILE * k, -V.y * TILE * k);
  const lbl = (t, x, y) => { c.font = '600 12px "Alegreya Sans", sans-serif'; c.textAlign = 'center'; c.lineWidth = 3; c.strokeStyle = 'rgba(16,22,30,.85)'; c.strokeText(t, x, y); c.fillStyle = '#f6efdc'; c.fillText(t, x, y); };
  for (const dn of W.dens) if (G.seenDens.has(dn.id) && !G.cleared.has(dn.id)) { c.fillStyle = '#e5483f'; c.beginPath(); c.arc(dn.x * k, dn.y * k, 3.5, 0, 7); c.fill(); }
  for (const ch of W.chests) if (ch.cat !== 'wild' && G.fog[ch.ty * WW + ch.tx] && !G.opened.has(ch.id)) { c.fillStyle = '#c792ff'; c.fillRect(ch.x * k - 3, ch.y * k - 3, 6, 6); }
  for (const s of W.shrines) if (G.seenShrines.has(s.id)) {
    const on = G.shrines.has(s.id); c.fillStyle = on ? '#7fe8ff' : '#6a7c8a';
    c.beginPath(); c.moveTo(s.x * k, s.y * k - 6); c.lineTo(s.x * k + 4, s.y * k); c.lineTo(s.x * k, s.y * k + 6); c.lineTo(s.x * k - 4, s.y * k); c.fill();
    if (on) mapPts.push({ x: s.x * k, y: s.y * k, tx: s.x, ty: s.y + 40, name: s.name });
  }
  for (const w of W.wardens || []) {
    const down = G.wardensDown.has(w.id); if (!down && !(G.story.stage >= 1 || G.fog[w.ty * WW + w.tx])) continue;
    const x = w.x * k, y = w.y * k;
    c.fillStyle = down ? '#6a6f78' : '#ff5a8a'; c.strokeStyle = '#2a1018'; c.lineWidth = 1.5;
    c.beginPath(); c.moveTo(x - 7, y + 5); c.lineTo(x - 7, y - 4); c.lineTo(x - 3.5, y); c.lineTo(x, y - 7); c.lineTo(x + 3.5, y); c.lineTo(x + 7, y - 4); c.lineTo(x + 7, y + 5); c.closePath(); c.fill(); c.stroke();
    lbl(down ? `${w.def.short} (broken)` : w.def.short, x, y + 18);
  }
  if (!W.isDungeon) for (const dn of W.dens) if (G.cleared.has(dn.id) && !G.delved.has(dn.id) && G.fog[dn.ty * WW + dn.tx]) {
    const x = dn.x * k, y = dn.y * k; c.fillStyle = '#c99aff'; c.beginPath(); c.moveTo(x - 6, y - 4); c.lineTo(x + 6, y - 4); c.lineTo(x, y + 6); c.closePath(); c.fill();
  }
  for (const ex of W.exits || []) { const x = ex.x * k, y = ex.y * k; c.fillStyle = '#fff3c0'; c.beginPath(); c.moveTo(x - 6, y + 4); c.lineTo(x + 6, y + 4); c.lineTo(x, y - 6); c.closePath(); c.fill(); }
  if (!W.isDungeon) for (const b of G.bounties) if ((b.type === 'den' || b.type === 'mark') && !b.done) {
    const x = b.x * k, y = b.y * k; c.strokeStyle = '#f2c14e'; c.lineWidth = 2;
    c.beginPath(); c.arc(x, y, 8, 0, 7); c.moveTo(x - 12, y); c.lineTo(x + 12, y); c.moveTo(x, y - 12); c.lineTo(x, y + 12); c.stroke();
    if (b.type === 'mark') lbl(b.name, x, y - 14);
  }
  if (!W.isDungeon) for (const m of Game.questMarks()) {
    const x = m.x * k, y = m.y * k; c.fillStyle = m.col; c.strokeStyle = '#10161e'; c.lineWidth = 1.5;
    c.beginPath(); c.moveTo(x, y - 9); c.lineTo(x + 7, y); c.lineTo(x, y + 9); c.lineTo(x - 7, y); c.closePath(); c.fill(); c.stroke();
    if (m.label) lbl(m.label, x, y - 13);
  }
  for (const v of W.villages) if (G.villages.has(v.id)) {
    c.fillStyle = '#f2c14e'; c.fillRect(v.x * k - 5, v.y * k - 5, 10, 10); c.strokeStyle = '#3a2a10'; c.lineWidth = 1.5; c.strokeRect(v.x * k - 5, v.y * k - 5, 10, 10);
    lbl(v.name, v.x * k, v.y * k - 9); mapPts.push({ x: v.x * k, y: v.y * k, tx: v.x, ty: v.y + 3 * TILE, name: v.name });
  }
  const p = G.player; c.save(); c.translate(p.x * k, p.y * k); c.rotate(p.face + Math.PI / 2);
  c.beginPath(); c.moveTo(0, -8); c.lineTo(6, 6); c.lineTo(0, 3); c.lineTo(-6, 6); c.closePath(); c.fillStyle = '#fff'; c.fill(); c.strokeStyle = '#111'; c.stroke(); c.restore();
  cv.onclick = (e) => {
    const r = cv.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
    let best = null, bd = 16; for (const m of mapPts) { const dd = Math.hypot(m.x - x, m.y - y); if (dd < bd) { bd = dd; best = m; } }
    if (!best) { $('#maptip').textContent = 'Only discovered villages and awakened shrines can be travelled to.'; return; }
    if (Game.travelTo(best.tx, best.ty, best.name)) closePanel();
  };
}

export function initPanels() {
  for (const b of document.querySelectorAll('#menubtns [data-open]')) b.addEventListener('click', () => { if (G.mode === 'play' && G.panel !== 'dead') { openPanel(b.dataset.open); sfx('ui'); } });
  $('#panel').addEventListener('click', (e) => {
    const b = e.target.closest('[data-a]'); if (!b || b.disabled) return;
    const a = b.dataset.a, key = b.dataset.k, id = +b.dataset.id;
    switch (a) {
      case 'close': case 'resume': closePanel(); return;
      case 'equip': Game.equip(id); break;
      case 'sell': Game.sell(id); break;
      case 'ally': Game.toggleAlly(key); break;
      case 'pet': Game.setActivePet(+b.dataset.i); break;
      case 'mount': Game.setActiveMount(key); break;
      case 'cmd': Game.setCmd(key); break;
      case 'recruit': Game.recruit(key); break;
      case 'buymount': Game.buyMount(key); break;
      case 'buy': Game.buy(key, panelCtx); break;
      case 'buyitem': Game.buy('item', panelCtx, id); break;
      case 'rest': Game.restInn(panelCtx); break;
      case 'save': Game.saveGame(false); break;
      case 'learn': Game.learnTalent(key); break;
      case 'tab': marketTab = key; break;
      case 'brew': Game.brew(key); break;
      case 'reforge': Game.reforge(key); break;
      case 'echo': Game.replayEcho(key); return;
      case 'p2leave': Pilot.leave(); break;
      case 'opensettings': openPanel('settings'); sfx('ui'); return;
      case 'openwardrobe': openPanel('wardrobe'); sfx('ui'); return;
      case 'openpanel': openPanel(key); sfx('ui'); return;
      case 'travel': { const m = travelPoints()[+b.dataset.i]; if (m && Game.travelTo(m.tx, m.ty, m.name)) closePanel(); return; }
      case 'workshop': closePanel(); import('./workshop.js').then((w) => w.openWorkshop()); return;
      case 'stab': settingsTab = key; break;
      case 'set': { const v = b.dataset.v; setSetting(key, v === 'true' ? true : v === 'false' ? false : isNaN(+v) ? v : +v); if (key === 'textScale') applyTextScale(); break; }
      case 'bind': {
        const kind = b.dataset.s; capturing = { k: key, s: kind };
        Input.capture = { kind: kind === 'pad' || kind === 'pad2' ? kind : 'key', fn: (code) => {
          capturing = null;
          if (code != null) { if (kind === 'key') bindKey(key, code); else if (kind === 'p2key') bindP2Key(key, code); else bindPad(key, code, kind === 'pad2'); sfx('ui'); }
          if (G.panel === 'settings') renderPanel();
        } };
        break;
      }
      case 'unbind': capturing = null; Input.capture = null; break;
      case 'p2arm': Input.joinArmed = true; Input.p1pad = null; closePanel(); toast('Press Start on the controller Player 2 will use', '#7fe8ff'); return;
      case 'resetp2': resetSettings(['pad2', 'p2kb']); toast('Player 2 controls reset', '#cfe8ff'); break;
      case 'resetcontrols': resetSettings(['keys', 'pad', 'pad2', 'p2kb', 'holdAttack']); toast('Controls reset', '#cfe8ff'); break;
      case 'resetdisplay': resetSettings(['textScale', 'shake', 'flash', 'cbTelegraph', 'captions']); applyTextScale(); toast('Display settings reset', '#cfe8ff'); break;
      case 'mute': toggleMute(); break;
      case 'art': applyArt(key); break;
      case 'allypick': allyPick = key ? { key, slot: b.dataset.s } : null; break;
      case 'allygive': Game.giveAllyItem(key, +b.dataset.id); allyPick = null; break;
      case 'allytake': Game.takeAllyItem(key, b.dataset.s); break;
      case 'stance': Game.setStance(key, b.dataset.s); break;
      case 'allytalk': allyPick = null; Game.talkToAlly(key); return;
      case 'upgrade': Game.buyUpgrade(key, b.dataset.s); break;
      case 'elixir': Game.useElixir(key); break;
      case 'music': toggleMusic(); break;
      case 'copysave': {
        const code = Game.exportSave(), ta = $('#savecode');
        if (!code) { toast('Nothing to copy yet'); return; }
        ta.value = code; ta.select();
        (navigator.clipboard ? navigator.clipboard.writeText(code) : Promise.reject()).then(() => toast('Save code copied', '#7ef08a'), () => toast('Select the code in the box and copy it'));
        return;
      }
      case 'loadsave': { const v = $('#savecode').value; if (Game.importSave(v)) { closePanel(); } return; }
      case 'accept': { const b = Game.bountyOffers(panelCtx).find((x) => x.id === key); if (b) Game.acceptBounty(b); break; }
      case 'abandon': Game.abandonBounty(key); break;
      case 'respec': Game.resetTalents(); break;
      case 'respawn': G.panel = null; $('#panel').hidden = true; Game.respawn(); return;
    }
    if (G.panel) renderPanel();
  });
}

// ---------------- Title ----------------
export function showTitle(hasSave, onStart) {
  const t = $('#title');
  t.hidden = false;
  $('#continue').hidden = !hasSave;
  $('#continue').onclick = () => onStart('continue');
  $('#newgame').onclick = () => onStart('new', $('#seed').value.trim());
  $('#howto').onclick = () => { $('#howtobox').hidden = !$('#howtobox').hidden; };
  $('#tsettings').onclick = () => { openPanel('settings'); sfx('ui'); };
  updateTitleCoop();
}
// v0.10: tell a second player how to join before the game starts
export function updateTitleCoop() {
  const el = $('#tcoop'); if (!el) return;
  const pads = navigator.getGamepads ? [...navigator.getGamepads()].filter(Boolean).length : 0;
  el.innerHTML = S.p2keys ? 'Two players on one keyboard: once you’re in, Player 2 presses <b>Enter</b> to join (arrows to move).'
    : pads >= 2 ? `${pads} controllers found. Once you’re in, press <b>Start</b> on the second one to join as Player 2.`
    : 'Two players? Once you’re in, press <b>Start</b> on a second controller, or put Player 2 on the keyboard in Settings.';
}
export function hideTitle() { $('#title').hidden = true; $('#hud').hidden = false; }

export function handleMenuKeys(Input) {
  if (Input.pressed('mute')) toast(toggleMute() ? 'Sound off' : 'Sound on');
  if (G.mode === 'title') return;
  if (G.panel === 'dead') return;
  if (G.panel === 'dialog') {
    if (Input.pressed('cmd1')) chooseDialog(0); else if (Input.pressed('cmd2')) chooseDialog(1); else if (Input.pressed('cmd3')) chooseDialog(2);
    else if (Input.pressed('interact') || Input.pressed('roll') || Input.pressed('attack')) advanceDialog();
    else if (Input.pressed('pause')) skipDialog();
    if (G.panel !== 'dialog') Input.endFrame(); // the key that closed it must not also talk, swing or roll
    return;
  }
  const toggle = (k) => { if (G.panel === k) closePanel(); else { openPanel(k); sfx('ui'); } };
  if (Input.pressed('pause')) { if (G.panel) closePanel(); else openPanel('help'); }
  else if (Input.pressed('map')) toggle('map');
  else if (Input.pressed('bag')) toggle('bag');
  else if (Input.pressed('help')) toggle('help');
  else if (Input.pressed('party')) toggle('party');
  else if (Input.pressed('talents')) toggle('talents');
  else if (Input.pressed('journal')) toggle('journal');
  if (Input.pressed('music')) toast(toggleMusic() ? 'Music on' : 'Music off');
  if (Input.pressed('art')) cycleArt();
}

// ---------------- Settings (v0.10) ----------------
let settingsTab = 'display', capturing = null;
const opt = (key, val, label, cur = S[key]) => `<button data-a="set" data-k="${key}" data-v="${val}" class="${String(cur) === String(val) ? 'on' : ''}" aria-pressed="${String(cur) === String(val)}">${label}</button>`;
const bindBtn = (k, kind, label) => capturing && capturing.k === k && capturing.s === kind
  ? `<button data-a="unbind" class="on capture">${kind === 'pad' || kind === 'pad2' ? 'Press a button… (click to cancel)' : 'Press a key… (Esc cancels)'}</button>`
  : `<button data-a="bind" data-k="${k}" data-s="${kind}">${esc(label)}</button>`;
function p2Line() { return P2_BINDABLE.map(([a, n]) => `${n} ${esc(p2KeysFor(a).map(keyName).join('/'))}`).join(' · '); }
function settingsBody() {
  const tabs = [['display', 'Display'], ['controls', 'Controls'], ['coop', 'Co-op'], ['sound', 'Sound']]
    .map(([k, n]) => `<button data-a="stab" data-k="${k}" class="${settingsTab === k ? 'on' : ''}">${n}</button>`).join('');
  let out = `<div class="row tabs settabs">${tabs}</div>`;
  if (settingsTab === 'display') {
    out += `<div class="cols"><section>
      <h3>Art style <small>V</small></h3><div class="row artmodes">${ART_MODES.map((m) => `<button data-a="art" data-k="${m}" class="${ART.mode === m ? 'on' : ''}">${ART_NAMES[m]}</button>`).join('')}</div>
      <h3>Text size</h3><div class="row">${[0.85, 1, 1.15, 1.3, 1.5].map((v) => opt('textScale', v, Math.round(v * 100) + '%')).join('')}</div>
      <p class="muted">Scales the HUD, menus and dialogue. On narrow phone screens the HUD keeps its size and only menus, dialogue and messages scale.</p>
      <h3>Screen shake</h3><div class="row">${opt('shake', 1, 'Full')}${opt('shake', 0.5, 'Reduced')}${opt('shake', 0, 'Off')}</div></section>
      <section><h3>Flashes</h3><div class="row">${opt('flash', true, 'On')}${opt('flash', false, 'Off')}</div>
      <p class="muted">Off: no lightning flash, and a hit shows as one short flash instead of flickering.</p>
      <h3>Danger colour</h3><div class="row">${opt('cbTelegraph', false, '<i class="sw" style="--c:rgb(255,70,45)"></i>Red')}${opt('cbTelegraph', true, '<i class="sw" style="--c:rgb(186,90,255)"></i>Violet, dashed')}</div>
      <p class="muted">Violet with dashed edges stands apart from your own gold markers for red–green colour blindness.</p>
      <h3>Captions</h3><div class="row">${opt('captions', false, 'Off')}${opt('captions', true, 'On')}</div>
      <p class="muted">Short captions for important sounds: thunder, a den collapsing, a level-up, a hit.</p>
      <div class="row"><button data-a="resetdisplay">Reset display</button></div></section></div>`;
  } else if (settingsTab === 'controls') {
    const rows = BINDABLE.map(([a, n]) => `<tr><th>${n}</th><td>${bindBtn(a, 'key', keysFor(a).map(keyName).join(' / ') || '—')}</td><td>${bindBtn(a, 'pad', padFor(a).map(padName).join(' / ') || '—')}</td></tr>`).join('');
    out += `<h3>Attacking</h3><div class="row">${opt('holdAttack', false, 'Press for each swing')}${opt('holdAttack', true, 'Hold to keep swinging')}</div>
      <h3>Player 1</h3><p class="muted">Click a binding, then press the new key or controller button. A key you take from another action is removed from it.${S.p2keys ? ' Player 2’s keyboard keys are reserved while Player 2 is on the keyboard.' : ''}</p>
      <table class="binds"><thead><tr><th>Action</th><th>Keyboard</th><th>Controller</th></tr></thead><tbody>${rows}</tbody></table>
      <p class="muted">Mouse buttons, touch buttons, Esc (menu), N and B (sound) always work.</p>
      <div class="row"><button data-a="resetcontrols">Reset all controls</button></div>`;
  } else if (settingsTab === 'coop') {
    const p2pad = P2_BINDABLE.filter(([a]) => !['up', 'down', 'left', 'right'].includes(a))
      .map(([a, n]) => `<tr><th>${n}</th><td>${bindBtn(a, 'p2key', p2KeysFor(a).map(keyName).join(' / ') || '—')}</td><td>${bindBtn(a, 'pad2', p2PadLabel(a))}</td></tr>`).join('');
    const moves = P2_BINDABLE.filter(([a]) => ['up', 'down', 'left', 'right'].includes(a)).map(([a, n]) => `<tr><th>${n}</th><td>${bindBtn(a, 'p2key', p2KeysFor(a).map(keyName).join(' / '))}</td><td class="muted">Left stick</td></tr>`).join('');
    out += `<h3>Player 2 on the keyboard</h3><div class="row">${opt('p2keys', false, 'Off: controller only')}${opt('p2keys', true, 'On: share the keyboard')}</div>
      <p class="muted">${S.p2keys ? 'Player 2 presses <b>Enter</b> to join. Player 1 keeps WASD, J, K, Q, Space and the mouse; the arrow keys move Player 2.' : 'Player 2 joins by pressing Start on a second controller.'}</p>
      ${!G.p2 && !S.p2keys && G.mode === 'play' ? `<div class="row"><button data-a="p2arm">Player 1 on keyboard, Player 2 on the controller</button></div><p class="muted">With one controller, Start opens the menu. Use this button, then press Start on the controller Player 2 will hold.</p>` : ''}
      ${G.p2 ? `<p>Player 2 is in, ${G.p2.idx === 'kb' ? 'on the keyboard' : `on controller ${G.p2.idx + 1}`}.</p><div class="row"><button data-a="p2leave">Remove Player 2</button></div>` : ''}
      <h3>Player 2 controls</h3><table class="binds"><thead><tr><th>Action</th><th>Keyboard</th><th>Controller</th></tr></thead><tbody>${moves}${p2pad}</tbody></table>
      <p class="muted">Player 2 picks up loot for the shared pack, plays an ally or the pet, and stays within reach of Player 1.</p>
      <div class="row"><button data-a="resetp2">Reset Player 2 controls</button></div>`;
  } else {
    out += `<h3>Sound</h3><div class="row"><button data-a="mute" class="${muted ? '' : 'on'}">All sound: ${muted ? 'off' : 'on'} <kbd>N</kbd></button><button data-a="music" class="${musicEnabled() ? 'on' : ''}">Music: ${musicEnabled() ? 'on' : 'off'} <kbd>B</kbd></button></div>
      <h3>Captions</h3><div class="row">${opt('captions', false, 'Off')}${opt('captions', true, 'On')}</div><p class="muted">Captions show even with the sound off.</p>`;
  }
  return out;
}
function p2PadLabel(a) { const m = p2PadFor(a); return m.length ? m.map(padName).join(' / ') : '—'; }

// Hide quest rows that would run into the menu buttons (large text sizes, short screens)
function fitQuests() {
  const q = $('#quests'), mb = $('#menubtns'); if (!q || !mb || !q.children.length) return;
  for (const c of q.children) c.style.display = '';
  const lim = mb.getBoundingClientRect().top - 8;
  for (const c of q.children) if (c.getBoundingClientRect().bottom > lim) c.style.display = 'none';
}
// Text size: CSS zoom on the HUD pieces, menus and dialogue (the canvas is never scaled)
export function applyTextScale() { document.documentElement.style.setProperty('--uiscale', S.textScale); document.body.classList.toggle('uiscaled', S.textScale !== 1); }

// Captions: one line above the ability bar; each sound at most once every two seconds
const capLast = {};
setCaptionHook((k, text) => {
  if (!S.captions || G.mode === 'title') return;
  const now = performance.now(); if (capLast[k] && now - capLast[k] < 2000) return; capLast[k] = now;
  let el = $('#captions'); if (!el) { el = document.createElement('div'); el.id = 'captions'; el.setAttribute('aria-live', 'polite'); document.body.appendChild(el); }
  const line = document.createElement('div'); line.textContent = `[${text}]`; el.appendChild(line);
  while (el.children.length > 3) el.firstChild.remove();
  setTimeout(() => line.remove(), 2600);
});
onSetting((k) => { if (k === 'p2keys') updateTitleCoop(); if (['keys', 'pad', 'p2keys'].includes(k)) refreshKeyLabels(); });

// ---------------- Art style (v0.8) ----------------
const ART_NAMES = { classic: 'Classic vector', polished: 'Polished vector', sprites: 'Sprites' };
export function cycleArt() { const i = ART_MODES.indexOf(ART.mode); applyArt(ART_MODES[(i + 1) % ART_MODES.length]); }
function applyArt(m) {
  setArtMode(m);
  toast(`Art style: ${ART_NAMES[m]}${m === 'sprites' && !spriteCount() ? ' (no sprite sheets yet, so polished vector shows)' : m === 'sprites' ? ` (${spriteCount()} sheets, polished vector elsewhere)` : ''}`, '#c9e4ff');
  if (G.panel === 'help' || G.panel === 'settings') renderPanel();
}

// ---------------- Dialogue ----------------
// lines: strings, or { text, choices: [{ label, value, disabled, note, reply: [lines] }] }.
// onEnd(result): result.choice is the picked value; result.cancelled is true if Esc left a choice unmade.
let dlg = null;
export function openDialog(lines, who, onEnd) {
  dlg = { lines: lines.slice(), i: 0, who, onEnd, choice: null };
  G.panel = 'dialog';
  const el = $('#dialog'); el.hidden = false;
  portrait($('#dlgpor'), who.art);
  $('#dlgname').innerHTML = esc(who.name) + (who.role ? ` <small class="role">${esc(who.role)}</small>` : '');
  showLine();
}
export const dialogOpen = () => !!dlg;
function curLine() { const l = dlg.lines[dlg.i]; return typeof l === 'string' ? { text: l } : l; }
function showLine() {
  const l = curLine(), box = $('#dlgchoices');
  $('#dlgtext').textContent = l.text;
  if (l.choices) {
    box.innerHTML = l.choices.map((c, k) => `<button data-k="${k}" ${c.disabled ? 'disabled' : ''}><kbd>${k + 1}</kbd>${esc(c.label)}${c.note ? ` <small>${esc(c.note)}</small>` : ''}</button>`).join('');
    box.hidden = false; $('#dlgnext').hidden = true;
  } else {
    box.hidden = true; box.innerHTML = '';
    $('#dlgnext').hidden = false;
    $('#dlgnext').textContent = dlg.i < dlg.lines.length - 1 ? 'Next' : 'Farewell';
  }
  sfx('ui');
}
export function chooseDialog(k) {
  if (!dlg) return;
  const l = curLine(); if (!l.choices) return;
  const c = l.choices[k]; if (!c || c.disabled) { if (c) sfx('deny'); return; }
  dlg.choice = c.value;
  dlg.lines.splice(dlg.i + 1, 0, ...(c.reply || []));
  advanceDialog(true);
}
export function advanceDialog(fromChoice = false) {
  if (!dlg) return;
  if (!fromChoice && curLine().choices) return; // must pick
  dlg.i++;
  if (dlg.i < dlg.lines.length) { showLine(); return; }
  endDialog(false);
}
function endDialog(cancelled) {
  const end = dlg.onEnd, choice = dlg.choice; dlg = null;
  $('#dialog').hidden = true; G.panel = null;
  if (end) end({ choice, cancelled });
}
// Esc: skip to the end, but stop at an unanswered choice and count that as "not now".
export function skipDialog() {
  if (!dlg) return;
  while (dlg && !curLine().choices && dlg.i < dlg.lines.length - 1) dlg.i++;
  if (curLine().choices) endDialog(true); else endDialog(false);
}
export function initDialog() {
  $('#dialog').addEventListener('click', (ev) => { const b = ev.target.closest('#dlgchoices button'); if (b) { ev.stopPropagation(); chooseDialog(+b.dataset.k); return; } advanceDialog(); });
}
