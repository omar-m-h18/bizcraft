import { Ledger, money } from '../../core/ledger.js';
import { demandAtPrice, relativeStars } from '../../core/demand.js';
import { cents } from '../../util/rng.js';

const BOOK_COST = 12;
const RENT_SHARE = 60;

// ---------------------------------------------------------------------------
// B1 — Price the Bestseller
// ---------------------------------------------------------------------------
function bookPriceUnits(price) {
  return Math.max(0, Math.round(demandAtPrice({ base: 30, refPrice: 20, price, elasticity: 2.5 })));
}
function bookPriceProfit(price) {
  return cents((price - BOOK_COST) * bookPriceUnits(price) - RENT_SHARE);
}

const bookPrice = {
  id: 'bookshop-price',
  business: 'bookshop',
  order: 1,
  title: 'Price the Bestseller',
  kicker: 'A new novel on the counter',
  concepts: ['cost-of-goods-sold', 'gross-margin', 'demand', 'price-sensitivity', 'profit'],
  blurb: 'One book, one price tag. Find the price where margin per copy and copies sold balance out.',
  brief: {
    story:
      'A new novel just landed. The wholesaler charges you $12 per copy. At $20 you expect to sell about 30 copies a month, and this title has high price sensitivity — a small price change moves demand a lot. Your rent share for this shelf is $60 a month.',
    facts: [
      { label: 'Wholesale cost', value: '$12 / copy', note: 'your cost of goods sold' },
      { label: 'Base demand', value: '30 copies', note: 'per month at $20' },
      { label: 'Price sensitivity', value: 'Very high (2.5)', note: 'demand swings hard with price' },
      { label: 'Fixed cost', value: '$60 / month', note: 'rent share for this shelf' },
    ],
  },
  decisions: [
    {
      id: 'price',
      type: 'number',
      label: 'Retail price per copy',
      min: 14,
      max: 26,
      step: 1,
      default: 15,
      format: 'money',
      hint: 'Set the price tag. Demand responds strongly at this shop.',
    },
  ],
  run(decisions) {
    const price = decisions.price;
    const units = bookPriceUnits(price);
    const revenue = cents(price * units);
    const cogs = cents(-BOOK_COST * units);
    const ledger = new Ledger()
      .add({ day: 'This month', category: 'revenue', label: `${units} copies × ${money(price)}`, amount: revenue, concept: 'revenue' })
      .add({ day: 'This month', category: 'cogs', label: `Cost of goods sold: ${units} × ${money(BOOK_COST)}`, amount: cogs, concept: 'cost-of-goods-sold' })
      .add({ day: 'This month', category: 'opex', label: 'Rent share', amount: -RENT_SHARE, concept: 'fixed-cost' });
    const profit = ledger.totals().netProfit;
    const items = [];
    for (let p = 14; p <= 26; p++) {
      items.push({ label: money(p), value: bookPriceProfit(p), display: money(bookPriceProfit(p)), highlight: p === price });
    }
    return {
      metrics: [
        { label: 'Copies sold', value: `${units}`, sub: 'per month' },
        { label: 'Gross margin / copy', value: money(price - BOOK_COST), sub: `${money(price)} − ${money(BOOK_COST)}` },
        { label: 'Revenue', value: money(revenue) },
        { label: 'Profit', value: money(profit), tone: profit >= 0 ? 'good' : 'bad' },
      ],
      ledger: ledger.toJSON(),
      bars: { title: 'Monthly profit at each possible price', items },
      raw: { price, units, revenue, cogs, profit },
    };
  },
  score(_d, outcome) {
    let best = -Infinity;
    let bestPrice = 20;
    for (let p = 14; p <= 26; p++) {
      const v = bookPriceProfit(p);
      if (v > best) {
        best = v;
        bestPrice = p;
      }
    }
    const stars = relativeStars(outcome.raw.profit, best, [0.995, 0.97, 0.9]);
    return {
      stars,
      detail: `Best possible profit: ${money(best)} at ${money(bestPrice)} per copy. You made ${money(outcome.raw.profit)}.`,
    };
  },
  explain(_d, outcome) {
    const { price, units, revenue, cogs, profit } = outcome.raw;
    const margin = price - BOOK_COST;
    return {
      verdict: `You priced the novel at ${money(price)} and sold ${units} copies a month. Profit: ${money(profit)}.`,
      points: [
        `Gross margin per copy: ${money(price)} − ${money(BOOK_COST)} wholesale = ${money(margin)}.`,
        `Revenue: ${units} copies × ${money(price)} = ${money(revenue)}. Cost of goods sold: ${units} × ${money(BOOK_COST)} = ${money(-cogs)}.`,
        `Profit = revenue − cost of goods sold − rent = ${money(revenue)} − ${money(-cogs)} − ${money(RENT_SHARE)} = ${money(profit)}.`,
        'Because price sensitivity is high, raising the price loses customers fast. Cutting the price sells more copies but each one carries a thinner gross margin. Profit peaks around $20–21.',
      ],
      takeaway:
        'The best price balances gross margin per copy against how many copies demand supports. Because demand is price-sensitive, the sweet spot is narrow.',
    };
  },
};

