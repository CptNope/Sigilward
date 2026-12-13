// Controller navigation for every menu (v0.12): the title screen, panels, shops, Settings, the Wardrobe,
// dialogue choices and the death screen. A highlight moves between buttons by where they are on screen.
//
//   D-pad / left stick   move the highlight (hold to repeat)
//   A                    press the highlighted button
//   B                    back: cancel a key capture, leave sigil painting, close the panel
//   LB / RB              previous / next tab (Settings, the market)
//   LT / RT              previous / next menu: Pack, Party, Skills, Journal, Map
//   Right stick          scroll a long panel
//   X                    erase while painting the sigil
//
// The Sprite Workshop's buttons work too (B closes it); painting its pixels stays with the mouse.
// The buttons it acts on are consumed, so the press that closes a menu never also swings, rolls or talks.
// The highlight only shows once a controller is used, and the mouse hides it again.
import { G } from './state.js';
import * as UI from './ui.js';
import * as Wardrobe from './wardrobe.js';

const A = 0, B = 1, X = 2, LB = 4, RB = 5, LT = 6, RT = 7, UP = 12, DOWN = 13, LEFT = 14, RIGHT = 15;
const MENUS = ['bag', 'party', 'talents', 'journal', 'map'];
const FOCUSABLE = 'button, [data-a], [data-w], select, input[type=checkbox], input[type=range], canvas#wsigil';
let on = false, cur = null, sig = null, scopeKey = '', rep = { dir: null, t: 0 }, hint = null;
const $ = (s) => document.querySelector(s);

export const padNavActive = () => on;

function scopeNow() {
  const ws = document.getElementById('workshop'); if (ws && !ws.hidden) return ws; // its buttons; painting pixels stays with the mouse
  if (G.panel === 'dialog') { const d = $('#dialog'); return d && !d.hidden ? d : null; }
  if (G.panel) { const p = $('#panel'); return p && !p.hidden ? p : null; }
  if (G.mode === 'title') { const t = $('#title'); return t && !t.hidden ? t : null; }
  return null;
}
const visible = (el) => el.getClientRects().length > 0 && getComputedStyle(el).visibility !== 'hidden';
function items(scope) {
  return [...scope.querySelectorAll(FOCUSABLE)].filter((el) => !el.disabled && visible(el) && !el.closest('[hidden]'))
    // a [data-a] inside a button is the same target
    .filter((el, i, all) => !all.some((o) => o !== el && o.contains(el)));
}
const centre = (el) => { const r = el.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, r }; };
const signature = (el) => [el.tagName, el.id, el.dataset.a, el.dataset.w, el.dataset.k, el.dataset.id, el.dataset.s, el.dataset.i, el.dataset.v, el.textContent.trim().slice(0, 30)].join('|');

function defaultFor(scope, list) {
  const pick = (sel) => list.find((el) => el.matches(sel));
  if (scope.id === 'title') return pick('#continue') || pick('#newgame') || list[0];
  if (scope.id === 'dialog') return pick('#dlgchoices button') || pick('#dlgnext') || list[0];
  return pick('.quick button') || pick('[data-a="respawn"]') || list.find((el) => el.closest('.body') && !el.closest('.tabs')) || list[0];
}

function setFocus(el) {
  if (cur && cur !== el) cur.classList.remove('padfocus');
  cur = el;
  if (!el) return;
  el.classList.add('padfocus');
  try { el.focus({ preventScroll: true }); } catch (e) { /* canvas without tabindex */ }
  el.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  const c = centre(el); sig = { s: signature(el), x: c.x, y: c.y };
}

