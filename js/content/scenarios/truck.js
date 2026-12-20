import { Ledger, money } from '../../core/ledger.js';
import { demandAtPrice, relativeStars } from '../../core/demand.js';
import { cents, clamp } from '../../util/rng.js';

const FIXED = 60; // daily permit + fuel
const VARC = 3; // ingredients per plate

function pctText(v, best) {
  return `${Math.round((v / best) * 100)}%`;
}

// ---------------------------------------------------------------------------
// T1 — Price Check
// ---------------------------------------------------------------------------
const truckPrice = {
  id: 'truck-price',
  business: 'truck',
  order: 1,
  title: 'Price Check',
  kicker: 'Day one at Cedar Plaza',
  concepts: ['demand', 'price-sensitivity', 'revenue', 'variable-cost', 'fixed-cost', 'profit'],
  blurb: 'Your first day open. One lever: the price. Find the price that earns the most profit.',
  brief: {
    story:
      'The truck is parked at Cedar Plaza. Other stalls charge around $8 a plate. The plaza usually brings about 100 hungry customers a day at that price, and demand reacts strongly to price here — high price sensitivity. Your truck can serve at most 120 plates a day.',
    facts: [
      { label: 'Variable cost', value: '$3 / plate', note: 'ingredients & gas per plate' },
      { label: 'Fixed cost', value: '$60 / day', note: 'permit + fuel, paid whatever happens' },
      { label: 'Base demand', value: '100 plates', note: 'per day at $8' },
      { label: 'Price sensitivity', value: 'High (1.6)', note: 'demand drops fast as price rises' },
      { label: 'Max capacity', value: '120 plates', note: 'per day' },
    ],
  },
  decisions: [
    {
      id: 'price',
      type: 'number',
      label: 'Price per plate',
      min: 4,
      max: 14,
      step: 0.5,
      default: 9,
      format: 'money',
      hint: 'Drag or tap − / + to set today\'s menu price.',
    },
  ],
  run(decisions) {
    const price = decisions.price;
    const raw = demandAtPrice({ base: 100, refPrice: 8, price, elasticity: 1.6 });
    const units = Math.min(120, Math.round(raw));
    const revenue = cents(price * units);
    const cogs = cents(-VARC * units);
    const ledger = new Ledger()
      .add({ day: 'Today', category: 'revenue', label: `${units} plates × ${money(price)}`, amount: revenue, concept: 'revenue' })
      .add({ day: 'Today', category: 'cogs', label: `Ingredients ${units} × ${money(VARC)}`, amount: cogs, concept: 'variable-cost' })
      .add({ day: 'Today', category: 'opex', label: 'Permit + fuel', amount: -FIXED, concept: 'fixed-cost' });
    const profit = ledger.totals().netProfit;

    // Show every price option as a bar so the shape of profit is visible after the fact.
    const items = [];
    for (let p = 4; p <= 14.0001; p += 0.5) {
      const u = Math.min(120, Math.round(demandAtPrice({ base: 100, refPrice: 8, price: p, elasticity: 1.6 })));
      const prof = cents(p * u - VARC * u - FIXED);
      items.push({ label: money(p), value: prof, display: money(prof), highlight: Math.abs(p - price) < 1e-9 });
    }

    return {
      metrics: [
        { label: 'Plates sold', value: `${units}`, sub: raw > 120 ? 'capped by truck capacity' : 'from the demand curve' },
        { label: 'Revenue', value: money(revenue) },
        { label: 'Profit', value: money(profit), tone: profit >= 0 ? 'good' : 'bad' },
      ],
      ledger: ledger.toJSON(),
      bars: { title: 'Profit at every possible price', items },
      raw: { price, units, revenue, cogs, profit },
    };
  },
  score(_d, outcome) {
    let best = -Infinity;
    let bestPrice = 8;
    for (let p = 4; p <= 14.0001; p += 0.5) {
      const u = Math.min(120, Math.round(demandAtPrice({ base: 100, refPrice: 8, price: p, elasticity: 1.6 })));
      const prof = cents(p * u - VARC * u - FIXED);
      if (prof > best) {
        best = prof;
        bestPrice = p;
      }
    }
    const stars = relativeStars(outcome.raw.profit, best, [0.995, 0.975, 0.93]);
    return {
      stars,
      detail: `Best possible profit: ${money(best)} at ${money(bestPrice)} per plate. You made ${money(outcome.raw.profit)}.`,
    };
  },
  explain(_d, outcome) {
    const { price, units, revenue, cogs, profit } = outcome.raw;
    return {
      verdict: `You charged ${money(price)} and sold ${units} plates. Profit: ${money(profit)}.`,
      points: [
        `Demand: at ${money(price)} the plaza wants about ${units} plates. Raise the price and demand falls faster than the extra dollars per plate can make up for.`,
        `Revenue was ${units} × ${money(price)} = ${money(revenue)}.`,
        `Costs: ingredients were ${units} × ${money(VARC)} = ${money(-cogs)} (a variable cost) plus ${money(FIXED)} fixed cost.`,
        `Profit = revenue − variable costs − fixed costs = ${money(revenue)} − ${money(-cogs)} − ${money(FIXED)} = ${money(profit)}.`,
      ],
      takeaway:
        'Profit peaks near $8: strong enough contribution margin per plate, low enough to keep demand high. Price sensitivity tells you how fast customers walk away when you charge more.',
    };
  },
};

