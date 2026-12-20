import { cents } from '../util/rng.js';

/**
 * Classic constant-elasticity demand curve:
 *   Q = base * (price / refPrice) ^ (-elasticity) * factor
 * `factor` multiplies extra conditions (weather, day, location, promo).
 * Deterministic and printable: players can always trace the answer.
 */
export function demandAtPrice({ base, refPrice, price, elasticity = 1.5, factor = 1 }) {
  if (price <= 0) return 0;
  return Math.max(0, base * Math.pow(price / refPrice, -elasticity) * factor);
}

/** Value of choosing the best of a discrete list (deterministic). */
export function bestOf(items, valueFn) {
  let best = -Infinity;
  let bestItem = null;
  for (const item of items) {
    const v = valueFn(item);
    if (v > best) {
      best = v;
      bestItem = item;
    }
  }
  return { best, bestItem };
}

/**
 * Stars from how close a result gets to the best achievable result.
 * `cuts` are the three lower bounds for 3, 2, 1 stars.
 */
export function relativeStars(value, best, cuts = [0.985, 0.94, 0.85]) {
  if (best <= 0) return value >= best ? 3 : 0;
  const ratio = value / best;
  if (ratio >= cuts[0]) return 3;
  if (ratio >= cuts[1]) return 2;
  if (ratio >= cuts[2]) return 1;
  return 0;
}

export function ratioOf(value, best) {
  if (best === 0) return value === 0 ? 1 : value > 0 ? Infinity : 0;
  return value / best;
}

/** Nearest-exact stars for numeric answers where there is one right number. */
export function exactStars(answer, truth, tolerances = [0, 1, 3]) {
  const diff = Math.abs(answer - truth);
  if (diff <= tolerances[0] + 1e-9) return 3;
  if (diff <= tolerances[1] + 1e-9) return 2;
  if (diff <= tolerances[2] + 1e-9) return 1;
  return 0;
}

export function pct(part, whole) {
  if (!whole) return 0;
  return cents((part / whole) * 100);
}
