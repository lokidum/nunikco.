// node --test automation/pages/demos/plumbing.test.js
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import * as L from './plumbing.logic.js';

const spec = JSON.parse(readFileSync(fileURLToPath(new URL('../content/plumbing.workflow.json', import.meta.url)), 'utf8'));
const staticHtml = readFileSync(fileURLToPath(new URL('../content/plumbing.demo.html', import.meta.url)), 'utf8');
const textOf = (html) => html.replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/&#39;|&rsquo;/g, "'").replace(/\s+/g, ' ');
const D = L.DEFAULTS;
const at = (o) => ({ ...D, ...o });

// ── spec contract ────────────────────────────────────────────────────────

test('spec inputs match the logic option lists and defaults', () => {
  const lists = { job: L.JOBS, suburb: L.SUBURBS, time: L.TIMES, crew: L.CREWS };
  assert.equal(spec.inputs.length, 4);
  for (const inp of spec.inputs) {
    assert.equal(inp.type, 'choice');
    assert.deepEqual(lists[inp.id], inp.options, inp.id);
    assert.equal(D[inp.id], inp.default, inp.id);
  }
});

test('message templates are word for word the spec', () => {
  const byKey = {};
  for (const m of spec.messages) byKey[m.when.match(/\((\w+)\)/)[1]] = m.text;
  assert.deepEqual(byKey, L.MSG);
});

test('R11 note and R13 licence and R9 number are the spec text', () => {
  assert.ok(spec.rules[10].includes("'" + L.OUTER_NOTE + "'"));
  assert.ok(spec.rules[12].includes("'" + L.LICENCE + "'"));
  assert.ok(spec.rules[8].includes("'" + L.NUMBER + "'"));
  for (const k of ['slot', 'call', 'form']) assert.ok(spec.rules[13].includes("'" + L.SIM[k] + "'"), k);
});

// ── test vectors ─────────────────────────────────────────────────────────

for (const v of spec.test_vectors) {
  test(`test vector ${v.id}`, () => {
    const r = L.layout(v.input);
    for (const [k, want] of Object.entries(v.expected)) assert.deepEqual(r[k], want, v.id + ' ' + k);
  });
}

test('sample run equals the logic', () => {
  const { result, ...input } = spec.sample_run;
  const r = L.layout(input);
  for (const [k, want] of Object.entries(result)) assert.deepEqual(r[k], want, k);
  assert.deepEqual(input, D);
});

// ── rules across every combination ───────────────────────────────────────

const ALL = [];
for (const job of L.JOBS) for (const suburb of L.SUBURBS) for (const time of L.TIMES) for (const crew of L.CREWS) ALL.push({ job, suburb, time, crew });

test('every one of the 72 combinations gives a page, licence always last (R13)', () => {
  assert.equal(ALL.length, 72);
  for (const s of ALL) {
    const r = L.layout(s);
    assert.ok(!r.error);
    assert.equal(r.order.at(-1), 'licence');
    assert.equal(new Set(r.order).size, r.order.length);
  }
});

test('R2: order by job', () => {
  assert.deepEqual(L.layout(at({ job: L.JOBS[1] })).order, ['banner', 'area', 'slots', 'call', 'form', 'licence']);
  assert.deepEqual(L.layout(at({ job: L.JOBS[2] })).order, ['banner', 'slots', 'area', 'call', 'form', 'licence']);
  assert.deepEqual(L.layout(at({ job: L.JOBS[3] })).order, ['form', 'area', 'slots', 'call', 'licence']);
  // The order does not depend on time, crew or in-area suburb.
  for (const s of ALL.filter((x) => x.suburb !== 'Outerfield')) {
    assert.deepEqual(L.layout(s).order, L.layout({ ...D, job: s.job }).order);
  }
});

test('R3: Outerfield removes banner, call, times and form for every job', () => {
  for (const s of ALL.filter((x) => x.suburb === 'Outerfield')) {
    const r = L.layout(s);
    assert.deepEqual(r.order, ['area', 'licence']);
    assert.equal(r.area, 'Outerfield is outside our service area. We cannot attend.');
    assert.equal(r.banner, null); assert.equal(r.call_label, null); assert.equal(r.slots, null); assert.equal(r.form, null);
    assert.deepEqual(L.missing(r.order), ['banner', 'call', 'slots', 'form']);
    assert.equal(L.act(s, { type: 'call' }), null);
  }
});

test('R4 and R5: area text and arrival estimate', () => {
  assert.equal(L.layout(at({ suburb: 'Sampleby' })).area, 'Sampleby: inside our service area, outer zone.');
  assert.equal(L.layout(at({ suburb: 'Sampleby' })).banner, 'Crew free now. Estimated arrival about 90 minutes.');
  assert.equal(L.eta('Exampleton'), 60);
  assert.equal(L.eta('Outerfield'), null);
});

