// Keyboard + mouse + touch + gamepad, merged into named actions.
import { G } from './state.js';
import { S, setSetting, onSetting } from './settings.js';

// Defaults; the live map (KEYMAP) is rebuilt from these plus the player's overrides (v0.10)
const DEFAULT_MAP = {
  up: ['KeyW', 'ArrowUp'], down: ['KeyS', 'ArrowDown'], left: ['KeyA', 'ArrowLeft'], right: ['KeyD', 'ArrowRight'],
  attack: ['KeyJ', 'Mouse0', 'T_attack', 'Pad0', 'Pad7'],
  bolt: ['KeyK', 'Mouse2', 'T_bolt', 'Pad2'],
  whirl: ['KeyQ', 'KeyL', 'T_whirl', 'Pad4'],
  roll: ['Space', 'ShiftLeft', 'ShiftRight', 'T_roll', 'Pad1'],
  mount: ['KeyR', 'T_mount', 'Pad5'],
  interact: ['KeyE', 'T_use', 'Pad3'],
  potion: ['KeyF', 'T_potion', 'Pad6'],
  cmd1: ['Digit1', 'Pad12'], cmd2: ['Digit2', 'Pad15'], cmd3: ['Digit3', 'Pad13'], cmdCycle: ['T_cmd', 'Pad14'],
  map: ['KeyM', 'T_map', 'Pad8'], bag: ['KeyI', 'Tab', 'T_bag'], party: ['KeyP', 'T_party'], talents: ['KeyT', 'T_talents'], journal: ['KeyO', 'T_journal'],
  // v0.12: Start opens the pause menu (it opened the Pack), which leads to every panel
  pause: ['Escape', 'T_pause', 'Pad9'], help: ['KeyH'], mute: ['KeyN'], music: ['KeyB'],
  zoomIn: ['Equal', 'NumpadAdd'], zoomOut: ['Minus', 'NumpadSubtract'],
  swap: ['KeyC', 'Pad11', 'T_swap'], art: ['KeyV'],
};
// What the Settings panel lets you rebind, in display order
export const BINDABLE = [
  ['up', 'Move up'], ['down', 'Move down'], ['left', 'Move left'], ['right', 'Move right'],
  ['attack', 'Slash'], ['bolt', 'Firebolt'], ['whirl', 'Whirlwind'], ['roll', 'Roll / gallop'], ['potion', 'Healing Draught'],
  ['interact', 'Interact'], ['mount', 'Mount / whistle'], ['swap', 'Switch character'],
  ['cmd1', 'Order: follow'], ['cmd2', 'Order: engage'], ['cmd3', 'Order: hold'],
  ['bag', 'Pack'], ['party', 'Party'], ['talents', 'Skills'], ['journal', 'Journal'], ['map', 'Map'], ['art', 'Art style'],
];
const isKb = (c) => !/^(Mouse|T_|Pad)/.test(c);
// Player 2 on the keyboard: arrows to move, right-hand keys to act (or the numpad)
export const P2KB_DEFAULT = {
  up: ['ArrowUp'], down: ['ArrowDown'], left: ['ArrowLeft'], right: ['ArrowRight'],
  attack: ['Slash', 'Numpad0'], roll: ['Period', 'Numpad1'], bolt: ['Semicolon', 'Numpad2'], whirl: ['Quote', 'Numpad3'],
  interact: ['Enter', 'NumpadEnter'], swap: ['BracketRight', 'Numpad5'], potion: ['Comma', 'Numpad6'], leave: ['Backspace'],
};
export const P2_BINDABLE = [['up', 'Move up'], ['down', 'Move down'], ['left', 'Move left'], ['right', 'Move right'], ['attack', 'Attack'], ['bolt', 'Skill'], ['whirl', 'Second skill'], ['roll', 'Roll'], ['interact', 'Revive / join'], ['potion', 'Draught'], ['swap', 'Switch'], ['leave', 'Leave']];
const P2BTN = { attack: 0, roll: 1, bolt: 2, whirl: 3, interact: 4, swap: 5, potion: 6, leave: 8 };
const KEYMAP = {};
let P2KB = {}, P2KB_CODES = new Map(); // code -> action
export function keysFor(action) { return (KEYMAP[action] || []).filter(isKb); }
export function padFor(action) { return (KEYMAP[action] || []).filter((c) => c.startsWith('Pad')).map((c) => +c.slice(3)); }
export function p2KeysFor(action) { return P2KB[action] || []; }
export function p2PadFor(action) { return P2MAP[action] || []; }
export function rebuildKeymap() {
  P2KB = {}; P2KB_CODES = new Map();
  for (const [a, def] of Object.entries(P2KB_DEFAULT)) { P2KB[a] = (S.p2kb[a] || def).slice(); for (const c of P2KB[a]) P2KB_CODES.set(c, a); }
  for (const [a, d] of Object.entries(DEFAULT_MAP)) {
    let kb = Array.isArray(S.keys[a]) ? S.keys[a].slice() : d.filter(isKb);
    if (S.p2keys) kb = kb.filter((c) => !P2KB_CODES.has(c)); // those keys belong to player 2 now
    const pd = Array.isArray(S.pad[a]) ? S.pad[a].map((b) => 'Pad' + b) : d.filter((c) => c.startsWith('Pad'));
    KEYMAP[a] = [...kb, ...d.filter((c) => /^(Mouse|T_)/.test(c)), ...pd];
  }
  // the menu isn't rebindable: if you gave Start to something else, Start does that instead
  if (Object.entries(S.pad).some(([a, bs]) => a !== 'pause' && Array.isArray(bs) && bs.includes(9))) KEYMAP.pause = KEYMAP.pause.filter((c) => c !== 'Pad9');
  for (const [a, def] of Object.entries(P2MAP_DEFAULT)) P2MAP[a] = Array.isArray(S.pad2[a]) ? S.pad2[a].slice() : def.slice();
}
// Rebinding: a new binding replaces the action's keys (or buttons) and is taken away from any other action
export function bindKey(action, code) {
  const keys = { ...S.keys };
  for (const [a] of BINDABLE) if (a !== action && keysFor(a).includes(code)) keys[a] = keysFor(a).filter((c) => c !== code);
  keys[action] = [code];
  setSetting('keys', keys);
}
export function bindPad(action, btn, p2 = false) {
  if (p2) {
    const pad2 = { ...S.pad2 };
    for (const a of Object.keys(P2MAP_DEFAULT)) if (a !== action && P2MAP[a].includes(btn)) pad2[a] = P2MAP[a].filter((b) => b !== btn);
    pad2[action] = [btn]; setSetting('pad2', pad2); return;
  }
  const pad = { ...S.pad };
  for (const [a] of BINDABLE) if (a !== action && padFor(a).includes(btn)) pad[a] = padFor(a).filter((b) => b !== btn);
  pad[action] = [btn]; setSetting('pad', pad);
}
export function bindP2Key(action, code) {
  const p2kb = { ...S.p2kb };
  for (const a of Object.keys(P2KB_DEFAULT)) if (a !== action && P2KB[a].includes(code)) p2kb[a] = P2KB[a].filter((c) => c !== code);
  p2kb[action] = [code]; setSetting('p2kb', p2kb);
}
onSetting((k) => { if (['keys', 'pad', 'pad2', 'p2kb', 'p2keys'].includes(k)) rebuildKeymap(); });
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
  // raw controller buttons, for menu navigation (padnav.js); consumePad stops a press reaching the game
  padPressed(b) { return edge.has('Pad' + b); }, padHeld(b) { return held.has('Pad' + b); }, consumePad(b) { edge.delete('Pad' + b); },
  padStick() { return pad; },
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
  capture: null, // { kind: 'key' | 'pad' | 'pad2', fn(code) }: the next key or button goes to fn instead of the game
  labelFor(action) { const k = keysFor(action)[0]; return k ? keyName(k) : '—'; },
  aimStick() { return Math.hypot(pad.ax, pad.ay) > 0.4 ? Math.atan2(pad.ay, pad.ax) : null; },
  usingTouch: false,
  p1pad: null, // the controller player 1 has used (set on first use)
  p2pad: null, // the controller player 2 owns, or null
  quietPad: null, // a controller that just left player 2, ignored until released
  onJoin: null, // called with a pad index when an unused controller presses Start
  joinArmed: false, // the next Start on any controller joins as player 2 (keyboard player 1 + one controller)
};

