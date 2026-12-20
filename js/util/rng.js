// Tiny deterministic PRNG helpers.
// Same seed + same decisions => same outcome, every time. That is what makes
// cause and effect honest in the sim and makes "cheat codes" pointless.

export function hashString(str) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function mulberry32(a) {
  a = a >>> 0;
  return function next() {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function makeRng(seed) {
  const n = typeof seed === 'string' ? hashString(seed) : (seed >>> 0);
  const next = mulberry32(n);
  return {
    next,
    /** float in [min, max) */
    range(min, max) {
      return min + (max - min) * next();
    },
    /** integer in [min, max] inclusive */
    int(min, max) {
      return Math.floor(min + (max - min + 1) * next());
    },
    /** include a small symmetric noise factor, e.g. jitter(0.1) => 0.9..1.1 */
    jitter(spread) {
      return 1 + (next() * 2 - 1) * spread;
    },
  };
}

/** Round to the nearest cent, avoiding floating point dust. */
export function cents(n) {
  return Math.round(n * 100) / 100;
}

export function clamp(n, min, max) {
  return Math.max(min, Math.min(max, n));
}
