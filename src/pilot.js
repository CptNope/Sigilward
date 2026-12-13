// Who drives which body (v0.7 "Together").
// Player 1 drives the hero, or any party member they switch to (C / R3 / Swap). Player 2, on a second
// controller, drives an ally or the pet. Whoever nobody drives runs on AI, the hero included.
// Control is stored by key ('hero', 'ally:bran', 'pet'), never by entity: syncParty() rebuilds entities freely.
import { G } from './state.js';
import { TAU } from './config.js';
import { ALLIES, ALLY_SKILLS, ALLY_SKILLS2, PET_SKILLS, BEASTS } from './data.js';
import { Input, P2Input } from './input.js';
import { sfx } from './audio.js';
import * as UI from './ui.js';
import {
  followTo,
  companions, valid, hostileTo, moveActor, terrainMult, moveTo, placeNear, meleeArc, fire, float, ring, burst,
  slashFx, fight, companionSkill, companionSkill2, companionPassives, usePotion, doInteract, mountSpd, damage,
} from './game.js';

const LEASH = 560; // player 2 can't wander further than this from player 1
const R = Math.random;

export function reset() { // new game or load: player 1 back on the hero; a joined player 2 stays and picks a body
  G.ctrlKey = 'hero'; G.ctrl = G.player; G.p2 = Input.p2pad != null ? { idx: Input.p2pad, key: null } : null;
  Input.onJoin = join; Input.onLeave = (why) => leave(why);
}

// ---- Resolving keys to bodies ----
export function bodyOf(key) {
  if (!key) return null;
  if (key === 'hero') return G.player;
  if (key === 'pet') return companions().find((c) => c.kind === 'pet') || null;
  const k = key.slice(5); return companions().find((c) => c.kind === 'ally' && c.key === k) || null;
}
const keyOf = (e) => (e === G.player ? 'hero' : e.kind === 'pet' ? 'pet' : 'ally:' + e.key);
const nameOf = (key) => (key === 'hero' ? 'yourself' : bodyOf(key)?.name || '');
// The party in switching order: hero, allies in slot order, pet
function roster(includeHero) {
  const out = includeHero ? ['hero'] : [];
  for (const k of G.party.active) if (bodyOf('ally:' + k)) out.push('ally:' + k);
  if (bodyOf('pet')) out.push('pet');
  return out;
}

// ---- Player 1 switching ----
export function cycleP1() {
  const list = roster(true).filter((k) => k !== G.p2?.key && (k === 'hero' || !bodyOf(k)?.downed));
  if (list.length < 2) { UI.toast('No one else to switch to. Bring an ally or a pet along.'); sfx('deny'); return; }
  const i = list.indexOf(G.ctrlKey), next = list[(i + 1) % list.length];
  setP1(next);
}
export function setP1(key) {
  const b = bodyOf(key); if (!b) return;
  if (G.player.riding && key !== 'hero') UI.toast('Your companions ride with you; the hero keeps the reins.', '#cfe8ff');
  G.ctrlKey = key; G.ctrl = b; b.target = null;
  ring(b.x, b.y, b.lvv, 6, 30, '#f2c14e');
  UI.toast(key === 'hero' ? 'You take back control of yourself' : `You now control ${b.name}. Press C to switch.`, '#f2c14e'); sfx('ui');
}

