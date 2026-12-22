// Every sound is synthesized with WebAudio: engine hum, countdown beeps,
// pickup chimes, boost whoosh and the soap-spin slide. No audio files.
let ctx = null, engine = null, engineGain = null, muted = false;

export function ensureAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  try { ctx = new (window.AudioContext || window.webkitAudioContext)(); }
  catch { ctx = null; return; }
  engine = ctx.createOscillator();
  engine.type = 'sawtooth';
  engine.frequency.value = 55;
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass'; filter.frequency.value = 420;
  engineGain = ctx.createGain(); engineGain.gain.value = 0;
  engine.connect(filter).connect(engineGain).connect(ctx.destination);
  engine.start();
}

export function engineSound(speedRatio, racing) {
  if (!ctx || !engine) return;
  const t = ctx.currentTime;
  engine.frequency.setTargetAtTime(52 + speedRatio * 150, t, 0.06);
  engineGain.gain.setTargetAtTime(muted || !racing ? 0 : 0.028, t, 0.1);
}

function tone(freq, dur, type = 'sine', vol = 0.12, slideTo = null, delay = 0) {
  if (!ctx || muted) return;
  const t = ctx.currentTime + delay;
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(ctx.destination);
  o.start(t); o.stop(t + dur + 0.02);
}

export const sfx = {
  count(final) { tone(final ? 880 : 440, final ? 0.5 : 0.18, 'square', 0.09); },
  pickup() { tone(660, 0.12, 'sine', 0.14); tone(990, 0.18, 'sine', 0.14, null, 0.09); },
  boost() { tone(220, 0.55, 'sawtooth', 0.1, 980); },
  spin() { tone(700, 0.7, 'triangle', 0.14, 140); },
  bump() { tone(120, 0.14, 'square', 0.1, 70); },
  lap() { tone(784, 0.16, 'sine', 0.14); tone(1046, 0.3, 'sine', 0.14, null, 0.14); },
  finish() { [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.4, 'triangle', 0.15, null, i * 0.16)); },
  shield() { tone(520, 0.35, 'sine', 0.1, 780); },
};

export function toggleMute() { muted = !muted; return muted; }