// ---------------------------------------------------------------------------
// B2 — Order Up
// ---------------------------------------------------------------------------
const orderDemand = 38;
const ORDER_STEP = 2;

function orderProfit(q) {
  const sold = Math.min(q, orderDemand);
  return 20 * sold - BOOK_COST * q;
}

const bookOrder = {
  id: 'bookshop-order',
  business: 'bookshop',
  order: 2,
  title: 'Order Up',
  kicker: 'One month, one bestseller',
  concepts: ['inventory', 'cost-of-goods-sold', 'gross-margin', 'stockout', 'profit'],
  blurb: 'Order too few and you miss sales. Order too many and your cash sits on the shelf.',
  brief: {
    story:
      'You get one order for a hot new title: it costs $12 per copy and sells for $20. You expect to sell about 38 copies this month (likely 35–45). Unsold copies cannot be returned — every leftover copy is $12 of cash sitting on the shelf. How many do you order?',
    facts: [
      { label: 'Wholesale cost', value: '$12 / copy', note: 'paid on every copy you order' },
      { label: 'Selling price', value: '$20 / copy', note: '$8 gross margin per sale' },
      { label: 'Expected demand', value: '38 copies', note: 'this month, likely 35–45' },
      { label: 'Unsold copies', value: 'not returnable', note: 'leftover stock ties up cash' },
    ],
  },
  decisions: [
    {
      id: 'qty',
      type: 'number',
      label: 'Copies to order',
      min: 20,
      max: 60,
      step: ORDER_STEP,
      default: 50,
      format: 'int',
      suffix: 'copies',
      hint: 'You pay $12 for every copy you order — sold or not.',
    },
  ],
  run(decisions) {
    const qty = decisions.qty;
    const demand = orderDemand;
    const sold = Math.min(qty, demand);
    const leftover = qty - sold;
    const missed = demand - sold;
    const revenue = cents(20 * sold);
    const cost = cents(BOOK_COST * qty);
    const profit = cents(revenue - cost);
    const ledger = new Ledger()
      .add({ day: 'This month', category: 'revenue', label: `${sold} copies × $20`, amount: revenue, concept: 'revenue' })
      .add({ day: 'This month', category: 'cogs', label: `Wholesale: ${qty} copies × $12`, amount: -cost, concept: 'cost-of-goods-sold' });
    const barItems = [{ label: 'Sold', value: sold, display: `${sold} copies`, highlight: true }];
    if (leftover > 0) barItems.push({ label: 'Leftover', value: leftover, display: `${leftover} copies (${money(leftover * BOOK_COST)} tied up)` });
    if (missed > 0) barItems.push({ label: 'Stockout (missed)', value: missed, display: `${missed} copies (${money(missed * 8)} margin lost)` });
    return {
      metrics: [
        { label: 'Copies sold', value: `${sold}`, sub: missed > 0 ? `demand was ${demand}` : 'demand met' },
        { label: 'Leftover cash tied up', value: money(leftover * BOOK_COST), sub: `${leftover} copies × $12`, tone: leftover > 6 ? 'bad' : 'neutral' },
        { label: 'Profit', value: money(profit), tone: profit >= 0 ? 'good' : 'bad' },
      ],
      ledger: ledger.toJSON(),
      bars: { title: 'Your order vs demand (38 copies)', items: barItems },
      raw: { qty, demand, sold, leftover, missed, revenue, cost, profit },
    };
  },
  score(_d, outcome) {
    let best = -Infinity;
    let bestQty = 38;
    for (let q = 20; q <= 60; q += ORDER_STEP) {
      const v = orderProfit(q);
      if (v > best) {
        best = v;
        bestQty = q;
      }
    }
    const stars = relativeStars(outcome.raw.profit, best, [0.99, 0.945, 0.88]);
    return {
      stars,
      detail: `Best order: ${bestQty} copies for ${money(best)} profit. You made ${money(outcome.raw.profit)}.`,
    };
  },
  explain(_d, outcome) {
    const { qty, demand, sold, leftover, missed, revenue, cost, profit } = outcome.raw;
    const pts = [
      `You paid for ${qty} copies: ${qty} × $12 = ${money(cost)}. That is cost of goods sold for the copies sold, plus inventory cash tied up in any leftovers.`,
      `You sold ${sold} copies for ${sold} × $20 = ${money(revenue)}.`,
    ];
    if (leftover > 0) pts.push(`Leftover: ${leftover} unsold copies cost ${money(leftover * BOOK_COST)} and brought in nothing.`);
    if (missed > 0) pts.push(`Stockout: ${missed} customers left empty-handed, giving up ${money(missed * 8)} of gross margin you had already paid for.`);
    pts.push(`Profit = revenue − wholesale cost = ${money(revenue)} − ${money(cost)} = ${money(profit)}. Ordering ${demand} matches expected demand exactly.`);
    return {
      verdict: `You ordered ${qty} copies, sold ${sold}, and had ${leftover} left over. Profit: ${money(profit)}.`,
      points: pts,
      takeaway:
        'Each leftover copy is $12 of cash tied up in inventory; each missed sale gives up $8 of gross margin. Order close to expected demand, not the most you hope to sell.',
    };
  },
};

