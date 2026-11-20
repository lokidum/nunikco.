// node --test automation/pages/demos/brisbane.test.js
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import * as L from './brisbane.logic.js';

const read = (p) => readFileSync(fileURLToPath(new URL(p, import.meta.url)), 'utf8');
const spec = JSON.parse(read('../content/brisbane.workflow.json'));
const staticHtml = read('../content/brisbane.demo.html');
const textOf = (html) => html.replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/&#39;|&rsquo;/g, "'").replace(/\s+/g, ' ');
const staticText = textOf(staticHtml);
const D = L.DEFAULTS;
const vector = (id) => spec.test_vectors.find((v) => v.id == id);

// ── the spec and the logic agree on inputs and data ─────────────────────

test('inputs: labels, options and defaults match the spec', () => {
  const opts = { day_status: L.STATUSES, day: L.DAYS, extent: L.EXTENTS, technician_b: L.TECH_B, reason: L.REASONS, load: L.LOADS };
  for (const i of spec.inputs) {
    assert.deepEqual(opts[i.id], i.options, i.id);
    assert.equal(D[i.id], i.default, i.id);
  }
  for (const [iso, label] of Object.entries(spec.inputs.find((i) => i.id == 'day').display)) {
    assert.equal(L.dayLabel(iso) + ' ' + iso.slice(0, 4), label);
  }
});

test('jobs and booked hours match the spec', () => {
  assert.equal(L.JOBS.length, spec.jobs_on_the_day.length);
  spec.jobs_on_the_day.forEach((j, i) => {
    const m = L.JOBS[i];
    assert.deepEqual([m.id, m.tech, m.start, m.hours, m.type, m.name, m.service, m.suburb, m.consent],
      [j.id, j.technician, j.start, j.hours, j.type, j.first_name, j.service, j.suburb, j.text_consent]);
  });
  const b = spec.already_booked_hours_on_next_working_days;
  for (const load of L.LOADS) assert.deepEqual(L.BOOKED[load], [b[load].day_1, b[load].day_2, b[load].day_3]);
  for (const h of spec.example_public_holidays) {
    const [iso, ...name] = h.split(' ');
    assert.equal(L.HOLIDAYS[iso], name.join(' '));
  }
});

test('message templates and office tasks are word for word from the spec', () => {
  for (const m of spec.messages) assert.equal(L.TEMPLATES[m.id], m.text);
  assert.deepEqual([L.TASK_OFFER, L.TASK_FIND], spec.office_tasks);
  assert.ok(spec.rules.find((r) => r.startsWith('R13')).includes(L.DECISION_LINE));
  assert.ok(spec.rules.find((r) => r.startsWith('R14')).includes(L.HOLIDAY_LINE));
});

// ── every test vector ───────────────────────────────────────────────────

for (const v of spec.test_vectors) {
  test('vector ' + v.id, () => {
    const r = L.run(v.inputs);
    if (v.error) {
      assert.deepEqual(r, { error: v.error });
      return;
    }
    if (v.inputs.day_status == 'Normal') {
      assert.equal(r.disrupted, false);
      assert.deepEqual(r.placed, v.moved);
      assert.deepEqual(r.messages, v.messages);
      assert.deepEqual(r.tasks, v.office_tasks);
      assert.ok(r.jobs.every((j) => j.state == 'kept' && !j.affected));
      return;
    }
    assert.equal(r.oldDay, v.disrupted_day_display);
    assert.deepEqual(r.dayLabels, v.next_working_days);
    assert.deepEqual(r.placed.map((j) => j.id), v.affected_in_order);
    assert.deepEqual(r.placed.map((j) => ({
      job: j.id, customer: j.name, hours: j.hours, from_technician: j.tech, new_day: j.newDay, new_technician: j.newTech, window: j.window,
    })), v.moved);
    assert.deepEqual(r.messages.map((m) => ({ job: m.job, template: m.template, text: m.text })), v.messages);
    assert.deepEqual(r.tasks, v.office_tasks);
    assert.deepEqual(r.after.map((x, i) => ({ day: r.dayLabels[i], ...x })), v.spare_hours_after);
  });
}

test('sample run is vector V1', () => {
  const sr = spec.sample_run;
  const r = L.run(sr.inputs);
  assert.deepEqual(r.dayLabels, sr.next_working_days);
  assert.equal(r.oldDay, sr.disrupted_day_display);
  assert.deepEqual(r.placed.map((j) => j.id), sr.results.affected_in_order);
  assert.deepEqual(r.tasks, sr.results.office_tasks);
  assert.deepEqual(r.jobs.filter((j) => !j.affected).map((j) => j.id), ['J2', 'J5']);
  assert.deepEqual(r.skipped, [{ date: '2027-01-26', why: 'Australia Day (Queensland)' }]);
});

