// node --test automation/pages/demos/auto-repair.test.js
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import * as L from './auto-repair.logic.js';

const read = (p) => readFileSync(fileURLToPath(new URL(p, import.meta.url)), 'utf8');
const spec = JSON.parse(read('../content/auto-repair.workflow.json'));
const staticHtml = read('../content/auto-repair.demo.html');
const textOf = (html) => html.replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/\s+/g, ' ');
const D = L.DEFAULTS;
const with_ = (o) => ({ ...D, ...o });

// ── the spec and the logic agree ────────────────────────────────────────

test('inputs: options and defaults are the spec word for word', () => {
  const inp = Object.fromEntries(spec.inputs.map((i) => [i.id, i]));
  assert.deepEqual(L.ISSUES, inp.issue.options);
  assert.deepEqual(L.HANDOVERS, inp.handover.options);
  assert.deepEqual(L.DIARY, inp.diary.options);
  assert.deepEqual(L.REPLIES, inp.reply.options);
  for (const k of Object.keys(D)) assert.equal(D[k], inp[k].default, k);
  assert.equal(L.MIN_DAY, inp.preferred_day.min);
  assert.equal(L.MAX_DAY, inp.preferred_day.max);
});

test('issue_types match the spec', () => {
  for (const [issue, t] of Object.entries(spec.issue_types)) {
    const j = L.jobFor(issue);
    assert.deepEqual([j.kind, j.hours, j.service, j.bookedAs], [t.kind, t.booked_hours, t.service_label, t.booked_as]);
  }
  assert.equal(L.jobFor('Something else'), undefined);
});

test('message templates are the spec word for word', () => {
  for (const m of spec.messages) assert.equal(L.TEMPLATES[m.id], m.text, m.id);
  assert.equal(Object.keys(L.TEMPLATES).length, spec.messages.length);
});

test('states and their notes are the spec', () => {
  assert.deepEqual(L.STATES, spec.states);
  assert.deepEqual(L.STATE_NOTES, spec.state_changes);
});

// ── test vectors ────────────────────────────────────────────────────────

const KEYS = { booked: 'booked', day_before: 'dayBefore', wait_converted: 'waitConverted', messages_sent: 'messagesSent',
  office_task: 'officeTask', reply_applies: 'replyApplies' };
for (const v of spec.test_vectors) {
  test('test vector: ' + v.name, () => {
    const r = L.run(v.inputs);
    for (const [k, want] of Object.entries(v.expect)) assert.deepEqual(r[KEYS[k] || k], want, k);
  });
}

// ── R3: validation order and edges ──────────────────────────────────────

test('R3: first failure wins, in the spec order', () => {
  assert.equal(L.validate(with_({ make: '', model: '' , year: 'x', preferred_day: '' })), 'Enter the make.');
  assert.equal(L.validate(with_({ make: '  ', model: '' })), 'Enter the make.');
  assert.equal(L.validate(with_({ model: '\t' })), 'Enter the model.');
  assert.equal(L.validate(with_({ make: 'x'.repeat(25), year: 'x' })), 'Keep the make and model to 24 characters each.');
  assert.equal(L.validate(with_({ model: 'y'.repeat(25) })), 'Keep the make and model to 24 characters each.');
  assert.equal(L.validate(with_({ year: '20x6', preferred_day: 'nope' })), 'Enter a year from 1980 to 2027.');
  assert.equal(L.validate(with_({ preferred_day: '2027-02-30' })), 'Enter the day as YYYY-MM-DD.');
  assert.equal(L.validate(D), '');
});

test('R3: length boundary is 24 after trimming', () => {
  assert.equal(L.validate(with_({ make: 'x'.repeat(24), model: 'y'.repeat(24) })), '');
  assert.equal(L.validate(with_({ make: '  ' + 'x'.repeat(24) + '  ' })), '');
  assert.equal(L.run(with_({ make: '  Example Make ', model: ' Example Model' })).vehicle, '2016 Example Make Example Model');
});

test('R3: year is a whole number from 1980 to 2027', () => {
  for (const y of ['1980', '2027', ' 2016 ']) assert.equal(L.validate(with_({ year: y })), '', y);
  for (const y of ['1979', '2028', '2031', '2016.5', '2016.0', '-2016', '', '1e3', 'abc', undefined, null])
    assert.equal(L.validate(with_({ year: y })), 'Enter a year from 1980 to 2027.', String(y));
});