// ---------------------------------------------------------------------------
// B3 — Shelf Budget
// ---------------------------------------------------------------------------
const TITLE_A = { id: 'A', name: 'City Atlas', cost: 6, price: 10, demand: 30 };
const TITLE_B = { id: 'B', name: 'Chef\'s Table', cost: 15, price: 24, demand: 15 };
const STOCK_BUDGET = 240;

function mixCost(a, b) {
  return TITLE_A.cost * a + TITLE_B.cost * b;
}
function mixProfit(a, b) {
  return (TITLE_A.price - TITLE_A.cost) * a + (TITLE_B.price - TITLE_B.cost) * b;
}

const bookMix = {
  id: 'bookshop-mix',
  business: 'bookshop',
  order: 3,
  title: 'Shelf Budget',
  kicker: 'Spending $240 on stock',
  concepts: ['budget', 'gross-margin', 'inventory', 'opportunity-cost'],
  blurb: 'Two good titles. One limited stock budget. Split the money so the shelves earn the most.',
  brief: {
    story:
      'You have $240 to spend on stock this week. Two titles look strong: City Atlas is cheaper with a steady following; Chef\'s Table costs more per copy but earns more per sale. All copies you order within each title\'s demand will sell. How many of each do you buy?',
    facts: [
      { label: 'Stock budget', value: '$240', note: 'total you can spend on both titles' },
      { label: 'City Atlas margin / copy', value: '$4', note: '$10 price − $6 cost' },
      { label: 'Chef\'s Table margin / copy', value: '$9', note: '$24 price − $15 cost' },
    ],
    table: {
      title: 'Titles and demand',
      columns: ['Title', 'Cost / copy', 'Price / copy', 'Margin / copy', 'Max demand'],
      rows: [
        [TITLE_A.name, money(TITLE_A.cost), money(TITLE_A.price), money(TITLE_A.price - TITLE_A.cost), `${TITLE_A.demand} copies`],
        [TITLE_B.name, money(TITLE_B.cost), money(TITLE_B.price), money(TITLE_B.price - TITLE_B.cost), `${TITLE_B.demand} copies`],
      ],
    },
  },
  decisions: [
    { id: 'a', type: 'number', label: `Copies of ${TITLE_A.name} ($6 each)`, min: 0, max: TITLE_A.demand, step: 1, default: 20, format: 'int', suffix: 'copies' },
    { id: 'b', type: 'number', label: `Copies of ${TITLE_B.name} ($15 each)`, min: 0, max: TITLE_B.demand, step: 1, default: 8, format: 'int', suffix: 'copies' },
  ],
  live(decisions) {
    const cost = mixCost(decisions.a, decisions.b);
    return [
      { label: 'Stock cost', value: `${money(cost)} of ${money(STOCK_BUDGET)}`, tone: cost > STOCK_BUDGET ? 'bad' : cost === STOCK_BUDGET ? 'good' : 'neutral' },
      { label: 'Gross margin if all sell', value: money(mixProfit(decisions.a, decisions.b)) },
    ];
  },
  check(decisions) {
    const cost = mixCost(decisions.a, decisions.b);
    if (cost > STOCK_BUDGET) {
      return { ok: false, message: `That costs ${money(cost)} — over budget by ${money(cost - STOCK_BUDGET)}.` };
    }
    return { ok: true };
  },
  run(decisions) {
    const { a, b } = decisions;
    const costA = TITLE_A.cost * a;
    const costB = TITLE_B.cost * b;
    const cost = costA + costB;
    const revenue = TITLE_A.price * a + TITLE_B.price * b;
    const marginA = (TITLE_A.price - TITLE_A.cost) * a;
    const marginB = (TITLE_B.price - TITLE_B.cost) * b;
    const profit = marginA + marginB;
    const ledger = new Ledger()
      .add({ day: 'This week', category: 'revenue', label: `${a} × ${TITLE_A.name} + ${b} × ${TITLE_B.name}`, amount: revenue, concept: 'revenue' })
      .add({ day: 'This week', category: 'cogs', label: `Stock: ${a} × ${money(TITLE_A.cost)} + ${b} × ${money(TITLE_B.cost)}`, amount: -cost, concept: 'cost-of-goods-sold' });
    return {
      metrics: [
        { label: 'Budget used', value: `${money(cost)} / ${money(STOCK_BUDGET)}`, sub: cost === STOCK_BUDGET ? 'every dollar at work' : `${money(STOCK_BUDGET - cost)} left unspent` },
        { label: 'Revenue', value: money(revenue) },
        { label: 'Gross margin', value: money(profit), tone: 'good' },
      ],
      ledger: ledger.toJSON(),
      bars: {
        title: 'Gross margin by title',
        items: [
          { label: `${TITLE_A.name} (${a} copies)`, value: marginA, display: money(marginA) },
          { label: `${TITLE_B.name} (${b} copies)`, value: marginB, display: money(marginB) },
        ],
      },
      raw: { a, b, cost, revenue, profit },
    };
  },
  score(_d, outcome) {
    let best = 0;
    let bestCombo = [0, 0];
    for (let a = 0; a <= TITLE_A.demand; a++) {
      for (let b = 0; b <= TITLE_B.demand; b++) {
        if (mixCost(a, b) <= STOCK_BUDGET) {
          const p = mixProfit(a, b);
          if (p > best) {
            best = p;
            bestCombo = [a, b];
          }
        }
      }
    }
    const stars = relativeStars(outcome.raw.profit, best, [0.995, 0.94, 0.86]);
    return {
      stars,
      detail: `Best mix: ${bestCombo[0]} copies of ${TITLE_A.name} and ${bestCombo[1]} of ${TITLE_B.name} → ${money(best)} gross margin (uses the full ${money(STOCK_BUDGET)} budget).`,
    };
  },
  explain(_d, outcome) {
    const { a, b, cost, profit } = outcome.raw;
    return {
      verdict: `You stocked ${a} copies of ${TITLE_A.name} and ${b} of ${TITLE_B.name} for ${money(cost)}. Gross margin: ${money(profit)}.`,
      points: [
        `${TITLE_A.name}: margin $4 on a $6 stock cost → $0.67 of gross margin per dollar of stock budget. ${TITLE_B.name}: margin $9 on $15 → $0.60 per dollar.`,
        `So fill ${TITLE_A.name} first: 30 copies use $180 of the budget and earn $120. The remaining $60 buys 4 copies of ${TITLE_B.name} for $36.`,
        `The next-best use of that $60 is the opportunity cost — spending it on ${TITLE_B.name} only beats leaving it idle. Best total: $120 + $36 = $156 gross margin.`,
      ],
      takeaway:
        'Under a budget, compare gross margin per dollar of stock cost — then use the leftover budget. The highest margin per copy is not always the best use of limited cash.',
    };
  },
};