// ---- Player 2: one controller of their own (v0.7 local co-op) ----
// Standard mapping: A attack, B roll, X skill, Y second skill, LB use/revive, RB switch, LT draught, Back leave, Start menu.
const P2MAP_DEFAULT = { attack: [0, 7], roll: [1], bolt: [2], whirl: [3], interact: [4], swap: [5], potion: [6], leave: [8], pause: [9] };
const P2MAP = {};
const p2 = { held: new Set(), edge: new Set(), x: 0, y: 0, ax: 0, ay: 0 };
export const P2Input = {
  down(a) { return (P2MAP[a] || []).some((b) => p2.held.has(b)); },
  pressed(a) { return (P2MAP[a] || []).some((b) => p2.edge.has(b)); },
  move() { const m = Math.hypot(p2.x, p2.y); if (m < 0.18) return { x: 0, y: 0, mag: 0 }; const k = Math.min(1, m) / m; return { x: p2.x * k, y: p2.y * k, mag: Math.min(1, m) }; },
  aimStick() { return Math.hypot(p2.ax, p2.ay) > 0.4 ? Math.atan2(p2.ay, p2.ax) : null; },
  endFrame() { p2.edge.clear(); },
  btnPressed(b) { return p2.edge.has(b); }, btnHeld(b) { return p2.held.has(b); }, consumeBtn(b) { p2.edge.delete(b); },
  reset() { p2.held.clear(); p2.edge.clear(); p2.x = p2.y = p2.ax = p2.ay = 0; },
  usingTouch: false, isP2: true,
};

