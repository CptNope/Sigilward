// The Wardrobe (v0.11): the player picks the hero's colours and paints a 16 × 16 sigil for the cape.
// Works in every art style: vector art repaints from the chosen colours, sprite sheets are recoloured
// through their "swap" ramps, and the sigil is stamped where the pose guides put the cape.
import { G } from './state.js';
import { drawEntity, heroLookDefaults, SIGIL_COLOURS, LOOK_PARTS, ART } from './art.js';
import * as Game from './game.js';
import { sfx } from './audio.js';

const NAMES = { tunic: 'Tunic', cape: 'Cape', hair: 'Hair', skin: 'Skin', trim: 'Trim', pants: 'Trousers' };
const SWATCHES = {
  tunic: ['#2f6fb0', '#3f8a46', '#8a3d2f', '#5f4a8a', '#2a2a30', '#c9a35a', '#e0e0d6', '#2f8a8a'],
  cape: ['#b8343a', '#2f5a94', '#3f7a3a', '#5a3a6a', '#1e1a24', '#d6a63a', '#e9e2d0', '#d0603a'],
  hair: ['#5a3a22', '#2a1c14', '#c9a35a', '#e8e2d6', '#9a3a1a', '#1f1a18', '#7a4a2a', '#e8c060'],
  skin: ['#f0c8a0', '#e4b58e', '#d9a878', '#c99772', '#a8754f', '#8a5a3a', '#6a4430', '#f3d3b3'],
  trim: ['#f2c14e', '#e2d8bd', '#c23b3b', '#7fe8ff', '#9a6aff', '#7ef08a', '#2a2a30', '#f4efe4'],
  pants: ['#383c52', '#4a3a2c', '#2a2533', '#5a4630', '#4f5660', '#e0dccc', '#3f5a3a', '#5a1d16'],
};
// Starting sigils: the left half of each row (8 cells), mirrored to the right
const PRESETS = {
  Hearth: ['00000000', '00000001', '00000011', '00000111', '00000121', '00001221', '00012221', '00012221', '00122221', '01222211', '01222110', '01111100', '00000077', '00000777', '00007777', '00000000'],
  Roots: ['00000000', '00000055', '00000555', '00005505', '00000005', '00000005', '00000005', '00000055', '00000555', '00005505', '00055005', '00550005', '05500055', '05000550', '00005500', '00000000'],
  Frost: ['00000000', '00000004', '00040004', '00004004', '00000444', '00044042', '00000422', '04444222', '00000422', '00044042', '00000444', '00004004', '00040004', '00000004', '00000000', '00000000'],
  Storm: ['00000000', '00000222', '00000220', '00002200', '00002200', '00022000', '00022222', '00000220', '00002200', '00002200', '00022000', '00220000', '00200000', '02000000', '00000000', '00000000'],
  Crown: ['00000000', '00000000', '01000001', '01100011', '01110111', '01111111', '01131111', '01111111', '01111111', '00000000', '06666666', '06333333', '06666666', '00000000', '00000000', '00000000'],
};
const fromHalves = (rows) => rows.map((r) => r + [...r].reverse().join('')).join('');

let cells = null, brush = 1, mirror = true, painting = false, raf = 0;
const look = () => G.look || {};

export function body() {
  const d = heroLookDefaults(), L = look();
  cells = (L.sigil || '0'.repeat(256)).split('').map(Number);
  const rows = LOOK_PARTS.map((k) => {
    const cur = (L[k] || d[k] || '#000000').toLowerCase();
    return `<div class="wrow"><span>${NAMES[k]}</span><div class="wsw">${SWATCHES[k].map((c) => `<button data-w="col" data-k="${k}" data-v="${c}" style="--c:${c}" class="${c === cur ? 'on' : ''}" aria-label="${NAMES[k]} ${c}"></button>`).join('')}
      <input type="color" data-w="pick" data-k="${k}" value="${cur}" aria-label="${NAMES[k]}: any colour"></div></div>`;
  }).join('');
  return `<div class="cols wardrobe"><section><h3>You</h3><canvas id="wpreview" width="440" height="440" aria-label="Your hero, turning"></canvas>
      <p class="muted">${ART.mode === 'sprites' ? 'Sprite sheets are recoloured where the sheet lists the part.' : 'Turn around to see the sigil on your cape.'}</p>
      <h3>Colours</h3>${rows}<div class="row"><button data-w="reset">Back to the first look</button></div></section>
    <section><h3>Sigil <small>on your cape and your crest</small></h3>
      <canvas id="wsigil" width="256" height="256" tabindex="0" aria-label="Sigil, 16 by 16 cells: click or drag to paint"></canvas>
      <div class="wsw brush">${SIGIL_COLOURS.map((c, i) => `<button data-w="brush" data-v="${i + 1}" style="--c:${c}" class="${brush === i + 1 ? 'on' : ''}" aria-label="Paint colour ${i + 1}"></button>`).join('')}<button data-w="brush" data-v="0" class="erase ${brush === 0 ? 'on' : ''}">Erase</button></div>
      <div class="row"><button data-w="mirror" class="${mirror ? 'on' : ''}" aria-pressed="${mirror}">Mirror ${mirror ? 'on' : 'off'}</button><button data-w="clear">Clear</button></div>
      <h3>Start from</h3><div class="row">${Object.keys(PRESETS).map((n) => `<button data-w="preset" data-k="${n}">${n}</button>`).join('')}</div>
      <p class="muted">Changes show at once and are saved with your journey.</p></section></div>`;
}

