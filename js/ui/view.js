import { GLOSSARY, GLOSSARY_BY_ID, termName } from '../content/glossary.js';
import { money } from '../core/ledger.js';
import { iconImg } from './art.js';

// ---------------------------------------------------------------------------
// Text helpers
// ---------------------------------------------------------------------------

export function escapeHtml(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

const aliasPairs = [];
for (const g of GLOSSARY) {
  for (const alias of g.aliases) aliasPairs.push([alias.toLowerCase(), g.id]);
}
const ALIAS_MAP = new Map(aliasPairs);
const ALIAS_RE = new RegExp(
  `(?<![\\w-])(${[...ALIAS_MAP.keys()]
    .sort((a, b) => b.length - a.length)
    .map(escapeRegExp)
    .join('|')})(?![\\w-])`,
  'gi'
);

/**
 * Turn glossary terms inside plain text into clickable term buttons.
 * Only the first occurrence of each term gets a link, so sentences stay readable.
 */
export function linkTerms(text) {
  const raw = String(text ?? '');
  let out = '';
  let last = 0;
  let match;
  const linked = new Set();
  ALIAS_RE.lastIndex = 0;
  while ((match = ALIAS_RE.exec(raw))) {
    const id = ALIAS_MAP.get(match[0].toLowerCase());
    out += escapeHtml(raw.slice(last, match.index));
    if (id && !linked.has(id)) {
      linked.add(id);
      out += `<button type="button" class="term" data-action="term" data-term="${id}">${escapeHtml(match[0])}</button>`;
    } else {
      out += escapeHtml(match[0]);
    }
    last = match.index + match[0].length;
  }
  out += escapeHtml(raw.slice(last));
  return out;
}

/** Same as linkTerms but for plain HTML strings (text is escaped first). */
export function plain(text) {
  return escapeHtml(text);
}

// ---------------------------------------------------------------------------
// Small view pieces
// ---------------------------------------------------------------------------

export function starsHtml(stars, { animate = false, empty = true, label = true, size = 3 } = {}) {
  let html = `<span class="stars${animate ? ' stars-pop' : ''}" role="img" aria-label="${stars} out of 3 stars">`;
  for (let i = 0; i < 3; i++) {
    const filled = i < stars;
    if (!filled && !empty) continue;
    const img = iconImg(filled ? 'star' : 'starEmpty', size, `icon star${filled ? ' is-on' : ''}`);
    html += animate && filled ? `<span class="star-slot" style="animation-delay:${i * 0.16}s">${img}</span>` : img;
  }
  html += '</span>';
  if (label) html += `<span class="sr-only">${stars} / 3</span>`;
  return html;
}

export function sceneHtml(kind, level = 0, cls = '', weather = '') {
  const aria = `${escapeHtml(sceneLabel(kind, level))}${weather ? ' in the rain' : ''}`;
  return `<div class="scene-frame ${cls}"><canvas data-scene="${kind}" data-level="${level}"${weather ? ` data-weather="${escapeHtml(weather)}"` : ''} width="160" height="96" role="img" aria-label="${aria}"></canvas></div>`;
}

function sceneLabel(kind, level) {
  const names = {
    truck: ['food truck with a serving window', 'food truck with an awning and sign', 'food truck with string lights and a grill cart', 'busy corner food truck with crates, bollards and a board'],
    bookshop: ['bookshop with a glowing display window', 'bookshop with an awning and open sign', 'bookshop with a reading nook in the window', 'two-floor bookshop with a lantern and more windows'],
    laundromat: ['laundromat with three washers in the window', 'laundromat with a coin changer and sign lights', 'laundromat with four washers in the window', 'laundromat with an awning and drop-off counter'],
    hero: ['night street with a bookshop, a food truck and a laundromat'],
  };
  if (kind === 'hero') return 'Pixel art night street: a bookshop, a food truck and a laundromat';
  const stage = names[kind]?.[Math.max(0, Math.min(3, level))] ?? 'pixel art shop';
  return `Pixel art ${stage}`;
}

export function conceptChips(scenario, max = 4) {
  const ids = scenario.concepts.slice(0, max);
  return `<span class="chips">${ids
    .map((id) => `<button type="button" class="chip term-chip" data-action="term" data-term="${id}">${escapeHtml(termName(id))}</button>`)
    .join('')}${scenario.concepts.length > max ? `<span class="chip chip-muted">+${scenario.concepts.length - max}</span>` : ''}</span>`;
}

export function metricsHtml(metrics) {
  return `<div class="metrics">${metrics
    .map((m) => {
      const tone = m.tone === 'good' ? ' metric-good' : m.tone === 'bad' ? ' metric-bad' : '';
      return `<div class="metric${tone}">
        <div class="metric-label">${escapeHtml(m.label)}</div>
        <div class="metric-value">${escapeHtml(m.value)}</div>
        ${m.sub ? `<div class="metric-sub">${escapeHtml(m.sub)}</div>` : ''}
      </div>`;
    })
    .join('')}</div>`;
}

export function chartHtml(bars) {
  if (!bars || !bars.items?.length) return '';
  const maxAbs = Math.max(1, ...bars.items.map((i) => Math.abs(i.value)));
  const rows = bars.items
    .map((item) => {
      const width = Math.max(3, Math.round((Math.abs(item.value) / maxAbs) * 100));
      const cls = item.value < 0 ? 'bar-neg' : item.highlight ? 'bar-hi' : 'bar-pos';
      return `<div class="bar-row${item.highlight ? ' is-hi' : ''}">
        <span class="bar-label">${escapeHtml(item.label)}</span>
        <span class="bar-track"><span class="bar-fill ${cls}" style="width:${width}%"></span></span>
        <span class="bar-val">${escapeHtml(item.display ?? money(item.value))}</span>
      </div>`;
    })
    .join('');
  return `<div class="bars" role="img" aria-label="${escapeHtml(bars.title)}">
    <div class="bars-title">${iconImg('chart', 2)} ${escapeHtml(bars.title)}</div>
    ${rows}
  </div>`;
}

export function ledgerHtml(ledger) {
  if (!ledger?.entries?.length) return '';
  const days = [];
  const seen = new Map();
  for (const e of ledger.entries) {
    const key = e.day == null ? '' : String(e.day);
    if (!seen.has(key)) {
      seen.set(key, []);
      days.push([key, seen.get(key)]);
    }
    seen.get(key).push(e);
  }
  const showHeadings = days.some(([k]) => k !== '');
  let html = '<div class="ledger"><div class="ledger-title">The money, line by line</div>';
  for (const [day, entries] of days) {
    if (showHeadings && day) html += `<div class="ledger-day">${escapeHtml(day)}</div>`;
    html += entries
      .map((e) => {
        const pos = e.amount >= 0;
        return `<div class="ledger-row">
          <span class="ledger-label">${escapeHtml(e.label)}</span>
          <span class="ledger-amt ${pos ? 'amt-pos' : 'amt-neg'}">${pos ? '+' : ''}${money(e.amount)}</span>
        </div>`;
      })
      .join('');
  }
  const totals = ledger.totals ?? null;
  if (totals) {
    html += `<div class="ledger-total">
      <span>Net result</span>
      <span class="${totals.netProfit >= 0 ? 'amt-pos' : 'amt-neg'}">${money(totals.netProfit)}</span>
    </div>`;
  }
  html += '</div>';
  return html;
}

export function termsUsedHtml(scenario) {
  return `<div class="terms-used">
    <div class="terms-used-title">Terms in this lesson</div>
    <div class="terms-used-list">
      ${scenario.concepts
        .map((id) => {
          const g = GLOSSARY_BY_ID[id];
          return `<button type="button" class="term-card" data-action="term" data-term="${id}">
            <strong>${escapeHtml(g.term)}</strong>
            <span>${escapeHtml(g.short)}</span>
          </button>`;
        })
        .join('')}
    </div>
  </div>`;
}

export function glossaryBodyHtml() {
  const groups = [];
  for (const g of GLOSSARY) {
    let group = groups.find((x) => x.name === g.group);
    if (!group) {
      group = { name: g.group, items: [] };
      groups.push(group);
    }
    group.items.push(g);
  }
  return groups
    .map(
      (group) => `<section class="gloss-group">
        <h3>${escapeHtml(group.name)}</h3>
        ${group.items
          .map(
            (g) => `<div class="gloss-item" id="gloss-${g.id}" data-gloss="${g.id}">
              <div class="gloss-term">${escapeHtml(g.term)}</div>
              <p class="gloss-short">${escapeHtml(g.short)}</p>
              <p class="gloss-example"><span>For example</span> ${escapeHtml(g.example)}</p>
            </div>`
          )
          .join('')}
      </section>`
    )
    .join('');
}
