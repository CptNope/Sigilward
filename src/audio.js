// Tiny synth sound effects. Placeholder until real audio lands.
let ac = null, master = null, nbuf = null;
export let muted = false;
export function initAudio() {
  if (ac) { ac.resume && ac.resume(); return; }
  try {
    ac = new (window.AudioContext || window.webkitAudioContext)();
    master = ac.createGain(); master.gain.value = 0.22; master.connect(ac.destination);
    nbuf = ac.createBuffer(1, ac.sampleRate * 0.5, ac.sampleRate);
    const d = nbuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    startMusic();
  } catch (e) { ac = null; }
}
export function toggleMute() { muted = !muted; return muted; }

function tone(f, dur, type = 'square', vol = 0.3, slide = 0, delay = 0) {
  if (!ac || muted) return;
  const t = ac.currentTime + delay, o = ac.createOscillator(), g = ac.createGain();
  o.type = type; o.frequency.setValueAtTime(f, t);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, f * slide), t + dur);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(g); g.connect(master); o.start(t); o.stop(t + dur + 0.02);
}
function noise(dur, vol = 0.3, freq = 1200, delay = 0) {
  if (!ac || muted) return;
  const t = ac.currentTime + delay, s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
  s.buffer = nbuf; f.type = 'bandpass'; f.frequency.value = freq;
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  s.connect(f); f.connect(g); g.connect(master); s.start(t); s.stop(t + dur);
}
let last = {};
// v0.10: a hook so the UI can caption important sounds; it runs even when sound is off
export const CAPTIONS = { den: 'Rumbling', level: 'Fanfare', boom: 'Explosion', whistle: 'Whistle', tame: 'A beast bonds with you', heal: 'Healing chime', hurt: 'You’re hit', crit: 'Critical hit', open: 'Something opens', deny: 'Can’t do that' };
let captionHook = null;
export function setCaptionHook(fn) { captionHook = fn; }
export function sfx(k) {
  if (captionHook && CAPTIONS[k]) captionHook(k, CAPTIONS[k]);
  if (!ac || muted) return;
  const now = performance.now(); if (last[k] && now - last[k] < 40) return; last[k] = now;
  switch (k) {
    case 'swing': noise(0.09, 0.2, 2400); break;
    case 'hit': tone(190, 0.08, 'square', 0.16, 0.5); noise(0.05, 0.15, 900); break;
    case 'crit': tone(330, 0.14, 'sawtooth', 0.18, 0.4); noise(0.08, 0.2, 1400); break;
    case 'hurt': tone(120, 0.18, 'sawtooth', 0.22, 0.6); break;
    case 'bolt': tone(520, 0.22, 'sawtooth', 0.1, 0.3); break;
    case 'boom': noise(0.3, 0.3, 380); break;
    case 'shoot': noise(0.06, 0.12, 3200); break;
    case 'coin': tone(990, 0.06, 'square', 0.08); tone(1480, 0.09, 'square', 0.08, 0, 0.06); break;
    case 'level': [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.18, 'triangle', 0.2, 0, i * 0.09)); break;
    case 'roll': noise(0.12, 0.12, 700); break;
    case 'mount': tone(300, 0.1, 'triangle', 0.2, 1.5); tone(450, 0.12, 'triangle', 0.2, 1.3, 0.08); break;
    case 'whistle': tone(1250, 0.14, 'sine', 0.14, 1.4); tone(1500, 0.22, 'sine', 0.14, 0.75, 0.16); break;
    case 'open': tone(392, 0.1, 'triangle', 0.18); tone(587, 0.1, 'triangle', 0.18, 0, 0.08); tone(784, 0.2, 'triangle', 0.18, 0, 0.16); break;
    case 'tame': [440, 554, 659, 880].forEach((f, i) => tone(f, 0.16, 'sine', 0.18, 0, i * 0.08)); break;
    case 'heal': tone(660, 0.25, 'sine', 0.12, 1.5); break;
    case 'den': noise(0.5, 0.35, 250); tone(80, 0.5, 'sawtooth', 0.2, 0.5); break;
    case 'whirl': noise(0.3, 0.2, 1600); break;
    case 'ui': tone(700, 0.05, 'triangle', 0.1); break;
    case 'deny': tone(160, 0.12, 'square', 0.12); break;
  }
}

