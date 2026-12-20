import { Ledger, money } from '../../core/ledger.js';
import { relativeStars } from '../../core/demand.js';
import { cents } from '../../util/rng.js';

const VARC = 1.5; // water, power, detergent per load

// ---------------------------------------------------------------------------
// L1 — Machine Math (break-even)
// ---------------------------------------------------------------------------
const LAUNDRY_PRICE = 6;
const LAUNDRY_FIXED = 90;

const laundryBreakeven = {
  id: 'laundromat-breakeven',
  business: 'laundromat',
  order: 1,
  title: 'Machine Math',
  kicker: 'One washer, one week',
  concepts: ['break-even', 'fixed-cost', 'variable-cost', 'contribution-margin'],
  blurb: 'A washer only makes money once it covers its keep. How many loads is that?',
  brief: {
    story:
      'One washer has to pay its way for the week. You charge $6 per load. Water, power and detergent cost $1.50 per load. Rent share, insurance and the maintenance plan add up to $90 a week, whatever happens. How many loads a week must you sell to break even?',
    facts: [
      { label: 'Price per load', value: '$6.00' },
      { label: 'Variable cost', value: '$1.50 / load', note: 'water, power, detergent' },
      { label: 'Fixed cost', value: '$90 / week', note: 'rent share, insurance, maintenance plan' },
    ],
  },
  decisions: [
    {
      id: 'qty',
      type: 'number',
      label: 'Loads per week to break even',
      min: 0,
      max: 60,
      step: 1,
      default: 30,
      format: 'int',
      suffix: 'loads',
      hint: 'At this many loads, profit is exactly $0.',
    },
  ],
  run(decisions) {
    const qty = decisions.qty;
    const revenue = cents(LAUNDRY_PRICE * qty);
    const varc = cents(-VARC * qty);
    const ledger = new Ledger()
      .add({ day: 'This week', category: 'revenue', label: `${qty} loads × $6.00`, amount: revenue, concept: 'revenue' })
      .add({ day: 'This week', category: 'cogs', label: `Water, power, detergent: ${qty} × $1.50`, amount: varc, concept: 'variable-cost' })
      .add({ day: 'This week', category: 'opex', label: 'Rent share, insurance, maintenance plan', amount: -LAUNDRY_FIXED, concept: 'fixed-cost' });
    const profit = ledger.totals().netProfit;
    return {
      metrics: [
        { label: 'Contribution per load', value: money(LAUNDRY_PRICE - VARC), sub: '$6.00 − $1.50' },
        { label: 'Your answer', value: `${qty} loads` },
        { label: 'Weekly profit at that level', value: money(profit), tone: profit >= 0 ? 'good' : 'bad' },
      ],
      ledger: ledger.toJSON(),
      raw: { qty, revenue, varc, profit },
    };
  },
  score(_d, outcome) {
    const truth = LAUNDRY_FIXED / (LAUNDRY_PRICE - VARC); // 20
    const diff = Math.abs(outcome.raw.qty - truth);
    const stars = diff === 0 ? 3 : diff <= 1 ? 2 : diff <= 3 ? 1 : 0;
    return {
      stars,
      detail: `Break-even point: $90 fixed cost ÷ $4.50 contribution margin per load = ${truth} loads a week.`,
    };
  },
  explain(_d, outcome) {
    const { qty, profit } = outcome.raw;
    return {
      verdict: `At ${qty} loads a week, weekly profit is ${money(profit)}.`,
      points: [
        'Each load earns $6.00 and costs $1.50 to run, so it contributes $4.50 toward the week\'s fixed cost. That $4.50 is the contribution margin.',
        '$90 fixed cost ÷ $4.50 per load = 20 loads. That is the break-even point.',
        `Sell fewer than 20 loads and you lose money on the week; at 20 profit is $0; every load after 20 adds $4.50 of profit.`,
      ],
      takeaway:
        'Break-even point = fixed costs ÷ contribution margin per unit. Know the number of loads (or plates, or copies) where the business stops losing money.',
    };
  },
};