// ---------------------------------------------------------------------------
// B4 — Reorder Point
// ---------------------------------------------------------------------------
const DAILY_SALES = 5;
const LEAD_TIME = 5;
const START_STOCK = 35;
const REORDER_QTY = 40;
const SIM_DAYS = 14;

function simulateReorder(reorderPoint) {
  const days = [];
  let stock = START_STOCK;
  let ordered = false;
  let orderDay = null;
  let arrivalDay = null;
  let missed = 0;
  for (let day = 1; day <= SIM_DAYS; day++) {
    let arrived = false;
    if (arrivalDay === day) {
      stock += REORDER_QTY;
      arrived = true;
    }
    if (!ordered && stock <= reorderPoint) {
      ordered = true;
      orderDay = day;
      arrivalDay = day + LEAD_TIME;
    }
    const sold = Math.min(stock, DAILY_SALES);
    const short = DAILY_SALES - sold;
    missed += short;
    stock -= sold;
    days.push({ day, stock, sold, short, arrived, orderPlaced: day === orderDay });
  }
  const stockoutDays = days.filter((d) => d.short > 0).length;
  return { days, orderDay, arrivalDay, missed, stockoutDays };
}

const bookLead = {
  id: 'bookshop-leadtime',
  business: 'bookshop',
  order: 4,
  title: 'Reorder Point',
  kicker: 'Don\'t let the shelf go empty',
  concepts: ['lead-time', 'reorder-point', 'inventory', 'stockout'],
  blurb: 'Orders take time to arrive. Pick the stock level that triggers your next order at just the right moment.',
  brief: {
    story:
      'You sell 5 copies of a steady title every day. Your supplier has a 5-day lead time. You start with 35 copies and will place one reorder of 40 copies as soon as your stock on hand reaches your reorder point (checked each morning). At what stock level should you reorder so the new batch arrives just as you run out?',
    facts: [
      { label: 'Sales', value: '5 copies / day', note: 'steady every day' },
      { label: 'Lead time', value: '5 days', note: 'order arrives 5 days after you place it' },
      { label: 'Starting stock', value: '35 copies' },
      { label: 'Reorder quantity', value: '40 copies', note: 'arrives all at once' },
    ],
  },
  decisions: [
    {
      id: 'reorderPoint',
      type: 'number',
      label: 'Reorder point (stock on hand)',
      min: 0,
      max: 40,
      step: 1,
      default: 15,
      format: 'int',
      suffix: 'copies',
      hint: 'When morning stock falls to this level, you place the order.',
    },
  ],
  run(decisions) {
    const rp = decisions.reorderPoint;
    const sim = simulateReorder(rp);
    return {
      metrics: [
        { label: 'Your reorder point', value: `${rp} copies` },
        { label: 'Order placed', value: sim.orderDay ? `Day ${sim.orderDay}` : 'never' },
        { label: 'Arrives', value: sim.arrivalDay && sim.arrivalDay <= SIM_DAYS ? `Day ${sim.arrivalDay}` : 'too late' },
        { label: 'Missed sales', value: `${sim.missed} copies`, tone: sim.missed > 0 ? 'bad' : 'good', sub: sim.stockoutDays > 0 ? `${sim.stockoutDays} stockout day${sim.stockoutDays > 1 ? 's' : ''}` : 'no stockout' },
      ],
      bars: {
        title: `Stock at the end of each day (reorder at ${rp})`,
        items: sim.days.map((d) => ({
          label: `D${d.day}`,
          value: d.stock,
          display: `${d.stock}${d.arrived ? ' +' : ''}`,
          highlight: d.orderPlaced || d.arrived,
        })),
      },
      raw: { rp, ...sim },
    };
  },
  score(_d, outcome) {
    const { rp, missed } = outcome.raw;
    let stars = 0;
    if (missed === 0) stars = rp >= 25 && rp <= 29 ? 3 : 2;
    else stars = missed <= 5 ? 1 : 0;
    return {
      stars,
      detail: `Reorder point = 5 copies/day × 5-day lead time = 25 copies. With 25–29 copies the order is placed on day 3 and arrives on day 8, right as stock hits zero.`,
    };
  },
  explain(_d, outcome) {
    const { rp, orderDay, arrivalDay, missed } = outcome.raw;
    return {
      verdict: `You set the reorder point at ${rp} copies. Order placed day ${orderDay ?? '—'}, arrives day ${arrivalDay ?? '—'}. Missed sales: ${missed}.`,
      points: [
        'During the lead time the shop keeps selling: 5 copies a day × 5 days of lead time = 25 copies will be sold before the order arrives.',
        'So the reorder point must be at least 25 copies. With 25–29 on the shelf in the morning you place the order on day 3 and it arrives on day 8 just as the last copy sells.',
        `If you set the reorder point lower (${rp < 25 ? 'like yours' : 'e.g. 20'}) the order arrives after the shelf is already empty — a stockout that loses sales. Setting it much higher (30+) also avoids stockouts but ties up inventory earlier than needed.`,
      ],
      takeaway:
        'Reorder point = daily sales × lead time. Order when stock on hand equals the amount you will sell while waiting for delivery.',
    };
  },
};

