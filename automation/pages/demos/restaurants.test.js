// node --test automation/pages/demos/restaurants.test.js
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import * as L from './restaurants.logic.js';

const spec = JSON.parse(readFileSync(fileURLToPath(new URL('../content/restaurants.workflow.json', import.meta.url)), 'utf8'));
const staticHtml = readFileSync(fileURLToPath(new URL('../content/restaurants.demo.html', import.meta.url)), 'utf8');
const unescape = (s) => s.replace(/&amp;/g, '&').replace(/&#39;/g, "'").replace(/&quot;/g, '"');
const textOf = (html) => unescape(html.replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();
const ALL = L.ENTRIES.flatMap((e) => L.PARTIES.flatMap((party) => L.ALLERGENS.map((a) => ({ entry: e.value, party, allergen: a.value }))));

// The spec's inputs that this simpler demo holds fixed.
const FIXED = {
  party_control: 'Row of size buttons',
  day: 'Tonight',
  time: '7:30 pm',
  details: 'Phone autofill fills name and mobile',
};
const SPEC_ENTRY = { A: 'Reserve button on the map listing', B: 'Menu link on the map listing', C: 'Website home page first' };
const toSpec = (e) => spec.routes[e].entry;

// ── rules ───────────────────────────────────────────────────────────────

test('R2: entry taps by route match the spec', () => {
  for (const e of L.ENTRIES) {
    assert.equal(e.taps, spec.routes[e.value].entry_taps);
    assert.equal(toSpec(e.value), SPEC_ENTRY[e.value]);
  }
});

test('R3 to R9: taps for the sample run', () => {
  const t = L.taps('B', '4', 'none');
  assert.deepEqual(t.parts, { entry: 2, allergen: 0, party: 1, time: 1, final: 1 });
  assert.equal(t.total, spec.sample_run.results.total_taps);
  assert.equal(t.route, 'booked');
  assert.equal(t.unresolved, false);
});

test('R3: a party of 2 costs no party tap, any other size one', () => {
  assert.equal(L.taps('A', '2', 'none').parts.party, 0);
  assert.equal(L.taps('A', '4', 'none').parts.party, 1);
  assert.equal(L.taps('A', '8', 'none').parts.party, 1);
});

test('R6: allergen taps are 3 on Reserve, 1 via the menu, 0 when the site has none', () => {
  assert.equal(L.taps('A', '4', 'menu').parts.allergen, 3);
  assert.equal(L.taps('B', '4', 'menu').parts.allergen, 1);
  assert.equal(L.taps('C', '4', 'menu').parts.allergen, 1);
  assert.equal(L.taps('B', '4', 'missing').parts.allergen, 0);
  assert.equal(L.taps('B', '4', 'missing').unresolved, true);
  assert.equal(L.taps('B', '4', 'menu').unresolved, false);
});

test('R7 and R8: over the online limit there is no time tap and it ends in an enquiry', () => {
  const t = L.taps('B', '8', 'none');
  assert.equal(t.parts.time, 0);
  assert.equal(t.route, 'enquiry');
  assert.equal(L.taps('B', String(L.LIMIT), 'none').route, 'booked');
});

test('R10: fewest taps is the lowest of the three starting points', () => {
  assert.deepEqual([L.fewest('4', 'none').entry.value, L.fewest('4', 'none').total], ['A', 4]);
  assert.deepEqual([L.fewest('4', 'menu').entry.value, L.fewest('4', 'menu').total], ['B', 6]);
});

// ── spec agreement ──────────────────────────────────────────────────────

test('choices are a subset of the spec, with its defaults', () => {
  const byId = Object.fromEntries(spec.inputs.map((i) => [i.id, i]));
  for (const p of L.PARTIES) assert.ok(byId.party.options.includes(p));
  assert.equal(L.DEFAULTS.party, byId.party.default);
  assert.equal(toSpec(L.DEFAULTS.entry), byId.entry.default);
  assert.equal(L.DEFAULTS.allergen, 'none');
  assert.equal(byId.allergen_question.default, 'No allergen question');
  for (const [k, v] of Object.entries(FIXED)) assert.equal(byId[k].default, v, k);
  assert.ok(byId.time.options.includes(L.TIME));
  assert.ok(spec.rules.some((r) => r.includes('online party limit ' + L.LIMIT)));
  assert.ok(spec.rules.some((r) => r.includes(L.AUTHORITY)));
});

// The spec's test vectors that sit inside this demo's choices give the same totals.
const toInputs = (v) => {
  const e = Object.keys(SPEC_ENTRY).find((k) => SPEC_ENTRY[k] == v.entry);
  const allergen = v.allergen_question == 'No allergen question' ? 'none' : v.allergen_info == 'Not on the website' ? 'missing' : 'menu';
  return { entry: e, party: v.party, allergen };
};
const inScope = (v) => Object.entries(FIXED).every(([k, x]) => v[k] == x) && L.PARTIES.includes(v.party);
const vectors = spec.test_vectors.filter((v) => inScope(v.inputs));

test('at least two spec vectors are in scope', () => assert.ok(vectors.length >= 2, String(vectors.length)));

for (const v of vectors) {
  test(`spec test vector ${JSON.stringify(toInputs(v.inputs))}`, () => {
    const i = toInputs(v.inputs);
    const t = L.taps(i.entry, i.party, i.allergen);
    assert.equal(t.total, v.expected.total_taps);
    assert.equal(t.route, v.expected.route);
    assert.equal(t.unresolved, v.expected.allergen_unresolved);
    assert.equal(L.fewest(i.party, i.allergen).total, v.expected.fewest_taps);
  });
}

// ── the result ──────────────────────────────────────────────────────────

test('sample run: Menu, party of 4, booked in 5 taps, Reserve would make it 4', () => {
  const r = L.result(L.DEFAULTS);
  const res = spec.sample_run.results;
  assert.equal(r.outcome, 'Booked in ' + res.total_taps + ' taps');
  assert.equal(r.detail, 'Starting from Reserve on your listing makes it ' + res.fewest_taps + ' taps.');
  assert.equal(r.office, 'Nothing. The table is in your reservation book.');
  assert.equal(r.path, 'The diner taps Menu on your map listing, then Book a table.');
  assert.equal(r.booking, 'They tap 4 people, 7:30 pm, then Confirm booking.');
});

test('best route already chosen says so', () => {
  const r = L.result({ entry: 'A', party: '2', allergen: 'none' });
  assert.equal(r.outcome, 'Booked in 3 taps');
  assert.equal(r.detail, 'That is already the fewest taps for this booking.');
  assert.match(r.booking, /already on 2/);
});

test('group of 8: enquiry sent, a person replies by hand', () => {
  const r = L.result({ ...L.DEFAULTS, party: '8' });
  assert.equal(r.outcome, 'Group enquiry sent in 4 taps');
  assert.match(r.booking, /Send group enquiry/);
  assert.match(r.detail, /^No times are offered/);
  assert.equal(r.office, 'Reply to the group enquiry by hand.');
});

test('allergen information missing: flagged, the owner is told to add it', () => {
  const r = L.result({ ...L.DEFAULTS, allergen: 'missing' });
  assert.equal(r.outcome, 'Booked in 5 taps');
  assert.match(r.path, /find none/);
  assert.match(r.detail, /phone or ask on arrival/);
  assert.equal(r.office, 'Put allergen information on your menu page. ' + L.AUTHORITY);
  const g = L.result({ ...L.DEFAULTS, party: '8', allergen: 'missing' });
  assert.equal(g.office, 'Reply to the group enquiry by hand, and put allergen information on your menu page.');
});

test('allergen list on the menu makes the menu route the best', () => {
  const r = L.result({ entry: 'A', party: '4', allergen: 'menu' });
  assert.equal(r.outcome, 'Booked in 7 taps');
  assert.match(r.path, /open your menu, then the allergen list, then go back/);
  assert.equal(r.detail, 'Starting from Menu on your listing makes it 6 taps.');
});

test('unknown input falls back to the defaults', () => {
  assert.deepEqual(L.result({}), L.result(L.DEFAULTS));
  assert.deepEqual(L.result({ entry: 'Z', party: '12', allergen: 'maybe' }), L.result(L.DEFAULTS));
});

test('every combination gives a specific, complete result with no dashes', () => {
  const seen = new Set();
  for (const input of ALL) {
    const r = L.result(input);
    const t = L.taps(input.entry, input.party, input.allergen);
    for (const k of ['path', 'booking', 'outcome', 'detail', 'office', 'say']) {
      assert.ok(r[k] && !/[{}]|undefined|NaN/.test(r[k]), `${k} for ${JSON.stringify(input)}`);
      assert.ok(!/[–—]/.test(r[k]));
    }
    assert.ok(r.outcome.endsWith(t.total + ' taps'));
    assert.equal(r.outcome.startsWith('Group'), input.party == '8');
    assert.equal(/allergen/.test(r.office), input.allergen == 'missing');
    assert.ok(r.detail.split(/\s+/).length <= 25);
    seen.add(r.path + r.booking + r.outcome + r.detail + r.office);
  }
  assert.equal(seen.size, ALL.length, 'every combination reads differently');
});

// ── the static example ──────────────────────────────────────────────────

test('the static example is the default result, word for word', () => {
  const r = L.result(L.DEFAULTS);
  const outs = [...staticHtml.matchAll(/data-dm-out="(\w+)">([^<]*)</g)];
  assert.deepEqual(outs.map((m) => m[1]).sort(), ['booking', 'detail', 'office', 'outcome', 'path']);
  for (const [, k, v] of outs) assert.equal(unescape(v), r[k], k);
});

test('the static buttons are the logic choices, defaults checked', () => {
  const groups = Object.fromEntries([...staticHtml.matchAll(/data-dm-key="(\w+)">([\s\S]*?)<\/div>/g)].map((m) => [m[1], m[2]]));
  const want = {
    entry: L.ENTRIES.map((e) => [e.value, e.label]),
    party: L.PARTIES.map((p) => [p, p]),
    allergen: L.ALLERGENS.map((a) => [a.value, a.label]),
  };
  assert.deepEqual(Object.keys(groups).sort(), Object.keys(want).sort());
  for (const [k, opts] of Object.entries(want)) {
    const btns = [...groups[k].matchAll(/aria-checked="(true|false)" tabindex="(0|-1)" data-dm-value="([^"]+)">([^<]+)</g)];
    assert.deepEqual(btns.map((b) => [b[3], b[4]]), opts, k);
    assert.deepEqual(btns.filter((b) => b[1] == 'true').map((b) => b[3]), [L.DEFAULTS[k]], k);
    for (const b of btns) assert.equal(b[2], b[1] == 'true' ? '0' : '-1');
  }
});

test('static example keeps to the simple pattern', () => {
  const words = textOf(staticHtml).split(' ').length;
  assert.ok(words >= 90 && words <= 160, words + ' words');
  assert.match(staticHtml, /^<div class="dm-root dm-s" id="dm-restaurants" data-demo="restaurants" data-pattern="simple">/);
  assert.equal((staticHtml.match(/class="dm-s-step"/g) || []).length, 3);
  assert.ok(textOf(staticHtml).includes('Example with made-up details. Nothing is sent or saved.'));
  assert.ok(textOf(staticHtml).includes('(example values you set)'));
  assert.ok(!/data-dm-run|<form|<input|<select|\shidden|style=|[–—]/.test(staticHtml));
  for (const cl of staticHtml.matchAll(/class="([^"]+)"/g)) for (const c of cl[1].split(' ')) assert.match(c, /^dm/);
  for (const id of staticHtml.matchAll(/\sid="([^"]+)"/g)) assert.match(id[1], /^dm-restaurants/);
});
