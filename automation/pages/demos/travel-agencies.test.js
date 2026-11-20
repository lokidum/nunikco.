// node --test automation/pages/demos/travel-agencies.test.js
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import * as L from './travel-agencies.logic.js';

const read = (p) => readFileSync(fileURLToPath(new URL(p, import.meta.url)), 'utf8');
const spec = JSON.parse(read('../content/travel-agencies.workflow.json'));
const staticHtml = read('../content/travel-agencies.demo.html');
const textOf = (html) => html.replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/&#39;|&rsquo;/g, "'").replace(/\s+/g, ' ');
const input = (o) => ({ ...L.DEFAULTS, ...o });
const asSpec = (r) => ({ ...r, window: r.leave });

// ── the spec's options and messages, word for word ──────────────────────

test('options, defaults and messages match the spec', () => {
  const by = Object.fromEntries(spec.inputs.map((x) => [x.id, x]));
  assert.deepEqual(L.PLACES, by.stops.item_fields[0].options);
  assert.deepEqual(L.FLEX, by.flexibility.options);
  assert.deepEqual(L.BUDGETS, by.budget.options);
  assert.deepEqual(L.STATUS_LABELS, by.status.options);
  assert.deepEqual(L.STATUSES, by.status.internal_values);
  assert.deepEqual(L.STATUSES, spec.states);
  assert.deepEqual(L.REPLIES, by.reply.options);
  assert.equal(L.MAX_STOPS, by.stops.max_items);
  assert.deepEqual(L.DEFAULTS.stops, by.stops.default);
  for (const k of ['adults', 'children', 'departure', 'flexibility', 'budget', 'reply']) assert.equal(L.DEFAULTS[k], by[k].default, k);
  assert.equal(L.DEFAULTS.status, 'researching');
  assert.equal(by.departure.min, L.MIN_DATE);
  assert.equal(by.departure.max, L.MAX_DATE);
  for (const m of spec.messages) assert.equal(L.TEMPLATES[m.id], m.text, m.id);
  assert.equal(Object.keys(L.TEMPLATES).length, spec.messages.length);
});

// ── every test vector ───────────────────────────────────────────────────

for (const v of spec.test_vectors) {
  test('vector: ' + v.case, () => {
    const r = asSpec(L.evaluate(v.inputs));
    for (const [k, want] of Object.entries(v.expected)) assert.deepEqual(r[k], want, k);
  });
}

for (const v of spec.add_stop_vectors) {
  test('add vector: ' + v.case, () => {
    const before = JSON.stringify(v.list);
    const r = L.addStop(v.list, v.add);
    assert.equal(r.message, v.expected.message);
    if (v.expected.list_unchanged) assert.deepEqual(r.list, v.list);
    else assert.deepEqual(r.list, v.expected.list);
    assert.equal(JSON.stringify(v.list), before, 'the list passed in is not changed');
  });
}

for (const v of spec.move_vectors) {
  test('move vector: ' + v.case, () => {
    const list = v.list.map((place) => ({ place, nights: 2 }));
    const out = 'remove' in v ? L.removeStop(list, v.remove) : L.moveStop(list, v.move.index, v.move.dir);
    assert.deepEqual(out.map((x) => x.place), v.expected);
  });
}

// ── the sample run and its alternates ───────────────────────────────────

test('sample run: brief text is exactly the spec', () => {
  const s = spec.sample_run.inputs;
  assert.equal(L.briefText(s), spec.sample_run.brief_text);
  assert.deepEqual(asSpec(L.evaluate(s)).window, spec.sample_run.results.window);
});