test('R2, R3: the preferred day range and format', () => {
  const err = (d) => L.validate(with_({ preferred_day: d }));
  assert.equal(err('2027-03-10'), '');
  assert.equal(err('2027-12-31'), '');
  assert.equal(err('2027-03-09'), 'Choose a day from 10 Mar 2027 to 31 Dec 2027.');
  assert.equal(err('2028-01-01'), 'Choose a day from 10 Mar 2027 to 31 Dec 2027.');
  assert.equal(err('2026-12-31'), 'Choose a day from 10 Mar 2027 to 31 Dec 2027.');
  for (const d of ['', '17/03/2027', '2027-3-17', '2027-13-01', '2027-04-31', '2027-03-17T00:00', undefined])
    assert.equal(err(d), 'Enter the day as YYYY-MM-DD.', String(d));
});

test('an invalid request has no timeline', () => {
  const r = L.run(with_({ make: '' }));
  assert.deepEqual(r, { valid: false, error: 'Enter the make.' });
});

test('errorFields points each error at its input', () => {
  const f = (o) => L.errorFields(L.validate(with_(o)), with_(o));
  assert.deepEqual(f({ make: ' ' }), ['make']);
  assert.deepEqual(f({ model: '' }), ['model']);
  assert.deepEqual(f({ year: '1979' }), ['year']);
  assert.deepEqual(f({ preferred_day: '' }), ['preferred_day']);
  assert.deepEqual(f({ preferred_day: '2028-01-03' }), ['preferred_day']);
  assert.deepEqual(f({}), []);
});

test('the length error flags only the field or fields over 24 characters', () => {
  const f = (o) => L.errorFields(L.validate(with_(o)), with_(o));
  const long = 'ABCDEFGHIJKLMNOPQRSTUVWXY';
  assert.deepEqual(f({ model: long }), ['model']);
  assert.deepEqual(f({ make: long }), ['make']);
  assert.deepEqual(f({ make: long, model: long + 'Z' }), ['make', 'model']);
  assert.deepEqual(f({ model: '  ' + long.slice(0, 24) + '  ' }), []);
});

test('the result keeps the preferred day apart from the booked day', () => {
  assert.equal(L.run(D).preferred, 'Wed 17 Mar 2027');
  const off = L.run(with_({ diary: 'Full' }));
  assert.equal(off.preferred, 'Wed 17 Mar 2027');
  assert.equal(off.booked, null);
});

// ── dates ───────────────────────────────────────────────────────────────

test('R7: next weekday strictly after', () => {
  assert.equal(L.nextWeekday('2027-03-17'), '2027-03-18');
  assert.equal(L.nextWeekday('2027-03-19'), '2027-03-22');
  assert.equal(L.nextWeekday('2027-03-20'), '2027-03-22');
  assert.equal(L.nextWeekday('2027-03-21'), '2027-03-22');
  assert.equal(L.nextWeekday('2027-12-31'), '2028-01-03');
});

test('R10: the weekday before, never a weekend', () => {
  assert.equal(L.weekdayBefore('2027-03-17'), '2027-03-16');
  assert.equal(L.weekdayBefore('2027-03-15'), '2027-03-12');
  assert.equal(L.weekdayBefore('2027-03-10'), '2027-03-09');
  for (let d = '2027-03-10'; d <= '2027-12-31'; d = L.nextWeekday(d)) {
    const b = L.weekdayBefore(d);
    assert.ok(![0, 6].includes(new Date(b + 'T00:00Z').getUTCDay()), b);
  }
});

test('R14: date formats', () => {
  assert.equal(L.day('2027-03-17'), 'Wed 17 Mar 2027');
  assert.equal(L.dayShort('2027-03-09'), 'Tue 9 Mar');
});

// ── the sample run ──────────────────────────────────────────────────────

const SAMPLE = spec.sample_run;
const sample = () => L.run(SAMPLE.inputs);

test('sample run results', () => {
  const r = sample();
  const want = SAMPLE.results;
  assert.equal(r.vehicle, want.vehicle);
  assert.equal(r.bookedAs, want.booked_as);
  assert.equal(r.handoverText, want.handover);
  assert.equal(r.booked, want.booked_day);
  assert.equal(r.dayBefore, want.day_before);
  assert.equal(r.state, want.state);
  assert.deepEqual(r.path, ['requested', 'confirmed', 'reminded', 'customer_confirmed']);
  assert.deepEqual(r.events.map((e) => e.when), ['Mon 8 Mar', 'Mon 8 Mar', 'Tue 16 Mar, 9 am', 'Tue 16 Mar']);
});