test('R6 and R7: burst pipe banners', () => {
  const b = (time, crew) => L.layout(at({ time, crew })).banner;
  assert.equal(b(L.TIMES[0], L.CREWS[1]), 'Next crew free about 3:30 pm. Call to join the urgent list.');
  assert.equal(b(L.TIMES[0], L.CREWS[2]), 'No crew free today. Call to join the urgent list.');
  assert.equal(b(L.TIMES[1], L.CREWS[0]), 'On-call crew free. Call now.');
  assert.equal(b(L.TIMES[1], L.CREWS[2]), 'On-call crew is on another job. Call and leave your details; we call back within 20 minutes.');
});

test('R8: drain and hot water banners, planned work has none', () => {
  for (const job of [L.JOBS[1], L.JOBS[2]]) {
    for (const crew of L.CREWS) assert.equal(L.layout(at({ job, crew, time: L.TIMES[1] })).banner, 'Office closed. Earliest booking is Wed 8:00 am.');
    assert.equal(L.layout(at({ job })).banner, 'Same-day times available.');
  }
  for (const s of ALL.filter((x) => x.job === L.JOBS[3])) assert.equal(L.layout(s).banner, null);
});

test('R9: call labels', () => {
  assert.equal(L.callLabel(L.JOBS[3], L.TIMES[0]), 'Call the office');
  assert.equal(L.callLabel(L.JOBS[0], L.TIMES[1]), 'Call the on-call line');
  assert.equal(L.callLabel(L.JOBS[1], L.TIMES[1]), 'Call when the office opens at 7:00 am');
  assert.equal(L.callLabel(L.JOBS[3], L.TIMES[1]), 'Call when the office opens at 7:00 am');
});

test('R10: slot lists', () => {
  assert.deepEqual(L.slots(L.JOBS[3], L.TIMES[1], L.CREWS[0]), ['Wed 9:00 to 10:00 am', 'Wed 2:00 to 3:00 pm', 'Thu 9:00 to 10:00 am']);
  assert.deepEqual(L.slots(L.JOBS[1], L.TIMES[0], L.CREWS[0]), ['Today 11:30 am to 12:30 pm', 'Today 1:00 to 2:00 pm', 'Today 3:30 to 4:30 pm']);
  assert.deepEqual(L.slots(L.JOBS[0], L.TIMES[1], L.CREWS[1]), ['Wed 8:00 to 9:00 am', 'Wed 10:00 to 11:00 am', 'Wed 12:30 to 1:30 pm']);
  assert.deepEqual(L.slots(L.JOBS[2], L.TIMES[1], L.CREWS[0]), ['Wed 8:00 to 9:00 am', 'Wed 10:00 to 11:00 am', 'Wed 12:30 to 1:30 pm']);
  // Returned lists are copies.
  const a = L.slots(L.JOBS[3], L.TIMES[0], L.CREWS[0]); a.pop();
  assert.equal(L.slots(L.JOBS[3], L.TIMES[0], L.CREWS[0]).length, 3);
});

test('R11: outer-zone note only for Sampleby with slots', () => {
  for (const s of ALL.filter((x) => x.suburb !== 'Outerfield')) {
    const r = L.layout(s);
    if (!r.slots.length) assert.equal(r.slot_note, 'Same-night times are given on the phone.');
    else if (s.suburb === 'Sampleby') assert.equal(r.slot_note, L.OUTER_NOTE);
    else assert.equal(r.slot_note, null);
  }
  assert.equal(L.OUTER_NOTE, 'Outer suburb: allow 30 minutes either side of each win' + 'dow.');
});

test('R12: form by job', () => {
  assert.equal(L.layout(at({ job: L.JOBS[3] })).form.fields.length, 7);
  assert.equal(L.layout(at({ job: L.JOBS[3] })).form.button, 'Send your brief');
  assert.deepEqual(L.layout(at({ job: L.JOBS[1] })).form.fields.at(-1), 'Which fixture or drain is blocked');
});

// ── R14 actions ──────────────────────────────────────────────────────────

test('R14: tapping a slot confirms it with the filled booking text', () => {
  const r = L.act(D, { type: 'slot', slot: 'Today 11:30 am to 12:30 pm' });
  assert.equal(r.line, 'Selected (simulated)');
  assert.equal(r.sms, 'Example Plumbing Co: you are booked for Today 11:30 am to 12:30 pm at Exampleton. Reply 2 to change the time. (Example message, nothing is sent.)');
  assert.equal(L.act(D, { type: 'slot', slot: 'Wed 9:00 to 10:00 am' }), null, 'a slot not on the page');
  assert.equal(L.act(at({ time: L.TIMES[1] }), { type: 'slot', slot: 'Today 1:00 to 2:00 pm' }), null, 'empty list');
});