// ── rules ───────────────────────────────────────────────────────────────

test('R2: Normal moves nothing whatever the other inputs', () => {
  for (const day of L.DAYS) for (const load of L.LOADS) {
    const r = L.run({ day_status: 'Normal', day, load, technician_b: 'Cannot get to work', extent: 'Morning only' });
    assert.equal(r.placed.length + r.messages.length + r.tasks.length + r.tray.length, 0);
    assert.deepEqual(r.after, r.before);
  }
});

test('R3: indoor jobs only move when technician B cannot get to work', () => {
  const ids = (x) => L.affectedJobs(L.normalise(x)).map((j) => j.id);
  assert.deepEqual(ids({ extent: 'Whole day' }), ['J1', 'J4', 'J6', 'J3', 'J7']);
  assert.deepEqual(ids({ extent: 'Morning only' }), ['J1', 'J4', 'J6']);
  assert.deepEqual(ids({ extent: 'Morning only', technician_b: 'Cannot get to work' }), ['J1', 'J4', 'J6', 'J5']);
  assert.ok(!ids({ technician_b: 'Cannot get to work' }).includes('J2'));
});

test('R4: weekends and both example holidays are skipped', () => {
  assert.deepEqual(L.nextWorkingDays('2027-01-25').days, ['2027-01-27', '2027-01-28', '2027-01-29']);
  assert.deepEqual(L.nextWorkingDays('2027-01-28').days, ['2027-01-29', '2027-02-01', '2027-02-02']);
  assert.deepEqual(L.nextWorkingDays('2027-08-10'), { days: ['2027-08-12', '2027-08-13', '2027-08-16'], skipped: [{ date: '2027-08-11', why: 'Royal Queensland Show, Brisbane area only' }] });
  // A Friday crosses the weekend; a year end crosses into January.
  assert.deepEqual(L.nextWorkingDays('2027-12-31').days, ['2028-01-03', '2028-01-04', '2028-01-05']);
});

test('R5 and R7: spare hours never go negative and the tray holds only unplaced jobs', () => {
  for (const day of L.DAYS) for (const extent of L.EXTENTS) for (const technician_b of L.TECH_B) for (const load of L.LOADS) {
    const r = L.run({ day, extent, technician_b, load });
    const used = r.placed.filter((j) => j.newTech).reduce((n, j) => n + j.hours, 0);
    const sum = (a) => a.reduce((n, x) => n + x.A + x.B + x.C, 0);
    assert.equal(sum(r.before) - sum(r.after), used);
    assert.ok(r.after.every((x) => x.A >= 0 && x.B >= 0 && x.C >= 0));
    assert.deepEqual(r.tray.map((j) => j.id), r.placed.filter((j) => !j.newTech).map((j) => j.id));
    // R11: one find-a-day task per unplaced job, never more.
    assert.equal(r.tasks.filter((t) => t.task.endsWith('to find a new day')).length, r.tray.length);
    // No message ever promises a day for an unplaced job.
    for (const m of r.messages) assert.equal(m.template == 'moved', !!r.jobs.find((j) => j.id == m.job).newTech);
  }
});

test('R7: original technician first, then most spare hours, ties A, B, C', () => {
  assert.deepEqual(L.tryOrder('C', { A: 1, B: 1, C: 0 }), ['C', 'A', 'B']);
  assert.deepEqual(L.tryOrder('A', { A: 0, B: 1, C: 3 }), ['A', 'C', 'B']);
  assert.deepEqual(L.tryOrder('B', { A: 2, B: 0, C: 2 }), ['B', 'A', 'C']);
});

test('R8: a 12:00 start is afternoon, 11:59 is morning', () => {
  assert.equal(L.windowOf('11:59'), 'morning');
  assert.equal(L.windowOf('12:00'), 'afternoon');
  assert.equal(L.clock('08:30'), '8:30 am');
  assert.equal(L.clock('12:00'), '12:00 pm');
  assert.equal(L.clock('13:00'), '1:00 pm');
});

test('R10: the customer without consent never gets a text', () => {
  for (const load of L.LOADS) {
    const r = L.run({ load });
    assert.ok(!r.messages.some((m) => m.job == 'J4'));
    assert.equal(r.jobs.find((j) => j.id == 'J4').state, 'needs_phone_call');
  }
});

