// Tiny WebAudio bleeps, synthesised live — no audio files. The context is
// only created after the player's first click or keypress, and M mutes.

let context = null;
let muted = false;

export function unlockAudio() {
  if (!context && typeof window !== 'undefined' && window.AudioContext) {
    context = new window.AudioContext();
  }
  if (context && context.state === 'suspended') context.resume();
}

export function toggleMute() {
  muted = !muted;
  return muted;
}

export function isMuted() { return muted; }

function tone(freq, start, length, type, gain) {
  if (!context || muted) return;
  const osc = context.createOscillator();
  const amp = context.createGain();
  osc.type = type;
  osc.frequency.value = freq;
  amp.gain.setValueAtTime(gain, context.currentTime + start);
  amp.gain.exponentialRampToValueAtTime(0.0001, context.currentTime + start + length);
  osc.connect(amp).connect(context.destination);
  osc.start(context.currentTime + start);
  osc.stop(context.currentTime + start + length + 0.02);
}

export function playSound(name) {
  if (!context || muted) return;
  if (name === 'pick') tone(660, 0, 0.08, 'sine', 0.05);
  else if (name === 'play') { tone(392, 0, 0.1, 'triangle', 0.08); tone(587, 0.07, 0.14, 'triangle', 0.08); }
  else if (name === 'hit') { tone(140, 0, 0.22, 'sawtooth', 0.07); tone(90, 0.03, 0.25, 'square', 0.04); }
  else if (name === 'heal') { tone(523, 0, 0.14, 'sine', 0.06); tone(784, 0.1, 0.2, 'sine', 0.06); }
  else if (name === 'win') [523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.14, 0.3, 'triangle', 0.09));
  else if (name === 'loss') [392, 330, 262, 196].forEach((f, i) => tone(f, i * 0.16, 0.32, 'triangle', 0.09));
  else if (name === 'deny') tone(180, 0, 0.12, 'square', 0.04);
}
