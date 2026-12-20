import { BUSINESS_LIST, BUSINESSES, SCENARIOS_BY_ID, scenariosFor, previousScenario } from './content/index.js';
import { GLOSSARY, GLOSSARY_BY_ID, termName } from './content/glossary.js';
import { evaluate, checkDecisions, defaultDecisions } from './core/engine.js';
import { loadSave, persistSave, clearSave } from './core/save.js';
import {
  recordResult,
  isUnlocked,
  buyUpgrade,
  businessProgress,
  totalStars,
  pickReviewScenario,
  weakestTerms,
  starsFor,
} from './core/progression.js';
import { hashString } from './util/rng.js';
import { money } from './core/ledger.js';
import { paintAllScenes, iconImg } from './ui/art.js';
import { setSoundEnabled, sfx } from './ui/audio.js';
import {
  escapeHtml as esc,
  linkTerms,
  starsHtml,
  sceneHtml,
  conceptChips,
  metricsHtml,
  chartHtml,
  ledgerHtml,
  termsUsedHtml,
  glossaryBodyHtml,
} from './ui/view.js';

// ---------------------------------------------------------------------------
// State
// ---------------------------------------------------------------------------

let save = loadSave();
setSoundEnabled(save.settings.sound);

const MAX_STARS = 54; // 18 lessons × 3

let route = { name: 'home' };
// scenario routes add: { decisions, stage: 'brief'|'result', touched, result, coinsEarned, newBest, prevStars }

const app = document.getElementById('app');
const hud = document.getElementById('hud');
const dialog = document.getElementById('glossary-dialog');
const glossBody = document.getElementById('glossary-body');
const glossSearch = document.getElementById('glossary-search');
const toastEl = document.getElementById('toast');
let toastTimer = null;

function prefersReducedMotion() {
  return typeof window !== 'undefined' && window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function showToast(message) {
  if (!toastEl) return;
  toastEl.textContent = message;
  toastEl.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastEl.classList.remove('show'), 2400);
}

// ---------------------------------------------------------------------------
// Formatting helpers
// ---------------------------------------------------------------------------

function fmtDecisionNumber(decision, value) {
  if (value == null) return '—';
  if (decision.format === 'money') return money(value);
  return String(value);
}

function bizName(businessId) {
  return BUSINESSES[businessId]?.name ?? businessId;
}

function stageName(biz, level) {
  return biz.levels[Math.min(level, biz.levels.length - 1)]?.name ?? '';
}

function tableHtml(table) {
  if (!table) return '';
  return `<div class="table-wrap"><table class="data-table">
    <caption>${esc(table.title)}</caption>
    <thead><tr>${table.columns.map((c) => `<th scope="col">${esc(c)}</th>`).join('')}</tr></thead>
    <tbody>${table.rows.map((row) => `<tr>${row.map((cell) => `<td>${esc(cell)}</td>`).join('')}</tr>`).join('')}</tbody>
  </table></div>`;
}

// ---------------------------------------------------------------------------
// HUD
// ---------------------------------------------------------------------------

function renderHud() {
  if (!hud) return;
  const sound = !!save.settings.sound;
  hud.innerHTML = `
    <span class="hud-pill" title="Coins — earned from new best scores">${iconImg('coin', 2)}<span aria-label="${save.coins} coins">${save.coins}</span></span>
    <span class="hud-pill" title="Stars — 18 lessons, 3 stars each">${iconImg('star', 2)}<span aria-label="${totalStars(save)} of ${MAX_STARS} stars">${totalStars(save)}/${MAX_STARS}</span></span>
    <button type="button" class="hud-btn" data-action="sound" aria-pressed="${sound}" title="Toggle sound">${sound ? 'Sound on' : 'Sound off'}</button>
    <button type="button" class="hud-btn" data-action="glossary">Glossary</button>
  `;
}

// ---------------------------------------------------------------------------
// Screen: Home
// ---------------------------------------------------------------------------