test('sample run messages, placeholders filled', () => {
  const texts = sample().events.flatMap((e) => e.msgs).map((m) => m.text);
  assert.deepEqual(texts, [
    'Hi Jordan, Example Auto Workshop here. We have your request for a routine service on Wed 17 Mar for your 2016 Example Make Example Model. This is a request, not a booking yet. We will reply by 4 pm the next working day. Reply STOP to opt out.',
    'Hi Jordan, you are booked in. Routine service for your 2016 Example Make Example Model on Wed 17 Mar. A routine service takes about 2 hours, so it is a drop-off, not a wait. Drop it off between 7:30 am and 8:30 am. We will phone you before doing anything that is not on this booking. Reply STOP to opt out.',
    'Hi Jordan, reminder: your 2016 Example Make Example Model is booked for the routine service on Wed 17 Mar. A routine service takes about 2 hours, so it is a drop-off, not a wait. Drop it off between 7:30 am and 8:30 am. Reply C to confirm or R if you need a new time. Reply STOP to opt out.',
    'C',
    'Thanks, Jordan. See you on Wed 17 Mar.',
  ]);
  for (const t of texts) assert.ok(!/[{}]/.test(t), 'unfilled placeholder: ' + t);
});

test('alternates in the sample run', () => {
  const a = SAMPLE.alternates;
  const full = L.run({ ...SAMPLE.inputs, ...a.diary_full.inputs_changed });
  assert.equal(full.state, a.diary_full.state);
  assert.equal(full.alternative, a.diary_full.alternative);
  assert.equal(full.message, a.diary_full.message);
  const wk = L.run({ ...SAMPLE.inputs, ...a.weekend.inputs_changed });
  assert.equal(wk.state, a.weekend.state);
  assert.equal(wk.alternative, a.weekend.alternative);
  assert.equal(wk.message, a.weekend.message);
  const rr = L.run({ ...SAMPLE.inputs, ...a.reply_r.inputs_changed });
  assert.equal(rr.state, a.reply_r.state);
  assert.equal(rr.officeTask, a.reply_r.office_task);
  const nr = L.run({ ...SAMPLE.inputs, ...a.no_reply.inputs_changed });
  assert.equal(nr.state, a.no_reply.state);
  assert.equal(nr.officeTask, a.no_reply.office_task);
});

// ── R6, R7, R9, R11, R12 ────────────────────────────────────────────────

test('R6: a wait is kept for 1 hour jobs and converted for longer ones', () => {
  for (const issue of L.ISSUES) {
    const r = L.run(with_({ issue, handover: 'Wait at the workshop' }));
    const long = issue == 'Routine service';
    assert.equal(r.waitConverted, long, issue);
    assert.equal(r.handover, long ? 'Drop off' : 'Wait at the workshop', issue);
    const conf = r.events[1].msgs[0].text;
    assert.ok(conf.includes(long ? 'so it is a drop-off, not a wait. Drop it off between 7:30 am and 8:30 am.' : 'Please arrive at 8:00 am and wait.'), conf);
  }
  const drop = L.run(with_({ handover: 'Drop off' }));
  assert.equal(drop.waitConverted, false);
  assert.ok(drop.events[1].msgs[0].text.includes('on Wed 17 Mar. Drop it off between'));
});

test('R7: the diary input is ignored on a weekend', () => {
  const a = L.run(with_({ preferred_day: '2027-03-20', diary: 'Room' }));
  const b = L.run(with_({ preferred_day: '2027-03-20', diary: 'Full' }));
  assert.equal(a.message, 'offer_closed');
  assert.deepEqual(a, b);
});

test('R9: an offer stops the timeline, the reply has no effect', () => {
  const runs = L.REPLIES.map((reply) => L.run(with_({ diary: 'Full', reply })));
  for (const r of runs) {
    assert.deepEqual(r, runs[0]);
    assert.equal(r.dayBefore, null);
    assert.equal(r.booked, null);
    assert.deepEqual(r.path, ['requested', 'offered_alternative']);
    assert.ok(r.events.some((e) => e.staff.includes(L.NOT_YET)));
    assert.equal(r.events.at(-1).task, 'Phone the customer next working day if no answer');
  }
  const t = runs[0].events[1].msgs[0].text;
  assert.equal(t, 'Hi Jordan, Example Auto Workshop here. We cannot fit the routine service on Wed 17 Mar. We can take your 2016 Example Make Example Model on Thu 18 Mar. Reply Y to take it or N to pick another day. Nothing is booked until you reply Y. Reply STOP to opt out.');
  const closed = L.run(with_({ preferred_day: '2027-03-20', issue: 'Brakes' })).events[1].msgs[0].text;
  assert.equal(closed, 'Hi Jordan, Example Auto Workshop here. We are not open on Sat 20 Mar. We can take your 2016 Example Make Example Model for the brake check on Mon 22 Mar. Reply Y to take it or N to pick another day. Nothing is booked until you reply Y. Reply STOP to opt out.');
});