// ---------------------------------------------------------------------------
// L2 — Loan or Wait
// ---------------------------------------------------------------------------
const MACHINE_COST = 600;
const MACHINE_GAIN_WEEK = 40;
const LOAN_INTEREST = 60; // 10% simple interest on $600
const HORIZON_WEEKS = 12;

const loanOptions = [
  { value: 'loan', label: 'Take the loan now', desc: 'Borrow $600 at 10% simple interest ($60 total). The second machine earns from week 1.' },
  { value: 'wait2', label: 'Wait 2 weeks, pay cash', desc: 'Save $150 a week until you have $600. No interest.' },
  { value: 'wait4', label: 'Wait 4 weeks, pay cash', desc: 'Wait for a bigger cash cushion. No interest.' },
];

function loanOutcome(value) {
  const waitWeeks = value === 'loan' ? 0 : value === 'wait2' ? 2 : 4;
  const earningWeeks = HORIZON_WEEKS - waitWeeks;
  const extraProfit = earningWeeks * MACHINE_GAIN_WEEK;
  const interest = value === 'loan' ? LOAN_INTEREST : 0;
  const net = extraProfit - interest;
  return { value, waitWeeks, earningWeeks, extraProfit, interest, net };
}

const laundryLoan = {
  id: 'laundromat-loan',
  business: 'laundromat',
  order: 2,
  title: 'Loan or Wait',
  kicker: 'The second washer',
  concepts: ['loan-principal', 'interest', 'opportunity-cost', 'profit'],
  blurb: 'Borrowing costs interest. Waiting costs profit you never earn. Compare the two.',
  brief: {
    story:
      'A second washer costs $600 and would add $40 of profit every week. You have $300 cash now and save $150 a week from the business. The bank offers a 1-year loan at 10% simple interest: $600 loan principal plus $60 interest. Or you can wait and pay cash. You are comparing the next 12 weeks.',
    facts: [
      { label: 'Machine price', value: '$600' },
      { label: 'Extra profit', value: '$40 / week', note: 'from the second washer' },
      { label: 'Cash now', value: '$300', note: 'you save $150 more each week' },
      { label: 'Loan interest', value: '$60 total', note: '10% simple interest on the $600 principal' },
      { label: 'Horizon', value: '12 weeks' },
    ],
  },
  decisions: [
    {
      id: 'plan',
      type: 'choice',
      label: 'How do you get the second washer?',
      options: loanOptions,
    },
  ],
  run(decisions) {
    const chosen = loanOutcome(decisions.plan);
    const ledger = new Ledger().add({
      day: 'Next 12 weeks',
      category: 'revenue',
      label: `Extra machine profit: ${chosen.earningWeeks} weeks × $40`,
      amount: chosen.extraProfit,
      concept: 'revenue',
    });
    if (chosen.interest > 0) {
      ledger.add({
        day: 'Next 12 weeks',
        category: 'interest',
        label: 'Loan interest: 10% × $600 principal',
        amount: -chosen.interest,
        concept: 'interest',
      });
    }
    const items = [
      { label: 'Loan now', value: loanOutcome('loan').net, display: money(loanOutcome('loan').net), highlight: decisions.plan === 'loan' },
      { label: 'Wait 2 weeks', value: loanOutcome('wait2').net, display: money(loanOutcome('wait2').net), highlight: decisions.plan === 'wait2' },
      { label: 'Wait 4 weeks', value: loanOutcome('wait4').net, display: money(loanOutcome('wait4').net), highlight: decisions.plan === 'wait4' },
    ];
    return {
      metrics: [
        { label: 'Weeks earning', value: `${chosen.earningWeeks} of ${HORIZON_WEEKS}` },
        { label: 'Extra profit', value: money(chosen.extraProfit) },
        { label: 'Interest paid', value: money(chosen.interest), tone: chosen.interest > 0 ? 'bad' : 'good' },
        { label: 'Net gain over 12 weeks', value: money(chosen.net), tone: 'good' },
      ],
      ledger: ledger.toJSON(),
      bars: { title: 'Net gain over 12 weeks under each plan', items },
      raw: { chosen, all: { loan: loanOutcome('loan'), wait2: loanOutcome('wait2'), wait4: loanOutcome('wait4') } },
    };
  },
  score(_d, outcome) {
    const best = loanOutcome('loan').net; // 420
    const stars = relativeStars(outcome.raw.chosen.net, best, [0.995, 0.9, 0.8]);
    return {
      stars,
      detail: 'Loan now: 12 × $40 − $60 interest = $420. Wait 2 weeks: 10 × $40 = $400. Wait 4 weeks: 8 × $40 = $320.',
    };
  },
  explain(_d, outcome) {
    const { chosen } = outcome.raw;
    return {
      verdict: `You chose "${loanOptions.find((o) => o.value === chosen.value).label}". Net gain over 12 weeks: ${money(chosen.net)}.`,
      points: [
        'Take the loan now: the machine earns for all 12 weeks → 12 × $40 = $480 extra profit, minus $60 interest = $420 net.',
        'Wait 2 weeks: you reach $600 ($300 + 2 × $150) and avoid interest, but the machine earns for only 10 weeks → $400. The 2 weeks of missed profit ($80) are the opportunity cost of waiting — bigger than the $60 interest.',
        'Wait 4 weeks: only 8 weeks of earnings → $320. Waiting longer only makes the gap wider.',
      ],
      takeaway:
        'Interest is the visible cost of a loan. Waiting has a hidden cost too — the profit you give up (opportunity cost). Compare them before deciding.',
    };
  },
};

