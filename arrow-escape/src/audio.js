// All sounds are synthesised, so there is nothing to download.
import { store } from './save.js';
let ctx = null, out = null;
export function wake() {
  if (!store.data.sound) return;
  try {
    if (!ctx) {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
      out = ctx.createGain(); out.gain.value = 0.5; out.connect(ctx.destination);
    }
    if (ctx.state !== 'running') ctx.resume().catch(() => {});
  } catch { ctx = null; }
}
function tone(f, at, len, vol, type = 'triangle', to = f) {
  const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime + at;
  o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(to, t + len);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
  o.connect(g).connect(out); o.start(t); o.stop(t + len + 0.02);
}
const SCALE = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24];
const note = i => 330 * Math.pow(2, SCALE[Math.min(i, SCALE.length - 1)] / 12);
const sounds = {
  go: k => { tone(note(k), 0, 0.22, 0.35); tone(note(k) * 2, 0.01, 0.1, 0.1, 'sine'); tone(500, 0.02, 0.25, 0.05, 'sawtooth', 1800); },
  bump: () => { tone(150, 0, 0.18, 0.6, 'square', 60); tone(90, 0, 0.25, 0.5, 'sine', 45); },
  lock: () => { tone(700, 0, 0.05, 0.2, 'square'); tone(520, 0.07, 0.07, 0.2, 'square'); },
  unlock: () => { tone(880, 0, 0.08, 0.25); tone(1320, 0.08, 0.16, 0.25); },
  tap: () => tone(620, 0, 0.05, 0.15),
  hint: () => { tone(660, 0, 0.12, 0.2, 'sine'); tone(990, 0.1, 0.2, 0.2, 'sine'); },
  win: () => [0, 2, 3, 5, 7, 8].forEach((i, k) => tone(note(i), k * 0.085, 0.4, 0.28)),
  star: k => tone(note(5 + k * 2), 0, 0.35, 0.3),
  lose: () => [3, 2, 0].forEach((i, k) => tone(note(i) / 2, k * 0.16, 0.35, 0.3)),
};
export function play(name, arg = 0) {
  if (!store.data.sound || !ctx) return;
  try { sounds[name](arg); } catch { /* sound is never worth a crash */ }
}
export function buzz(p) { if (store.data.buzz) try { navigator.vibrate?.(p); } catch { /* unsupported */ } }