// ---------------------------------------------------------------------------
// T2 — Prep or Waste
// ---------------------------------------------------------------------------
const festivalDemand = 84;

const truckPrep = {
  id: 'truck-prep',
  business: 'truck',
  order: 2,
  title: 'Prep or Waste',
  kicker: 'Festival day',
  concepts: ['variable-cost', 'demand', 'waste', 'stockout'],
  blurb: 'Prep the right number of portions. Every extra portion spoils; every missing portion is a lost sale.',
  brief: {
    story:
      'A street festival is expected to bring about 84 customers to your truck today. The price is fixed at $8. Before you open you must decide how many portions to prep — each one costs $3 in ingredients, and any portion you do not sell spoils.',
    facts: [
      { label: 'Price', value: '$8 / plate', note: 'fixed today' },
      { label: 'Prep cost', value: '$3 / portion', note: 'wasted if unsold' },
      { label: 'Fixed cost', value: '$60 / day', note: 'permit + fuel' },
      { label: 'Forecast demand', value: '84 plates', note: 'likely 80–90' },
    ],
  },
  decisions: [
    {
      id: 'prep',
      type: 'number',
      label: 'Portions to prep',
      min: 40,
      max: 120,
      step: 5,
      default: 60,
      format: 'int',
      suffix: 'portions',
      hint: 'Demand is around 84 — what will you prep?',
    },
  ],
  run(decisions) {
    const prep = decisions.prep;
    const demand = festivalDemand;
    const sold = Math.min(prep, demand);
    const wasted = prep - sold;
    const missed = demand - sold;
    const revenue = cents(8 * sold);
    const cogs = cents(-VARC * prep);
    const ledger = new Ledger()
      .add({ day: 'Today', category: 'revenue', label: `${sold} plates × $8`, amount: revenue, concept: 'revenue' })
      .add({ day: 'Today', category: 'cogs', label: `Ingredients for ${prep} portions × $3`, amount: cogs, concept: 'variable-cost' })
      .add({ day: 'Today', category: 'opex', label: 'Permit + fuel', amount: -FIXED, concept: 'fixed-cost' });
    const profit = ledger.totals().netProfit;

    const barItems = [
      { label: 'Sold', value: sold, display: `${sold} plates`, highlight: true },
    ];
    if (wasted > 0) barItems.push({ label: 'Wasted', value: wasted, display: `${wasted} portions (${money(wasted * VARC)})` });
    if (missed > 0) barItems.push({ label: 'Missed sales', value: missed, display: `${missed} plates` });

    return {
      metrics: [
        { label: 'Plates sold', value: `${sold}`, sub: missed > 0 ? `${missed} customers left hungry` : 'all demand met' },
        { label: 'Wasted', value: `${wasted}`, sub: wasted > 0 ? `burnt ${money(wasted * VARC)}` : 'nothing spoiled', tone: wasted > 6 ? 'bad' : 'neutral' },
        { label: 'Profit', value: money(profit), tone: profit >= 0 ? 'good' : 'bad' },
      ],
      ledger: ledger.toJSON(),
      bars: { title: 'Where your portions went', items: barItems },
      raw: { prep, demand, sold, wasted, missed, revenue, cogs, profit },
    };
  },
  score(_d, outcome) {
    let best = -Infinity;
    for (let q = 40; q <= 120; q += 5) {
      const p = 8 * Math.min(q, festivalDemand) - VARC * q - FIXED;
      if (p > best) best = p;
    }
    const stars = relativeStars(outcome.raw.profit, best, [0.995, 0.95, 0.86]);
    return {
      stars,
      detail: `Best possible profit: ${money(best)} — prepping 85 portions (just enough to cover the 84 forecast, with almost no waste).`,
    };
  },
  explain(_d, outcome) {
    const { prep, demand, sold, wasted, missed, revenue, cogs, profit } = outcome.raw;
    const pts = [];
    if (wasted > 0) {
      pts.push(
        `Waste: you prepped ${prep} but sold ${sold}. The ${wasted} unsold portion${wasted === 1 ? '' : 's'} cost ${money(wasted * VARC)} in ingredients — a variable cost you paid for nothing.`
      );
    } else {
      pts.push(`Nothing spoiled: every one of your ${prep} portions sold.`);
    }
    if (missed > 0) {
      pts.push(
        `Stockout: ${missed} customers wanted a plate you did not have. You missed the sales, though you also avoided their ingredient cost.`
      );
    } else {
      pts.push(`You covered all ${demand} customers — no stockout and no missed sales.`);
    }
    pts.push(`Revenue ${money(revenue)} − ingredients for everything you prepped ${money(-cogs)} − fixed cost ${money(FIXED)} = profit ${money(profit)}.`);
    return {
      verdict: `You prepped ${prep} portions, sold ${sold}, wasted ${wasted}. Profit: ${money(profit)}.`,
      points: pts,
      takeaway:
        'Prep for what you expect to sell, not the most you could sell. Leftovers burn the variable cost; running short costs you sales. The sweet spot is just above expected demand.',
    };
  },
};