// ---------------------------------------------------------------------------
// L3 — Peak Hour Queue
// ---------------------------------------------------------------------------
const PEAK_HOURS = 4;
const PEAK_DEMAND_PER_HOUR = 6; // loads per hour wanting a machine
const DAYS_PER_MONTH = 30;
const CURRENT_MACHINES = 4;
const MACHINE_PAYMENT = 130; // per month
const MARGIN_PER_LOAD = 4.5; // $6 price − $1.50 variable cost

function peakOption(add) {
  const capacity = CURRENT_MACHINES + add;
  const servedPerDay = Math.min(capacity, PEAK_DEMAND_PER_HOUR) * PEAK_HOURS;
  const lostPerDay = Math.max(0, PEAK_DEMAND_PER_HOUR - capacity) * PEAK_HOURS;
  const served = servedPerDay * DAYS_PER_MONTH;
  const lost = lostPerDay * DAYS_PER_MONTH;
  const contribution = cents(served * MARGIN_PER_LOAD);
  const payments = cents(add * MACHINE_PAYMENT);
  return { add, capacity, served, lost, contribution, payments };
}

function peakNetGain(add) {
  const base = peakOption(0);
  const o = peakOption(add);
  return { ...o, netGain: cents((o.served - base.served) * MARGIN_PER_LOAD - o.payments) };
}

