// Tiny WebAudio synth for pixel-style blips. No audio files, no autoplay:
// the AudioContext is only created after a user gesture.

let ctx = null;
let enabled = true;

export function setSoundEnabled(on) {
  enabled = !!on;
}

function ensureCtx() {
  if (typeof window === 'undefined') return null;
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    try {
      ctx = new AC();
    } catch {
      return null;
    }
  }
  if (ctx.state === 'suspended') ctx.resume().catch(() => {});
  return ctx;
}

function tone(freq, start, dur, type = 'square', gain = 0.04) {
  const ac = ensureCtx();
  if (!ac) return;
  const osc = ac.createOscillator();
  const g = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, ac.currentTime + start);
  g.gain.setValueAtTime(0, ac.currentTime + start);
  g.gain.linearRampToValueAtTime(gain, ac.currentTime + start + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + start + dur);
  osc.connect(g);
  g.connect(ac.destination);
  osc.start(ac.currentTime + start);
  osc.stop(ac.currentTime + start + dur + 0.02);
}

export function sfx(name) {
  if (!enabled) return;
  switch (name) {
    case 'click':
      tone(440, 0, 0.05, 'square', 0.025);
      break;
    case 'select':
      tone(523, 0, 0.05, 'square', 0.03);
      tone(659, 0.05, 0.07, 'square', 0.03);
      break;
    case 'step':
      tone(330, 0, 0.04, 'square', 0.02);
      break;
    case 'run':
      tone(392, 0, 0.06, 'triangle', 0.04);
      tone(523, 0.07, 0.08, 'triangle', 0.04);
      break;
    case 'win':
      [523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.09, 0.14, 'square', 0.035));
      break;
    case 'good':
      [523, 784].forEach((f, i) => tone(f, i * 0.1, 0.14, 'square', 0.035));
      break;
    case 'lose':
      [330, 262, 196].forEach((f, i) => tone(f, i * 0.11, 0.16, 'sawtooth', 0.025));
      break;
    case 'coin':
      tone(988, 0, 0.06, 'square', 0.03);
      tone(1319, 0.06, 0.12, 'square', 0.03);
      break;
    case 'upgrade':
      [392, 523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.07, 0.12, 'triangle', 0.04));
      break;
    default:
      break;
  }
}
