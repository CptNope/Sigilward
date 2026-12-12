// Player settings (v0.10): one localStorage key, separate from saves (ADR-0021, ADR-0023).
// Anything here is per browser and never travels in a save code.
const KEY = 'sigilward.settings.v1';

export const DEFAULTS = {
  art: null,            // 'classic' | 'polished' | 'sprites' (owned by art.js since 0.8)
  textScale: 1,         // 0.85–1.5, applied to the HUD, panels and dialogue
  shake: 1,             // 0 off, 0.5 reduced, 1 full
  flash: true,          // lightning and other full-screen flashes
  cbTelegraph: false,   // colour-blind danger palette (violet instead of red) with dashed edges
  holdAttack: false,    // keep attacking while the attack button is held
  captions: false,      // short captions for important sounds
  p2keys: false,        // player 2 on the keyboard (arrows + right-hand keys)
  keys: {},             // action -> [key codes], player 1 keyboard overrides
  pad: {},              // action -> [button indexes], player 1 controller overrides
  pad2: {},             // action -> [button indexes], player 2 controller overrides
  p2kb: {},             // action -> [key codes], player 2 keyboard overrides
};

export const S = structuredClone(DEFAULTS);
let raw = {};
try { raw = JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch (e) { raw = {}; }
for (const k of Object.keys(DEFAULTS)) {
  const v = raw[k];
  if (v === undefined || v === null) continue;
  if (DEFAULTS[k] === null || typeof v === typeof DEFAULTS[k]) S[k] = v;
}
S.textScale = Math.min(1.5, Math.max(0.85, +S.textScale || 1));
S.shake = [0, 0.5, 1].includes(S.shake) ? S.shake : 1;

const listeners = [];
export function onSetting(fn) { listeners.push(fn); }
export function setSetting(k, v) {
  S[k] = v; raw[k] = v;
  try { localStorage.setItem(KEY, JSON.stringify(raw)); } catch (e) { /* storage unavailable: setting lasts this session */ }
  for (const fn of listeners) fn(k, v);
}
export function resetSettings(keys) {
  for (const k of keys) setSetting(k, structuredClone(DEFAULTS[k]));
}

// Danger colour for telegraphs, markers and trap warnings: red, or violet in colour-blind mode
export const danger = () => (S.cbTelegraph ? '186,90,255' : '255,70,45');