const laundryPeak = {
  id: 'laundromat-peak',
  business: 'laundromat',
  order: 3,
  title: 'Peak Hour Queue',
  kicker: 'Six o\'clock rush',
  concepts: ['capacity-utilization', 'contribution-margin', 'fixed-cost', 'demand'],
  blurb: 'Every evening customers walk away because all four washers are busy. How many more should you add?',
  brief: {
    story:
      'Every evening for 4 peak hours, about 6 customers an hour want a washer, and each load ties up a machine for an hour. You currently own 4 washers. Each served load earns $4.50 of contribution margin. A new washer costs $130 a month on a payment plan. The shop runs 30 days a month. How many washers do you add?',
    facts: [
      { label: 'Peak demand', value: '6 loads / hour', note: 'for 4 hours every evening' },
      { label: 'Current washers', value: '4', note: 'serve 4 loads / hour' },
      { label: 'Margin per load', value: '$4.50', note: 'contribution margin: $6 price − $1.50 variable cost' },
      { label: 'New washer payment', value: '$130 / month', note: 'fixed cost per machine' },
      { label: 'Days open', value: '30 / month' },
    ],
  },
  decisions: [
    {
      id: 'add',
      type: 'number',
      label: 'Washers to add',
      min: 0,
      max: 4,
      step: 1,
      default: 0,
      format: 'int',
      suffix: 'washers',
      hint: 'Each added washer costs $130 a month and adds 1 load/hour of peak capacity.',
    },
  ],
  run(decisions) {
    const add = decisions.add;
    const base = peakOption(0);
    const chosen = peakNetGain(add);
    return {
      metrics: [
        { label: 'Capacity at peak', value: `${chosen.capacity} / hour`, sub: `demand is ${PEAK_DEMAND_PER_HOUR} / hour` },
        { label: 'Loads served / month', value: `${chosen.served}`, sub: base.served !== chosen.served ? `up from ${base.served}` : 'no change' },
        { label: 'Loads lost / month', value: `${chosen.lost}`, tone: chosen.lost > 0 ? 'bad' : 'good' },
        { label: 'Machine payments', value: money(chosen.payments), sub: `${add} × $130 / month`, tone: add > 0 ? 'bad' : 'neutral' },
        { label: 'Net monthly gain', value: money(chosen.netGain), tone: chosen.netGain > 0 ? 'good' : 'bad' },
      ],
      bars: {
        title: 'Net monthly gain for each number of washers added',
        items: [0, 1, 2, 3, 4].map((n) => {
          const g = peakNetGain(n).netGain;
          return { label: `+${n}`, value: g, display: money(g), highlight: n === add };
        }),
      },
      raw: { add, chosen, base, options: [0, 1, 2, 3, 4].map((n) => peakNetGain(n)) },
    };
  },
  score(_d, outcome) {
    const best = Math.max(...[0, 1, 2, 3, 4].map((n) => peakNetGain(n).netGain)); // 820
    const stars = relativeStars(outcome.raw.chosen.netGain, best, [0.99, 0.9, 0.8]);
    return {
      stars,
      detail: 'Best: add 2 washers → +$820 a month. Two machines send enough capacity to serve all 6 loads/hour.',
    };
  },
  explain(_d, outcome) {
    const { add, chosen, base } = outcome.raw;
    const perMachineLoads = PEAK_HOURS * DAYS_PER_MONTH; // 120
    const perMachineValue = cents(perMachineLoads * MARGIN_PER_LOAD); // 540
    return {
      verdict: `You added ${add} washer${add === 1 ? '' : 's'}. Net monthly gain: ${money(chosen.netGain)}.`,
      points: [
        `Currently 4 washers serve 4 × 4 × 30 = 480 loads a month; demand is 6 × 4 × 30 = 720 loads. The 240 unserved loads are lost sales worth ${money(240 * MARGIN_PER_LOAD)} of contribution margin.`,
        `Each added washer adds 4 loads/day × 30 days = ${perMachineLoads} loads a month, worth ${money(perMachineValue)} of contribution margin, for a ${money(MACHINE_PAYMENT)} payment. Add one: +$${(perMachineValue - MACHINE_PAYMENT)} a month.`,
        `Add a second: another +$${(perMachineValue - MACHINE_PAYMENT)} — now 6 washers match the 6 loads/hour of demand and no sales are lost. The net gain is ${money(1080)} of recovered margin − 2 × ${money(MACHINE_PAYMENT)} = ${money(1080 - 2 * MACHINE_PAYMENT)} a month.`,
        'A third washer would sit idle during the peak: it adds payment but no extra served loads (capacity utilization falls).',
      ],
      takeaway:
        'Add capacity while the extra customers you can serve are worth more than the machine\'s cost. Stop when capacity catches up to demand — extra machines beyond that are pure cost.',
    };
  },
};