test('alternates: remove Kyoto, move Osaka up', () => {
  const s = L.DEFAULTS;
  const rm = L.evaluate({ ...s, stops: L.removeStop(s.stops, 1) });
  assert.deepEqual(rm.itinerary, ['Tokyo, 5 nights, arrive Sat 18 Sep', 'Osaka, 2 nights, arrive Thu 23 Sep']);
  assert.equal(rm.total_nights, 7);
  assert.equal(rm.return_if_leaving_on_given_date, 'Sat 25 Sep 2027');
  const up = L.evaluate({ ...s, stops: L.moveStop(s.stops, 2, 'up') });
  assert.deepEqual(up.itinerary, ['Tokyo, 5 nights, arrive Sat 18 Sep', 'Osaka, 2 nights, arrive Thu 23 Sep', 'Kyoto, 3 nights, arrive Sat 25 Sep']);
  assert.equal(up.total_nights, 10);
  const ns = L.evaluate({ ...s, status: 'options_sent', reply: L.REPLIES[1] });
  assert.deepEqual(ns.tracker, ['done', 'done', 'current', 'pending']);
  assert.equal(ns.office_task, 'Chase the traveller about the options sent');
  assert.equal(L.addStop(s.stops, { place: 'Rome', nights: 31 }).message, 'Nights must be a whole number from 1 to 30');
});

test('sample run emails', () => {
  const e = L.emails(L.DEFAULTS);
  assert.deepEqual(e.map((x) => x.id), ['ack_received', 'ask_ages']);
  assert.equal(e[0].text, 'Hi Sam, Example Travel Co here. We have your trip brief: 10 nights across 3 stops, leaving around Sat 18 Sep 2027. A consultant will look at it and come back with options. This was a brief only. Nothing has been booked or held.');
});

// ── edges ───────────────────────────────────────────────────────────────

test('R2: add rejects non-integers and bad values, accepts 1 and 30', () => {
  for (const n of [0, -1, 31, 2.5, null, undefined, NaN, Infinity, '3']) assert.equal(L.addStop([], { place: 'Rome', nights: n }).message, L.NIGHTS_MSG, String(n));
  assert.deepEqual(L.addStop([], { place: 'Rome', nights: 1 }).list, [{ place: 'Rome', nights: 1 }]);
  const seven = Array.from({ length: 7 }, () => ({ place: 'Rome', nights: 1 }));
  assert.equal(L.addStop(seven, { place: 'Porto', nights: 2 }).list.length, 8);
  // A bad nights value is reported before a full list.
  assert.equal(L.addStop([...seven, seven[0]], { place: 'Porto', nights: 0 }).message, L.NIGHTS_MSG);
});

test('R3 and R4: remove the last stop, moves out of range, single stop', () => {
  const one = [{ place: 'Hobart', nights: 2 }];
  assert.deepEqual(L.removeStop(one, 0), []);
  assert.deepEqual(L.removeStop(one, 5), one);
  assert.deepEqual(L.moveStop(one, 0, 'up'), one);
  assert.deepEqual(L.moveStop(one, 0, 'down'), one);
  assert.deepEqual(L.moveStop([], 0, 'down'), []);
  const two = [{ place: 'Rome', nights: 1 }, { place: 'Porto', nights: 2 }];
  assert.deepEqual(L.moveStop(two, 0, 'down').map((x) => x.place), ['Porto', 'Rome']);
  assert.deepEqual(two.map((x) => x.place), ['Rome', 'Porto'], 'original unchanged');
});

test('R5: arrivals cross a year end, nights text', () => {
  const r = L.evaluate(input({ stops: [{ place: 'Hobart', nights: 1 }, { place: 'Cairns', nights: 30 }], departure: '2035-12-31', children: 0 }));
  assert.deepEqual(r.itinerary, ['Hobart, 1 night, arrive Mon 31 Dec', 'Cairns, 30 nights, arrive Tue 1 Jan']);
  assert.equal(r.return_if_leaving_on_given_date, 'Thu 31 Jan 2036');
  assert.equal(L.nightsText(1), '1 night');
  assert.equal(L.nightsText(2), '2 nights');
});

test('R6: gaps in order, every repeated pair, no adults', () => {
  const r = L.evaluate(input({
    stops: [{ place: 'Rome', nights: 1 }, { place: 'Rome', nights: 1 }, { place: 'Rome', nights: 1 }, { place: 'Porto', nights: 1 }, { place: 'Porto', nights: 1 }],
    adults: 0, departure: '',
  }));
  assert.deepEqual(r.gaps, [
    'Stops 1 and 2 are the same place: combine them',
    'Stops 2 and 3 are the same place: combine them',
    'Stops 4 and 5 are the same place: combine them',
    'At least one adult is needed',
    'Departure date is missing or outside 2027-01-01 to 2035-12-31',
  ]);
  assert.equal(r.ready, false);
  // The same place apart is fine.
  assert.deepEqual(L.evaluate(input({ stops: [{ place: 'Rome', nights: 1 }, { place: 'Porto', nights: 1 }, { place: 'Rome', nights: 1 }] })).gaps, []);
});