// The best button in a direction: close along it, and not far off to the side
function step(list, dir) {
  if (!cur) return defaultFor(scopeNow(), list);
  const a = centre(cur), [dx, dy] = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] }[dir];
  let best = null, bs = Infinity;
  for (const el of list) {
    if (el === cur) continue;
    const b = centre(el), vx = b.x - a.x, vy = b.y - a.y, along = vx * dx + vy * dy;
    if (along <= 4) continue;
    // ahead means past the current button's edge, not just its centre
    const gap = dx ? (dx > 0 ? b.r.left - a.r.right : a.r.left - b.r.right) : (dy > 0 ? b.r.top - a.r.bottom : a.r.top - b.r.bottom);
    if (gap < -Math.min(a.r.width, a.r.height) / 2) continue;
    const side = Math.abs(dx ? vy : vx), score = along + side * 2.2;
    if (score < bs) { bs = score; best = el; }
  }
  return best;
}

function press(el) {
  if (el.tagName === 'SELECT') { el.selectedIndex = (el.selectedIndex + 1) % el.options.length; el.dispatchEvent(new Event('change', { bubbles: true })); return; }
  el.click();
}
function adjust(el, d) { // left / right on a slider or a list
  if (el.tagName === 'SELECT') { el.selectedIndex = Math.max(0, Math.min(el.options.length - 1, el.selectedIndex + d)); el.dispatchEvent(new Event('change', { bubbles: true })); return true; }
  if (el.type === 'range') { const s = +el.step || 1; el.value = Math.max(+el.min, Math.min(+el.max, +el.value + d * s)); el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true })); return true; }
  return false;
}

function showHint(scope) {
  if (!hint) { hint = document.createElement('div'); hint.id = 'padhint'; hint.setAttribute('aria-hidden', 'true'); document.body.appendChild(hint); }
  const painting = Wardrobe.sigilPad.on;
  hint.innerHTML = painting ? '<b>A</b> paint · <b>X</b> erase · <b>D-pad</b> move · <b>B</b> done'
    : scope.id === 'title' ? '<b>A</b> select · <b>D-pad</b> move'
      : scope.id === 'workshop' ? '<b>A</b> select · <b>B</b> close · paint with the mouse'
      : scope.id === 'dialog' ? '<b>A</b> choose / continue · <b>Start</b> skip'
        : `<b>A</b> select · <b>B</b> back${scope.querySelector('.tabs') ? ' · <b>LB RB</b> tabs' : ''}${MENUS.includes(G.panel) ? ' · <b>LT RT</b> menus' : ''} · <b>R-stick</b> scroll`;
  hint.hidden = false;
}

