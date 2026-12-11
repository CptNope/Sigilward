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

export function pollPad() {
  const pads = navigator.getGamepads ? navigator.getGamepads() : [];
  const gp = pads && [...pads].find((p) => p);
  if (!gp) { pad = { x: 0, y: 0, ax: 0, ay: 0 }; return; }
  const dz = (v) => (Math.abs(v) < 0.2 ? 0 : v);
  pad = { x: dz(gp.axes[0] || 0), y: dz(gp.axes[1] || 0), ax: dz(gp.axes[2] || 0), ay: dz(gp.axes[3] || 0) };
  gp.buttons.forEach((b, i) => {
    const on = b.pressed || b.value > 0.5;
    if (on && !padPrev[i]) down('Pad' + i);
    if (!on && padPrev[i]) up('Pad' + i);
    padPrev[i] = on;
  });
}
