// Synthesized WebAudio feedback for Twin Lanterns: a soft chime that rises
// with your combo, a dull thud for a misclick, a shimmer for a hint, and a
// little arpeggio when a scene is cleared. No audio files, no network.

let ctx = null;
let muted = false;

function ensure() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function tone(freq, at, dur, type = 'sine', gain = 0.16) {
  const ac = ensure();
  if (!ac || muted) return;
  const osc = ac.createOscillator();
  const amp = ac.createGain();
  const t0 = ac.currentTime + at;
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  amp.gain.setValueAtTime(0, t0);
  amp.gain.linearRampToValueAtTime(gain, t0 + 0.015);
  amp.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(amp).connect(ac.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.05);
}

export function toggleMute() {
  muted = !muted;
  return muted;
}
export function isMuted() { return muted; }

// Combo climbs a pentatonic ladder, so a streak literally sounds higher.
const LADDER = [523.25, 587.33, 659.25, 783.99, 880, 1046.5, 1174.66, 1318.51];
export function soundFound(combo) {
  const base = LADDER[Math.min(combo, LADDER.length - 1)];
  tone(base, 0, 0.28, 'sine', 0.18);
  tone(base * 2, 0.02, 0.18, 'triangle', 0.07);
}
export function soundMiss() {
  tone(146.83, 0, 0.22, 'triangle', 0.16);
  tone(110, 0.03, 0.26, 'sine', 0.12);
}
export function soundHint() {
  tone(1567.98, 0, 0.3, 'sine', 0.08);
  tone(2093, 0.09, 0.34, 'sine', 0.06);
}
export function soundClear() {
  [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => tone(f, i * 0.11, 0.4, 'triangle', 0.15));
}
export function soundLose() {
  [392, 329.63, 261.63].forEach((f, i) => tone(f, i * 0.16, 0.4, 'triangle', 0.13));
}
export function soundTick() {
  tone(1174.66, 0, 0.07, 'square', 0.035);
}