// ---------------------------------------------------------------------------
// L4 — Fix or Replace
// ---------------------------------------------------------------------------
const OLD_MARGIN = 80; // per month after repair
const NEW_MARGIN = 95; // per month (new machine uses less water and power)
const NEW_COST = 600;
const REPAIR_COST = 150;

function repairPath() {
  return {
    value: 'repair',
    cost: REPAIR_COST + NEW_COST,
    earning: 6 * OLD_MARGIN + 6 * NEW_MARGIN,
    net: 6 * OLD_MARGIN + 6 * NEW_MARGIN - REPAIR_COST - NEW_COST, // 300
  };
}
function replacePath() {
  return {
    value: 'replace',
    cost: NEW_COST,
    earning: 12 * NEW_MARGIN,
    net: 12 * NEW_MARGIN - NEW_COST, // 540
  };
}

const laundryRepair = {
  id: 'laundromat-repair',
  business: 'laundromat',
  order: 4,
  title: 'Fix or Replace',
  kicker: 'The old washer just died',
  concepts: ['capex', 'opportunity-cost', 'variable-cost', 'profit'],
  blurb: 'A cheap repair today or a big purchase now. Which one leaves more money after 12 months?',
  brief: {
    story:
      'Your oldest washer broke down. Repairing it costs $150 and keeps it running for 6 more months, earning $80 a month. After that it is finished and you must buy a new $600 washer for months 7–12. Or buy the new washer today: it costs $600, runs for years, and earns $95 a month because it uses less water and power. Compare the next 12 months.',
    facts: [
      { label: 'Repair now', value: '$150', note: 'old washer lasts 6 months, earns $80 / month' },
      { label: 'New washer', value: '$600', note: 'earns $95 / month — saves $15 on water & power' },
      { label: 'Horizon', value: '12 months' },
    ],
  },
  decisions: [
    {
      id: 'plan',
      type: 'choice',
      label: 'Repair or replace?',
      options: [
        { value: 'repair', label: 'Repair for $150', desc: 'Cheap today. Lasts 6 months, then you still have to buy the new $600 washer.' },
        { value: 'replace', label: 'Buy new for $600', desc: 'Expensive today. Earns $95 a month for all 12 months.' },
      ],
    },
  ],
  run(decisions) {
    const chosen = decisions.plan === 'repair' ? repairPath() : replacePath();
    const r = repairPath();
    const rep = replacePath();
    return {
      metrics: [
        { label: 'Machines spend', value: money(chosen.cost), tone: chosen.cost > 600 ? 'bad' : 'neutral' },
        { label: 'Profit earned in 12 months', value: money(chosen.earning) },
        { label: 'Net over 12 months', value: money(chosen.net), tone: 'good' },
      ],
      bars: {
        title: 'Net result over 12 months',
        items: [
          { label: 'Repair, then replace in month 7', value: r.net, display: money(r.net), highlight: decisions.plan === 'repair' },
          { label: 'Replace now', value: rep.net, display: money(rep.net), highlight: decisions.plan === 'replace' },
        ],
      },
      raw: { chosen, repair: r, replace: rep },
    };
  },
  score(_d, outcome) {
    const stars = outcome.raw.chosen.value === 'replace' ? 3 : 1;
    return {
      stars,
      detail: 'Replace now: 12 × $95 − $600 = $540. Repair then replace: 6 × $80 + 6 × $95 − $150 − $600 = $300.',
    };
  },
  explain(_d, outcome) {
    const { chosen } = outcome.raw;
    return {
      verdict:
        chosen.value === 'replace'
          ? `You replaced the washer. Net over 12 months: ${money(540)}.`
          : `You repaired the washer. Net over 12 months: ${money(300)}.`,
      points: [
        'Repair path: the $150 repair plus 6 months at $80 = $480 earned, then month 7 you buy the $600 washer anyway and earn 6 × $95 = $570. Total: $480 + $570 − $150 − $600 = $300.',
        'Replace now: you spend $600 once and earn $95 for all 12 months: 12 × $95 = $1,140 − $600 = $540.',
        'The repair feels cheaper because $150 is less than $600 today, but it only delays the $600 purchase by 6 months while giving up $15 a month in savings on water and power (a variable cost). Buying a long-lasting machine is capital expenditure (capex).',
        'Notice the horizon matters: over just 6 months, repairing would look better. Always compare options over the full time you plan to keep the shop.',
      ],
      takeaway:
        'Compare total costs and earnings over the full horizon. A cheap fix that just delays a necessary purchase can be the more expensive choice.',
    };
  },
};

