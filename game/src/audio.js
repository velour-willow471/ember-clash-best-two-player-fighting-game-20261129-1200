// Synthesised sound effects, no audio files: every thud, clink and bell is
// an oscillator or a burst of noise through the Web Audio API. The context
// is only created after a user gesture, so a silent page load stays silent.
let ctx = null;
let master = null;

function ensureContext() {
  if (ctx) return ctx;
  const AudioContext = window.AudioContext || window.webkitAudioContext;
  if (!AudioContext) return null;
  ctx = new AudioContext();
  master = ctx.createGain();
  master.gain.value = 0.22;
  master.connect(ctx.destination);
  return ctx;
}

/** Call from a user gesture (click / keypress) so sound is allowed. */
export function unlockAudio() {
  const c = ensureContext();
  if (c && c.state === 'suspended') void c.resume();
}

function tone(freq, dur, type, slideTo, volume) {
  const c = ensureContext();
  if (!c) return;
  const t = c.currentTime;
  const osc = c.createOscillator();
  const gain = c.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t + dur);
  gain.gain.setValueAtTime(volume, t);
  gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
  osc.connect(gain);
  gain.connect(master);
  osc.start(t);
  osc.stop(t + dur + 0.02);
}

function noise(dur, volume, lowpass) {
  const c = ensureContext();
  if (!c) return;
  const t = c.currentTime;
  const len = Math.floor(c.sampleRate * dur);
  const buffer = c.createBuffer(1, len, c.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = c.createBufferSource();
  src.buffer = buffer;
  const filter = c.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = lowpass;
  const gain = c.createGain();
  gain.gain.setValueAtTime(volume, t);
  gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
  src.connect(filter);
  filter.connect(gain);
  gain.connect(master);
  src.start(t);
}

const SOUNDS = {
  swing() { noise(0.09, 0.5, 1800); },
  punch() { tone(140, 0.12, 'sine', 55, 0.9); noise(0.08, 0.6, 900); },
  kick() { tone(110, 0.16, 'sine', 45, 1.0); noise(0.12, 0.7, 700); },
  block() { tone(620, 0.08, 'square', 480, 0.25); noise(0.05, 0.3, 3200); },
  jump() { tone(280, 0.12, 'sine', 520, 0.2); },
  special() { tone(220, 0.3, 'sawtooth', 880, 0.3); noise(0.25, 0.4, 2400); },
  dash() { noise(0.18, 0.5, 2600); tone(330, 0.18, 'sine', 660, 0.25); },
  denied() { tone(180, 0.12, 'square', 140, 0.25); },
  ko() { tone(90, 0.5, 'sine', 30, 1.0); noise(0.4, 0.8, 500); },
  bell() { tone(880, 0.5, 'sine', 880, 0.4); tone(1320, 0.4, 'sine', 1320, 0.18); },
  'time-up'() { tone(440, 0.25, 'square', 440, 0.2); tone(330, 0.4, 'square', 330, 0.2); },
  'match-win'() { [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => tone(f, 0.3, 'triangle', f, 0.35), i * 110)); },
};

/** Play the named effect; unknown names are ignored silently. */
export function playSound(name) {
  const fn = SOUNDS[name];
  if (fn) {
    try { fn(); } catch { /* audio is decoration, never fatal */ }
  }
}