function businessCardHtml(biz) {
  const p = businessProgress(save, biz.id);
  const lessons = scenariosFor(biz.id);
  const segments = lessons
    .map((s) => `<span class="${starsFor(save, s.id) >= 1 ? 'is-done' : ''}"></span>`)
    .join('');
  const label = p.completed >= lessons.length ? 'Replay' : p.completed > 0 ? 'Continue' : 'Play';
  return `<article class="biz-card" style="--biz-accent:${biz.accent}">
    ${sceneHtml(biz.id, p.level)}
    <div class="biz-body">
      <div class="biz-kind">${esc(biz.kind)}</div>
      <h3 class="biz-name">${esc(biz.name)}</h3>
      <p class="biz-blurb">${esc(biz.blurb)}</p>
      <div class="biz-progress" aria-hidden="true">${segments}</div>
      <div class="biz-meta">
        <span class="biz-stars">${iconImg('star', 2)} ${p.stars}/${p.maxStars} stars</span>
        <span class="biz-stage">${esc(stageName(biz, p.level))}</span>
      </div>
      <button type="button" class="btn btn-primary btn-block" data-action="open-business" data-id="${biz.id}">${label} · ${esc(biz.name)}</button>
    </div>
  </article>`;
}

function reviewCardHtml() {
  const review = pickReviewScenario(save);
  if (!review) {
    return `<section class="card review-card">
      <div class="kicker">How a lesson goes</div>
      <h2 class="review-title">About two minutes, start to finish.</h2>
      <p class="review-text">Read a short brief with only the numbers you need. Make one or two decisions — no hint buttons, no cheat codes. Run it, see the ledger and the chart, then read the real business reason behind the result.</p>
      <div class="review-row"><span class="muted">Pick a business above to begin. All three are open from the start.</span></div>
    </section>`;
  }
  const s = review.scenario;
  const weakConcepts = [...s.concepts]
    .sort((a, b) => (save.mastery?.[a]?.score ?? 0) - (save.mastery?.[b]?.score ?? 0))
    .slice(0, 2);
  const weakNames = weakConcepts.map((id) => termName(id)).join(' and ');
  return `<section class="card review-card" style="--biz-accent:${BUSINESSES[s.business].accent}">
    <div class="kicker">A good next rep</div>
    <h2 class="review-title">${esc(s.title)} <span class="muted">· ${esc(bizName(s.business))}</span></h2>
    <p class="review-text">Your weakest spot right now. Another run here strengthens ${esc(weakNames)} — the terms you have practiced least well so far.</p>
    <div class="review-row">
      ${conceptChips(s, 4)}
      <button type="button" class="btn btn-teal btn-small" data-action="open-scenario" data-id="${s.id}">Practice again</button>
    </div>
  </section>`;
}

function progressCardHtml() {
  const practiced = Object.values(save.mastery ?? {}).filter((m) => (m.plays ?? 0) > 0).length;
  const strong = Object.values(save.mastery ?? {}).filter((m) => (m.score ?? 0) >= 0.75).length;
  const weak = weakestTerms(save, 3).filter((w) => w.score < 0.75);
  const weakHtml = weak.length
    ? `<div class="muted" style="margin-top:12px">Terms to revisit</div>
       <div class="weak-terms">${weak
         .map((w) => `<button type="button" class="chip term-chip" data-action="term" data-term="${w.id}">${esc(termName(w.id))}</button>`)
         .join('')}</div>`
    : '';
  return `<section class="card">
    <h2 class="card-title">Your progress</h2>
    <div class="progress-rows">
      <div class="progress-row"><span>Stars earned</span><strong>${totalStars(save)} / ${MAX_STARS}</strong></div>
      <div class="progress-row"><span>Coins</span><strong>${save.coins}</strong></div>
      <div class="progress-row"><span>Terms practiced</span><strong>${practiced} / ${GLOSSARY.length}</strong></div>
      <div class="progress-row"><span>Terms you know well</span><strong>${strong} / ${GLOSSARY.length}</strong></div>
    </div>
    ${weakHtml}
    <details class="reset-box">
      <summary>Settings &amp; data</summary>
      <p>Progress is saved only in this browser. Resetting deletes stars, coins and upgrades.</p>
      <div class="reset-actions" data-reset-idle>
        <button type="button" class="link-btn link-danger" data-action="reset-request">Reset progress…</button>
      </div>
      <div class="reset-actions" data-reset-confirm hidden>
        <button type="button" class="btn btn-small" style="background:#5a1f2a;border-color:#ff6b7a;color:#ffd7dc" data-action="reset-confirm">Yes, delete everything</button>
        <button type="button" class="btn btn-small btn-ghost" data-action="reset-cancel">Cancel</button>
      </div>
    </details>
  </section>`;
}

