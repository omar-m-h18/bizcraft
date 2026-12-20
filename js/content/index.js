import { BUSINESS_LIST, BUSINESSES } from './businesses.js';
import { TRUCK_SCENARIOS } from './scenarios/truck.js';
import { BOOKSHOP_SCENARIOS } from './scenarios/bookshop.js';
import { LAUNDROMAT_SCENARIOS } from './scenarios/laundromat.js';

export { BUSINESS_LIST, BUSINESSES };

export const SCENARIOS = [...TRUCK_SCENARIOS, ...BOOKSHOP_SCENARIOS, ...LAUNDROMAT_SCENARIOS];

export const SCENARIOS_BY_ID = Object.fromEntries(SCENARIOS.map((s) => [s.id, s]));

export function scenariosFor(businessId) {
  return SCENARIOS.filter((s) => s.business === businessId).sort((a, b) => a.order - b.order);
}

/** The scenario that must be passed to unlock `scenario` (or null for the first). */
export function previousScenario(scenario) {
  if (scenario.order <= 1) return null;
  return scenariosFor(scenario.business).find((s) => s.order === scenario.order - 1) ?? null;
}
