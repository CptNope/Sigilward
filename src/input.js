// Keyboard + mouse + touch + gamepad, merged into named actions.
import { G } from './state.js';

const KEYMAP = {
  up: ['KeyW', 'ArrowUp'], down: ['KeyS', 'ArrowDown'], left: ['KeyA', 'ArrowLeft'], right: ['KeyD', 'ArrowRight'],
  attack: ['KeyJ', 'Mouse0', 'T_attack', 'Pad0', 'Pad7'],
  bolt: ['KeyK', 'Mouse2', 'T_bolt', 'Pad2'],
  whirl: ['KeyQ', 'KeyL', 'T_whirl', 'Pad4'],
  roll: ['Space', 'ShiftLeft', 'ShiftRight', 'T_roll', 'Pad1'],
  mount: ['KeyR', 'T_mount', 'Pad5'],
  interact: ['KeyE', 'T_use', 'Pad3'],
  potion: ['KeyF', 'T_potion', 'Pad6'],
  cmd1: ['Digit1', 'Pad12'], cmd2: ['Digit2', 'Pad15'], cmd3: ['Digit3', 'Pad13'], cmdCycle: ['T_cmd', 'Pad14'],
  map: ['KeyM', 'T_map', 'Pad8'], bag: ['KeyI', 'Tab', 'T_bag', 'Pad9'], party: ['KeyP', 'T_party'], talents: ['KeyT', 'T_talents'], journal: ['KeyO', 'T_journal'],
  pause: ['Escape', 'T_pause'], help: ['KeyH'], mute: ['KeyN'], music: ['KeyB'],
  zoomIn: ['Equal', 'NumpadAdd'], zoomOut: ['Minus', 'NumpadSubtract'],
  swap: ['KeyC', 'Pad11', 'T_swap'], art: ['KeyV'],
};
const held = new Set();
const edge = new Set();
const stick = { x: 0, y: 0, id: null, ox: 0, oy: 0 };
let pad = { x: 0, y: 0, ax: 0, ay: 0 }, padPrev = [];

function down(code) { if (!held.has(code)) edge.add(code); held.add(code); }
function up(code) { held.delete(code); }

export const Input = {
  down(a) { return KEYMAP[a].some((c) => held.has(c)); },
  pressed(a) { return KEYMAP[a].some((c) => edge.has(c)); },
  endFrame() { edge.clear(); },
  move() {
    let x = 0, y = 0;
    if (this.down('left')) x -= 1; if (this.down('right')) x += 1;
    if (this.down('up')) y -= 1; if (this.down('down')) y += 1;
    x += stick.x + pad.x; y += stick.y + pad.y;
    const m = Math.hypot(x, y);
    if (m < 0.18) return { x: 0, y: 0, mag: 0 };
    const k = Math.min(1, m) / m;
    return { x: x * k, y: y * k, mag: Math.min(1, m) };
  },
  aimStick() { return Math.hypot(pad.ax, pad.ay) > 0.4 ? Math.atan2(pad.ay, pad.ax) : null; },
  usingTouch: false,
  p1pad: null, // the controller player 1 has used (set on first use)
  p2pad: null, // the controller player 2 owns, or null
  quietPad: null, // a controller that just left player 2, ignored until released
  onJoin: null, // called with a pad index when an unused controller presses Start
};

// ---- Player 2: one controller of their own (v0.7 local co-op) ----
// Standard mapping: A attack, B roll, X skill, Y second skill, LB use/revive, RB switch, LT draught, Back leave, Start menu.
const P2MAP = { attack: [0, 7], roll: [1], bolt: [2], whirl: [3], interact: [4], swap: [5], potion: [6], leave: [8], pause: [9] };
const p2 = { held: new Set(), edge: new Set(), x: 0, y: 0, ax: 0, ay: 0 };
export const P2Input = {
  down(a) { return (P2MAP[a] || []).some((b) => p2.held.has(b)); },
  pressed(a) { return (P2MAP[a] || []).some((b) => p2.edge.has(b)); },
  move() { const m = Math.hypot(p2.x, p2.y); if (m < 0.18) return { x: 0, y: 0, mag: 0 }; const k = Math.min(1, m) / m; return { x: p2.x * k, y: p2.y * k, mag: Math.min(1, m) }; },
  aimStick() { return Math.hypot(p2.ax, p2.ay) > 0.4 ? Math.atan2(p2.ay, p2.ax) : null; },
  endFrame() { p2.edge.clear(); },
  reset() { p2.held.clear(); p2.edge.clear(); p2.x = p2.y = p2.ax = p2.ay = 0; },
  usingTouch: false, isP2: true,
};