// Called every frame before the menus read their keys. Returns true while a menu has the controller.
export function padNav(Input, P2Input, dt) {
  const scope = scopeNow();
  const pressed = (b) => Input.padPressed(b) || P2Input.btnPressed(b);
  const held = (b) => Input.padHeld(b) || P2Input.btnHeld(b);
  const used = [A, B, X, LB, RB, LT, RT, 8, 9, UP, DOWN, LEFT, RIGHT].some(pressed); // 8 Back, 9 Start
  if (used && !on) { on = true; document.body.classList.add('padnav'); }
  if (!scope) { if (cur) setFocus(null); if (hint) hint.hidden = true; scopeKey = ''; Wardrobe.sigilPad.on = false; return false; }
  if (Input.capture) { // a binding is waiting: a controller press binds it (input.js); B cancels a keyboard one
    if (Input.capture.kind === 'key' && pressed(B)) { const c = Input.capture; Input.capture = null; Input.consumePad(B); P2Input.consumeBtn(B); c.fn(null); }
    return true;
  }
  if (!on) return false;
  const key = scope.id + ':' + (G.panel || '');
  const list = items(scope);
  if (key !== scopeKey) { scopeKey = key; Wardrobe.sigilPad.on = false; setFocus(defaultFor(scope, list)); }
  else if (!cur || !cur.isConnected || !scope.contains(cur) || !list.includes(cur)) {
    // the panel was redrawn: find the same button, or the nearest one to where it was
    let el = sig && list.find((e) => signature(e) === sig.s);
    if (!el && scope.id === 'dialog') el = defaultFor(scope, list); // a new line: start from its first choice
    if (!el && sig) { let bd = Infinity; for (const e of list) { const c = centre(e), d = Math.hypot(c.x - sig.x, c.y - sig.y); if (d < bd) { bd = d; el = e; } } }
    setFocus(el || defaultFor(scope, list));
  }
  showHint(scope);

  // direction: D-pad presses, or a held D-pad / stick with repeat
  const stick = Input.padStick();
  const sdir = Math.abs(stick.x) > 0.55 || Math.abs(stick.y) > 0.55 ? (Math.abs(stick.x) > Math.abs(stick.y) ? (stick.x > 0 ? 'right' : 'left') : (stick.y > 0 ? 'down' : 'up')) : null;
  const hdir = held(UP) ? 'up' : held(DOWN) ? 'down' : held(LEFT) ? 'left' : held(RIGHT) ? 'right' : sdir;
  let dir = pressed(UP) ? 'up' : pressed(DOWN) ? 'down' : pressed(LEFT) ? 'left' : pressed(RIGHT) ? 'right' : null;
  if (!dir && hdir) {
    if (rep.dir !== hdir) { rep.dir = hdir; rep.t = 0.38; dir = sdir === hdir ? hdir : null; }
    else if ((rep.t -= dt) <= 0) { rep.t = 0.11; dir = hdir; }
  } else if (dir) { rep.dir = dir; rep.t = 0.38; } else rep.dir = null;

  const consume = (...bs) => { for (const b of bs) { Input.consumePad(b); P2Input.consumeBtn(b); } };
  const painting = Wardrobe.sigilPad.on && cur && cur.id === 'wsigil';
  if (dir) {
    consume(UP, DOWN, LEFT, RIGHT);
    if (painting) Wardrobe.sigilPadMove(...{ up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] }[dir]);
    else if (cur && (dir === 'left' || dir === 'right') && adjust(cur, dir === 'right' ? 1 : -1)) { /* changed a value */ }
    else { const n = step(list, dir); if (n) setFocus(n); }
  }
  if (pressed(A) && cur) {
    consume(A);
    if (cur.id === 'wsigil') { if (!Wardrobe.sigilPad.on) Wardrobe.sigilPadStart(); else Wardrobe.sigilPadPaint(false); }
    else press(cur);
  }
  if (pressed(X) && painting) { consume(X); Wardrobe.sigilPadPaint(true); }
  if (pressed(B)) {
    consume(B);
    if (Wardrobe.sigilPad.on) Wardrobe.sigilPadStop();
    else if (scope.id === 'workshop') import('./workshop.js').then((w) => w.closeWorkshop());
    else if (G.panel === 'dialog') UI.advanceDialog();
    else if (G.panel && G.panel !== 'dead') UI.closePanel();
    else if (scope.id === 'title') { const h = $('#howtobox'); if (h && !h.hidden) h.hidden = true; }
  }
  if (pressed(LB) || pressed(RB)) {
    const fwd = pressed(RB); consume(LB, RB);
    const tabs = [...scope.querySelectorAll('.tabs button')].filter(visible);
    if (tabs.length) {
      const i = Math.max(0, tabs.findIndex((t) => t.classList.contains('on')));
      tabs[(i + (fwd ? 1 : -1) + tabs.length) % tabs.length].click();
      scopeKey = ''; // land on the new tab's first button
    }
  }
  if ((pressed(LT) || pressed(RT)) && MENUS.includes(G.panel)) {
    const fwd = pressed(RT); consume(LT, RT);
    const i = MENUS.indexOf(G.panel);
    UI.openPanel(MENUS[(i + (fwd ? 1 : -1) + MENUS.length) % MENUS.length]);
  }
  // right stick scrolls the panel's body
  const body = scope.querySelector('.body');
  if (body && Math.abs(stick.ay) > 0.25) body.scrollTop += stick.ay * 900 * dt;
  return true;
}

// The mouse takes over again: hide the highlight until the controller is used
addEventListener('pointermove', () => { if (!on) return; on = false; document.body.classList.remove('padnav'); if (cur) cur.classList.remove('padfocus'); cur = null; if (hint) hint.hidden = true; scopeKey = ''; });