// ---------------------------------------------------------------------------
// L5 — Price per Load
// ---------------------------------------------------------------------------
const priceTable = [
  { price: 3, loads: 30 },
  { price: 4, loads: 24 },
  { price: 5, loads: 16 },
  { price: 6, loads: 11 },
  { price: 7, loads: 8 },
];
const PRICE_FIXED = 40;

function priceRow(price) {
  const row = priceTable.find((r) => r.price === price);
  const contribution = cents((price - VARC) * row.loads);
  return { ...row, contribution, profit: cents(contribution - PRICE_FIXED) };
}

const laundryPrice = {
  id: 'laundromat-price',
  business: 'laundromat',
  order: 5,
  title: 'Price per Load',
  kicker: 'What does a wash cost?',
  concepts: ['demand', 'revenue', 'variable-cost', 'fixed-cost', 'profit'],
  blurb: 'Raise the price and each load earns more — but fewer people come. Read the demand table and find the best price.',
  brief: {
    story:
      'You are testing prices for a wash cycle. A quick survey of the neighborhood suggests how many loads per day customers will bring at each price. Each load costs $1.50 in water, power and detergent, and the shop has $40 a day of fixed costs. Pick the price that maximizes daily profit.',
    facts: [
      { label: 'Variable cost', value: '$1.50 / load' },
      { label: 'Fixed cost', value: '$40 / day', note: 'rent share, insurance, base utilities' },
      { label: 'Capacity', value: '40 loads / day', note: 'plenty for any price on the table' },
    ],
    table: {
      title: 'Demand at each price',
      columns: ['Price per load', 'Loads per day'],
      rows: priceTable.map((r) => [money(r.price), String(r.loads)]),
    },
  },
  decisions: [
    {
      id: 'price',
      type: 'number',
      label: 'Price per load',
      min: 3,
      max: 7,
      step: 1,
      default: 5,
      format: 'money',
      hint: 'Every price on the survey table is available.',
    },
  ],
  run(decisions) {
    const row = priceRow(decisions.price);
    const revenue = cents(row.price * row.loads);
    const varc = cents(-VARC * row.loads);
    const ledger = new Ledger()
      .add({ day: 'Today', category: 'revenue', label: `${row.loads} loads × ${money(row.price)}`, amount: revenue, concept: 'revenue' })
      .add({ day: 'Today', category: 'cogs', label: `Water, power, detergent: ${row.loads} × $1.50`, amount: varc, concept: 'variable-cost' })
      .add({ day: 'Today', category: 'opex', label: 'Daily fixed costs', amount: -PRICE_FIXED, concept: 'fixed-cost' });
    const profit = ledger.totals().netProfit;
    return {
      metrics: [
        { label: 'Loads per day', value: `${row.loads}` },
        { label: 'Contribution per load', value: money(row.price - VARC), sub: `${money(row.price)} − $1.50` },
        { label: 'Total contribution', value: money(row.contribution), sub: `${row.loads} × ${money(row.price - VARC)}` },
        { label: 'Daily profit', value: money(profit), tone: profit >= 0 ? 'good' : 'bad' },
      ],
      ledger: ledger.toJSON(),
      bars: {
        title: 'Daily profit at each price',
        items: priceTable.map((r) => {
          const p = priceRow(r.price).profit;
          return { label: money(r.price), value: p, display: money(p), highlight: r.price === row.price };
        }),
      },
      raw: { row, revenue, varc, profit },
    };
  },
  score(_d, outcome) {
    const best = Math.max(...priceTable.map((r) => priceRow(r.price).profit)); // 20
    const stars = relativeStars(outcome.raw.profit, best, [0.99, 0.93, 0.8]);
    return {
      stars,
      detail: `Best price: $4 → 24 loads × $2.50 contribution = $60 − $40 fixed = $20 profit. You made ${money(outcome.raw.profit)}.`,
    };
  },
  explain(_d, outcome) {
    const { row, profit } = outcome.raw;
    return {
      verdict: `You charged ${money(row.price)} per load and served ${row.loads} loads a day. Daily profit: ${money(profit)}.`,
      points: [
        '$3: $1.50 contribution × 30 loads = $45 − $40 = $5 profit. Low price sells lots of loads but leaves too little per load.',
        '$4: $2.50 contribution × 24 loads = $60 − $40 = $20 profit — the best price.',
        '$5: $3.50 contribution × 16 loads = $56 − $40 = $16 profit. Higher margin, fewer customers, slightly less total.',
        '$6 and $7 earn even more per load but lose so many customers that total contribution falls: $49.50 and $44 before fixed costs.',
      ],
      takeaway:
        'Profit is contribution margin × units sold − fixed costs. Demand tells you how many units each price actually brings in.',
    };
  },
};