function renderHome() {
  const bizCards = BUSINESS_LIST.map(businessCardHtml).join('');
  app.innerHTML = `
    <section class="hero">
      <div class="hero-copy">
        <p class="eyebrow">Learn business by running one</p>
        <h1 id="view-title" tabindex="-1">Small business puzzles. Real money sense.</h1>
        <p class="lede">Pick a business, read the numbers, make the call — then see exactly why it worked or didn’t, in the words real owners use. Short lessons. No cheat codes.</p>
        <div class="hero-actions">
          <button type="button" class="btn btn-primary" data-action="scroll-biz">Choose a business ↓</button>
          <a class="btn btn-ghost" href="#how">How it works</a>
        </div>
        <div class="hero-meta">
          <span>${iconImg('check', 2)} 18 short lessons</span>
          <span>${iconImg('coin', 2)} 3 businesses to grow</span>
        </div>
      </div>
      ${sceneHtml('hero', 0, 'hero-art')}
    </section>

    <section class="steps" id="how" aria-label="How BizCraft works">
      <div class="step">
        <div class="step-num">01</div>
        <h3>Read the brief</h3>
        <p>Only the numbers you need: costs, demand and a decision to make. No textbook chapter first.</p>
      </div>
      <div class="step">
        <div class="step-num">02</div>
        <h3>Make the call</h3>
        <p>Set a price, order stock, hire capacity. You choose before you see the answer — that’s where the thinking happens.</p>
      </div>
      <div class="step">
        <div class="step-num">03</div>
        <h3>See why</h3>
        <p>The ledger, a chart and a plain explanation using the real term: contribution margin, cash flow, break-even point.</p>
      </div>
    </section>

    <section id="biz-section" aria-labelledby="pick-title">
      <div class="section-head">
        <h2 id="pick-title">Pick a business</h2>
        <span class="section-note">All three are open from lesson one.</span>
      </div>
      <div class="biz-grid">${bizCards}</div>
    </section>

    <div class="home-lower">
      ${reviewCardHtml()}
      ${progressCardHtml()}
    </div>
  `;
}

// ---------------------------------------------------------------------------
// Screen: Business map
// ---------------------------------------------------------------------------

function lessonCardHtml(scenario, biz) {
  const unlocked = isUnlocked(save, scenario);
  const stars = starsFor(save, scenario.id);
  const done = stars >= 1;
  const state = done ? 'is-done' : unlocked ? 'is-available' : 'is-locked';
  let footLeft;
  if (done) footLeft = `<span class="lesson-status">${starsHtml(stars, { size: 2, label: false })} best: ${stars}/3</span>`;
  else if (unlocked) footLeft = `<span class="lesson-status">${iconImg('check', 2)} Ready to try</span>`;
  else footLeft = '<span></span>';
  let actionHtml;
  if (unlocked) {
    actionHtml = `<button type="button" class="btn btn-small ${done ? 'btn-ghost' : 'btn-primary'}" data-action="open-scenario" data-id="${scenario.id}">${done ? 'Replay' : 'Start lesson'}</button>`;
  } else {
    actionHtml = `<span class="lesson-status">${iconImg('lock', 2)} Pass lesson ${scenario.order - 1} to unlock</span>`;
  }
  return `<li>
    <article class="lesson-card ${state}">
      <div class="lesson-num" aria-hidden="true">${unlocked ? String(scenario.order).padStart(2, '0') : iconImg('lock', 2)}</div>
      <div class="lesson-main">
        <div class="lesson-kicker">Lesson ${scenario.order} · ${esc(scenario.kicker)}</div>
        <h3 class="lesson-title">${esc(scenario.title)}</h3>
        <p class="lesson-blurb">${esc(scenario.blurb)}</p>
        <div>${conceptChips(scenario, 3)}</div>
        <div class="lesson-foot">${footLeft}${actionHtml}</div>
      </div>
    </article>
  </li>`;
}

function upgradePanelHtml(biz, level) {
  const items = biz.upgrades
    .map((u, i) => {
      const state = level > i ? 'is-done' : level === i ? 'is-next' : '';
      return `<li class="upgrade-item ${state}">
        <span class="upgrade-dot" aria-hidden="true"></span>
        <div class="upgrade-text">
          <div class="upgrade-name">${esc(u.name)}</div>
          <div class="upgrade-blurb">${esc(u.blurb)}</div>
        </div>
        <span class="upgrade-cost">${iconImg('coin', 2)} ${u.cost}</span>
      </li>`;
    })
    .join('');
  const next = biz.upgrades[level];
  let buyHtml;
  if (!next) {
    buyHtml = `<p class="upgrade-note">${iconImg('check', 2)} Fully upgraded — this place is yours.</p>`;
  } else if (save.coins < next.cost) {
    buyHtml = `<button type="button" class="btn btn-teal btn-small" disabled>${iconImg('coin', 2)} Upgrade — ${next.cost}</button>
      <span class="upgrade-note">Need ${next.cost - save.coins} more coins — improve a score.</span>`;
  } else {
    buyHtml = `<button type="button" class="btn btn-teal btn-small" data-action="upgrade" data-id="${biz.id}">${iconImg('coin', 2)} Upgrade — ${next.cost}</button>
      <span class="upgrade-note">You have ${save.coins} coins.</span>`;
  }
  return `<div class="card upgrade-panel">
    <h2>Build your ${esc(biz.kind.toLowerCase())}</h2>
    <p>Coins come from new best scores. Spend them to grow the place — each upgrade changes the scene and your stage name.</p>
    <ol class="upgrade-list">${items}</ol>
    <div class="upgrade-buy">${buyHtml}</div>
  </div>`;
}