test('board pills follow the job state: placed without consent is not shown as plainly moved', () => {
  const r = L.run(D);
  const kerry = r.jobs.find((j) => j.id == 'J4');
  assert.equal(kerry.state, 'needs_phone_call');
  assert.deepEqual(L.fateOf(kerry), { label: 'Moved, office phones', tone: 'wait', text: ' to Wed 27 Jan, technician B. No text consent recorded' });
  assert.deepEqual(L.fateOf(r.jobs.find((j) => j.id == 'J1')), { label: 'Moved', tone: 'ok', text: ' to Wed 27 Jan, technician A' });
  assert.deepEqual(L.fateOf(r.jobs.find((j) => j.id == 'J2')), { label: 'Kept', tone: '', text: '' });
  const heavy = L.run(vector('V5').inputs);
  assert.deepEqual(L.fateOf(heavy.jobs.find((j) => j.id == 'J6')), { label: 'Needs a phone call', tone: 'fail', text: '' });
  // Every state maps to a pill whose tone matches it, for every input combination.
  for (const day of L.DAYS) for (const technician_b of L.TECH_B) for (const load of L.LOADS) {
    for (const j of L.run({ day, technician_b, load }).jobs) {
      const f = L.fateOf(j);
      assert.equal(f.tone, { kept: '', moved: 'ok', needs_phone_call: j.newTech ? 'wait' : 'fail' }[j.state], j.id);
    }
  }
  // The static board shows the same pill and line for every job of the sample run.
  for (const j of r.jobs) {
    const f = L.fateOf(j);
    assert.ok(staticHtml.includes('<span class="dm-pill' + (f.tone ? ' dm-pill-' + f.tone : '') + '">' + f.label + '</span>' + f.text + '</p>'), j.id);
  }
});

test('lane label: B is shown as out only when the day is marked disrupted', () => {
  const out = { technician_b: 'Cannot get to work' };
  assert.equal(L.laneLabel('B', L.run({ ...out, day_status: 'Normal' })), 'Technician B');
  assert.equal(L.laneLabel('B', L.run({ ...out, day_status: 'Disrupted' })), 'Technician B, cannot get to work');
  assert.equal(L.laneLabel('B', L.run({ day_status: 'Disrupted' })), 'Technician B');
  assert.equal(L.laneLabel('A', L.run({ ...out, day_status: 'Disrupted' })), 'Technician A');
});

test('R15: a bad day is an error; other bad inputs fall back to defaults', () => {
  for (const day of ['', undefined, null, '2027-01-26', '25/01/2027', 'Mon 25 Jan 2027']) {
    assert.deepEqual(L.run({ day }), { error: L.DAY_ERROR });
  }
  const odd = L.run({ day_status: 'maybe', extent: 'All week', technician_b: '', reason: 'Hail', load: 'Extreme' });
  assert.deepEqual(odd.s, D);
  assert.deepEqual(odd.messages, L.run(D).messages);
  assert.deepEqual(L.run({}).s, D);
});

test('reason phrase is lower case in every message', () => {
  const r = L.run({ reason: 'Flooded roads' });
  assert.ok(r.messages.every((m) => m.text.includes('Because of flooded roads,')));
});

// ── the static example shows the sample run word for word ───────────────

test('static example: every message, task, date and required line of the sample run', () => {
  const r = L.run(spec.sample_run.inputs);
  for (const m of r.messages) assert.ok(staticText.includes(m.text), m.text);
  for (const t of r.tasks) assert.ok(staticText.includes(t.task), t.task);
  for (const d of r.dayLabels) assert.ok(staticText.includes(d), d);
  for (const j of r.placed) assert.ok(staticText.includes(j.name + ', ' + j.suburb), j.id);
  assert.ok(staticText.includes(L.DECISION_LINE));
  assert.ok(staticText.includes(L.HOLIDAY_LINE));
  assert.ok(staticText.includes('Tue 26 Jan'));
  assert.ok(staticText.includes(L.BUSINESS));
  // The failure path: a no-room message word for word (V5).
  const heavy = L.run(vector('V5').inputs);
  assert.ok(staticText.includes(heavy.messages.find((m) => m.template == 'no_room').text));
  assert.ok(staticText.includes('Phone Tomas to find a new day'));
  assert.ok(staticText.includes('Drafted messages (' + r.messages.length + ')'));
});

test('static example: markup rules', () => {
  assert.ok(!/[\u2013\u2014]/.test(staticHtml), 'no en or em dashes');
  assert.ok(!/\s(hidden|style=|on\w+=)|<form|<script|<template|<noscript|href="#/.test(staticHtml));
  for (const [, cls] of staticHtml.matchAll(/class="([^"]+)"/g)) for (const c of cls.split(/\s+/)) assert.ok(c.startsWith('dm-'), c);
  for (const [, id] of staticHtml.matchAll(/\sid="([^"]+)"/g)) assert.ok(id.startsWith('dm-brisbane'), id);
  assert.ok(staticText.split(' ').length > 120);
});

test('no dashes in the logic file', () => {
  assert.ok(!/[\u2013\u2014]/.test(read('./brisbane.logic.js')));
  assert.ok(!/[\u2013\u2014]/.test(read('./brisbane.js')));
});