test('R6 (d): date range edges and impossible dates', () => {
  for (const d of ['2027-01-01', '2035-12-31', '2028-02-29']) assert.equal(L.validDate(d), true, d);
  for (const d of ['2026-12-31', '2036-01-01', '2027-02-29', '2027-02-30', '', undefined, '18/09/2027']) assert.equal(L.validDate(d), false, String(d));
});

test('R8: the budget check with children only, and with no upper edge', () => {
  // 3000 / (1 * 21) is about 142.9: flagged even with no adults.
  const kids = L.evaluate(input({ adults: 0, children: 1, budget: 'Under $3,000', stops: [{ place: 'Rome', nights: 21 }] }));
  assert.ok(kids.notes.includes('Budget looks tight for 21 nights: confirm with the traveller'));
  // 3000 / (1 * 20) is exactly 150: not flagged.
  assert.deepEqual(L.evaluate(input({ adults: 1, children: 0, budget: 'Under $3,000', stops: [{ place: 'Rome', nights: 20 }] })).notes, []);
  for (const b of ['Over $10,000', 'Not sure yet']) {
    const r = L.evaluate(input({ adults: 9, children: 8, budget: b, stops: [{ place: 'Rome', nights: 30 }] }));
    assert.ok(!r.notes.some((x) => x.startsWith('Budget looks tight')), b);
  }
  // No travellers and no stops: no check, no division by zero.
  assert.deepEqual(L.evaluate(input({ adults: 0, children: 0, stops: [], budget: 'Under $3,000' })).notes, []);
});

test('R9: flexibility windows', () => {
  const w = (f) => L.evaluate(input({ flexibility: f })).leave;
  assert.equal(w('Exact dates'), 'Leave on Sat 18 Sep 2027');
  assert.equal(w('Flexible within a month'), 'Leave between Sat 18 Sep 2027 and Mon 18 Oct 2027');
  const bad = L.evaluate(input({ departure: '2027-13-01' }));
  assert.equal(bad.leave, null);
  assert.deepEqual(bad.arrivals, []);
  assert.equal(bad.return_if_leaving_on_given_date, null);
  assert.deepEqual(bad.itinerary, ['Tokyo, 5 nights', 'Kyoto, 3 nights', 'Osaka, 2 nights']);
});

test('R10: booked falls back while there are gaps; chase only on options sent', () => {
  const r = L.evaluate(input({ stops: [], status: 'booked' }));
  assert.equal(r.effective_status, 'researching');
  assert.equal(r.status_warning, L.WARNING);
  assert.equal(L.evaluate(input({ status: 'booked', reply: L.REPLIES[1] })).office_task, null);
  assert.equal(L.evaluate(input({ status: 'researching', reply: L.REPLIES[1] })).office_task, null);
  assert.equal(L.evaluate(input({ stops: [], status: 'options_sent', reply: L.REPLIES[1] })).office_task, null);
  assert.equal(L.evaluate(input({ status: 'received', stops: [] })).status_warning, null);
});

test('R11: brief text for gaps, no stops, singular travellers and a bad date', () => {
  const s = input({ stops: [], adults: 1, children: 0, departure: '', budget: 'Not sure yet', status: 'options_sent' });
  assert.equal(L.briefText(s), [
    'Trip brief (example)',
    'Travellers: 1 adult',
    'Leave: date to be confirmed',
    'Stops:',
    'None yet',
    'Total: 0 nights',
    'Budget: Not sure yet for the group',
    'Status: Researching',
    'Open items:',
    '- Add at least one stop',
    '- Departure date is missing or outside 2027-01-01 to 2035-12-31',
    '- Budget to discuss with the traveller',
  ].join('\n'));
  const t = L.briefText(input({ children: 3, departure: '2027-02-30' }));
  assert.ok(t.includes('Travellers: 2 adults, 3 children'));
  assert.ok(t.includes('\n1. Tokyo, 5 nights\n'));
  assert.ok(t.includes('Total: 10 nights\n'));
  assert.ok(L.briefText(input({ budget: 'Over $10,000', children: 0 })).endsWith('Open items:\n- None'));
});