// ---- Player 2 ----
function join(padIdx) {
  if (G.mode !== 'play') return false;
  const list = roster(false).filter((k) => k !== G.ctrlKey);
  Input.p2pad = padIdx; P2Input.reset();
  G.p2 = { idx: padIdx, key: list[0] || null };
  UI.toast(list[0] ? `Player 2 joined as ${nameOf(list[0])}. RB switches, Back leaves.` : 'Player 2 joined. Bring an ally or a pet along to give them someone to play.', '#7fe8ff');
  sfx('level'); return true;
}
export function leave(why) {
  if (!G.p2) return;
  Input.quietPad = G.p2.idx; G.p2 = null; Input.p2pad = null; P2Input.reset();
  UI.toast(why === 'disconnected' ? 'Player 2’s controller disconnected' : 'Player 2 left. Their ally is back on AI.', '#7fe8ff');
}
export function startJoinListen() { UI.toast('Press Start on the second controller to join as Player 2', '#7fe8ff'); }
function cycleP2() {
  const list = roster(false).filter((k) => k !== G.ctrlKey && !bodyOf(k)?.downed);
  if (!list.length) { UI.toast('Player 2: no one free to switch to'); return; }
  const i = list.indexOf(G.p2.key), next = list[(i + 1) % list.length];
  G.p2.key = next; const b = bodyOf(next); if (b) { ring(b.x, b.y, b.lvv, 6, 30, '#7fe8ff'); b.target = null; }
  UI.toast(`Player 2 now controls ${nameOf(next)}`, '#7fe8ff'); sfx('ui');
}

// ---- Every frame, before entities update ----
export function tick(dt) {
  if (!G.ctrlKey) reset();
  for (const c of companions()) c.pilot = 0;
  // player 1: fall back to the hero if their body is gone or down
  let b1 = bodyOf(G.ctrlKey);
  if (!b1 || b1.downed) { if (G.ctrlKey !== 'hero') UI.toast(b1 ? `${b1.name} is down. You’re back in control of yourself.` : 'You’re back in control of yourself', '#f2c14e'); G.ctrlKey = 'hero'; b1 = G.player; }
  G.ctrl = b1; if (b1 !== G.player) b1.pilot = 1;
  // player 2
  if (G.p2) {
    if (P2Input.pressed('leave')) { leave(); return; }
    if (P2Input.pressed('pause') && !G.panel) { UI.openPanel('help'); return; }
    if (P2Input.pressed('swap')) cycleP2();
    let b2 = bodyOf(G.p2.key);
    if (G.p2.key === G.ctrlKey || !b2) { // taken by player 1 or sent home: find someone free (a downed body just waits)
      const alt = roster(false).find((k) => k !== G.ctrlKey && !bodyOf(k)?.downed) || null;
      if (alt !== G.p2.key) { G.p2.key = alt; if (alt) UI.toast(`Player 2 now controls ${nameOf(alt)}`, '#7fe8ff'); }
      b2 = alt ? bodyOf(alt) : null;
    }
    if (b2 && !b2.downed) b2.pilot = 2;
  }
  // markers: a ring and tag on whoever a player drives (only when it isn't obvious)
  G.player.pilotMark = null; for (const c of companions()) c.pilotMark = null;
  if (G.p2) { b1.pilotMark = 'P1'; const b2 = bodyOf(G.p2.key); if (b2) b2.pilotMark = 'P2'; }
  else if (b1 !== G.player) b1.pilotMark = 'P1';
}

