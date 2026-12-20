import { SCENARIOS_BY_ID, previousScenario, scenariosFor, BUSINESSES } from '../content/index.js';

// Pure progression rules: unlock order, coin rewards, persistent business
// upgrades, mastery tracking (light spaced repetition / adaptive review).

export function starsFor(save, scenarioId) {
  return save.progress[scenarioId]?.stars ?? 0;
}

export function isUnlocked(save, scenario) {
  const prev = previousScenario(scenario);
  if (!prev) return true;
  return starsFor(save, prev.id) >= 1;
}

export function coinsForResult(stars, prevStars) {
  if (stars <= prevStars) return 0;
  if (prevStars === 0) return 10 + 15 * stars; // 25 / 40 / 55
  return 15 * (stars - prevStars);
}

/** Apply EMA to each concept's mastery score (0..1). */
export function applyMastery(mastery, concepts, stars) {
  const next = { ...mastery };
  const value = stars / 3;
  for (const id of concepts) {
    const prev = mastery[id] ?? { score: 0, plays: 0 };
    const score = prev.plays === 0 ? value : prev.score * 0.55 + value * 0.45;
    next[id] = { score: Math.round(score * 1000) / 1000, plays: prev.plays + 1 };
  }
  return next;
}

/**
 * Record a finished attempt. Returns { save, coinsEarned, newBest, prevStars }.
 * Coins are only paid for a new personal best, so replaying an easy scenario
 * forever earns nothing. `seed`/`now` injectable for tests.
 */
export function recordResult(save, scenario, stars, { now = Date.now() } = {}) {
  const prev = save.progress[scenario.id] ?? { stars: 0, plays: 0, bestProfit: null, lastPlayed: 0 };
  const prevStars = prev.stars;
  const newBest = stars > prevStars;
  const coinsEarned = coinsForResult(stars, prevStars);
  const next = {
    ...save,
    updatedAt: now,
    totalPlays: save.totalPlays + 1,
    coins: save.coins + coinsEarned,
    totalEarned: save.totalEarned + coinsEarned,
    progress: {
      ...save.progress,
      [scenario.id]: {
        stars: Math.max(prevStars, stars),
        plays: prev.plays + 1,
        lastPlayed: now,
        lastStars: stars,
      },
    },
    mastery: applyMastery(save.mastery ?? {}, scenario.concepts, stars),
  };
  return { save: next, coinsEarned, newBest, prevStars };
}

/** Buy the next upgrade for a business. */
export function buyUpgrade(save, businessId) {
  const biz = BUSINESSES[businessId];
  const state = save.businesses[businessId] ?? { level: 0 };
  const level = state.level ?? 0;
  if (!biz) return { ok: false, reason: 'Unknown business.' };
  if (level >= biz.upgrades.length) return { ok: false, reason: 'This business is fully upgraded.' };
  const upgrade = biz.upgrades[level];
  if (save.coins < upgrade.cost) return { ok: false, reason: `You need ${upgrade.cost - save.coins} more coins.` };
  const next = {
    ...save,
    coins: save.coins - upgrade.cost,
    updatedAt: Date.now(),
    businesses: {
      ...save.businesses,
      [businessId]: { level: level + 1 },
    },
  };
  return { ok: true, save: next, upgrade, level: level + 1 };
}

export function businessProgress(save, businessId) {
  const list = scenariosFor(businessId);
  const states = list.map((s) => save.progress[s.id]);
  const completed = states.filter((p) => p && p.stars >= 1).length;
  const stars = states.reduce((a, p) => a + (p?.stars ?? 0), 0);
  const maxStars = list.length * 3;
  const level = save.businesses[businessId]?.level ?? 0;
  return { completed, total: list.length, stars, maxStars, level };
}

export function totalStars(save) {
  return Object.values(save.progress).reduce((a, p) => a + (p?.stars ?? 0), 0);
}

/**
 * Adaptive review: pick the completed scenario whose concepts have the lowest
 * average mastery (ties broken by least recently played). This is the light
 * spaced-repetition scheduler — weak terms come back sooner.
 */
export function pickReviewScenario(save) {
  const candidates = [];
  for (const scenario of Object.values(SCENARIOS_BY_ID)) {
    const p = save.progress[scenario.id];
    if (!p || p.stars < 1) continue;
    const scores = scenario.concepts.map((c) => save.mastery?.[c]?.score ?? 0);
    const avg = scores.length ? scores.reduce((a, b) => a + b, 0) / scores.length : 0;
    candidates.push({ scenario, avg, lastPlayed: p.lastPlayed ?? 0 });
  }
  if (candidates.length === 0) return null;
  candidates.sort((a, b) => a.avg - b.avg || a.lastPlayed - b.lastPlayed);
  return candidates[0];
}

export function weakestTerms(save, limit = 3) {
  const used = new Set();
  for (const s of Object.values(SCENARIOS_BY_ID)) {
    if ((save.progress[s.id]?.plays ?? 0) > 0) s.concepts.forEach((c) => used.add(c));
  }
  const entries = [...used].map((id) => ({ id, score: save.mastery?.[id]?.score ?? 0, plays: save.mastery?.[id]?.plays ?? 0 }));
  entries.sort((a, b) => a.score - b.score);
  return entries.slice(0, limit);
}
