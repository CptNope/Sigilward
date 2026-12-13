import { G } from './state.js';
import { LVL } from './config.js';
import { Input, P2Input, initInput, initTouch, pollPad } from './input.js';
import { padNav } from './padnav.js';
import { render, screenToWorld } from './render.js';
import * as Game from './game.js';
import * as UI from './ui.js';
import { initAudio } from './audio.js';
import { loadSprites, spriteCount, ART } from './art.js';

const cv = document.getElementById('game');
const ctx = cv.getContext('2d', { alpha: false });

function resize() {
  G.dpr = Math.min(2, window.devicePixelRatio || 1);
  G.W = Math.floor(innerWidth * G.dpr); G.H = Math.floor(innerHeight * G.dpr);
  cv.width = G.W; cv.height = G.H;
  const mini = document.getElementById('mini'), ms = mini.clientWidth || 168;
  mini.width = Math.round(ms * G.dpr); mini.height = Math.round(ms * G.dpr);
}
addEventListener('resize', resize);
resize();
initInput(cv);
if (matchMedia('(pointer: coarse)').matches || new URLSearchParams(location.search).has('touch')) initTouch(document.getElementById('touch'));
UI.initHUD();
UI.initPanels();
UI.applyTextScale();
UI.initDialog();

const strSeed = (s) => { if (/^\d+$/.test(s)) return +s % 4294967295 || 1; let h = 2166136261; for (const ch of s) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0 || 1; };
const randSeed = () => (Math.random() * 4294967295) >>> 0 || 7;

// Title: a live world drifts behind the logo
Game.newGame(randSeed());
UI.buildWorldImage();
G.mode = 'title';
const drift = { a: Math.random() * Math.PI * 2 };

loadSprites().then(() => { const n = spriteCount(); if (n) { console.info(`[sprites] ${n} sprite sheets loaded`); if (!ART.saved) ART.mode = 'sprites'; } }); // sprites win until you pick a style

UI.showTitle(Game.hasSave(), (how, seedText) => {
  initAudio();
  if (how === 'continue') { if (!Game.loadGame()) Game.newGame(randSeed()); }
  else Game.newGame(seedText ? strSeed(seedText) : randSeed());
  UI.buildWorldImage();
  UI.hideTitle();
  G.mode = 'play'; G.panel = null;
  document.getElementById('seedtag').textContent = 'World seed ' + G.seed;
  if (how !== 'continue') UI.toast('Welcome to Hearthmoor. Elder Maren, by the well, has been waiting for someone like you.', '#f2c14e');
  Game.saveGame();
});

let last = performance.now();
function frame(now) {
  let dt = Math.min(0.05, (now - last) / 1000); last = now;
  pollPad();
  if (G.mouse.active > 0) G.mouse.active -= dt;
  if (G.player) { const [wx, wy] = screenToWorld(G.mouse.sx, G.mouse.sy, (G.player.lvv || 0) * LVL); G.mouse.wx = wx; G.mouse.wy = wy; }
  padNav(Input, P2Input, dt); // v0.12: controllers drive every menu
  UI.handleMenuKeys(Input);
  if (G.mode === 'title') {
    G.t += dt; G.clock = 0.42;
    drift.a += dt * 0.03;
    G.cam.x += Math.cos(drift.a) * 26 * dt; G.cam.y += Math.sin(drift.a) * 18 * dt;
    G.cam.z = Math.max(1.2, Math.min(G.W, G.H * 1.5) / 760);
  } else if (!G.panel) {
    let d = dt;
    if (G.hitstop > 0) { G.hitstop -= dt; d *= 0.15; }
    try { Game.update(d); } catch (err) { if (!frame.warnedU) { console.error(err); frame.warnedU = true; } }
  }
  try {
    const rt0 = performance.now(); render(ctx); const rt = performance.now() - rt0; G.renderMs = (G.renderMs || rt) * 0.95 + rt * 0.05; // smoothed, for profiling
    if (G.mode !== 'title') UI.updateHUD(dt);
  } catch (err) { if (!frame.warned) { console.error(err); frame.warned = true; } }
  Input.endFrame(); P2Input.endFrame();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// Save when the tab is hidden or closed
addEventListener('visibilitychange', () => { if (document.hidden) Game.saveGame(); });
addEventListener('pagehide', () => Game.saveGame());
window.__G = G; window.__Game = Game; window.__UI = UI; // handy in the console while developing

// v0.11: the Sprite Workshop, for whoever makes the art (F9, the menu, or ?workshop[=key])
const workshop = () => import('./workshop.js');
addEventListener('keydown', (e) => { if (e.code === 'F9' && !e.repeat) { e.preventDefault(); workshop().then((w) => (document.getElementById('workshop') ? w.closeWorkshop() : w.openWorkshop())); } });
if (new URLSearchParams(location.search).has('workshop')) workshop().then((w) => w.openWorkshop());

// Offline play (v0.10): a service worker on GitHub Pages and localhost only. Artifact and preview hosts
// block service workers, and ?nosw skips it while developing.
const swHost = /\.github\.io$/.test(location.hostname) || ['localhost', '127.0.0.1'].includes(location.hostname);
if ('serviceWorker' in navigator && swHost && isSecureContext && !new URLSearchParams(location.search).has('nosw')) {
  addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch((e) => console.warn('[offline] service worker not registered:', e.message)));
}
