# BizCraft

Short business puzzles with real money sense. Pick a food truck, bookshop or laundromat, read the numbers, make the call, then see exactly why it worked or didn't — in the words real owners use.

- **Plain HTML, CSS and JavaScript** (ES modules). No build step, no dependencies, no tracking, no accounts.
- **18 short lessons** across 3 businesses, each a 2–4 minute decision with real trade-offs.
- **Meta-progression**: every new best score pays coins; coins upgrade your persistent business (scene + stage name) from *Street Cart* to *Clean City Landmark*.
- **Object-only hi-bit pixel art**: drawn procedurally on small canvases (no external images, no people/animals/plants).
- **Learning design**: productive failure (decide first, explanation after), real domain vocabulary, and adaptive review that recommends your weakest completed lesson.

## Run it

The game loads its code as ES modules, which browsers block on `file://` pages, so it needs a local web server.

```bash
cd /home/omar/programming/bizcraft
npm run serve            # python3 -m http.server 8080  ->  http://localhost:8080
# or: python3 -m http.server 8123
```

Run the test suite (validator for all 18 scenarios, progression, save/load):

```bash
npm test
```

## How a lesson works

1. **Read the brief** — only the numbers you need: costs, demand and one decision to make.
2. **Make the call** — price, stock, capacity or a choice. You choose before you see the answer.
3. **See why** — the ledger, a chart of every possible answer, a plain-language explanation using the real term, and a rule of thumb.
4. **Unlock & grow** — 1★ unlocks the next lesson; new best scores pay coins; coins buy permanent upgrades.

No hints, no skip buttons, no paid answers. The simulation is deterministic: the same decision always produces the same outcome, so retries are fair and cause/effect is honest.

## Project layout

```
index.html                  app shell, top bar, glossary dialog
css/
  fonts.css                 @font-face rules (Silkscreen display + Space Grotesk UI/body; local woff2, works offline)
  styles.css                full visual system (dark navy + amber/teal; pixel headings, readable body text)
js/
  app.js                    router, screen rendering, events, glossary, dialog
  core/
    engine.js               deterministic evaluation, scoring, scenario validator
    demand.js               price-demand elasticity helpers
    ledger.js               ledger builder + money formatting
    progression.js          coins, unlocks, mastery (EMA), adaptive review, upgrades
    save.js                 versioned localStorage save, defensive hydration
  ui/
    art.js                  procedural pixel art scenes + sprite icons (canvas)
    view.js                 small HTML helpers (stars, chips, term links, scenes)
    audio.js                procedural WebAudio foley: taps, thuds, clinks and whooshes — no music (no audio files)
  content/
    glossary.js             25 terms with definitions and examples
    businesses.js           3 businesses, upgrade ladders, stage names
    scenarios/truck.js      Lunch Rush — 6 lessons
    scenarios/bookshop.js   Shelf Space — 6 lessons
    scenarios/laundromat.js Spin Cycle — 6 lessons
    index.js                collects scenarios, exposes lookups
tests/run-tests.mjs         node test suite (npm test)
assets/                     favicon + local fonts: Silkscreen (display) and Space Grotesk (all UI/body text), woff2 + OFL licence
```

## Editing content

Everything is data-driven. A scenario lives in `js/content/scenarios/<business>.js` and is a plain object:

```js
{
  id: 'truck-price', business: 'truck', order: 1,
  title: 'Price Check', kicker: 'Day one at Cedar Plaza',
  concepts: ['demand', 'price-sensitivity', 'revenue', 'profit', '...'],
  blurb: '...',                    // one-line description shown on the lesson card
  brief: { story: '...', facts: [{ label, value, note }], table: {...} },
  decisions: [ { id: 'price', type: 'number', label: '...', min: 4, max: 14, step: 0.5, default: 9, format: 'money' } ],
  live(decisions) { return [{ label, value, tone }]; },   // optional live arithmetic
  validate(decision) { return { ok, message }; },          // optional constraint (e.g. budget)
  evaluate(decision) {                                     // required, must be deterministic
    return { outcome: { ledger, metrics, bars }, score: { stars, detail }, explain: { verdict, points, takeaway } };
  },
}
```

- `type: 'number'` renders a stepper + range slider; `type: 'choice'` renders single-select option cards.
- **Scoring**: `score.stars` is 0–3. The validator checks that every scenario is winnable (3★ exists), non-trivial (lazy defaults don't win), deterministic, and that every glossary term is taught somewhere.
- **To add a lesson**: add the object to a scenario file's exported array, then run `npm test`. The lesson list, unlock chain, coins and review picker pick it up automatically.
- **To add a business**: add it to `js/content/businesses.js` (with 3 upgrades + stage names), a new scenarios file, register it in `js/content/index.js`, and add a scene painter in `js/ui/art.js`.

## Systems worth knowing

- **Deterministic engine** (`js/core/engine.js`): `hashString(id)` seeds each scenario; `evaluate()` is a pure function of (scenario, decisions, seed). `validateAll()` runs in the test suite and in dev to prove each scenario is solvable and has no dead ends.
- **Demand model** (`js/core/demand.js`): constant-elasticity demand `base × (price/basePrice)^(-elasticity)`, clamped and rounded.
- **Mastery + adaptive review**: each concept keeps an exponential moving average of performance; the home page's "Good next rep" picks the weakest completed lesson and lists the terms to revise.
- **Economy**: first-time stars pay 25/40/55 coins (1/2/3★); improving a best pays 15 coins per extra star; replays of a worse result never lower stars or pay again. Upgrades cost 40/90/160 per business and change the painted scene.
- **Art** (`js/ui/art.js`): scenes are 160×96 pixel canvases scaled with `image-rendering: pixelated`; `paintScene(canvas, kind, level, { rain })` draws everything procedurally. Object-only: no people, animals or plants.
- **Audio** (`js/ui/audio.js`): all sounds are synthesised with WebAudio as short percussive foley (filtered noise taps, thuds, clinks, a whoosh); no melodies, loops or audio files. The Sound toggle persists in the save.
- **Save**: single key `bizcraft-save-v1` in `localStorage`; `hydrate()` merges partial/corrupt data onto defaults so an old save never crashes the game. Settings → Reset progress wipes it.

## Accessibility & responsive notes

- Semantic landmarks, skip link, `aria-live` preview and validation, radiogroup keyboard support (arrow keys) for choices, native range inputs for numbers.
- Focus moves to the screen's `h1` on navigation (tabindex −1, no visual ring) and `prefers-reduced-motion` disables animations.
- Layout is single-column on phones, two-column from ~900 px. No horizontal overflow down to 360 px.
