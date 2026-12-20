import assert from 'node:assert/strict';
import { SCENARIOS, SCENARIOS_BY_ID, BUSINESS_LIST, scenariosFor, previousScenario } from '../js/content/index.js';
import { GLOSSARY_BY_ID } from '../js/content/glossary.js';
import { validateAll, validateScenario, evaluate, defaultDecisions, checkDecisions } from '../js/core/engine.js';
import { defaultSave, hydrate, loadSave, persistSave, clearSave, SAVE_KEY } from '../js/core/save.js';
import {
  recordResult,
  isUnlocked,
  buyUpgrade,
  businessProgress,
  pickReviewScenario,
  weakestTerms,
  applyMastery,
  coinsForResult,
} from '../js/core/progression.js';

let passed = 0;
function test(name, fn) {
  try {
    fn();
    passed++;
    console.log(`  ok  ${name}`);
  } catch (err) {
    console.error(`FAIL  ${name}`);
    console.error(err);
    process.exitCode = 1;
  }
}

console.log('\n== Content integrity ==');
test('18 scenarios: 6 per business', () => {
  assert.equal(SCENARIOS.length, 18);
  for (const biz of BUSINESS_LIST) {
    assert.equal(scenariosFor(biz.id).length, 6, biz.id);
    assert.deepEqual(
      scenariosFor(biz.id).map((s) => s.order),
      [1, 2, 3, 4, 5, 6]
    );
  }
});
test('scenario ids are unique and ordered', () => {
  assert.equal(Object.keys(SCENARIOS_BY_ID).length, SCENARIOS.length);
  for (const s of SCENARIOS) {
    assert.ok(s.title && s.kicker && s.brief?.story, s.id);
    assert.ok(s.concepts.length >= 2, s.id);
    for (const c of s.concepts) assert.ok(GLOSSARY_BY_ID[c], `${s.id} uses unknown concept ${c}`);
    assert.ok(Array.isArray(s.decisions) && s.decisions.length >= 1, s.id);
    const prev = previousScenario(s);
    if (s.order === 1) assert.equal(prev, null);
    else assert.equal(prev.order, s.order - 1);
  }
});
test('every glossary term is taught by at least one scenario', () => {
  const used = new Set(SCENARIOS.flatMap((s) => s.concepts));
  for (const id of Object.keys(GLOSSARY_BY_ID)) assert.ok(used.has(id), `glossary term unused: ${id}`);
});

console.log('\n== Scenario validator (winnable, non-trivial, deterministic) ==');
const reports = validateAll();
for (const r of reports) {
  test(`validator: ${r.id} (valid ${r.totalValid}, 3★ ${r.threeStarCombos}, hist ${JSON.stringify(r.histogram)})`, () => {
    assert.equal(r.errors.length, 0, r.errors.join('; '));
    assert.equal(r.ok, true);
  });
}
// Show extremes for tuning
console.log('\n  Stars distribution + lazy extremes:');
for (const r of reports) {
  console.log(`  ${r.id.padEnd(22)} min=${r.minStars} max=${r.maxStars} 3★=${r.threeStarCombos}/${r.totalValid} extremes=${r.extremes.map((e) => `${e.mode}:${e.stars}`).join(',')}`);
}

console.log('\n== Decision checks ==');
test('choice defaults are null and block evaluation until chosen', () => {
  const s = SCENARIOS.find((x) => x.decisions.some((d) => d.type === 'choice'));
  const d = defaultDecisions(s);
  assert.equal(checkDecisions(s, d).ok, false);
});
test('budget overrun is rejected (bookshop-mix)', () => {
  const s = SCENARIOS_BY_ID['bookshop-mix'];
  assert.equal(checkDecisions(s, { a: 30, b: 15 }).ok, false);
  assert.equal(checkDecisions(s, { a: 30, b: 4 }).ok, true);
});
test('evaluate is deterministic for identical inputs', () => {
  const s = SCENARIOS_BY_ID['truck-price'];
  const a = JSON.stringify(evaluate(s, { price: 8 }, 42));
  const b = JSON.stringify(evaluate(s, { price: 8 }, 42));
  assert.equal(a, b);
});
test('known optimal answers reach 3 stars', () => {
  const cases = [
    ['truck-breakeven', { qty: 18 }],
    ['truck-mix', { item: 'bowls' }],
    ['truck-bulk', { supplier: 'A' }],
    ['bookshop-mix', { a: 30, b: 4 }],
    ['bookshop-leadtime', { reorderPoint: 25 }],
    ['bookshop-cash', { cancel: 60 }],
    ['bookshop-turnover', { title: 'puzzle' }],
    ['laundromat-breakeven', { qty: 20 }],
    ['laundromat-loan', { plan: 'loan' }],
    ['laundromat-peak', { add: 2 }],
    ['laundromat-repair', { plan: 'replace' }],
    ['laundromat-price', { price: 4 }],
    ['laundromat-periods', { peakPrice: 6, quietPrice: 4 }],
  ];
  for (const [id, decisions] of cases) {
    const s = SCENARIOS_BY_ID[id];
    const res = evaluate(s, decisions, 1);
    assert.equal(res.score.stars, 3, `${id} expected 3 stars, got ${res.score.stars} (${res.score.detail})`);
  }
});
test('known naive answers do not reach 3 stars', () => {
  const cases = [
    ['truck-price', { price: 14 }],
    ['truck-prep', { prep: 120 }],
    ['truck-rain', { plan: 'close' }],
    ['bookshop-price', { price: 14 }],
    ['bookshop-order', { qty: 60 }],
    ['bookshop-mix', { a: 0, b: 15 }],
    ['bookshop-leadtime', { reorderPoint: 10 }],
    ['bookshop-cash', { cancel: 0 }],
    ['bookshop-turnover', { title: 'folio' }],
    ['laundromat-loan', { plan: 'wait4' }],
    ['laundromat-peak', { add: 0 }],
    ['laundromat-repair', { plan: 'repair' }],
    ['laundromat-price', { price: 7 }],
    ['laundromat-periods', { peakPrice: 5, quietPrice: 5 }],
  ];
  for (const [id, decisions] of cases) {
    const s = SCENARIOS_BY_ID[id];
    const res = evaluate(s, decisions, 1);
    assert.ok(res.score.stars < 3, `${id} naive should be < 3 stars, got ${res.score.stars}`);
  }
});

