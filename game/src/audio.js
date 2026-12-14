// audio.js — tiny WebAudio synth: every sound is made in code, no files, mutable.
let ctx = null, muted = false;
function ensure() {
  if (!ctx) { try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { ctx = null; } }
  if (ctx && ctx.state === 'suspended') ctx.resume();
  return ctx;
}
function tone(f0, f1, dur, type = 'sine', vol = 0.16) {
  if (muted || !ensure()) return;
  const t = ctx.currentTime, o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.setValueAtTime(f0, t);
  o.frequency.exponentialRampToValueAtTime(Math.max(40, f1), t + dur);
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + dur + 0.02);
}
export const sfx = {
  select: () => tone(620, 840, 0.09, 'triangle', 0.1),
  move: () => tone(300, 430, 0.12, 'sine', 0.09),
  hit: () => { tone(180, 60, 0.18, 'sawtooth', 0.16); tone(900, 300, 0.1, 'square', 0.06); },
  miss: () => tone(700, 350, 0.16, 'sine', 0.08),
  ability: () => { tone(523, 784, 0.14, 'triangle', 0.13); setTimeout(() => tone(784, 1047, 0.16, 'triangle', 0.13), 90); },
  heal: () => tone(440, 880, 0.25, 'sine', 0.12),
  win: () => [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => tone(f, f, 0.22, 'triangle', 0.15), i * 130)),
  lose: () => [392, 330, 262, 196].forEach((f, i) => setTimeout(() => tone(f, f * 0.94, 0.26, 'triangle', 0.14), i * 160)),
  toggleMute: () => { muted = !muted; return muted; },
};