function renderBusiness() {
  const biz = BUSINESSES[route.bizId];
  const p = businessProgress(save, biz.id);
  const lessons = scenariosFor(biz.id);
  const stage = stageName(biz, p.level);
  app.innerHTML = `<div style="--biz-accent:${biz.accent}">
    <div class="back-row"><button type="button" class="btn btn-ghost btn-small" data-action="home">← All businesses</button></div>
    <header class="biz-head">
      <div>
        <p class="kicker">${esc(biz.kind)} · Stage ${p.level + 1}: ${esc(stage)}</p>
        <h1 id="view-title" tabindex="-1">${esc(biz.name)}</h1>
        <p class="biz-sub">${esc(biz.tagline)} ${esc(biz.blurb)}</p>
      </div>
      <div class="biz-head-stars" title="Best stars earned in this business">${iconImg('star', 2)} ${p.stars} / ${p.maxStars} stars</div>
    </header>
    <div class="biz-hero-grid">
      ${sceneHtml(biz.id, p.level)}
      ${upgradePanelHtml(biz, p.level)}
    </div>
    <div class="section-head">
      <h2>Lessons</h2>
      <span class="section-note">${p.completed} of ${lessons.length} done · score 1 star or more to unlock the next</span>
    </div>
    <ol class="lesson-list">${lessons.map((s) => lessonCardHtml(s, biz)).join('')}</ol>
  </div>`;
}

// ---------------------------------------------------------------------------
// Screen: Scenario brief
// ---------------------------------------------------------------------------

function decisionHtml(d, decisions) {
  const value = decisions[d.id];
  if (d.type === 'choice') {
    return `<div class="decision" data-decision="${d.id}">
      <div class="d-label" id="lbl-${d.id}">${esc(d.label)}</div>
      <div class="choices" role="radiogroup" aria-labelledby="lbl-${d.id}">
        ${d.options
          .map((o) => {
            const checked = value != null && String(value) === String(o.value);
            return `<button type="button" class="choice" role="radio" aria-checked="${checked}" tabindex="${checked || (value == null && o === d.options[0]) ? 0 : -1}" data-action="choose" data-dec="${d.id}" data-val="${esc(String(o.value))}">
              <span class="radio-dot" aria-hidden="true"></span>
              <span class="choice-text">
                <span class="choice-title">${esc(o.label)}</span>
                ${o.desc ? `<span class="choice-desc">${esc(o.desc)}</span>` : ''}
              </span>
            </button>`;
          })
          .join('')}
      </div>
      ${d.hint ? `<p class="hint">${esc(d.hint)}</p>` : ''}
    </div>`;
  }
  return `<div class="decision" data-decision="${d.id}">
    <label class="d-label" for="input-${d.id}">${esc(d.label)}</label>
    <div class="stepper">
      <button type="button" class="step-btn" data-action="step" data-dec="${d.id}" data-dir="-1" aria-label="Decrease: ${esc(d.label)}">−</button>
      <div class="d-value">
        <span class="d-number" data-display="${d.id}">${esc(fmtDecisionNumber(d, value))}</span>
        ${d.suffix ? `<span class="d-suffix">${esc(d.suffix)}</span>` : ''}
      </div>
      <button type="button" class="step-btn" data-action="step" data-dec="${d.id}" data-dir="1" aria-label="Increase: ${esc(d.label)}">+</button>
    </div>
    <input class="range" type="range" id="input-${d.id}" data-dec="${d.id}" min="${d.min}" max="${d.max}" step="${d.step}" value="${value}" aria-valuetext="${esc(fmtDecisionNumber(d, value))}">
    <div class="range-ends"><span>${esc(fmtDecisionNumber(d, d.min))}</span><span>${esc(fmtDecisionNumber(d, d.max))}</span></div>
    ${d.hint ? `<p class="hint">${esc(d.hint)}</p>` : ''}
  </div>`;
}