// ---------------------------------------------------------------------------
// T3 — Break-Even Point
// ---------------------------------------------------------------------------
const stadiumFixed = 90;

const truckBreakeven = {
  id: 'truck-breakeven',
  business: 'truck',
  order: 3,
  title: 'Break-Even Point',
  kicker: 'Outside the stadium',
  concepts: ['break-even', 'fixed-cost', 'variable-cost', 'contribution-margin'],
  blurb: 'Before you can make a profit you have to cover your costs. How many plates is that?',
  brief: {
    story:
      'You won a permit right outside the stadium: $90 a day for the spot and fuel (fixed cost). Each plate still costs $3 in ingredients and sells for $8. The question every business owner must answer: how many plates must I sell before I stop losing money?',
    facts: [
      { label: 'Price', value: '$8 / plate' },
      { label: 'Variable cost', value: '$3 / plate', note: 'ingredients' },
      { label: 'Fixed cost', value: '$90 / day', note: 'permit + fuel' },
    ],
  },
  decisions: [
    {
      id: 'qty',
      type: 'number',
      label: 'Plates sold per day to break even',
      min: 0,
      max: 60,
      step: 1,
      default: 25,
      format: 'int',
      suffix: 'plates',
      hint: 'At this quantity, profit is exactly $0.',
    },
  ],
  run(decisions) {
    const qty = decisions.qty;
    const revenue = cents(8 * qty);
    const cogs = cents(-VARC * qty);
    const ledger = new Ledger()
      .add({ day: 'Today', category: 'revenue', label: `${qty} plates × $8`, amount: revenue, concept: 'revenue' })
      .add({ day: 'Today', category: 'cogs', label: `Ingredients ${qty} × $3`, amount: cogs, concept: 'variable-cost' })
      .add({ day: 'Today', category: 'opex', label: 'Permit + fuel', amount: -stadiumFixed, concept: 'fixed-cost' });
    const profit = ledger.totals().netProfit;
    return {
      metrics: [
        { label: 'Contribution per plate', value: money(5), sub: '$8 price − $3 variable cost' },
        { label: 'Your answer', value: `${qty} plates`, sub: 'to cover all costs' },
        { label: 'Profit at that quantity', value: money(profit), tone: profit >= 0 ? 'good' : 'bad' },
      ],
      ledger: ledger.toJSON(),
      raw: { qty, revenue, cogs, profit },
    };
  },
  score(_d, outcome) {
    const truth = stadiumFixed / (8 - VARC); // 18
    const diff = Math.abs(outcome.raw.qty - truth);
    const stars = diff === 0 ? 3 : diff <= 1 ? 2 : diff <= 3 ? 1 : 0;
    return {
      stars,
      detail: `Break-even point: $90 fixed cost ÷ $5 contribution margin per plate = ${truth} plates.`,
    };
  },
  explain(_d, outcome) {
    const { qty, profit } = outcome.raw;
    return {
      verdict: `At ${qty} plates a day, profit is ${money(profit)}.`,
      points: [
        `Each plate brings in $8 and costs $3 to make, so it contributes $5 ($8 − $3) toward paying the fixed costs. That $5 is the contribution margin.`,
        `The fixed cost is $90 a day. $90 ÷ $5 per plate = 18 plates.`,
        `Sell fewer than 18 and profit is negative — you are still paying for the permit. Sell 18 and profit is $0: that is the break-even point. Every plate after 18 adds $5 of profit.`,
      ],
      takeaway:
        'Break-even point = fixed costs ÷ contribution margin per unit. Below it you lose money; above it every extra sale adds profit.',
    };
  },
};

