// node --test automation/pages/demos/melbourne.test.js
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import * as L from './melbourne.logic.js';

const spec = JSON.parse(readFileSync(fileURLToPath(new URL('../content/melbourne.workflow.json', import.meta.url)), 'utf8'));
const staticHtml = readFileSync(fileURLToPath(new URL('../content/melbourne.demo.html', import.meta.url)), 'utf8');
const unescape = (s) => s.replace(/&amp;/g, '&').replace(/&#39;/g, "'").replace(/&quot;/g, '"');
const textOf = (html) => unescape(html.replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();
const ALL = L.TIMES.flatMap((time) => L.NEEDS.flatMap((need) => L.NEXT.map((next) => ({ time, need, next }))));
const RADIUS = { 'Exact time only': 0, 'Within 1 hour either side': 60, 'Any time this evening': Infinity };

// ── spec agreement ──────────────────────────────────────────────────────

test('venue board equals the spec example data', () => {
  const v = spec.venue_example_data;
  assert.equal(L.SLOTS.length, v.slots.length);
  v.slots.forEach((s, i) => {
    const m = L.SLOTS[i];
    assert.deepEqual([m.time, m.minutes, m.seats, m.wheelchair, m.waiting], [s.time, s.minutes, s.seats_free, s.wheelchair_tables_free, s.waitlist.length]);
  });
});

test('choices are a subset of the spec, with its defaults', () => {
  const by = Object.fromEntries(spec.inputs.map((i) => [i.id, i]));
  for (const t of L.TIMES) assert.ok(by.time.options.includes(t));
  assert.equal(L.DEFAULTS.time, by.time.default);
  assert.equal(L.PARTY, by.party.default);
  assert.equal(by.access.default, 'Wheelchair space at the table');
  assert.equal(L.DEFAULTS.need, 'Wheelchair space');
  assert.equal(by.choice.default, 'Join the waitlist');
  assert.equal(L.DEFAULTS.next, 'The waitlist');
  assert.equal(RADIUS[by.flexibility.default], L.WINDOW);
});

// ── the rules (R2 to R6) ────────────────────────────────────────────────

test('R2: seats and, when needed, a wheelchair table decide the fit', () => {
  const [six, sixThirty] = L.SLOTS;
  assert.ok(L.fits(six, 4, true));
  assert.ok(!L.fits(sixThirty, 4, false));
  assert.ok(L.fits(sixThirty, 2, false));
  assert.ok(!L.fits(sixThirty, 2, true));
});

for (const v of spec.test_vectors) {
  test(`spec test vector: ${v.name}`, () => {
    const i = v.inputs;
    const o = L.offers(i.time, i.party, i.access == 'Wheelchair space at the table', RADIUS[i.flexibility]);
    const e = v.expected;
    assert.equal(o.available, e.status == 'available');
    if (e.status == 'available') return;
    assert.equal(o.earlier, e.earlier);
    assert.equal(o.later, e.later);
    assert.equal(o.firstLaterAny, e.first_later_any);
    assert.equal(o.open, e.waitlist_open);
    assert.equal(o.position, e.waitlist_position);
  });
}

// ── the result ──────────────────────────────────────────────────────────

test('sample run: full at 7:00 pm, 6:00 pm offered, number 4 on the waitlist', () => {
  const r = L.result(L.DEFAULTS);
  assert.equal(r.page, '7:00 pm is full for a party of 4. The page offers 6:00 pm instead, or number 4 on the waitlist.');
  assert.equal(r.outcome, 'Number 4 on the 7:00 pm waitlist');
  assert.match(r.detail, /wheelchair space goes first to the first waiting party that needs it/);
});

test('a time with room is booked, whatever she would do if it were full', () => {
  for (const need of L.NEEDS) for (const next of L.NEXT) {
    const r = L.result({ time: '6:00 pm', need, next });
    assert.equal(r.outcome, 'Booked for 6:00 pm');
    assert.match(r.page, /books it straight away/);
    assert.match(r.detail, /never come up/);
  }
});

test('taking another time books the nearest one within the hour', () => {
  assert.equal(L.result({ time: '7:00 pm', need: 'Any table', next: 'Another time' }).outcome, 'Booked for 6:00 pm instead');
  assert.equal(L.result({ time: '7:30 pm', need: 'Any table', next: 'Another time' }).outcome, 'Booked for 8:30 pm instead');
  const none = L.result({ time: '7:30 pm', need: 'Wheelchair space', next: 'Another time' });
  assert.equal(none.outcome, 'No other time within an hour');
  assert.match(none.detail, /ask for 9:00 pm or choose another day/);
});

test('a full waitlist points her to a time with room instead (R6)', () => {
  const any = L.result({ time: '7:30 pm', need: 'Any table', next: 'The waitlist' });
  assert.equal(any.outcome, 'The 7:30 pm waitlist is full');
  assert.match(any.detail, /points her to 8:30 pm instead/);
  assert.match(L.result({ time: '7:30 pm', need: 'Wheelchair space', next: 'The waitlist' }).detail, /points her to 9:00 pm, when a table with wheelchair space is free/);
  assert.match(L.result({ time: '7:00 pm', need: 'Any table', next: 'The waitlist' }).detail, /held for 10 minutes/);
});

test('staff have nothing to do on any path', () => {
  assert.match(staticHtml, /Your staff have to do: <strong>Nothing\.<\/strong>/);
});

test('unknown input falls back to the defaults', () => {
  assert.deepEqual(L.result({}), L.result(L.DEFAULTS));
  assert.deepEqual(L.result({ time: '6:30 pm', need: 'Quiet table', next: 'Walks in' }), L.result(L.DEFAULTS));
});

test('every combination gives short, complete sentences with no dashes', () => {
  const seen = new Set();
  for (const input of ALL) {
    const r = L.result(input);
    for (const k of ['page', 'outcome', 'detail', 'say']) {
      assert.ok(r[k] && !/[{}]|null|undefined/.test(r[k]), `${k} for ${JSON.stringify(input)}`);
      assert.ok(!/[–—]/.test(r[k]));
    }
    assert.ok(r.detail.split(/\s+/).length <= 25, r.detail);
    assert.ok(r.outcome.length <= 40, r.outcome);
    seen.add(r.outcome);
  }
  assert.ok(seen.size >= 6, 'the choices change the outcome');
});

// ── the static example ──────────────────────────────────────────────────

test('the static example is the default result, word for word', () => {
  const r = L.result(L.DEFAULTS);
  const outs = [...staticHtml.matchAll(/data-dm-out="(\w+)">([^<]*)</g)];
  assert.deepEqual(outs.map((m) => m[1]).sort(), ['detail', 'outcome', 'page']);
  for (const [, k, v] of outs) assert.equal(unescape(v), r[k], k);
});

test('the static buttons are the logic choices, defaults checked', () => {
  const groups = Object.fromEntries([...staticHtml.matchAll(/data-dm-key="(\w+)">([\s\S]*?)<\/div>/g)].map((m) => [m[1], m[2]]));
  const want = { time: L.TIMES.map((t) => [t, L.TIME_LABELS[t]]), need: L.NEEDS.map((o) => [o, o]), next: L.NEXT.map((o) => [o, o]) };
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
  assert.match(staticHtml, /^<div class="dm-root dm-s" id="dm-melbourne" data-demo="melbourne" data-pattern="simple">/);
  assert.equal((staticHtml.match(/class="dm-s-step"/g) || []).length, 3);
  assert.ok(textOf(staticHtml).includes('Example with made-up details. Nothing is sent or saved.'));
  assert.ok(!/data-dm-run|<form|<input|<select|\shidden|style=|[–—]/.test(staticHtml));
  for (const cl of staticHtml.matchAll(/class="([^"]+)"/g)) for (const c of cl[1].split(' ')) assert.match(c, /^dm/);
  for (const id of staticHtml.matchAll(/\sid="([^"]+)"/g)) assert.match(id[1], /^dm-melbourne/);
});
