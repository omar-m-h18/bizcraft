// Short percussive UI foley, synthesised with WebAudio. No audio files, no
// autoplay (the AudioContext is only created after a user gesture), and no
// music: every sound is a single tap, thud, clink or whoosh built from
// filtered noise or one fast-decaying burst. Nothing plays a tune or loops.

let ctx = null;
let enabled = true;
let noiseBuf = null;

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

function getNoise(ac) {
  if (noiseBuf && noiseBuf.sampleRate === ac.sampleRate) return noiseBuf;
  const len = Math.floor(ac.sampleRate * 0.4);
  noiseBuf = ac.createBuffer(1, len, ac.sampleRate);
  const data = noiseBuf.getChannelData(0);
  // Fixed LCG so the foley is identical every run.
  let seed = 1337;
  for (let i = 0; i < len; i += 1) {
    seed = (seed * 1103515245 + 12345) & 0x7fffffff;
    data[i] = seed / 0x3fffffff - 1;
  }
  return noiseBuf;
}

// Filtered noise burst: taps, ticks, clinks and whooshes.
function burst({ dur = 0.05, gain = 0.05, type = 'bandpass', freq = 2200, q = 1.2, sweepTo = null, delay = 0 }) {
  const ac = ensureCtx();
  if (!ac) return;
  const t0 = ac.currentTime + delay;
  const src = ac.createBufferSource();
  src.buffer = getNoise(ac);
  const filter = ac.createBiquadFilter();
  filter.type = type;
  filter.Q.value = q;
  filter.frequency.setValueAtTime(freq, t0);
  if (sweepTo) filter.frequency.exponentialRampToValueAtTime(Math.max(40, sweepTo), t0 + dur);
  const g = ac.createGain();
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(gain, t0 + 0.004);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  src.connect(filter);
  filter.connect(g);
  g.connect(ac.destination);
  src.start(t0, Math.random() * 0.25);
  src.stop(t0 + dur + 0.02);
}

// One fast pitch-dropping thud: mechanical, not melodic.
function thud({ from = 180, to = 60, dur = 0.1, gain = 0.06, type = 'sine', delay = 0 }) {
  const ac = ensureCtx();
  if (!ac) return;
  const t0 = ac.currentTime + delay;
  const osc = ac.createOscillator();
  osc.type = type;
  osc.frequency.setValueAtTime(from, t0);
  osc.frequency.exponentialRampToValueAtTime(Math.max(30, to), t0 + dur);
  const g = ac.createGain();
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(gain, t0 + 0.006);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(g);
  g.connect(ac.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

// One fast-decaying chime: used as a single "ding", never as a sequence.
function ding(freq, dur, gain) {
  const ac = ensureCtx();
  if (!ac) return;
  const t0 = ac.currentTime;
  const osc = ac.createOscillator();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(freq, t0);
  osc.frequency.exponentialRampToValueAtTime(freq * 0.995, t0 + dur);
  const g = ac.createGain();
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(gain, t0 + 0.005);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(g);
  g.connect(ac.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

export function sfx(name) {
  if (!enabled) return;
  switch (name) {
    case 'click':
      // Soft tap.
      burst({ dur: 0.03, gain: 0.035, type: 'highpass', freq: 2600 });
      break;
    case 'select':
      // "Tok": a small wooden tick.
      burst({ dur: 0.04, gain: 0.035, type: 'bandpass', freq: 1700, q: 2 });
      thud({ from: 230, to: 150, dur: 0.05, gain: 0.025 });
      break;
    case 'step':
      // Tiny tick for the +/- steppers.
      burst({ dur: 0.02, gain: 0.025, type: 'highpass', freq: 3400 });
      break;
    case 'run':
      // Ratchet: low thunk plus a mechanical click.
      thud({ from: 150, to: 50, dur: 0.11, gain: 0.07 });
      burst({ dur: 0.06, gain: 0.04, type: 'lowpass', freq: 600 });
      break;
    case 'win':
      // Bright single chime over an airy shimmer.
      ding(1319, 0.28, 0.03);
      burst({ dur: 0.22, gain: 0.04, type: 'bandpass', freq: 5200, q: 3 });
      thud({ from: 150, to: 60, dur: 0.12, gain: 0.045 });
      break;
    case 'good':
      // One short, soft chime.
      ding(988, 0.16, 0.03);
      burst({ dur: 0.05, gain: 0.025, type: 'bandpass', freq: 3000, q: 2 });
      break;
    case 'lose':
      // Dull low thunk with a breath of low noise: a "hmm", not a melody.
      thud({ from: 110, to: 52, dur: 0.22, gain: 0.06, type: 'triangle' });
      burst({ dur: 0.18, gain: 0.035, type: 'lowpass', freq: 320, q: 0.7 });
      break;
    case 'coin':
      // Metallic clink: two quick noise pings, like a coin dropping.
      burst({ dur: 0.05, gain: 0.04, type: 'bandpass', freq: 4200, q: 6 });
      burst({ dur: 0.09, gain: 0.03, type: 'bandpass', freq: 5600, q: 6, delay: 0.05 });
      break;
    case 'upgrade':
      // Whoosh up into a single ding.
      burst({ dur: 0.24, gain: 0.045, type: 'bandpass', freq: 420, q: 1.4, sweepTo: 2800 });
      ding(1319, 0.24, 0.025);
      break;
    default:
      break;
  }
}