// ---------------------------------------------------------------------------
// T4 — Rain Plan (sunk cost + contribution)
// ---------------------------------------------------------------------------
const rainPrice = 8;
const rainDemand = 25;

const truckRain = {
  id: 'truck-rain',
  business: 'truck',
  order: 4,
  title: 'Rain Plan',
  kicker: 'A grey, rainy morning',
  rain: true,
  concepts: ['sunk-cost', 'contribution-margin', 'fixed-cost', 'demand'],
  blurb: 'The permit is already paid. Rain is keeping customers away. Open anyway or close the shutters?',
  brief: {
    story:
      'Yesterday you pre-paid $150 for today\'s event permit — non-refundable. Now it is pouring. The forecast says only about 25 customers will come by today. A plate still sells for $8 and costs $3 in ingredients. Opening means buying ingredients; closing means selling nothing.',
    facts: [
      { label: 'Permit (paid yesterday)', value: '$150', note: 'non-refundable — already gone' },
      { label: 'Rain forecast demand', value: '25 plates', note: 'at $8 each' },
      { label: 'Variable cost', value: '$3 / plate', note: 'only if you open' },
      { label: 'Contribution margin', value: '$5 / plate', note: '$8 price − $3 variable cost' },
    ],
  },
  decisions: [
    {
      id: 'plan',
      type: 'choice',
      label: 'What do you do today?',
      options: [
        { value: 'open', label: 'Open as usual', desc: 'Buy ingredients for about 25 plates and sell in the rain.' },
        { value: 'close', label: 'Close for the day', desc: 'Stay home. Buy no ingredients, sell nothing.' },
      ],
    },
  ],
  run(decisions) {
    const open = decisions.plan === 'open';
    const ledger = new Ledger().add({
      day: 'Yesterday',
      category: 'opex',
      label: 'Permit pre-paid (sunk cost)',
      amount: -150,
      concept: 'sunk-cost',
    });
    if (open) {
      ledger
        .add({ day: 'Today', category: 'revenue', label: `${rainDemand} plates × $8`, amount: rainPrice * rainDemand, concept: 'revenue' })
        .add({ day: 'Today', category: 'cogs', label: `Ingredients ${rainDemand} × $3`, amount: -VARC * rainDemand, concept: 'variable-cost' });
    }
    const totals = ledger.totals();
    const todayCash = open ? rainPrice * rainDemand - VARC * rainDemand : 0;
    return {
      metrics: [
        { label: 'Cash from today', value: money(todayCash), sub: open ? '25 × $5 contribution margin' : 'no sales, no ingredient cost', tone: todayCash >= 0 ? 'good' : 'bad' },
        { label: 'Total result', value: money(totals.netProfit), sub: 'including the $150 paid yesterday', tone: totals.netProfit >= -150 ? 'good' : 'bad' },
        { label: 'Decision', value: open ? 'Open' : 'Close' },
      ],
      ledger: ledger.toJSON(),
      bars: {
        title: 'Total result including yesterday\'s permit',
        items: [
          { label: 'Open', value: open ? totals.netProfit : -25, display: money(-25), highlight: open },
          { label: 'Close', value: open ? -150 : totals.netProfit, display: money(-150), highlight: !open },
        ],
      },
      raw: { open, todayCash, total: totals.netProfit },
    };
  },
  score(_d, outcome) {
    const stars = outcome.raw.open ? 3 : 0;
    return {
      stars,
      detail: outcome.raw.open
        ? 'Correct: opening brings in +$125 and shrinks the loss from −$150 to −$25.'
        : 'Closing turns a −$25 day into a −$150 day. The permit money is already gone either way.',
    };
  },
  explain(_d, outcome) {
    const { open } = outcome.raw;
    return {
      verdict: open ? 'You opened and recovered $125 of the day.' : 'You closed and carried the full $150 loss.',
      points: [
        'The $150 permit is a sunk cost: it was paid yesterday and no decision today can bring it back. Ignore it and compare only what changes from here.',
        'If you open: revenue is 25 × $8 = $200 and ingredients cost 25 × $3 = $75, so today adds +$125. Each plate contributes $5 of contribution margin toward the permit.',
        'If you close: today adds $0. Either way the $150 is spent — opening ends the day at −$25 instead of −$150.',
      ],
      takeaway:
        'Ignore sunk costs. A decision should compare the future costs and benefits of each option, not money that is already lost.',
    };
  },
};