function renderScenario() {
  const s = SCENARIOS_BY_ID[route.scenarioId];
  if (!s) {
    route = { name: 'home' };
    return renderHome();
  }
  if (route.stage === 'result') return renderResult(s);

  const biz = BUSINESSES[s.business];
  const level = save.businesses[s.business]?.level ?? 0;
  const lessons = scenariosFor(s.business);
  app.innerHTML = `<div style="--biz-accent:${biz.accent}">
    <div class="back-row"><button type="button" class="btn btn-ghost btn-small" data-action="open-business" data-id="${biz.id}">← ${esc(biz.name)}</button></div>
    <header class="scenario-head">
      <p class="kicker">Lesson ${s.order} of ${lessons.length} · ${esc(s.kicker)}</p>
      <h1 id="view-title" tabindex="-1">${esc(s.title)}</h1>
    </header>
    <div class="scenario-grid">
      <section class="brief-panel" aria-label="The brief">
        <p class="story">${linkTerms(s.brief.story)}</p>
        <div class="facts">
          ${s.brief.facts
            .map(
              (f) => `<div class="fact">
                <div class="fact-label">${esc(f.label)}</div>
                <div class="fact-value">${esc(f.value)}</div>
                ${f.note ? `<div class="fact-note">${esc(f.note)}</div>` : ''}
              </div>`
            )
            .join('')}
        </div>
        ${tableHtml(s.brief.table)}
      </section>
      <section class="decide-panel" aria-label="Your decision">
        ${sceneHtml(biz.id, level, '', s.rain ? 'rain' : '')}
        <div class="decisions">${s.decisions.map((d) => decisionHtml(d, route.decisions)).join('')}</div>
        <div class="live-preview" id="live-preview" aria-live="polite"></div>
        <p class="validation" id="validation" role="alert" tabindex="-1"></p>
        <div class="run-row">
          <button type="button" class="btn btn-primary btn-block" id="run-btn" data-action="run">Run the numbers</button>
          <p class="run-note">No hints, no cheat codes — just cause and effect. You can retry free.</p>
        </div>
      </section>
    </div>
  </div>`;
  syncDecisionUI(s);
}

// ---------------------------------------------------------------------------
// Screen: Result
// ---------------------------------------------------------------------------

function renderResult(s) {
  const biz = BUSINESSES[s.business];
  const level = save.businesses[s.business]?.level ?? 0;
  const { outcome, score, explain } = route.result;
  const stars = score.stars;
  const lessons = scenariosFor(s.business);
  const next = lessons.find((x) => x.order === s.order + 1);
  const canNext = next && stars >= 1;

  let actions = `<button type="button" class="btn ${stars < 3 ? 'btn-primary' : 'btn-ghost'}" data-action="retry">Try again</button>`;
  if (canNext) {
    actions += `<button type="button" class="btn btn-teal" data-action="open-scenario" data-id="${next.id}">Next lesson: ${esc(next.title)} →</button>`;
  } else if (next && stars === 0) {
    actions += `<span class="run-note" style="align-self:center">Earn at least 1 star to unlock “${esc(next.title)}”.</span>`;
  }
  actions += `<button type="button" class="btn btn-ghost" data-action="open-business" data-id="${biz.id}">Back to ${esc(biz.name)}</button>`;

  let coinsHtml = '';
  if (route.coinsEarned > 0) {
    coinsHtml = `<span class="coin-pop">${iconImg('coin', 2)} +${route.coinsEarned} coins${route.newBest ? ' · new best' : ''}</span>`;
  } else if (stars > 0 && route.prevStars > stars) {
    coinsHtml = `<span class="result-score-text">Best stays at ${route.prevStars}/3</span>`;
  }

  app.innerHTML = `<div style="--biz-accent:${biz.accent}">
    <div class="result-top">
      <div class="result-top-left">
        <p class="kicker">Lesson ${s.order} · ${esc(s.kicker)} · ${esc(biz.name)}</p>
        <h1 id="view-title" tabindex="-1">${esc(s.title)}</h1>
        <p class="result-verdict">${linkTerms(explain.verdict)}</p>
      </div>
      <div class="result-top-right">
        ${starsHtml(stars, { animate: true, size: 4 })}
        <div class="result-score-text">${stars} of 3 stars${stars === 3 ? ' · solved' : stars > 0 ? ' · good, not best' : ' · try again'}</div>
        ${coinsHtml}
      </div>
    </div>
    <div class="result-actions">${actions}</div>
    <div class="result-grid">
      <div class="result-main">
        ${metricsHtml(outcome.metrics)}
        ${chartHtml(outcome.bars)}
        <section class="card explain-card">
          <h2 class="card-title">Why it happened</h2>
          <ul class="explain-points">${explain.points.map((p) => `<li>${linkTerms(p)}</li>`).join('')}</ul>
          <div class="takeaway">
            <div class="takeaway-label">Rule of thumb</div>
            <p>${linkTerms(explain.takeaway)}</p>
          </div>
        </section>
        ${termsUsedHtml(s)}
      </div>
      <aside class="result-side">
        <div class="card best-box">
          <h2 class="card-title">How close were you?</h2>
          <p>${linkTerms(score.detail)}</p>
        </div>
        ${ledgerHtml(outcome.ledger)}
      </aside>
    </div>
  </div>`;

  // Redraw this business's scene at its current level behind the result? Not needed.
  void level;
}