test('R14: call and form buttons, with the callback and brief texts', () => {
  assert.deepEqual(L.act(D, { type: 'call' }), { line: 'Calling is simulated. Nothing is dialled.', sms: null });
  assert.deepEqual(L.act(D, { type: 'form' }), { line: 'Sending is simulated. Nothing is sent or saved.', sms: null });
  const busyNight = at({ time: L.TIMES[1], crew: L.CREWS[1] });
  assert.equal(L.act(busyNight, { type: 'form' }).sms, L.MSG.callback_after_hours);
  assert.equal(L.act(busyNight, { type: 'call' }).sms, L.MSG.callback_after_hours);
  assert.equal(L.act(at({ time: L.TIMES[1] }), { type: 'form' }).sms, null, 'on-call crew free: no callback text');
  assert.equal(L.act(at({ job: L.JOBS[1], time: L.TIMES[1], crew: L.CREWS[2] }), { type: 'form' }).sms, null, 'only burst pipe has an on-call line');
  assert.equal(L.act(at({ job: L.JOBS[3] }), { type: 'form' }).sms, L.MSG.brief_received);
  assert.equal(L.act(D, { type: 'nope' }), null);
  assert.equal(L.act(D, null), null);
});

// ── edges ────────────────────────────────────────────────────────────────

test('empty, missing and invalid inputs are refused, not guessed', () => {
  assert.equal(L.layout().error, 'Pick the job first.');
  assert.equal(L.layout({}).error, 'Pick the job first.');
  assert.equal(L.layout(at({ job: '' })).error, 'Pick the job first.');
  assert.equal(L.layout(at({ job: 'burst pipe or leak' })).error, 'Pick the job first.', 'case matters');
  assert.equal(L.layout(at({ suburb: 'Nowhere' })).error, 'Pick a suburb from the list.');
  assert.equal(L.layout(at({ time: 'Midnight' })).error, 'Pick when the visitor arrives.');
  assert.equal(L.layout(at({ crew: null })).error, 'Pick the crew status.');
  assert.equal(L.act(at({ job: '' }), { type: 'call' }), null);
});

test('moves: up, down, unchanged and newly shown', () => {
  const burst = L.layout(D).order, planned = L.layout(at({ job: L.JOBS[3] })).order;
  const m = L.moves(burst, planned);
  assert.deepEqual(m, { form: 4, area: 1, slots: 1, call: -2, licence: 1 });
  assert.deepEqual(L.moves(planned, burst).banner, null);
  assert.deepEqual(L.moves(null, burst), { banner: 0, call: 0, area: 0, slots: 0, form: 0, licence: 0 });
  assert.deepEqual(L.missing(planned), ['banner']);
  assert.deepEqual(L.missing(burst), []);
});

test('fill leaves unknown placeholders alone', () => {
  assert.equal(L.fill('{slot} at {where}', { slot: 'X' }), 'X at {where}');
});

// ── the static example ───────────────────────────────────────────────────

test('the static example shows the sample run exactly', () => {
  const t = textOf(staticHtml);
  const r = L.layout(D);
  const must = [r.area, r.banner, r.call_label, r.slots_heading, ...r.slots, r.form.button, ...r.form.fields, L.LICENCE, L.NUMBER,
    L.fill(L.MSG.booking_confirmed, { slot: r.slots[0], suburb: 'Exampleton' }), L.MSG.callback_after_hours, L.MSG.brief_received,
    L.MSG.outside_area, L.OUTER_NOTE, ...Object.values(D), 'Example Plumbing Co'];
  for (const s of must) assert.ok(t.includes(s), 'static example is missing: ' + s);
  // Block names appear in the sample order inside the phone.
  const phone = staticHtml.slice(staticHtml.indexOf('dm-pl-page'), staticHtml.indexOf('</ol>', staticHtml.indexOf('dm-pl-page')));
  const pos = r.order.map((b) => phone.indexOf('data-b="' + b + '"'));
  assert.ok(pos.every((p, i) => p > 0 && (i === 0 || p > pos[i - 1])), 'phone blocks out of order: ' + pos);
});

test('static example obeys the markup contract', () => {
  assert.ok(!/<form|<script|style=|hidden|<template|<noscript|href=|onclick/i.test(staticHtml));
  for (const c of staticHtml.matchAll(/class="([^"]+)"/g)) for (const k of c[1].split(/\s+/)) assert.ok(k.startsWith('dm-'), k);
  for (const c of staticHtml.matchAll(/id="([^"]+)"/g)) assert.ok(c[1].startsWith('dm-plumbing'), c[1]);
  const words = textOf(staticHtml).trim().split(' ').length;
  assert.ok(words >= 120, 'words ' + words);
});

test('no output or markup contains an em or en dash', () => {
  const all = JSON.stringify(ALL.map((s) => [L.layout(s), L.act(s, { type: 'form' }), L.act(s, { type: 'call' })])) + JSON.stringify(L) + staticHtml;
  assert.ok(!/[–—]/.test(all));
  assert.ok(!/[–—]/.test(readFileSync(fileURLToPath(new URL('./plumbing.logic.js', import.meta.url)), 'utf8')));
});