// ---------------------------------------------------------------------------
// T5 — Menu Margin
// ---------------------------------------------------------------------------
const menuItems = [
  { id: 'tacos', name: 'Tacos al pastor', price: 9, cost: 6, units: 80, note: 'The crowd favorite.' },
  { id: 'bowls', name: 'Rice bowls', price: 10, cost: 5, units: 50, note: 'A new idea from your notebook.' },
  { id: 'fries', name: 'Loaded fries', price: 12, cost: 9, units: 70, note: 'Big plate, big price.' },
];
const MENU_FIXED = 60;

const truckMix = {
  id: 'truck-mix',
  business: 'truck',
  order: 5,
  title: 'Menu Margin',
  kicker: 'One featured item',
  concepts: ['contribution-margin', 'demand', 'profit', 'gross-margin'],
  blurb: 'Your truck can promote just one new item. Which one actually makes the most money?',
  brief: {
    story:
      'You have room to feature one new item on the menu. Each item has its own price, ingredient cost and expected daily sales. Fixed costs stay at $60 a day no matter which you pick. Margin per plate is only half the story — how many plates will you sell?',
    facts: [
      { label: 'Fixed cost', value: '$60 / day', note: 'same for every option' },
      { label: 'Expected demand', value: 'per day', note: 'from your recipe notes' },
    ],
    table: {
      title: 'Candidate menu items',
      columns: ['Item', 'Price', 'Cost / plate', 'Expected plates / day'],
      rows: menuItems.map((m) => [m.name, money(m.price), money(m.cost), String(m.units)]),
    },
  },
  decisions: [
    {
      id: 'item',
      type: 'choice',
      label: 'Which item do you feature?',
      options: menuItems.map((m) => ({
        value: m.id,
        label: `${m.name}`,
        desc: `${money(m.price)} price · ${money(m.cost)} cost · ~${m.units} plates/day. ${m.note}`,
      })),
    },
  ],
  run(decisions) {
    const item = menuItems.find((m) => m.id === decisions.item);
    const revenue = cents(item.price * item.units);
    const cogs = cents(-item.cost * item.units);
    const ledger = new Ledger()
      .add({ day: 'Today', category: 'revenue', label: `${item.units} × ${item.name} @ ${money(item.price)}`, amount: revenue, concept: 'revenue' })
      .add({ day: 'Today', category: 'cogs', label: `Ingredients ${item.units} × ${money(item.cost)}`, amount: cogs, concept: 'variable-cost' })
      .add({ day: 'Today', category: 'opex', label: 'Permit + fuel', amount: -MENU_FIXED, concept: 'fixed-cost' });
    const profit = ledger.totals().netProfit;
    const barItems = menuItems.map((m) => {
      const p = cents((m.price - m.cost) * m.units - MENU_FIXED);
      return { label: m.name, value: p, display: money(p), highlight: m.id === item.id };
    });
    return {
      metrics: [
        { label: 'Contribution / plate', value: money(item.price - item.cost), sub: `${money(item.price)} − ${money(item.cost)}` },
        { label: 'Total contribution', value: money((item.price - item.cost) * item.units), sub: `${item.units} plates × ${money(item.price - item.cost)}` },
        { label: 'Daily profit', value: money(profit), tone: profit >= 0 ? 'good' : 'bad' },
      ],
      ledger: ledger.toJSON(),
      bars: { title: 'Daily profit for each possible featured item', items: barItems },
      raw: { item, revenue, cogs, profit },
    };
  },
  score(_d, outcome) {
    const profits = menuItems.map((m) => cents((m.price - m.cost) * m.units - MENU_FIXED));
    const best = Math.max(...profits);
    const stars = relativeStars(outcome.raw.profit, best, [0.99, 0.94, 0.86]);
    return {
      stars,
      detail: `Best daily profit: ${money(best)} (rice bowls: $5 × 50 plates − $60). You made ${money(outcome.raw.profit)}.`,
    };
  },
  explain(_d, outcome) {
    const { item } = outcome.raw;
    const lines = menuItems.map((m) => {
      const margin = m.price - m.cost;
      const profit = margin * m.units - MENU_FIXED;
      return `${m.name}: ${money(m.price)} − ${money(m.cost)} = ${money(margin)} contribution margin × ${m.units} plates = ${money(margin * m.units)} − ${money(MENU_FIXED)} fixed = ${money(profit)} profit.`;
    });
    return {
      verdict: `You featured ${item.name}. Daily profit: ${money(outcome.raw.profit)}.`,
      points: [
        ...lines,
        'Tacos sell the most plates but leave only $3 per plate. Loaded fries have the highest price but also the highest ingredient cost. Rice bowls make $5 per plate across 50 plates — the most total contribution.',
      ],
      takeaway:
        'Contribution margin per plate × plates sold is what pays the fixed costs. A lower-margin item can win on volume, and a high-priced item can lose on cost.',
    };
  },
};

