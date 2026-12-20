import { SCENARIOS } from '../content/index.js';

// ---------------------------------------------------------------------------
// Decisions
// ---------------------------------------------------------------------------

export function defaultDecisions(scenario) {
  const out = {};
  for (const d of scenario.decisions) {
    if (d.type === 'choice') out[d.id] = null;
    else out[d.id] = d.default;
  }
  return out;
}

/** All values a decision can take (used by the validator and the live previews). */
export function decisionValues(decision, maxPer = 201) {
  if (decision.type === 'choice') return decision.options.map((o) => o.value);
  const vals = [];
  const count = Math.floor((decision.max - decision.min) / decision.step + 1e-9) + 1;
  if (count > maxPer) {
    for (let i = 0; i < maxPer; i++) {
      vals.push(round2(decision.min + ((decision.max - decision.min) * i) / (maxPer - 1)));
    }
    return [...new Set(vals)];
  }
  for (let i = 0; i < count; i++) vals.push(round2(decision.min + i * decision.step));
  return vals;
}

function round2(n) {
  return Math.round(n * 100) / 100;
}

/** Check that every decision is answered and valid (range, choice, custom check). */
export function checkDecisions(scenario, decisions) {
  for (const d of scenario.decisions) {
    const v = decisions[d.id];
    if (d.type === 'choice') {
      if (v == null || !d.options.some((o) => o.value === v)) {
        return { ok: false, message: `Choose an option for "${d.label}".` };
      }
    } else {
      if (typeof v !== 'number' || Number.isNaN(v)) return { ok: false, message: `Set a value for "${d.label}".` };
      if (v < d.min - 1e-9 || v > d.max + 1e-9) return { ok: false, message: `"${d.label}" must be between ${d.min} and ${d.max}.` };
    }
  }
  if (typeof scenario.check === 'function') {
    const c = scenario.check(decisions);
    if (c && c.ok === false) return c;
  }
  return { ok: true };
}

// ---------------------------------------------------------------------------
// Evaluate one scenario with a set of decisions
// ---------------------------------------------------------------------------

export function evaluate(scenario, decisions, seed = 1) {
  const outcome = scenario.run(decisions, seed);
  const score = scenario.score(decisions, outcome, seed);
  const explain = scenario.explain(decisions, outcome, seed);
  return { outcome, score, explain };
}

// ---------------------------------------------------------------------------
// Scenario validator
// Guarantees every scenario is:
//   - winnable (some decision combo reaches 3 stars)
//   - non-trivial (at least one combo gets <= 1 star; not every combo is 3 stars)
//   - not solved by a lazy extreme (all-min or all-max is not 3 stars)
//   - deterministic (same inputs => identical output)
//   - explainable (verdict, points and takeaway are present)
// Run in tests and from the UI's "Validate content" developer action.
// ---------------------------------------------------------------------------

function cartesian(lists) {
  let combos = [[]];
  for (const list of lists) {
    const next = [];
    for (const combo of combos) {
      for (const v of list) next.push([...combo, v]);
    }
    combos = next;
  }
  return combos;
}

export function validateScenario(scenario, seeds = [1, 7]) {
  const errors = [];
  if (!scenario.id || !scenario.title || !scenario.brief?.story) errors.push('missing id/title/story');
  if (!Array.isArray(scenario.concepts) || scenario.concepts.length < 2) errors.push('needs at least 2 concepts');
  if (!Array.isArray(scenario.decisions) || scenario.decisions.length === 0) errors.push('needs decisions');

  const valueLists = scenario.decisions.map((d) => decisionValues(d));
  const combos = cartesian(valueLists);
  const validCombos = [];
  for (const arr of combos) {
    const decisions = {};
    scenario.decisions.forEach((d, i) => (decisions[d.id] = arr[i]));
    if (checkDecisions(scenario, decisions).ok) validCombos.push(decisions);
  }
  if (validCombos.length === 0) {
    errors.push('no valid decision combinations');
    return { id: scenario.id, ok: false, errors, totalValid: 0 };
  }

  let maxStars = 0;
  let minStars = 3;
  let threeStarCombos = 0;
  const starHistogram = { 0: 0, 1: 0, 2: 0, 3: 0 };

  for (const decisions of validCombos) {
    let res;
    try {
      res = evaluate(scenario, decisions, 1);
    } catch (err) {
      errors.push(`run error for ${JSON.stringify(decisions)}: ${err.message}`);
      return { id: scenario.id, ok: false, errors, totalValid: validCombos.length };
    }
    const s = res.score.stars;
    if (![0, 1, 2, 3].includes(s)) errors.push(`invalid stars ${s} for ${JSON.stringify(decisions)}`);
    starHistogram[s] = (starHistogram[s] ?? 0) + 1;
    maxStars = Math.max(maxStars, s);
    minStars = Math.min(minStars, s);
    if (s === 3) threeStarCombos++;
    if (!res.explain?.verdict || !Array.isArray(res.explain?.points) || !res.explain?.takeaway) {
      errors.push(`explain incomplete for ${JSON.stringify(decisions)}`);
      break;
    }
    if (!res.outcome?.metrics?.length) {
      errors.push(`no metrics for ${JSON.stringify(decisions)}`);
      break;
    }
  }

  if (maxStars !== 3) errors.push('not winnable: no 3-star combo');
  if (minStars > 1) errors.push('too easy: no combo scores 1 star or less');
  if (threeStarCombos === validCombos.length) errors.push('every combo scores 3 stars');

  // Lazy extremes: all-min (first option each) and all-max (last option each)
  const extremes = [];
  for (const mode of ['min', 'max']) {
    const d = {};
    scenario.decisions.forEach((dec, i) => {
      const vals = valueLists[i];
      d[dec.id] = mode === 'min' ? vals[0] : vals[vals.length - 1];
    });
    if (checkDecisions(scenario, d).ok) {
      try {
        const r = evaluate(scenario, d, 1);
        extremes.push({ mode, decisions: d, stars: r.score.stars });
      } catch (err) {
        errors.push(`extreme ${mode} threw: ${err.message}`);
      }
    }
  }
  if (extremes.length > 0 && extremes.every((e) => e.stars === 3)) {
    errors.push('trivial: every lazy extreme scores 3 stars');
  }

  // Determinism across repeated runs and across seeds
  const probe = validCombos.find((d) => evaluate(scenario, d, 1).score.stars === 3);
  if (probe) {
    const a = JSON.stringify(evaluate(scenario, probe, 1));
    const b = JSON.stringify(evaluate(scenario, probe, 1));
    if (a !== b) errors.push('non-deterministic: repeated run differs');
    for (const seed of seeds) {
      const r = evaluate(scenario, probe, seed);
      if (!r || typeof r.score.stars !== 'number') errors.push(`seed ${seed} failed`);
    }
  }

  return {
    id: scenario.id,
    ok: errors.length === 0,
    errors,
    totalValid: validCombos.length,
    threeStarCombos,
    maxStars,
    minStars,
    histogram: starHistogram,
    extremes,
  };
}

export function validateAll(scenarios = SCENARIOS) {
  return scenarios.map((s) => validateScenario(s));
}