function commit(patch) {
  Game.setLook({ ...look(), ...patch });
  clearTimeout(commit.t); commit.t = setTimeout(() => Game.saveGame(), 600);
}
const sigilCode = () => (cells.some((v) => v) ? cells.join('') : '');

function drawSigilEditor() {
  const cv = document.getElementById('wsigil'); if (!cv) return;
  const x = cv.getContext('2d'), z = cv.width / 16;
  x.fillStyle = '#121a20'; x.fillRect(0, 0, cv.width, cv.height);
  for (let i = 0; i < 256; i++) {
    const cx = (i % 16) * z, cy = (i >> 4) * z;
    if (cells[i]) { x.fillStyle = SIGIL_COLOURS[cells[i] - 1]; x.fillRect(cx, cy, z, z); }
    else if (((i % 16) + (i >> 4)) % 2) { x.fillStyle = '#18222a'; x.fillRect(cx, cy, z, z); }
  }
  x.strokeStyle = 'rgba(242,193,78,.25)'; x.beginPath(); x.moveTo(cv.width / 2, 0); x.lineTo(cv.width / 2, cv.height); x.stroke();
  if (sigilPad.on) { // the controller's cell cursor (and its mirror)
    x.lineWidth = 2; x.strokeStyle = '#fff3c0'; x.strokeRect(sigilPad.x * z + 1, sigilPad.y * z + 1, z - 2, z - 2);
    if (mirror && sigilPad.x !== 15 - sigilPad.x) { x.strokeStyle = 'rgba(255,243,192,.45)'; x.strokeRect((15 - sigilPad.x) * z + 1, sigilPad.y * z + 1, z - 2, z - 2); }
  }
}
// v0.12: painting with a controller. A on the sigil starts it; the D-pad moves a cell cursor, A paints with the
// chosen colour, X erases, B stops (padnav.js)
export const sigilPad = { on: false, x: 7, y: 7 };
export function sigilPadStart() { sigilPad.on = true; drawSigilEditor(); }
export function sigilPadStop() { sigilPad.on = false; drawSigilEditor(); }
export function sigilPadMove(dx, dy) { sigilPad.x = Math.max(0, Math.min(15, sigilPad.x + dx)); sigilPad.y = Math.max(0, Math.min(15, sigilPad.y + dy)); drawSigilEditor(); }
export function sigilPadPaint(erase) {
  if (!cells) return;
  const v = erase ? 0 : brush, i = sigilPad.y * 16;
  cells[i + sigilPad.x] = v; if (mirror) cells[i + 15 - sigilPad.x] = v;
  drawSigilEditor(); commit({ sigil: sigilCode() });
}
function paintAt(ev) {
  const cv = ev.currentTarget, r = cv.getBoundingClientRect();
  const cx = Math.floor(((ev.clientX - r.left) / r.width) * 16), cy = Math.floor(((ev.clientY - r.top) / r.height) * 16);
  if (cx < 0 || cy < 0 || cx > 15 || cy > 15) return;
  const set = (x) => { cells[cy * 16 + x] = brush; };
  set(cx); if (mirror) set(15 - cx);
  drawSigilEditor(); commit({ sigil: sigilCode() });
}

function preview() {
  const cv = document.getElementById('wpreview');
  if (!cv || G.panel !== 'wardrobe') { raf = 0; return; }
  const x = cv.getContext('2d'), t = performance.now() / 1000;
  x.clearRect(0, 0, cv.width, cv.height);
  x.fillStyle = 'rgba(10,14,20,.35)'; x.beginPath(); x.ellipse(cv.width / 2, cv.height * 0.86, 70, 18, 0, 0, Math.PI * 2); x.fill();
  const faces = [Math.PI / 2, 0, -Math.PI / 2, Math.PI], face = faces[Math.floor(t / 1.6) % 4];
  const e = { art: 'hero', kind: 'portrait', face, animT: t, animClock: t, anim: 'idle', moving: false, hitT: 0, atkT: 0 };
  drawEntity(x, e, cv.width / 2, cv.height * 0.86, 8.5);
  raf = requestAnimationFrame(preview);
}

export function init(el) {
  drawSigilEditor();
  if (!raf) raf = requestAnimationFrame(preview);
  const sig = el.querySelector('#wsigil');
  sig.addEventListener('pointerdown', (e) => { painting = true; sig.setPointerCapture(e.pointerId); paintAt(e); });
  sig.addEventListener('pointermove', (e) => { if (painting) paintAt(e); });
  sig.addEventListener('pointerup', () => { painting = false; });
  el.querySelectorAll('input[data-w="pick"]').forEach((inp) => inp.addEventListener('input', () => commit({ [inp.dataset.k]: inp.value })));
  if (el._wardrobe) return; // the panel element lives on; its click handler is added once
  el._wardrobe = true;
  el.addEventListener('click', (e) => {
    if (G.panel !== 'wardrobe') return;
    const b = e.target.closest('[data-w]'); if (!b || b.tagName === 'INPUT') return;
    const k = b.dataset.k, v = b.dataset.v;
    switch (b.dataset.w) {
      case 'col': commit({ [k]: v }); break;
      case 'brush': brush = +v; break;
      case 'mirror': mirror = !mirror; break;
      case 'clear': cells.fill(0); commit({ sigil: '' }); break;
      case 'preset': cells = fromHalves(PRESETS[k]).split('').map(Number); commit({ sigil: sigilCode() }); break;
      case 'reset': cells.fill(0); Game.setLook({}); Game.saveGame(); break;
      default: return;
    }
    sfx('ui');
    const keep = el.querySelector('.body')?.scrollTop;
    el.querySelector('.body').innerHTML = body(); init(el);
    if (keep != null) el.querySelector('.body').scrollTop = keep;
  });
}