// ---------------------------------------------------------------------------
// T6 — The Bulk Deal
// ---------------------------------------------------------------------------
const bulkDemand = 80;
const supplierA = { id: 'A', name: 'Corner Cash & Carry', unit: 3.2, minQty: 0 };
const supplierB = { id: 'B', name: 'Bulk Bros Wholesale', unit: 2.6, minQty: 100 };

const truckBulk = {
  id: 'truck-bulk',
  business: 'truck',
  order: 6,
  title: 'The Bulk Deal',
  kicker: 'Two suppliers, one order',
  concepts: ['variable-cost', 'unit-cost', 'demand', 'profit'],
  blurb: 'A lower unit price sounds better. Add up the total before you sign.',
  brief: {
    story:
      'Tomorrow you expect to sell about 80 plates (forecast range 70–90). You need ingredients for the day. Two suppliers are offering a deal — but one of them only sells if you take a minimum quantity.',
    facts: [
      { label: 'Expected demand', value: '80 plates', note: 'forecast 70–90' },
      { label: 'Price per plate', value: '$8' },
      { label: 'Fixed cost', value: '$60 / day' },
    ],
    table: {
      title: 'Supplier offers',
      columns: ['Supplier', 'Unit cost', 'Minimum order', 'You pay for'],
      rows: [
        [supplierA.name, '$3.20 / plate', 'none', 'only the plates you order'],
        [supplierB.name, '$2.60 / plate', '100 plates', 'at least 100 plates'],
      ],
    },
  },
  decisions: [
    {
      id: 'supplier',
      type: 'choice',
      label: 'Which supplier do you order from?',
      options: [
        { value: 'A', label: supplierA.name, desc: '$3.20 per plate, no minimum — order exactly what you expect to use.' },
        { value: 'B', label: supplierB.name, desc: '$2.60 per plate, but the minimum order is 100 plates.' },
      ],
    },
  ],
  run(decisions) {
    const supplier = decisions.supplier === 'A' ? supplierA : supplierB;
    const paidQty = Math.max(bulkDemand, supplier.minQty);
    const cost = cents(supplier.unit * paidQty);
    const revenue = cents(8 * bulkDemand);
    const ledger = new Ledger()
      .add({ day: 'Today', category: 'revenue', label: `${bulkDemand} plates × $8`, amount: revenue, concept: 'revenue' })
      .add({ day: 'Today', category: 'cogs', label: `${supplier.name}: ${paidQty} plates × ${money(supplier.unit)}`, amount: -cost, concept: 'variable-cost' })
      .add({ day: 'Today', category: 'opex', label: 'Permit + fuel', amount: -FIXED, concept: 'fixed-cost' });
    const profit = ledger.totals().netProfit;
    const costA = cents(supplierA.unit * bulkDemand);
    const costB = cents(supplierB.unit * Math.max(bulkDemand, supplierB.minQty));
    return {
      metrics: [
        { label: 'What you pay', value: money(cost), sub: `${paidQty} plates paid for × ${money(supplier.unit)}` },
        { label: 'Cost at Supplier A', value: money(costA), sub: '80 × $3.20' },
        { label: 'Cost at Supplier B', value: money(costB), sub: '100 minimum × $2.60' },
        { label: 'Profit', value: money(profit), tone: profit >= 0 ? 'good' : 'bad' },
      ],
      ledger: ledger.toJSON(),
      bars: {
        title: 'Total ingredient cost for 80 plates',
        items: [
          { label: 'Supplier A', value: costA, display: money(costA), highlight: decisions.supplier === 'A' },
          { label: 'Supplier B', value: costB, display: money(costB), highlight: decisions.supplier === 'B' },
        ],
      },
      raw: { supplier, paidQty, cost, profit },
    };
  },
  score(_d, outcome) {
    const profitA = cents(640 - 3.2 * bulkDemand - FIXED);
    const profitB = cents(640 - 2.6 * 100 - FIXED);
    const best = Math.max(profitA, profitB);
    const stars = relativeStars(outcome.raw.profit, best, [0.995, 0.99, 0.95]);
    return {
      stars,
      detail: `Supplier A costs ${money(3.2 * bulkDemand)} (80 × $3.20) and Supplier B costs ${money(2.6 * 100)} (100 × $2.60). Profit: A ${money(profitA)}, B ${money(profitB)}.`,
    };
  },
  explain(_d, outcome) {
    const { supplier } = outcome.raw;
    return {
      verdict:
        supplier.id === 'A'
          ? 'You ordered from the Corner Cash & Carry — higher unit cost, lower total cost.'
          : 'You took the bulk deal — lower unit cost, higher total cost.',
      points: [
        'Supplier A: 80 plates × $3.20 = $256 total.',
        'Supplier B: the minimum is 100 plates, so you pay 100 × $2.60 = $260 — even though you only use 80.',
        'The unit cost at Supplier B is lower ($2.60 vs $3.20), but the minimum order pushes total variable cost above Supplier A. Bulk pricing only pays when you will actually use the minimum quantity.',
        'Profit with A: $640 − $256 − $60 = $324. Profit with B: $640 − $260 − $60 = $320.',
      ],
      takeaway:
        'Compare total cost, not just unit cost. Multiply the unit price by the quantity you are forced to pay for.',
    };
  },
};

export const TRUCK_SCENARIOS = [truckPrice, truckPrep, truckBreakeven, truckRain, truckMix, truckBulk];