test('R11: reply R holds the time and sends ack_rebook', () => {
  const r = L.run(with_({ reply: 'Replies R' }));
  const last = r.events.at(-1);
  assert.equal(last.state, 'rebook_requested');
  assert.equal(last.task, 'Phone the customer to find a new time');
  assert.equal(last.msgs[1].text, 'No problem, Jordan. The office will phone you to find a new time. Your Wed 17 Mar time stays held until we speak.');
});

test('R11: no reply stays reminded, sheet Unconfirmed, 3 pm task', () => {
  const r = L.run(with_({ reply: 'No reply' }));
  assert.equal(r.state, 'reminded');
  assert.deepEqual(r.path, ['requested', 'confirmed', 'reminded']);
  assert.ok(r.events.at(-1).staff.includes('Unconfirmed'));
  assert.equal(r.events.at(-1).when, 'Tue 16 Mar, 3 pm');
});

test('R12: inspection-first jobs say the cost is phoned before repair', () => {
  const r = L.run(with_({ issue: 'Warning light on' }));
  assert.equal(r.messagesSent[1], 'confirmed_diagnose');
  assert.equal(r.events[1].msgs[0].text, 'Hi Jordan, you are booked in. Warning light check for your 2016 Example Make Example Model on Wed 17 Mar. Drop it off between 7:30 am and 8:30 am. This is an inspection first. We will phone you with the cost before any repair starts. Reply STOP to opt out.');
});

test('every run is a path through the spec states, starting at requested', () => {
  for (const issue of L.ISSUES) for (const d of ['2027-03-10', '2027-03-15', '2027-03-20', '2027-12-31'])
    for (const diary of L.DIARY) for (const reply of L.REPLIES) for (const handover of L.HANDOVERS) {
      const r = L.run(with_({ issue, preferred_day: d, diary, reply, handover }));
      assert.equal(r.path[0], 'requested');
      for (const s of r.path) assert.ok(L.STATES.includes(s), s);
      assert.equal(r.events.at(-1).state, r.state);
      assert.equal(r.events[0].msgs[0].text.includes('This is a request, not a booking yet.'), true);
      assert.ok(!/[\u2013\u2014]/.test(JSON.stringify(r)));
      for (const m of r.events.flatMap((x) => x.msgs)) assert.ok(!/[{}]/.test(m.text), m.text);
    }
});

test('unknown choice values fall back to the defaults instead of crashing', () => {
  const r = L.run(with_({ issue: 'Other', handover: 'Teleport', diary: '?', reply: '?' }));
  assert.equal(r.service, 'routine service');
  assert.equal(r.handover, 'Drop off');
  assert.equal(r.state, 'customer_confirmed');
});

// ── the static example shows the sample run exactly ─────────────────────

test('the static example shows every input, result, date and message of the sample run', () => {
  const t = textOf(staticHtml);
  const r = sample();
  const must = [
    'Example Auto Workshop', 'Jordan', 'Mon 8 Mar 2027', 'Example Make', 'Example Model', '2016', 'Routine service',
    'Wed 17 Mar 2027', 'Wait at the workshop', 'Replies C', r.vehicle, r.bookedAs, r.handoverText, r.dayBefore,
    'customer_confirmed', 'requested', 'confirmed', 'reminded', 'offered_alternative', 'rebook_requested',
    'Thu 18 Mar 2027', 'Mon 22 Mar 2027', 'Phone the customer to find a new time', 'Phone the customer to confirm, Tue 16 Mar 2027, 3 pm',
    'Unconfirmed', L.NOT_YET, 'Enter the model.',
    ...r.events.flatMap((e) => e.msgs).filter((m) => m.side == 'in').map((m) => m.text),
    L.run({ ...SAMPLE.inputs, diary: 'Full' }).events[1].msgs[0].text,
    L.run({ ...SAMPLE.inputs, reply: 'Replies R' }).events.at(-1).msgs[1].text,
  ];
  for (const s of must) assert.ok(t.includes(s), 'static example is missing: ' + s);
  assert.ok(!/[\u2013\u2014]/.test(staticHtml));
  assert.ok(!/\b(hidden|style=|<form|<script|<template|<noscript)\b/.test(staticHtml));
});

test('no source file contains an em or en dash', () => {
  for (const f of ['./auto-repair.logic.js', './auto-repair.js', './auto-repair.css']) assert.ok(!/[\u2013\u2014]/.test(read(f)), f);
});