console.log('\n== Progression ==');
test('coins reward only new bests', () => {
  assert.equal(coinsForResult(0, 0), 0);
  assert.equal(coinsForResult(2, 0), 40);
  assert.equal(coinsForResult(3, 0), 55);
  assert.equal(coinsForResult(2, 2), 0);
  assert.equal(coinsForResult(1, 2), 0);
  assert.equal(coinsForResult(3, 2), 15);
});
test('scenarios unlock sequentially after >= 1 star', () => {
  const s2 = SCENARIOS_BY_ID['truck-prep'];
  let save = defaultSave();
  assert.equal(isUnlocked(save, s2), false);
  const r = recordResult(save, SCENARIOS_BY_ID['truck-price'], 0);
  save = r.save;
  assert.equal(isUnlocked(save, s2), false);
  const r2 = recordResult(save, SCENARIOS_BY_ID['truck-price'], 2);
  save = r2.save;
  assert.equal(isUnlocked(save, s2), true);
  assert.equal(r2.newBest, true);
  assert.ok(r2.coinsEarned > 0);
});
test('replaying a worse result never lowers stars or pays coins', () => {
  let save = defaultSave();
  save = recordResult(save, SCENARIOS_BY_ID['truck-price'], 3).save;
  const coins = save.coins;
  const r = recordResult(save, SCENARIOS_BY_ID['truck-price'], 1);
  assert.equal(r.save.progress['truck-price'].stars, 3);
  assert.equal(r.coinsEarned, 0);
  assert.equal(r.save.coins, coins);
});
test('upgrades cost coins and stop at max level', () => {
  let save = defaultSave();
  save.coins = 1000;
  for (let i = 0; i < 3; i++) {
    const r = buyUpgrade(save, 'truck');
    assert.equal(r.ok, true);
    save = r.save;
  }
  assert.equal(save.businesses.truck.level, 3);
  assert.equal(buyUpgrade(save, 'truck').ok, false);
  assert.ok(save.coins < 1000);
});
test('cannot buy upgrade without enough coins', () => {
  const save = defaultSave();
  assert.equal(buyUpgrade(save, 'truck').ok, false);
});
test('mastery EMA rises with good results and weak terms drive review', () => {
  let save = defaultSave();
  save = recordResult(save, SCENARIOS_BY_ID['truck-price'], 3).save;
  save = recordResult(save, SCENARIOS_BY_ID['truck-prep'], 1).save;
  assert.ok(save.mastery['demand'].score > save.mastery['waste'].score);
  const review = pickReviewScenario(save);
  assert.ok(review && review.scenario.id === 'truck-prep', 'weakest completed scenario should be picked');
  const weak = weakestTerms(save, 3);
  assert.equal(weak[0].id, 'waste');
  assert.equal(businessProgress(save, 'truck').completed, 2);
});
test('applyMastery starts at stars/3 and averages over time', () => {
  const m1 = applyMastery({}, ['demand'], 3);
  assert.equal(m1.demand.score, 1);
  const m2 = applyMastery(m1, ['demand'], 0);
  assert.ok(m2.demand.score < 0.6 && m2.demand.score > 0.5);
});

console.log('\n== Save / load ==');
test('save persists to storage and hydrates missing fields', () => {
  const store = new Map();
  const storage = {
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => store.set(k, String(v)),
    removeItem: (k) => store.delete(k),
  };
  assert.equal(loadSave(storage).coins, 0);
  const save = defaultSave();
  save.coins = 123;
  assert.equal(persistSave(save, storage), true);
  assert.ok(store.has(SAVE_KEY));
  const loaded = loadSave(storage);
  assert.equal(loaded.coins, 123);
  assert.deepEqual(loaded.businesses.truck, { level: 0 });
  // Corrupt data falls back to a default save
  storage.setItem(SAVE_KEY, '{not json');
  assert.equal(loadSave(storage).coins, 0);
  // Hydrate fills gaps
  const partial = hydrate({ coins: 5 });
  assert.equal(partial.coins, 5);
  assert.ok(partial.businesses.laundromat);
  assert.equal(partial.version, 1);
  clearSave(storage);
  assert.equal(store.has(SAVE_KEY), false);
});

console.log(`\n${passed} tests passed.`);
if (process.exitCode) console.error('Some tests FAILED.');
else console.log('All tests passed.');