// ---- Driving a companion body with a player's input ----
export function aimTarget(e, range) {
  let best = null, bd = range;
  for (const f of G.ents) {
    if (!hostileTo(e, f) || (f.team === 'wild' && !f.provoked) || f.kind === 'den' && range < 200) continue;
    const d = Math.hypot(f.x - e.x, f.y - e.y) - (f.r || 0), off = Math.abs(((Math.atan2(f.y - e.y, f.x - e.x) - e.face + Math.PI * 3) % TAU) - Math.PI);
    const score = d + off * 60; if (score < bd + 60 && d < range) { bd = score - 60; best = f; }
  }
  return best;
}
export function drive(e, dt) {
  const I = e.pilot === 2 ? P2Input : Input, p = G.player;
  e.healCd -= dt; e.tauntCd -= dt; if (e.shellT > 0) e.shellT -= dt; e.rollCd = (e.rollCd || 0) - dt; e.alert = null;
  e.riding = e.kind === 'ally' && p.riding ? p.riding : null;
  companionPassives(e, 'balanced');
  if (e.dash > 0) return; // a pet's charge plays out
  const mv = I.move();
  let aim = I.aimStick();
  if (aim == null && !I.isP2 && G.mouse.active > 0 && !Input.usingTouch) aim = Math.atan2(G.mouse.wy - e.y, G.mouse.wx - e.x);
  const sp = e.spd * (p.riding ? mountSpd(p.riding) * 1.08 : 1) * terrainMult(e) * (e.slowT > 0 ? 0.6 : 1) * (G.buffs.swift > 0 ? 1.2 : 1);
  if (e.rollT > 0) {
    e.rollT -= dt; moveActor(e, Math.cos(e.rollA) * 320 * dt, Math.sin(e.rollA) * 320 * dt); e.moving = true;
  } else {
    if (mv.mag > 0.05) { moveActor(e, mv.x * sp * dt * mv.mag, mv.y * sp * dt * mv.mag); e.moving = true; e.mvFace = Math.atan2(mv.y, mv.x); if (aim == null) e.face = e.mvFace; }
    else e.moving = false;
    if (aim != null) e.face = aim;
    if (I.pressed('roll') && e.rollCd <= 0 && !e.riding) { e.rollT = e.rollDur = 0.28; e.rollCd = 0.9; e.rollA = mv.mag > 0.1 ? Math.atan2(mv.y, mv.x) : e.face; e.iframes = 0.3; sfx('roll'); }
  }
  if (e.iframes > 0) e.iframes -= dt;
  // player 2 stays on screen with player 1
  if (e.pilot === 2) {
    const a = G.ctrl, d = Math.hypot(e.x - a.x, e.y - a.y);
    if (d > LEASH) { const k = LEASH / d; e.x = a.x + (e.x - a.x) * k; e.y = a.y + (e.y - a.y) * k; }
  }
  // attacks: hold to keep swinging; without aim, snap to the nearest foe ahead
  if ((I.down('attack') || I.pressed('attack')) && e.cd <= 0 && !(e.rollT > 0)) {
    if (aim == null) { const t = aimTarget(e, e.ai === 'ranged' ? e.range * 1.2 : 120); if (t) e.face = Math.atan2(t.y - e.y, t.x - e.x); }
    pilotStrike(e);
  }
  if (I.pressed('bolt')) useSkill(e, 1);
  if (I.pressed('whirl')) useSkill(e, 2);
  if (I.pressed('potion')) usePotion(e);
  if (I.pressed('interact')) {
    if (e.pilot === 1 && G.prompt) doInteract(G.prompt);
    else { const d = companions().find((c) => c.downed && Math.hypot(c.x - e.x, c.y - e.y) < 50); if (d) { d.downed = false; d.hp = Math.round(d.maxHp * 0.5); float(d, 'revived', '#7ef08a'); sfx('heal'); } }
  }
  if (e.pilot === 1 && Input.pressed('swap')) cycleP1();
}
function pilotStrike(e) {
  e.cd = e.cdBase;
  if (e.ai === 'ranged') { e.atkT = e.atkDur = 0.25; fire(e, e.proj || 'arrow', e.face, 1.1); sfx('shoot'); return; }
  e.atkT = e.atkDur = 0.22;
  const reach = e.range + e.r * 0.5 + 12;
  meleeArc(e, e.face, reach, 2.0, 1.15, 170); slashFx(e, e.face, reach, false); sfx('swing');
}
function useSkill(e, which) {
  if (which === 2 && (e.kind !== 'ally' || (e.loyal || 1) < 3)) { float(e, e.kind === 'ally' ? 'loyalty 3' : 'no skill', '#cfd8e0'); sfx('deny'); return; }
  if (which === 1 && e.kind === 'pet' && (e.bond || 1) < 3) { float(e, 'bond 3', '#cfd8e0'); sfx('deny'); return; }
  const cdKey = which === 1 ? 'skillCd' : 'skill2Cd';
  if ((e[cdKey] || 0) > 0) { float(e, `${Math.ceil(e[cdKey])}s`, '#cfd8e0'); sfx('deny'); return; }
  e[cdKey] = 0;
  if (which === 1) companionSkill(e, 0, true); else companionSkill2(e, 0, true);
  if (e[cdKey] <= 1.01) float(e, 'no target', '#cfd8e0');
}
// What the HUD shows for whoever a player drives
export function skillInfo(e) {
  if (!e || e === G.player) return null;
  const sk = e.kind === 'ally' ? ALLY_SKILLS[e.key] : PET_SKILLS[e.key], sk2 = e.kind === 'ally' ? ALLY_SKILLS2[e.key] : null;
  return {
    name: e.name, cls: e.kind === 'ally' ? ALLIES[e.key].cls : BEASTS[e.key].name, attack: e.ai === 'ranged' ? 'Shoot' : 'Strike',
    s1: sk?.name, s1cd: Math.max(0, e.skillCd || 0), s1max: sk?.cd || 1, s1lock: e.kind === 'pet' && (e.bond || 1) < 3,
    s2: sk2?.name, s2cd: Math.max(0, e.skill2Cd || 0), s2max: sk2?.cd || 1, s2lock: !sk2 || (e.loyal || 1) < 3,
  };
}