// ---------------------------------------------------------------------------
// B5 — Profit Isn't Cash
// ---------------------------------------------------------------------------
const START_CASH = 200;
const CASH_SALES = 900;
const SUPPLIER_PAID = 540;
const RENT_PAID = 200;
const EXTRA_STOCK = 300;
const BILL = 120;

const bookCash = {
  id: 'bookshop-cash',
  business: 'bookshop',
  order: 5,
  title: 'Profit Isn\'t Cash',
  kicker: 'The electricity bill is due',
  concepts: ['cash-flow', 'inventory', 'profit'],
  blurb: 'The month looked great on paper. Now the bill is due and the till looks thin. Why?',
  brief: {
    story:
      'This month you started with $200 cash. Cash sales were $900. You paid your supplier $540 for books sold and $200 rent. You also spent $300 of cash on extra stock for next month. Tomorrow a $120 electricity bill is due. You can cancel (return) part of the extra stock order for a full cash refund. How much do you cancel?',
    facts: [
      { label: 'Cash at start', value: '$200' },
      { label: 'Cash sales', value: '$900' },
      { label: 'Paid supplier (books sold)', value: '$540' },
      { label: 'Rent', value: '$200' },
      { label: 'Extra stock bought (inventory)', value: '$300' },
      { label: 'Bill due tomorrow', value: '$120', note: 'must be paid in cash' },
    ],
  },
  decisions: [
    {
      id: 'cancel',
      type: 'number',
      label: 'Cancel this much of the extra stock order',
      min: 0,
      max: 300,
      step: 20,
      default: 0,
      format: 'money',
      hint: 'Every dollar cancelled comes back as cash but leaves less stock for next month.',
    },
  ],
  live(decisions) {
    const cash = START_CASH + CASH_SALES - SUPPLIER_PAID - RENT_PAID - EXTRA_STOCK + decisions.cancel;
    const stock = EXTRA_STOCK - decisions.cancel;
    return [
      { label: 'Cash in the till', value: money(cash), tone: cash >= BILL ? 'good' : 'bad' },
      { label: 'Extra stock kept', value: money(stock) },
    ];
  },
  run(decisions) {
    const x = decisions.cancel;
    const cashBefore = START_CASH + CASH_SALES - SUPPLIER_PAID - RENT_PAID - EXTRA_STOCK;
    const cash = cashBefore + x;
    const stockKept = EXTRA_STOCK - x;
    const paid = cash >= BILL;
    const leftover = paid ? cash - BILL : cash;
    const profit = CASH_SALES - SUPPLIER_PAID - RENT_PAID; // 160
    const bars = [
      { label: 'Start cash', value: START_CASH, display: money(START_CASH) },
      { label: 'Sales', value: CASH_SALES, display: `+${money(CASH_SALES)}` },
      { label: 'Supplier', value: -SUPPLIER_PAID, display: money(-SUPPLIER_PAID) },
      { label: 'Rent', value: -RENT_PAID, display: money(-RENT_PAID) },
      { label: 'Extra stock', value: -EXTRA_STOCK, display: money(-EXTRA_STOCK) },
      { label: 'Stock refund', value: x, display: x ? `+${money(x)}` : '$0', highlight: x > 0 },
    ];
    if (paid) bars.push({ label: 'Cash after bill', value: leftover, display: money(leftover), highlight: true });
    return {
      metrics: [
        { label: 'Profit on paper', value: money(profit), sub: 'sales − supplier − rent', tone: 'good' },
        { label: 'Cash after refund', value: money(cash), sub: paid ? 'bill can be paid' : 'not enough for the $120 bill', tone: paid ? 'good' : 'bad' },
        { label: 'Stock kept', value: money(stockKept), sub: `${money(EXTRA_STOCK - stockKept)} cancelled` },
        { label: 'Cash after paying bill', value: paid ? money(leftover) : 'Bill unpaid', tone: paid ? 'good' : 'bad' },
      ],
      bars: { title: 'Cash walk: what happened to the money', items: bars },
      raw: { x, cash, stockKept, paid, leftover, profit },
    };
  },
  score(_d, outcome) {
    const { x, paid } = outcome.raw;
    let stars = 0;
    if (paid) {
      if (x === 60) stars = 3;
      else if (x <= 80) stars = 2;
      else if (x <= 100) stars = 1;
    }
    return {
      stars,
      detail: 'Cash before cancelling: $200 + $900 − $540 − $200 − $300 = $60. Cancel exactly $60 → $120 cash to pay the bill and keep $240 of stock.',
    };
  },
  explain(_d, outcome) {
    const { x, cash, stockKept, paid, leftover } = outcome.raw;
    const pts = [
      'Profit on paper is healthy: $900 sales − $540 cost of goods sold − $200 rent = $160 profit.',
      'But cash flow is different: $200 start + $900 sales − $540 supplier − $200 rent − $300 extra stock = $60 cash. The $300 did not vanish — it became inventory, cash sitting on the shelf.',
      '$60 is not enough for the $120 bill. Cancelling $60 of the extra stock returns $60 cash: $60 + $60 = $120 pays the bill and still keeps $240 of stock working for next month.',
    ];
    if (!paid) pts.push(`With ${money(x)} cancelled you had ${money(cash)} cash — short of the $120 bill. The bill goes unpaid.`);
    else if (x > 60) pts.push(`You cancelled ${money(x)} — ${money(x - 60)} more than needed, leaving ${money(stockKept)} of stock instead of $240.`);
    return {
      verdict: paid
        ? `You cancelled ${money(x)} of stock and paid the bill, leaving ${money(leftover)} cash and ${money(stockKept)} of stock.`
        : `You cancelled ${money(x)} of stock — cash reached ${money(cash)}, still short of the $120 bill.`,
      points: pts,
      takeaway:
        'Profit is not cash. Inventory is cash parked on the shelf; profitable businesses can still miss a bill if too much cash is tied up in stock.',
    };
  },
};