// ---------------------------------------------------------------------------
// L6 — Peak & Quiet
// ---------------------------------------------------------------------------
const peakTable = [
  { price: 5, loads: 24 },
  { price: 6, loads: 20 },
  { price: 7, loads: 15 },
];
const quietTable = [
  { price: 3, loads: 32 },
  { price: 4, loads: 24 },
  { price: 5, loads: 14 },
];
const PERIOD_FIXED = 40;

function periodProfit(table, price) {
  const row = table.find((r) => r.price === price);
  const contribution = cents((price - VARC) * row.loads);
  return { ...row, contribution, profit: cents(contribution - 0) };
}

const laundryPeriods = {
  id: 'laundromat-periods',
  business: 'laundromat',
  order: 6,
  title: 'Peak & Quiet',
  kicker: 'Two kinds of customer',
  concepts: ['demand', 'contribution-margin', 'fixed-cost', 'profit'],
  blurb: 'Evening customers are packed in; mornings are sleepy. Should both hours charge the same price?',
  brief: {
    story:
      'Your shop has two very different stretches. In the busy evening (peak) machines are in demand; in the quiet morning the room is half empty. You can set a separate price for each period. Each load costs $1.50 to run, fixed costs are $40 a day. Pick a price for each period to maximize daily profit.',
    facts: [
      { label: 'Variable cost', value: '$1.50 / load' },
      { label: 'Fixed cost', value: '$40 / day' },
      { label: 'Periods per day', value: 'Evening peak + quiet morning' },
    ],
    table: {
      title: 'Demand in each period',
      columns: ['Price', 'Peak loads / day', 'Quiet loads / day'],
      rows: [0, 1, 2].map((i) => [money(peakTable[i].price), String(peakTable[i].loads), String(quietTable[i].loads)]),
    },
  },
  decisions: [
    {
      id: 'peakPrice',
      type: 'choice',
      label: 'Evening peak price',
      options: peakTable.map((r) => ({ value: r.price, label: `${money(r.price)} per load`, desc: `About ${r.loads} loads on a peak evening.` })),
    },
    {
      id: 'quietPrice',
      type: 'choice',
      label: 'Quiet morning price',
      options: quietTable.map((r) => ({ value: r.price, label: `${money(r.price)} per load`, desc: `About ${r.loads} loads on a quiet morning.` })),
    },
  ],
  run(decisions) {
    const peak = periodProfit(peakTable, decisions.peakPrice);
    const quiet = periodProfit(quietTable, decisions.quietPrice);
    const totalContribution = cents(peak.contribution + quiet.contribution);
    const profit = cents(totalContribution - PERIOD_FIXED);
    const revenue = cents(peak.price * peak.loads + quiet.price * quiet.loads);
    const varc = cents(-VARC * (peak.loads + quiet.loads));
    const ledger = new Ledger()
      .add({ day: 'Today', category: 'revenue', label: `Peak ${peak.loads} × ${money(peak.price)} + quiet ${quiet.loads} × ${money(quiet.price)}`, amount: revenue, concept: 'revenue' })
      .add({ day: 'Today', category: 'cogs', label: `Water, power, detergent: ${peak.loads + quiet.loads} loads × $1.50`, amount: varc, concept: 'variable-cost' })
      .add({ day: 'Today', category: 'opex', label: 'Daily fixed costs', amount: -PERIOD_FIXED, concept: 'fixed-cost' });
    return {
      metrics: [
        { label: 'Peak contribution', value: money(peak.contribution), sub: `${peak.loads} loads × ${money(peak.price - VARC)}` },
        { label: 'Quiet contribution', value: money(quiet.contribution), sub: `${quiet.loads} loads × ${money(quiet.price - VARC)}` },
        { label: 'Total contribution', value: money(totalContribution) },
        { label: 'Daily profit', value: money(profit), tone: profit >= 0 ? 'good' : 'bad' },
      ],
      ledger: ledger.toJSON(),
      bars: {
        title: 'Contribution margin by period',
        items: [
          { label: `Peak @ ${money(peak.price)}`, value: peak.contribution, display: money(peak.contribution), highlight: true },
          { label: `Quiet @ ${money(quiet.price)}`, value: quiet.contribution, display: money(quiet.contribution), highlight: true },
        ],
      },
      raw: { peak, quiet, totalContribution, profit },
    };
  },
  score(_d, outcome) {
    let best = -Infinity;
    for (const p of peakTable) {
      for (const q of quietTable) {
        const v = periodProfit(peakTable, p.price).contribution + periodProfit(quietTable, q.price).contribution - PERIOD_FIXED;
        if (v > best) best = v;
      }
    }
    const stars = relativeStars(outcome.raw.profit, best, [0.99, 0.94, 0.85]);
    return {
      stars,
      detail: `Best: peak $6 (20 loads × $4.50 = $90) + quiet $4 (24 loads × $2.50 = $60) − $40 fixed = ${money(best)} profit.`,
    };
  },
  explain(_d, outcome) {
    const { peak, quiet, profit } = outcome.raw;
    return {
      verdict: `You charged ${money(peak.price)} at peak and ${money(quiet.price)} in the quiet morning. Daily profit: ${money(profit)}.`,
      points: [
        'Peak evening: $5 × 24 loads = $84 contribution; $6 × 20 loads = $90; $7 × 15 loads = $82.50. At peak, customers are less price sensitive, so $6 earns the most — $4.50 × 20 loads.',
        'Quiet morning: $3 × 32 loads = $48; $4 × 24 loads = $60; $5 × 14 loads = $49. Here demand is more price sensitive, so a lower price fills idle machines and $4 wins.',
        'Best total contribution: $90 + $60 = $150. Minus $40 fixed cost = $110 daily profit.',
      ],
      takeaway:
        'When demand differs between groups or times, compare contribution margin × loads for each price separately. Same product, same cost — different best price.',
    };
  },
};

export const LAUNDROMAT_SCENARIOS = [laundryBreakeven, laundryLoan, laundryPeak, laundryRepair, laundryPrice, laundryPeriods];