// ---- The hero when nobody drives them ----
export function heroAI(p, dt) {
  const lead = G.ctrl;
  if (p.hp / p.maxHp < 0.3 && p.potions > 0 && p.potCd <= 0) usePotion(p);
  let t = valid(p.aiTarget) && hostileTo(p, p.aiTarget) && Math.hypot(p.aiTarget.x - p.x, p.aiTarget.y - p.y) < 320 ? p.aiTarget : null;
  if (!t || R() < dt * 2) {
    let bd = 260; t = null;
    for (const f of G.ents) { if (!hostileTo(p, f) || f.kind === 'den' || (f.team === 'wild' && !f.provoked)) continue; const d = Math.hypot(f.x - p.x, f.y - p.y); if (d < bd) { bd = d; t = f; } }
  }
  p.aiTarget = t;
  const sp = p.spd * (p.riding ? mountSpd(p.riding) : 1) * terrainMult(p) * (p.slowT > 0 ? 0.6 : 1);
  if (t && Math.hypot(lead.x - p.x, lead.y - p.y) < 420) { fight(p, t, dt, sp * 0.95); return; }
  const d = Math.hypot(lead.x - p.x, lead.y - p.y);
  if (d > 700) { placeNear(p, lead.x, lead.y, 50); burst(p.x, p.y, p.lvv, 6, '#cfe8ff', 30); return; }
  if (d > 56) { followTo(p, lead.x - Math.cos(lead.mvFace || 0) * 40, lead.y - Math.sin(lead.mvFace || 0) * 30, d > 200 ? sp * 1.3 : sp, dt, 12); p.mvFace = p.face; }
  else { p.moving = false; }
}

// ---- Camera: follow player 1; with player 2, frame both ----
export function camFocus() {
  const a = G.ctrl && !G.ctrl.removed ? G.ctrl : G.player, b = G.p2 ? bodyOf(G.p2.key) : null;
  const face = a.mvFace ?? a.face ?? 0; // companions have no mvFace until they move: never feed NaN to the camera
  if (!b || b.removed) return { x: a.x, y: a.y, lvv: a.lvv || 0, moving: a.moving, mvFace: face };
  return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, lvv: Math.max(a.lvv || 0, b.lvv || 0), moving: a.moving, mvFace: face };
}
export function camZoom() {
  const a = G.ctrl || G.player, b = G.p2 ? bodyOf(G.p2.key) : null;
  if (!b) return 1;
  const d = Math.hypot(a.x - b.x, (a.y - b.y) * 1.4);
  return Math.max(0.62, Math.min(1, 380 / Math.max(1, d)));
}
export const keyFor = keyOf;
