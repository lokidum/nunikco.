// node --test automation/pages/demos/car-washing.test.js
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import * as L from './car-washing.logic.js';

const spec = JSON.parse(readFileSync(fileURLToPath(new URL('../content/car-washing.workflow.json', import.meta.url)), 'utf8'));
const staticHtml = readFileSync(fileURLToPath(new URL('../content/car-washing.demo.html', import.meta.url)), 'utf8');
const unescape = (s) => s.replace(/&amp;/g, '&').replace(/&#39;/g, "'").replace(/&quot;/g, '"');
const textOf = (html) => unescape(html.replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();
const ALL = L.CONDITIONS.flatMap((c) => L.TIMES.flatMap((t) => L.PLACES.map((p) => ({ condition: c.value, time: t.value, place: p.value }))));
const run = (condition, time, place = 'Exampleton') => L.result({ condition: L.CONDITIONS.find((c) => c.label == condition).value, time: 'Up to ' + time, place });

// ── the ranking rules (R2 to R11), against every spec test vector ────────

for (const v of spec.test_vectors) {
  test(`spec test vector: ${v.case}`, () => {
    const r = L.rank(v.inputs);
    assert.equal(r.status, v.mobile_status);
    assert.deepEqual(r.cards.map((c) => [c.name, c.minutes, c.score, c.tier]), v.ranking.map((x) => [x.package, x.minutes, x.score, x.tier]));
  });
}

test('R5 and R6: coverage and depth points', () => {
  assert.deepEqual(['out', 'in', 'both'].map((s) => L.coverage('out', s)), [40, 0, 25]);
  assert.deepEqual(['out', 'in', 'both'].map((s) => L.coverage('both', s)), [10, 10, 40]);
  assert.deepEqual([-3, -2, -1, 0, 1, 2, 3].map(L.depth), [0, 0, 15, 30, 20, 10, 10]);
});

test('R9: mobile status, checked in order', () => {
  assert.equal(L.mobileStatus({ service: 'Drop-off', suburb: 'Testfield' }), 'ok');
  assert.equal(L.mobileStatus({ service: 'Mobile', suburb: 'Testfield', site: 'No tap or power' }), 'blocked_area');
  assert.equal(L.mobileStatus({ service: 'Mobile', suburb: 'Demoburg', site: 'No tap or power' }), 'blocked_site');
  assert.equal(L.mobileStatus({ service: 'Mobile', suburb: 'Suburb not listed', site: 'Tap, power and shade' }), 'request');
  assert.equal(L.mobileStatus({ service: 'Mobile', suburb: 'Exampleton', site: 'Tap, power and shade' }), 'ok');
});

// ── spec agreement ──────────────────────────────────────────────────────

test('choices are a subset of the spec, with its defaults', () => {
  const byId = Object.fromEntries(spec.inputs.map((i) => [i.id, i]));
  for (const c of L.CONDITIONS) assert.ok(byId.condition.options.includes(c.value));
  for (const t of L.TIMES) assert.ok(byId.time.options.includes(t.value));
  for (const p of L.PLACES) assert.ok(byId.suburb.options.includes(p.value));
  assert.equal(L.DEFAULTS.condition, byId.condition.default);
  assert.equal(L.DEFAULTS.time, byId.time.default);
  assert.equal(L.DEFAULTS.place, byId.suburb.default);
  assert.equal(L.SIZE, byId.size.default);
  assert.equal(L.NAME, spec.sample_run.customer_first_name);
  assert.deepEqual(L.PACKAGES.map((p) => [p.name, p.base]), spec.packages.map((p) => [p.name, p.base_minutes]));
});

// ── the result ──────────────────────────────────────────────────────────

test('sample run: Sam books Inside and out, 180 minutes, the office does nothing', () => {
  const r = L.result(L.DEFAULTS);
  const top = spec.sample_run.results.ranking[0];
  assert.equal(r.pick, top.package + ', about ' + top.minutes + ' minutes');
  assert.equal(r.outcome, 'Sam books Inside and out');
  assert.equal(r.office, 'Nothing. 180 minutes are held in your calendar.');
});

test('the condition changes the package that goes first', () => {
  assert.equal(run('Just dusty', '5 hours').pick, 'Exterior refresh, about 90 minutes');
  assert.equal(run('A few weeks', '5 hours').pick, 'Inside and out, about 180 minutes');
  assert.equal(run('Stained', '5 hours').pick, 'Deep detail, about 300 minutes');
  assert.equal(run('Stained', '5 hours').outcome, 'Sam books Deep detail');
});

test('too little time: the right package is kept and Sam is asked for a longer slot', () => {
  const a = run('Mud or pet hair', '1.5 hours');
  assert.equal(a.pick, 'Inside and out, about 180 minutes');
  assert.equal(a.outcome, 'Sam is asked to book 3 hours');
  assert.match(a.detail, /^Exterior refresh would fit in 1\.5 hours but leaves the inside untouched/);
  const b = run('Stained', '3 hours');
  assert.equal(b.outcome, 'Sam is asked to book 5 hours');
  assert.match(b.detail, /^Inside and out would fit in 3 hours but is built for a lighter clean/);
  assert.equal(b.office, 'Nothing. The wrong package is never booked.');
});

test('outside the area: drop-off is offered with the same package (R14)', () => {
  const r = run('Mud or pet hair', '5 hours', 'Testfield');
  assert.equal(r.outcome, 'Sam is offered drop-off instead');
  assert.equal(r.detail, 'Your mobile area does not reach Sam, so Inside and out is offered at your workshop.');
  assert.equal(r.office, 'Nothing. No mobile job is booked.');
  assert.equal(run('Stained', '1.5 hours', 'Testfield').detail, 'Your mobile area does not reach Sam, so Deep detail is offered at your workshop, with 5 hours set aside.');
});

test('unknown input falls back to the defaults', () => {
  assert.deepEqual(L.result({}), L.result(L.DEFAULTS));
  assert.deepEqual(L.result({ condition: 'Spotless', time: 'Up to 8 hours', place: 'Demoburg' }), L.result(L.DEFAULTS));
});

test('every combination gives short, complete sentences with no dashes or banned words', () => {
  const avoid = new RegExp(spec.terminology.avoid.map((w) => w.replace(/\$/g, '\\$')).join('|'), 'i');
  for (const input of ALL) {
    const r = L.result(input);
    for (const k of ['pick', 'why', 'outcome', 'detail', 'office', 'say']) {
      assert.ok(r[k] && !/[{}]|undefined|NaN/.test(r[k]), `${k} for ${JSON.stringify(input)}`);
      assert.ok(!/[–—]/.test(r[k]) && !avoid.test(r[k]), `${k} for ${JSON.stringify(input)}`);
    }
    assert.ok(r.detail.split(/\s+/).length <= 25, r.detail);
    // The package offered is always the one built for this car, never the one that merely fits.
    assert.ok(r.outcome.includes(r.pick.split(',')[0]) || /asked to book|drop-off/.test(r.outcome));
  }
});

// ── the static example ──────────────────────────────────────────────────

test('the static example is the default result, word for word', () => {
  const r = L.result(L.DEFAULTS);
  const outs = [...staticHtml.matchAll(/data-dm-out="(\w+)">([^<]*)</g)];
  assert.deepEqual(outs.map((m) => m[1]).sort(), ['detail', 'office', 'outcome', 'pick', 'why']);
  for (const [, k, v] of outs) assert.equal(unescape(v), r[k], k);
});

test('the static buttons are the logic choices, defaults checked', () => {
  const groups = Object.fromEntries([...staticHtml.matchAll(/data-dm-key="(\w+)">([\s\S]*?)<\/div>/g)].map((m) => [m[1], m[2]]));
  const want = { condition: L.CONDITIONS, time: L.TIMES, place: L.PLACES };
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
  assert.match(staticHtml, /^<div class="dm-root dm-s" id="dm-car-washing" data-demo="car-washing" data-pattern="simple">/);
  assert.equal((staticHtml.match(/class="dm-s-step"/g) || []).length, 3);
  assert.ok(textOf(staticHtml).includes('Example with made-up details. Nothing is sent or saved.'));
  assert.ok(!/data-dm-run|<form|<input|<select|\shidden|style=|[–—]/.test(staticHtml));
  for (const cl of staticHtml.matchAll(/class="([^"]+)"/g)) for (const c of cl[1].split(' ')) assert.match(c, /^dm/);
  for (const id of staticHtml.matchAll(/\sid="([^"]+)"/g)) assert.match(id[1], /^dm-car-washing/);
});