export function initInput(canvas) {
  const typing = (e) => e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA');
  addEventListener('keydown', (e) => {
    if (typing(e)) return;
    if (['Space', 'Tab', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
    if (!e.repeat) down(e.code);
  });
  addEventListener('keyup', (e) => up(e.code));
  addEventListener('blur', () => held.clear());
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  canvas.addEventListener('mousedown', (e) => { down('Mouse' + e.button); G.mouse.active = 3; });
  addEventListener('mouseup', (e) => up('Mouse' + e.button));
  canvas.addEventListener('mousemove', (e) => {
    const r = canvas.getBoundingClientRect();
    G.mouse.sx = (e.clientX - r.left) * G.dpr; G.mouse.sy = (e.clientY - r.top) * G.dpr; G.mouse.active = 3;
  });
  canvas.addEventListener('wheel', (e) => { e.preventDefault(); G.cam.zt *= e.deltaY > 0 ? 0.9 : 1.1; }, { passive: false });
}

// Touch controls: a floating stick on the left half, buttons from #touch
export function initTouch(root) {
  Input.usingTouch = true;
  root.hidden = false;
  document.body.classList.add('touch');
  const zone = root.querySelector('.stickzone'), knob = root.querySelector('.knob'), base = root.querySelector('.stickbase');
  zone.addEventListener('pointerdown', (e) => {
    stick.id = e.pointerId; stick.ox = e.clientX; stick.oy = e.clientY;
    base.style.left = e.clientX + 'px'; base.style.top = e.clientY + 'px'; base.classList.add('on');
    zone.setPointerCapture(e.pointerId);
  });
  zone.addEventListener('pointermove', (e) => {
    if (e.pointerId !== stick.id) return;
    let dx = e.clientX - stick.ox, dy = e.clientY - stick.oy; const m = Math.hypot(dx, dy), R = 48;
    if (m > R) { dx *= R / m; dy *= R / m; }
    stick.x = dx / R; stick.y = dy / R; knob.style.transform = `translate(${dx}px,${dy}px)`;
  });
  const end = (e) => { if (e.pointerId !== stick.id) return; stick.id = null; stick.x = stick.y = 0; knob.style.transform = ''; base.classList.remove('on'); };
  zone.addEventListener('pointerup', end); zone.addEventListener('pointercancel', end);
  for (const b of root.querySelectorAll('[data-k]')) {
    const code = 'T_' + b.dataset.k;
    b.addEventListener('pointerdown', (e) => { e.preventDefault(); down(code); b.classList.add('on'); });
    const rel = () => { up(code); b.classList.remove('on'); };
    b.addEventListener('pointerup', rel); b.addEventListener('pointercancel', rel); b.addEventListener('pointerleave', rel);
  }
}

const prevByPad = {};
export function pollPad() {
  const pads = navigator.getGamepads ? [...navigator.getGamepads()] : [];
  const dz = (v) => (Math.abs(v) < 0.2 ? 0 : v);
  if (Input.p2pad != null && !pads[Input.p2pad]) { Input.p2pad = null; P2Input.reset(); if (Input.onLeave) Input.onLeave('disconnected'); }
  let p1 = null;
  for (const gp of pads) {
    if (!gp) continue;
    const i = gp.index, prev = (prevByPad[i] = prevByPad[i] || []);
    const on = gp.buttons.map((b) => b.pressed || b.value > 0.5);
    if (i === Input.p2pad) { // player 2's controller feeds only P2Input
      on.forEach((v, b) => { if (v && !prev[b]) { p2.edge.add(b); p2.held.add(b); } if (!v) p2.held.delete(b); });
      p2.x = dz(gp.axes[0] || 0); p2.y = dz(gp.axes[1] || 0); p2.ax = dz(gp.axes[2] || 0); p2.ay = dz(gp.axes[3] || 0);
      prevByPad[i] = on; continue;
    }
    // a controller that just left player 2 is ignored until all its buttons are up
    if (i === Input.quietPad) { if (on.some(Boolean)) { prevByPad[i] = on; continue; } Input.quietPad = null; }
    // an unused controller pressing Start asks to join as player 2
    if (on[9] && !prev[9] && i !== Input.p1pad && Input.p2pad == null && Input.onJoin && Input.onJoin(i)) { prevByPad[i] = on; continue; }
    const active = on.some(Boolean) || gp.axes.some((v) => Math.abs(v) > 0.3);
    if (active && Input.p1pad == null) Input.p1pad = i;
    if (i === Input.p1pad || (!p1 && active)) p1 = gp;
    prevByPad[i] = on;
  }
  if (!p1) { pad = { x: 0, y: 0, ax: 0, ay: 0 }; for (let b = 0; b < padPrev.length; b++) if (padPrev[b]) { up('Pad' + b); padPrev[b] = false; } return; }
  pad = { x: dz(p1.axes[0] || 0), y: dz(p1.axes[1] || 0), ax: dz(p1.axes[2] || 0), ay: dz(p1.axes[3] || 0) };
  p1.buttons.forEach((b, i) => {
    const on = b.pressed || b.value > 0.5;
    if (on && !padPrev[i]) down('Pad' + i);
    if (!on && padPrev[i]) up('Pad' + i);
    padPrev[i] = on;
  });
}