// ---------------------------------------------------------------------------
// B6 — Shelf Slot
// ---------------------------------------------------------------------------
const shelfTitles = [
  { id: 'novel', name: 'Harbor Lights (novel)', price: 20, cost: 15, perWeek: 4 },
  { id: 'puzzle', name: 'Puzzle Playbook', price: 12, cost: 9, perWeek: 12 },
  { id: 'folio', name: 'Art Folio (collector\'s)', price: 40, cost: 25, perWeek: 1 },
];
const SLOT_WEEKS = 4;

const bookTurnover = {
  id: 'bookshop-turnover',
  business: 'bookshop',
  order: 6,
  title: 'Shelf Slot',
  kicker: 'One prime spot, four weeks',
  concepts: ['inventory-turnover', 'gross-margin', 'demand', 'opportunity-cost'],
  blurb: 'The best-looking book is not always the best shelf spot. Look at margin AND how fast it sells.',
  brief: {
    story:
      'The window shelf is the most valuable space in the shop. You can give it to one title for the next 4 weeks. Each title has a different margin per copy and sells at a different speed. Which one earns the most from that slot?',
    facts: [
      { label: 'Slot duration', value: '4 weeks', note: 'then you choose again' },
      { label: 'Shelf capacity', value: 'Plenty', note: 'assume you can restock as titles sell' },
    ],
    table: {
      title: 'Titles competing for the slot',
      columns: ['Title', 'Price', 'Cost', 'Gross margin / copy', 'Copies sold / week'],
      rows: shelfTitles.map((t) => [t.name, money(t.price), money(t.cost), money(t.price - t.cost), `${t.perWeek} / week`]),
    },
  },
  decisions: [
    {
      id: 'title',
      type: 'choice',
      label: 'Which title gets the prime shelf spot?',
      options: shelfTitles.map((t) => ({
        value: t.id,
        label: t.name,
        desc: `${money(t.price)} price · ${money(t.cost)} cost · sells ${t.perWeek} per week.`,
      })),
    },
  ],
  run(decisions) {
    const t = shelfTitles.find((x) => x.id === decisions.title);
    const margin = t.price - t.cost;
    const copies = t.perWeek * SLOT_WEEKS;
    const revenue = cents(t.price * copies);
    const cogs = cents(-t.cost * copies);
    const profit = cents(margin * copies);
    const ledger = new Ledger()
      .add({ day: 'Over 4 weeks', category: 'revenue', label: `${copies} × ${t.name} @ ${money(t.price)}`, amount: revenue, concept: 'revenue' })
      .add({ day: 'Over 4 weeks', category: 'cogs', label: `Cost of goods sold: ${copies} × ${money(t.cost)}`, amount: cogs, concept: 'cost-of-goods-sold' });
    const items = shelfTitles.map((x) => {
      const p = (x.price - x.cost) * x.perWeek * SLOT_WEEKS;
      return { label: x.name, value: p, display: money(p), highlight: x.id === t.id };
    });
    return {
      metrics: [
        { label: 'Gross margin / copy', value: money(margin), sub: `${money(t.price)} − ${money(t.cost)}` },
        { label: 'Copies sold / week', value: `${t.perWeek}`, sub: 'inventory turnover speed' },
        { label: 'Profit per week', value: money(margin * t.perWeek) },
        { label: `Profit over ${SLOT_WEEKS} weeks`, value: money(profit), tone: 'good' },
      ],
      ledger: ledger.toJSON(),
      bars: { title: `Profit from the slot over ${SLOT_WEEKS} weeks`, items },
      raw: { title: t, margin, copies, revenue, cogs, profit },
    };
  },
  score(_d, outcome) {
    const profits = shelfTitles.map((x) => (x.price - x.cost) * x.perWeek * SLOT_WEEKS);
    const best = Math.max(...profits);
    const stars = relativeStars(outcome.raw.profit, best, [0.99, 0.8, 0.65]);
    return {
      stars,
      detail: `Best choice: Puzzle Playbook — $3 margin × 12 copies/week × 4 weeks = ${money(best)}. You earned ${money(outcome.raw.profit)}.`,
    };
  },
  explain(_d, outcome) {
    const rows = shelfTitles.map((x) => {
      const m = x.price - x.cost;
      return `${x.name}: ${money(m)} gross margin × ${x.perWeek} copies/week = ${money(m * x.perWeek)} per week → ${money(m * x.perWeek * SLOT_WEEKS)} in ${SLOT_WEEKS} weeks.`;
    });
    return {
      verdict: `You gave the slot to ${outcome.raw.title.name}. Profit over ${SLOT_WEEKS} weeks: ${money(outcome.raw.profit)}.`,
      points: [
        ...rows,
        'Art Folio has the biggest gross margin per copy ($15) but only turns over once a week. Puzzle Playbook has a small $3 margin but sells 12 copies a week — high inventory turnover makes the same slot earn far more.',
        'The opportunity cost of picking the Art Folio is the $144 the Puzzle Playbook would have earned instead.',
      ],
      takeaway:
        'When space or stock budget is limited, judge a product by margin × how fast it sells (inventory turnover), not by margin per copy alone.',
    };
  },
};

export const BOOKSHOP_SCENARIOS = [bookPrice, bookOrder, bookMix, bookLead, bookCash, bookTurnover];