// ---------------------------------------------------------------------------
// Scenario interactions
// ---------------------------------------------------------------------------

function currentScenario() {
  return route.name === 'scenario' ? SCENARIOS_BY_ID[route.scenarioId] : null;
}

function syncDecisionUI(s) {
  if (route.name !== 'scenario' || route.stage !== 'brief' || !s) return;
  for (const d of s.decisions) {
    if (d.type === 'choice') {
      const btns = app.querySelectorAll(`.choice[data-dec="${d.id}"]`);
      btns.forEach((b) => {
        const on = route.decisions[d.id] != null && String(route.decisions[d.id]) === b.dataset.val;
        b.setAttribute('aria-checked', String(on));
        b.tabIndex = on || (route.decisions[d.id] == null && b === btns[0]) ? 0 : -1;
      });
    } else {
      const v = route.decisions[d.id];
      const disp = app.querySelector(`[data-display="${d.id}"]`);
      if (disp) disp.textContent = fmtDecisionNumber(d, v);
      const range = app.querySelector(`input[data-dec="${d.id}"]`);
      if (range) {
        if (Number(range.value) !== v) range.value = String(v);
        range.setAttribute('aria-valuetext', fmtDecisionNumber(d, v));
      }
    }
  }
  const liveEl = app.querySelector('#live-preview');
  if (liveEl) {
    const live = typeof s.live === 'function' ? s.live(route.decisions) : null;
    liveEl.innerHTML = (live ?? [])
      .map(
        (item) => `<div class="live-item ${item.tone ? `tone-${item.tone}` : ''}">
          <div class="live-label">${esc(item.label)}</div>
          <div class="live-value">${esc(item.value)}</div>
        </div>`
      )
      .join('');
  }
  const valEl = app.querySelector('#validation');
  if (valEl) {
    const check = checkDecisions(s, route.decisions);
    valEl.textContent = !check.ok && route.touched ? check.message ?? 'Double-check your decision.' : '';
  }
}

function stepDecision(decId, dir) {
  const s = currentScenario();
  if (!s || route.stage !== 'brief') return;
  const d = s.decisions.find((x) => x.id === decId);
  if (!d || d.type !== 'number') return;
  const steps = Math.round((route.decisions[decId] - d.min) / d.step) + dir;
  const maxSteps = Math.round((d.max - d.min) / d.step);
  const clamped = Math.max(0, Math.min(maxSteps, steps));
  const nextVal = Math.round((d.min + clamped * d.step) * 1e6) / 1e6;
  route.decisions[decId] = nextVal;
  route.touched = true;
  sfx('step');
  syncDecisionUI(s);
}

function chooseOption(decId, valStr) {
  const s = currentScenario();
  if (!s || route.stage !== 'brief') return;
  const d = s.decisions.find((x) => x.id === decId);
  if (!d || d.type !== 'choice') return;
  const option = d.options.find((o) => String(o.value) === valStr);
  if (!option) return;
  const already = route.decisions[decId] === option.value;
  route.decisions[decId] = option.value;
  route.touched = true;
  if (!already) sfx('select');
  syncDecisionUI(s);
}

