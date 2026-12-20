import { cents } from '../util/rng.js';

// Categories are signed from the owner's cash point of view:
//   revenue  +   money from sales
//   cogs     -   cost of the goods actually sold
//   opex     -   operating costs (rent, permit, wages, waste, fees)
//   interest -   cost of borrowing
//   capex    -   buying long-lasting assets (machines, equipment)
export const CATEGORIES = ['revenue', 'cogs', 'opex', 'interest', 'capex'];

export class Ledger {
  constructor() {
    this.entries = [];
  }

  add({ day = null, category, label, amount, concept = null }) {
    if (!CATEGORIES.includes(category)) throw new Error(`Unknown ledger category: ${category}`);
    this.entries.push({ day, category, label, amount: cents(amount), concept });
    return this;
  }

  totals() {
    const sum = (cat) => cents(this.entries.filter((e) => e.category === cat).reduce((a, e) => a + e.amount, 0));
    const revenue = sum('revenue');
    const cogs = sum('cogs');
    const opex = sum('opex');
    const interest = sum('interest');
    const capex = sum('capex');
    const grossProfit = cents(revenue + cogs);
    const operatingProfit = cents(grossProfit + opex);
    const netProfit = cents(operatingProfit + interest);
    const cashFlow = cents(netProfit + capex);
    return { revenue, cogs, opex, interest, capex, grossProfit, operatingProfit, netProfit, cashFlow };
  }

  byDay() {
    const days = new Map();
    for (const e of this.entries) {
      const key = e.day == null ? 'total' : e.day;
      if (!days.has(key)) days.set(key, []);
      days.get(key).push(e);
    }
    return days;
  }

  toJSON() {
    return { entries: this.entries, totals: this.totals() };
  }
}

/** "$1,234" or "$12.50" (keeps cents only when needed). */
export function money(n) {
  const rounded = cents(n);
  const neg = rounded < 0;
  const abs = Math.abs(rounded);
  const isInt = Math.abs(abs - Math.round(abs)) < 1e-9;
  const str = isInt ? String(Math.round(abs)) : abs.toFixed(2);
  const [intPart, frac] = str.split('.');
  const grouped = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return `${neg ? '-' : ''}$${grouped}${frac ? '.' + frac : ''}`;
}

/** Compact money for tight spaces: $1.2k above 10000. */
export function moneyShort(n) {
  const abs = Math.abs(n);
  if (abs >= 10000) return `${n < 0 ? '-' : ''}$${(abs / 1000).toFixed(1)}k`;
  return money(n);
}