// ---- Player 2 on the keyboard (v0.10) ----
const p2kbHeld = new Set();
function p2Axes() { p2.x = (p2kbHeld.has('right') ? 1 : 0) - (p2kbHeld.has('left') ? 1 : 0); p2.y = (p2kbHeld.has('down') ? 1 : 0) - (p2kbHeld.has('up') ? 1 : 0); }
function p2KeyDown(a) {
  p2kbHeld.add(a);
  if (Input.p2pad == null) { if (a === 'interact' && Input.onJoin) Input.onJoin('kb'); return; } // Enter joins
  if (Input.p2pad !== 'kb') return;
  if (P2BTN[a] != null) { p2.edge.add(P2BTN[a]); p2.held.add(P2BTN[a]); }
  p2Axes();
}
function p2KeyUp(a) {
  p2kbHeld.delete(a);
  if (Input.p2pad !== 'kb') return;
  if (P2BTN[a] != null) p2.held.delete(P2BTN[a]);
  p2Axes();
}
const KEY_NAMES = { Space: 'Space', ShiftLeft: 'Left Shift', ShiftRight: 'Right Shift', ControlLeft: 'Left Ctrl', ControlRight: 'Right Ctrl', AltLeft: 'Left Alt', AltRight: 'Right Alt',
  Escape: 'Esc', Enter: 'Enter', NumpadEnter: 'Num Enter', Tab: 'Tab', Backspace: 'Backspace', CapsLock: 'Caps Lock', Backquote: '`',
  Semicolon: ';', Quote: "'", Slash: '/', Period: '.', Comma: ',', Backslash: '\\', BracketLeft: '[', BracketRight: ']', Equal: '=', Minus: '-',
  ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→', Mouse0: 'Left click', Mouse2: 'Right click' };
export const keyName = (c) => KEY_NAMES[c] || String(c || '').replace(/^Key|^Digit/, '').replace(/^Numpad/, 'Num ');
export const PAD_NAMES = ['A', 'B', 'X', 'Y', 'LB', 'RB', 'LT', 'RT', 'Back', 'Start', 'L3', 'R3', 'D-up', 'D-down', 'D-left', 'D-right', 'Home'];
export const padName = (b) => PAD_NAMES[b] || 'Button ' + b;

export function initInput(canvas) {
  const typing = (e) => e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA');
  addEventListener('keydown', (e) => {
    if (typing(e)) return;
    if (Input.capture && Input.capture.kind !== 'pad' && Input.capture.kind !== 'pad2') { // rebinding: swallow the key
      e.preventDefault(); const c = Input.capture; Input.capture = null; c.fn(e.code === 'Escape' ? null : e.code); return;
    }
    if (['Space', 'Tab', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Quote', 'Slash', 'Backspace'].includes(e.code)) e.preventDefault();
    if (S.p2keys && P2KB_CODES.has(e.code)) { if (!e.repeat) p2KeyDown(P2KB_CODES.get(e.code)); return; }
    if (!e.repeat) down(e.code);
  });
  addEventListener('keyup', (e) => { if (S.p2keys && P2KB_CODES.has(e.code)) { p2KeyUp(P2KB_CODES.get(e.code)); return; } up(e.code); });
  addEventListener('blur', () => { held.clear(); p2kbHeld.clear(); if (Input.p2pad === 'kb') { p2.held.clear(); p2.x = p2.y = 0; } });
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
  if (Input.p2pad != null && Input.p2pad !== 'kb' && !pads[Input.p2pad]) { Input.p2pad = null; P2Input.reset(); if (Input.onLeave) Input.onLeave('disconnected'); }
  let p1 = null;
  for (const gp of pads) {
    if (!gp) continue;
    const i = gp.index, prev = (prevByPad[i] = prevByPad[i] || []);
    const on = gp.buttons.map((b) => b.pressed || b.value > 0.5);
    if (Input.capture && (Input.capture.kind === 'pad' || Input.capture.kind === 'pad2')) { // rebinding: first new press wins
      const b = on.findIndex((v, k) => v && !prev[k]);
      if (b >= 0 && (Input.capture.kind === 'pad' ? i !== Input.p2pad : i === Input.p2pad || Input.p2pad == null || Input.p2pad === 'kb')) { const c = Input.capture; Input.capture = null; prevByPad[i] = on; c.fn(b); return; }
      prevByPad[i] = on; continue;
    }
    if (i === Input.p2pad) { // player 2's controller feeds only P2Input
      on.forEach((v, b) => { if (v && !prev[b]) { p2.edge.add(b); p2.held.add(b); } if (!v) p2.held.delete(b); });
      p2.x = dz(gp.axes[0] || 0); p2.y = dz(gp.axes[1] || 0); p2.ax = dz(gp.axes[2] || 0); p2.ay = dz(gp.axes[3] || 0);
      prevByPad[i] = on; continue;
    }
    // a controller that just left player 2 is ignored until all its buttons are up
    if (i === Input.quietPad) { if (on.some(Boolean)) { prevByPad[i] = on; continue; } Input.quietPad = null; }
    // an unused controller pressing Start asks to join as player 2. With only one controller connected, Start is
    // player 1's menu button (v0.12) unless Settings → Co-op asked for keyboard + controller co-op (joinArmed).
    const canJoin = Input.joinArmed || pads.filter(Boolean).length >= 2;
    if (on[9] && !prev[9] && canJoin && i !== Input.p1pad && Input.p2pad == null && Input.onJoin && Input.onJoin(i)) { Input.joinArmed = false; prevByPad[i] = on; continue; }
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

rebuildKeymap();