function runScenario() {
  const s = currentScenario();
  if (!s || route.stage !== 'brief') return;
  route.touched = true;
  const check = checkDecisions(s, route.decisions);
  if (!check.ok) {
    syncDecisionUI(s);
    const valEl = app.querySelector('#validation');
    if (valEl) valEl.focus({ preventScroll: false });
    return;
  }
  const seed = hashString(s.id);
  const result = evaluate(s, route.decisions, seed);
  const rec = recordResult(save, s, result.score.stars);
  save = rec.save;
  persistSave(save);
  route.stage = 'result';
  route.result = result;
  route.coinsEarned = rec.coinsEarned;
  route.newBest = rec.newBest;
  route.prevStars = rec.prevStars;

  renderHud();
  const stars = result.score.stars;
  sfx(stars === 3 ? 'win' : stars >= 1 ? 'good' : 'lose');
  if (rec.coinsEarned > 0) setTimeout(() => sfx('coin'), 420);
  render();
}

function retryScenario() {
  const s = currentScenario();
  if (!s) return;
  route.stage = 'brief';
  route.result = null;
  route.touched = false;
  route.coinsEarned = 0;
  route.newBest = false;
  render();
}

// ---------------------------------------------------------------------------
// Navigation
// ---------------------------------------------------------------------------

function goHome() {
  route = { name: 'home' };
  render();
}

function openBusiness(bizId) {
  if (!BUSINESSES[bizId]) return;
  route = { name: 'business', bizId };
  render();
}

function openScenario(scenarioId) {
  const s = SCENARIOS_BY_ID[scenarioId];
  if (!s) return;
  if (!isUnlocked(save, s)) {
    const prev = previousScenario(s);
    showToast(`Pass “${prev?.title ?? 'the earlier lesson'}” first to unlock this.`);
    sfx('click');
    return;
  }
  route = {
    name: 'scenario',
    scenarioId,
    decisions: defaultDecisions(s),
    stage: 'brief',
    touched: false,
    result: null,
    coinsEarned: 0,
    newBest: false,
    prevStars: 0,
  };
  render();
}

function upgradeBusiness(bizId) {
  const res = buyUpgrade(save, bizId);
  if (!res.ok) {
    showToast(res.reason);
    sfx('click');
    return;
  }
  save = res.save;
  persistSave(save);
  renderHud();
  sfx('upgrade');
  showToast(`Upgraded: ${res.upgrade.name}!`);
  render();
}

function toggleSound() {
  save = { ...save, settings: { ...save.settings, sound: !save.settings.sound } };
  setSoundEnabled(save.settings.sound);
  persistSave(save);
  renderHud();
  if (save.settings.sound) sfx('select');
  showToast(save.settings.sound ? 'Sound on' : 'Sound off');
}

// ---------------------------------------------------------------------------
// Glossary modal
// ---------------------------------------------------------------------------

function filterGlossary(query) {
  const q = query.trim().toLowerCase();
  glossBody.querySelectorAll('.gloss-group').forEach((group) => {
    let visible = 0;
    group.querySelectorAll('.gloss-item').forEach((item) => {
      const hit = !q || item.textContent.toLowerCase().includes(q);
      item.classList.toggle('gloss-hidden', !hit);
      if (hit) visible++;
    });
    group.classList.toggle('gloss-hidden', visible === 0);
    group.style.display = visible === 0 ? 'none' : '';
  });
}

function openGlossary(termId) {
  if (!dialog) return;
  glossBody.querySelectorAll('.gloss-item.is-target').forEach((el) => el.classList.remove('is-target'));
  glossSearch.value = '';
  filterGlossary('');
  let target = null;
  if (termId && GLOSSARY_BY_ID[termId]) {
    target = glossBody.querySelector(`[data-gloss="${termId}"]`);
    if (target) target.classList.add('is-target');
  }
  if (typeof dialog.showModal === 'function') {
    if (!dialog.open) dialog.showModal();
  } else {
    dialog.setAttribute('open', '');
  }
  if (target) {
    requestAnimationFrame(() => target.scrollIntoView({ block: 'center' }));
  } else {
    glossBody.scrollTop = 0;
  }
  sfx('click');
}

function closeGlossary() {
  if (!dialog) return;
  if (typeof dialog.close === 'function') dialog.close();
  else dialog.removeAttribute('open');
}

// ---------------------------------------------------------------------------
// Render dispatcher + event wiring
// ---------------------------------------------------------------------------

function render() {
  if (route.name === 'home') {
    document.title = 'BizCraft — learn business by running one';
    renderHome();
  } else if (route.name === 'business') {
    const biz = BUSINESSES[route.bizId];
    document.title = `${biz?.name ?? 'Business'} — BizCraft`;
    renderBusiness();
  } else if (route.name === 'scenario') {
    const s = SCENARIOS_BY_ID[route.scenarioId];
    document.title = `${s?.title ?? 'Lesson'} — BizCraft`;
    renderScenario();
  }
  renderHud();
  paintAllScenes(app);
  const title = app.querySelector('h1');
  if (title) {
    title.focus({ preventScroll: true });
  }
  window.scrollTo(0, 0);
}