test('emails follow the status and the gaps', () => {
  const ids = (o) => L.emails(input(o)).map((x) => x.id);
  assert.deepEqual(ids({ children: 0 }), ['ack_received']);
  assert.deepEqual(ids({ status: 'options_sent' }), ['options_sent']);
  assert.deepEqual(ids({ status: 'options_sent', reply: L.REPLIES[1] }), ['options_sent', 'chase']);
  assert.deepEqual(ids({ status: 'booked' }), ['booked']);
  const miss = L.emails(input({ adults: 0, status: 'booked' }));
  assert.deepEqual(miss.map((x) => x.id), ['ask_missing']);
  assert.equal(miss[0].text, 'Hi Sam, thanks for your brief. One thing before we can start: At least one adult is needed. Reply to this email with it and we will carry on.');
  assert.equal(L.emails(input({ status: 'booked' }))[0].text, 'Hi Sam, your trip is booked: Tokyo, Kyoto and Osaka. Your confirmation and documents are in the next email.');
  assert.equal(L.stopList(['Lisbon']), 'Lisbon');
  assert.equal(L.stopList(['Lisbon', 'Porto']), 'Lisbon and Porto');
  assert.equal(L.stopList([]), '');
});

test('ack_received uses the singular for one night and one stop', () => {
  const ack = (stops) => L.emails(input({ stops, children: 0 }))[0];
  const one = ack([{ place: 'Lisbon', nights: 1 }]);
  assert.equal(one.id, 'ack_received');
  assert.equal(one.text, 'Hi Sam, Example Travel Co here. We have your trip brief: 1 night across 1 stop, leaving around Sat 18 Sep 2027. A consultant will look at it and come back with options. This was a brief only. Nothing has been booked or held.');
  assert.ok(ack([{ place: 'Tokyo', nights: 5 }]).text.includes(': 5 nights across 1 stop, '));
  assert.ok(ack([{ place: 'Rome', nights: 1 }, { place: 'Porto', nights: 1 }]).text.includes(': 2 nights across 2 stops, '));
  for (const m of L.emails(input({ stops: [{ place: 'Lisbon', nights: 1 }] }))) assert.ok(!/\{\w+\}/.test(m.text), 'no placeholder left in ' + m.id);
  assert.equal(L.stopsText(1), '1 stop');
  assert.equal(L.stopsText(8), '8 stops');
});

// ── the static example shows the sample run ─────────────────────────────

test('the static example shows the sample run exactly', () => {
  const t = textOf(staticHtml);
  const R = spec.sample_run.results;
  const must = [
    ...R.itinerary.map((x) => x.split(', arrive ')[1]),
    R.window, R.return_if_leaving_on_given_date, ...R.notes,
    ...spec.sample_run.brief_text.split('\n'),
    ...L.emails(L.DEFAULTS).map((x) => x.text),
    L.NIGHTS_MSG, L.FULL_MSG, L.WARNING, L.CHASE_TASK,
    'Example Travel Co', 'Plus or minus 3 days', '$6,000 to $10,000',
  ];
  for (const s of must) assert.ok(t.includes(s), 'static example is missing: ' + s);
  for (const id of ['ask_missing', 'options_sent', 'chase', 'booked']) {
    const one = L.emails(input({ status: id == 'booked' ? 'booked' : 'options_sent', reply: L.REPLIES[id == 'chase' ? 1 : 0], adults: id == 'ask_missing' ? 0 : 2 }));
    const m = one.find((x) => x.id == id);
    assert.ok(m && t.includes(m.text), 'static example is missing message ' + id);
  }
  assert.ok(!/[\u2013\u2014]/.test(staticHtml), 'no en or em dashes');
});
