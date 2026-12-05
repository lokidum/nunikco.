// node --test automation/pages/demos/landscaping.test.js
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import * as L from './landscaping.logic.js';

const spec = JSON.parse(readFileSync(fileURLToPath(new URL('../content/landscaping.workflow.json', import.meta.url)), 'utf8'));
const staticHtml = readFileSync(fileURLToPath(new URL('../content/landscaping.demo.html', import.meta.url)), 'utf8');
const unescape = (s) => s.replace(/&amp;/g, '&').replace(/&#39;/g, "'").replace(/&quot;/g, '"');
const textOf = (html) => unescape(html.replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();
const ALL = L.TYPES.flatMap((t) => L.BUDGETS.flatMap((b) => L.TIMINGS.map((w) => ({ type: t.value, budget: b.value, timing: w.value }))));

// ── rules R2 to R7 ──────────────────────────────────────────────────────

for (const v of spec.test_vectors) {
  test(`spec test vector: ${v.note}`, () => {
    const a = L.assess(v.inputs);
    assert.deepEqual(a.points, v.points);
    assert.equal(a.score, v.score);
    assert.deepEqual(a.reasons, v.visit_reasons);
    assert.equal(a.outcome, v.outcome);
  });
}

test('R4: budget points against the example minimum band', () => {
  assert.equal(L.budgetPoints('Retaining wall', '$5,000 to $15,000'), 35);
  assert.equal(L.budgetPoints('Retaining wall', 'Over $40,000'), 35);
  assert.equal(L.budgetPoints('Retaining wall', '$2,000 to $5,000'), 14);
  assert.equal(L.budgetPoints('Retaining wall', 'Under $2,000'), 0);
  assert.equal(L.budgetPoints('Full garden redesign', '$5,000 to $15,000'), 14);
  assert.equal(L.budgetPoints('Paving or patio', 'Under $2,000'), 14);
  assert.equal(L.budgetPoints('Turf and lawn', 'Under $2,000'), 35);
  assert.equal(L.budgetPoints('Deck or pergola', 'Not sure'), 10);
});

test('R7: cut-offs at 40 and 55, applied in order', () => {
  const base = { project_type: 'Retaining wall', access: 'Side access, wheelbarrow only', slope: 'Gentle fall' };
  // 0 + 25 + 15 + 9 + 7 = 56, with a reason: site visit.
  assert.equal(L.assess({ ...base, budget: 'Under $2,000', timing: '1 to 3 months' }).outcome, 'Site visit');
  // 10 + 0 + 15 + 9 + 7 = 41, with a reason: photo quote first.
  assert.equal(L.assess({ ...base, budget: 'Not sure', timing: 'No date, just exploring' }).score, 41);
  assert.equal(L.assess({ ...base, budget: 'Not sure', timing: 'No date, just exploring' }).outcome, 'Photo quote');
  // 0 + 0 + 15 + 9 + 7 = 31: not yet, reasons or not.
  assert.equal(L.assess({ ...base, budget: 'Under $2,000', timing: 'No date, just exploring' }).outcome, 'Not yet');
});

// ── spec agreement ──────────────────────────────────────────────────────

test('choices are a subset of the spec, with spec names and type phrases', () => {
  const byId = Object.fromEntries(spec.inputs.map((i) => [i.id, i]));
  for (const t of L.TYPES) assert.ok(byId.project_type.options.includes(t.value));
  for (const b of L.BUDGETS) assert.ok(byId.budget.options.includes(b.value));
  for (const w of L.TIMINGS) assert.ok(byId.timing.options.includes(w.value));
  assert.ok(byId.access.options.includes(L.ACCESS));
  assert.ok(byId.slope.options.includes(L.SLOPE));
  assert.deepEqual(L.TYPE_PHRASES, spec.type_phrases);
  assert.equal(L.DEFAULTS.type, byId.project_type.default);
  assert.equal(L.DEFAULTS.budget, byId.budget.default);
  assert.equal(L.DEFAULTS.timing, byId.timing.default);
  assert.equal(L.ACCESS, byId.access.default);
  assert.equal(L.NAME, spec.sample_run.customer_first_name);
  assert.equal(L.SUBURB, spec.sample_run.suburb);
});

// ── the result ──────────────────────────────────────────────────────────

test('default: a retaining wall with a real budget and date gets a site visit', () => {
  const r = L.result(L.DEFAULTS);
  assert.equal(r.score, '91 of 100');
  assert.equal(r.outcome, 'Book a site visit');
  assert.equal(r.why, 'The budget fits a retaining wall, and the work is wanted in 1 to 3 months.');
  assert.equal(r.office, 'Drive out to Exampleton once Jordan replies.');
});

test('the tyre-kicker: retaining wall, under $2,000, just looking is not yet', () => {
  const r = L.result({ type: 'Retaining wall', budget: 'Under $2,000', timing: 'No date, just exploring' });
  assert.equal(r.score, '31 of 100');
  assert.equal(r.outcome, 'Not yet');
  assert.match(r.why, /well under the example minimum for a retaining wall/);
  assert.match(r.office, /^Nothing\. No reply in 5 days/);
});

test('paving never needs a drive here: always a quote from photos', () => {
  for (const b of L.BUDGETS) for (const w of L.TIMINGS) {
    const r = L.result({ type: 'Paving or patio', budget: b.value, timing: w.value });
    assert.equal(r.outcome, 'Quote from photos');
    assert.equal(r.office, 'Price it from the photos. No drive.');
  }
});

test('a visit on a doubtful budget or no date waits for that answer', () => {
  assert.equal(L.result({ ...L.DEFAULTS, budget: 'Under $2,000' }).office, 'Drive out once Jordan confirms the budget.');
  assert.equal(L.result({ ...L.DEFAULTS, timing: 'No date, just exploring' }).office, 'Drive out once Jordan gives a rough date.');
});

test('the outcome matches the rules for every combination', () => {
  const want = { 'Not yet': 'Not yet', 'Site visit': 'Book a site visit' };
  for (const input of ALL) {
    const a = L.assess({ project_type: input.type, budget: input.budget, timing: input.timing, access: L.ACCESS, slope: L.SLOPE });
    const r = L.result(input);
    assert.equal(r.score, a.score + ' of 100');
    assert.ok(a.outcome != 'Photo quote' || !a.reasons.length, 'a photo quote here never needs eyes on site');
    const expect = want[a.outcome] || 'Quote from photos';
    assert.equal(r.outcome, expect, JSON.stringify(input));
  }
});

test('all three outcomes can be reached', () => {
  assert.deepEqual([...new Set(ALL.map((i) => L.result(i).outcome))].sort(),
    ['Book a site visit', 'Not yet', 'Quote from photos']);
});

test('unknown input falls back to the defaults', () => {
  assert.deepEqual(L.result({}), L.result(L.DEFAULTS));
  assert.deepEqual(L.result({ type: 'Full garden redesign', budget: '$1', timing: 'Yesterday' }), L.result(L.DEFAULTS));
});

test('every combination gives short, complete sentences with no dashes or jargon', () => {
  for (const input of ALL) {
    const r = L.result(input);
    for (const k of ['score', 'why', 'outcome', 'detail', 'office', 'say']) {
      assert.ok(r[k] && !/[{}]|undefined|NaN/.test(r[k]), `${k} for ${JSON.stringify(input)}`);
      assert.ok(!/[–—]/.test(r[k]));
      assert.ok(!/tyre-kicker|lead scor|qualified lead|funnel|guarantee|free quote/i.test(r[k]));
    }
    assert.ok(r.detail.split(/\s+/).length <= 25);
    assert.ok(r.why.split(/\s+/).length <= 25);
  }
});

// ── the static example ──────────────────────────────────────────────────

test('the static example is the default result, word for word', () => {
  const r = L.result(L.DEFAULTS);
  const outs = [...staticHtml.matchAll(/data-dm-out="(\w+)">([^<]*)</g)];
  assert.deepEqual(outs.map((m) => m[1]).sort(), ['detail', 'office', 'outcome', 'score', 'why']);
  for (const [, k, v] of outs) assert.equal(unescape(v), r[k], k);
});

test('the static buttons are the logic choices, defaults checked', () => {
  const groups = Object.fromEntries([...staticHtml.matchAll(/data-dm-key="(\w+)">([\s\S]*?)<\/div>/g)].map((m) => [m[1], m[2]]));
  const want = { type: L.TYPES, budget: L.BUDGETS, timing: L.TIMINGS };
  assert.deepEqual(Object.keys(groups).sort(), Object.keys(want).sort());
  for (const [k, opts] of Object.entries(want)) {
    const btns = [...groups[k].matchAll(/aria-checked="(true|false)" tabindex="(0|-1)" data-dm-value="([^"]+)">([^<]+)</g)];
    assert.deepEqual(btns.map((b) => [b[3], b[4]]), opts.map((o) => [o.value, o.label]), k);
    assert.deepEqual(btns.filter((b) => b[1] == 'true').map((b) => b[3]), [L.DEFAULTS[k]], k);
    for (const b of btns) assert.equal(b[2], b[1] == 'true' ? '0' : '-1');
  }
});

test('static example keeps to the simple pattern', () => {
  const words = textOf(staticHtml).split(' ').length;
  assert.ok(words >= 90 && words <= 160, words + ' words');
  assert.match(staticHtml, /^<div class="dm-root dm-s" id="dm-landscaping" data-demo="landscaping" data-pattern="simple">/);
  assert.equal((staticHtml.match(/class="dm-s-step"/g) || []).length, 3);
  assert.ok(textOf(staticHtml).includes('Example with made-up details. Nothing is sent or saved.'));
  assert.ok(!/data-dm-run|<form|<input|<select|\shidden|style=|[–—]/.test(staticHtml));
  for (const cl of staticHtml.matchAll(/class="([^"]+)"/g)) for (const c of cl[1].split(' ')) assert.match(c, /^dm/);
  for (const id of staticHtml.matchAll(/\sid="([^"]+)"/g)) assert.match(id[1], /^dm-landscaping/);
});