// ---------------- v0.3: procedural music, rain and wind ----------------
// A tiny sequencer: a pad chord every two bars, a bass note each bar and a wandering melody,
// all from the scale of the current mood. Boss fights add drums.
const MOODS = {
  meadow:   { root: 60, scale: [0, 2, 4, 7, 9], bpm: 92, prog: [0, 5, 3, 4], mel: 0.42 },
  village:  { root: 62, scale: [0, 2, 4, 5, 7, 9, 11], bpm: 100, prog: [0, 3, 4, 0], mel: 0.5 },
  forest:   { root: 57, scale: [0, 3, 5, 7, 10], bpm: 82, prog: [0, 5, 3, 6], mel: 0.38, minor: true },
  swamp:    { root: 50, scale: [0, 2, 3, 5, 7, 9, 10], bpm: 72, prog: [0, 3, 0, 6], mel: 0.3, minor: true },
  desert:   { root: 62, scale: [0, 1, 4, 5, 7, 8, 10], bpm: 88, prog: [0, 1, 0, 6], mel: 0.4, minor: true },
  snow:     { root: 64, scale: [0, 2, 3, 7, 8], bpm: 66, prog: [0, 5, 2, 4], mel: 0.28, minor: true },
  highland: { root: 55, scale: [0, 2, 5, 7, 9], bpm: 78, prog: [0, 4, 5, 3], mel: 0.34 },
  sea:      { root: 59, scale: [0, 2, 4, 7, 9], bpm: 70, prog: [0, 4, 5, 3], mel: 0.3 },
  night:    { root: 57, scale: [0, 3, 5, 7, 10], bpm: 60, prog: [0, 5, 3, 4], mel: 0.22, minor: true },
  dungeon:  { root: 45, scale: [0, 1, 3, 5, 6, 8, 10], bpm: 58, prog: [0, 1, 0, 5], mel: 0.2, minor: true },
  boss:     { root: 52, scale: [0, 1, 3, 5, 7, 8, 10], bpm: 136, prog: [0, 5, 6, 4], mel: 0.62, minor: true, drums: true },
};
let musicGain = null, musicOn = true, mood = 'meadow', nextMood = 'meadow', step = 0, nextT = 0, timer = null, lastNote = 7;
let rainSrc = null, rainGain = null, sandGain = null;
const hz = (m) => 440 * Math.pow(2, (m - 69) / 12);
export function musicEnabled() { return musicOn; }
export function toggleMusic() { musicOn = !musicOn; if (musicGain) musicGain.gain.setTargetAtTime(musicOn ? 0.55 : 0, ac.currentTime, 0.4); return musicOn; }
export function setMood(m) { if (MOODS[m]) nextMood = m; }
function voice(f, t, dur, type, vol, attack = 0.01) {
  const o = ac.createOscillator(), g = ac.createGain();
  o.type = type; o.frequency.value = f;
  g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g); g.connect(musicGain); o.start(t); o.stop(t + dur + 0.05);
}
function drum(t, kind) {
  if (kind === 'kick') { const o = ac.createOscillator(), g = ac.createGain(); o.frequency.setValueAtTime(140, t); o.frequency.exponentialRampToValueAtTime(40, t + 0.15); g.gain.setValueAtTime(0.5, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.2); o.connect(g); g.connect(musicGain); o.start(t); o.stop(t + 0.22); return; }
  const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
  s.buffer = nbuf; f.type = kind === 'hat' ? 'highpass' : 'bandpass'; f.frequency.value = kind === 'hat' ? 7000 : 1800;
  const v = kind === 'hat' ? 0.05 : 0.22, d = kind === 'hat' ? 0.04 : 0.14;
  g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.001, t + d);
  s.connect(f); f.connect(g); g.connect(musicGain); s.start(t); s.stop(t + d + 0.02);
}
function tick() {
  if (!ac || !musicGain) return;
  while (nextT < ac.currentTime + 0.2) {
    const M = MOODS[mood], beat = 60 / M.bpm / 2; // eighth notes
    const bar = Math.floor(step / 8), inBar = step % 8;
    if (inBar === 0 && step % 16 === 0 && nextMood !== mood) { mood = nextMood; }
    const deg = M.prog[bar % M.prog.length], chordRoot = M.root + M.scale[deg % M.scale.length];
    if (!muted && musicOn) {
      if (step % 16 === 0) for (const iv of [0, M.minor ? 3 : 4, 7]) voice(hz(chordRoot - 12 + iv), nextT, beat * 16, 'sine', 0.035, 0.8);
      if (inBar === 0) voice(hz(chordRoot - 24), nextT, beat * 7, 'triangle', 0.09, 0.02);
      if (M.drums && inBar === 4) voice(hz(chordRoot - 24 + 7), nextT, beat * 3, 'triangle', 0.07);
      if (Math.random() < M.mel) {
        lastNote = Math.max(0, Math.min(12, lastNote + Math.round((Math.random() - 0.5) * 4)));
        const n = M.scale[lastNote % M.scale.length] + 12 * Math.floor(lastNote / M.scale.length);
        voice(hz(M.root + n), nextT, beat * (Math.random() < 0.3 ? 3 : 1.6), M.drums ? 'sawtooth' : 'triangle', M.drums ? 0.03 : 0.05);
      }
      if (M.drums) { if (inBar % 4 === 0) drum(nextT, 'kick'); if (inBar === 2 || inBar === 6) drum(nextT, 'snare'); drum(nextT, 'hat'); }
    }
    nextT += beat; step++;
  }
}
export function startMusic() {
  if (!ac || timer) return;
  musicGain = ac.createGain(); musicGain.gain.value = musicOn ? 0.55 : 0; musicGain.connect(master);
  nextT = ac.currentTime + 0.1; timer = setInterval(tick, 50);
  // looping noise beds for rain and sand
  rainSrc = ac.createBufferSource(); rainSrc.buffer = nbuf; rainSrc.loop = true;
  const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 2400;
  const bp = ac.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 500;
  rainGain = ac.createGain(); rainGain.gain.value = 0; sandGain = ac.createGain(); sandGain.gain.value = 0;
  rainSrc.connect(lp); lp.connect(rainGain); rainGain.connect(master);
  rainSrc.connect(bp); bp.connect(sandGain); sandGain.connect(master);
  rainSrc.start();
}
export function setRain(rain, sand) {
  if (!rainGain) return;
  rainGain.gain.setTargetAtTime(muted ? 0 : rain * 0.22, ac.currentTime, 0.5);
  sandGain.gain.setTargetAtTime(muted ? 0 : sand * 0.3, ac.currentTime, 0.5);
}
export function thunder() {
  if (captionHook) captionHook('thunder', 'Thunder');
  if (!ac || muted) return;
  const t = ac.currentTime, s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
  s.buffer = nbuf; s.loop = true; f.type = 'lowpass'; f.frequency.setValueAtTime(900, t); f.frequency.exponentialRampToValueAtTime(80, t + 2.2);
  g.gain.setValueAtTime(0.6, t); g.gain.exponentialRampToValueAtTime(0.001, t + 2.4);
  s.connect(f); f.connect(g); g.connect(master); s.start(t); s.stop(t + 2.5);
}