function handleAction(action, el) {
  switch (action) {
    case 'home':
      sfx('click');
      goHome();
      break;
    case 'scroll-biz': {
      sfx('click');
      const target = document.getElementById('biz-section');
      if (target) target.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth', block: 'start' });
      break;
    }
    case 'open-business':
      sfx('click');
      openBusiness(el.dataset.id);
      break;
    case 'open-scenario':
      sfx('select');
      openScenario(el.dataset.id);
      break;
    case 'run':
      runScenario();
      break;
    case 'retry':
      sfx('click');
      retryScenario();
      break;
    case 'step':
      stepDecision(el.dataset.dec, Number(el.dataset.dir));
      break;
    case 'choose':
      chooseOption(el.dataset.dec, el.dataset.val);
      break;
    case 'upgrade':
      upgradeBusiness(el.dataset.id);
      break;
    case 'sound':
      toggleSound();
      break;
    case 'glossary':
      openGlossary();
      break;
    case 'term':
      openGlossary(el.dataset.term);
      break;
    case 'close-glossary':
      closeGlossary();
      break;
    case 'reset-request': {
      const card = el.closest('.reset-box');
      if (card) {
        card.querySelector('[data-reset-idle]').hidden = true;
        card.querySelector('[data-reset-confirm]').hidden = false;
        card.querySelector('[data-action="reset-confirm"]')?.focus();
      }
      sfx('click');
      break;
    }
    case 'reset-cancel': {
      const card = el.closest('.reset-box');
      if (card) {
        card.querySelector('[data-reset-idle]').hidden = false;
        card.querySelector('[data-reset-confirm]').hidden = true;
        card.querySelector('[data-action="reset-request"]')?.focus();
      }
      sfx('click');
      break;
    }
    case 'reset-confirm':
      save = clearSave();
      setSoundEnabled(save.settings.sound);
      showToast('Progress reset. Fresh start!');
      sfx('click');
      goHome();
      break;
    default:
      break;
  }
}

document.addEventListener('click', (e) => {
  const actionEl = e.target.closest?.('[data-action]');
  if (actionEl) {
    if (actionEl.tagName === 'A') e.preventDefault();
    handleAction(actionEl.dataset.action, actionEl);
    return;
  }
  if (dialog && e.target === dialog) closeGlossary();
});

app.addEventListener('input', (e) => {
  const input = e.target.closest?.('input[data-dec]');
  if (!input) return;
  const s = currentScenario();
  if (!s || route.stage !== 'brief') return;
  const d = s.decisions.find((x) => x.id === input.dataset.dec);
  if (!d || d.type !== 'number') return;
  const value = Number(input.value);
  if (Number.isNaN(value)) return;
  route.decisions[d.id] = value;
  route.touched = true;
  syncDecisionUI(s);
});

document.addEventListener('keydown', (e) => {
  const choice = e.target.closest?.('.choice');
  if (choice) {
    const keys = ['ArrowDown', 'ArrowUp', 'ArrowLeft', 'ArrowRight', 'Home', 'End'];
    if (keys.includes(e.key)) {
      const group = choice.closest('.choices');
      if (!group) return;
      e.preventDefault();
      const items = [...group.querySelectorAll('.choice')];
      let idx = items.indexOf(choice);
      if (e.key === 'ArrowDown' || e.key === 'ArrowRight') idx = (idx + 1) % items.length;
      else if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') idx = (idx - 1 + items.length) % items.length;
      else if (e.key === 'Home') idx = 0;
      else if (e.key === 'End') idx = items.length - 1;
      const next = items[idx];
      if (next) {
        chooseOption(next.dataset.dec, next.dataset.val);
        next.focus();
      }
      return;
    }
  }
  // Escape fallback for browsers without native dialog handling
  if (e.key === 'Escape' && dialog?.open) closeGlossary();
});

if (glossBody) glossBody.innerHTML = glossaryBodyHtml();
if (glossSearch) {
  glossSearch.addEventListener('input', () => filterGlossary(glossSearch.value));
  glossSearch.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') e.preventDefault();
  });
}

// ---------------------------------------------------------------------------
// Start
// ---------------------------------------------------------------------------

renderHud();
render();
