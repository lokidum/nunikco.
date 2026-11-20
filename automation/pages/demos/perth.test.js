// node --test automation/pages/demos/perth.test.js
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import * as L from './perth.logic.js';

const spec = JSON.parse(readFileSync(fileURLToPath(new URL('../content/perth.workflow.json', import.meta.url)), 'utf8'));
const staticHtml = readFileSync(fileURLToPath(new URL('../content/perth.demo.html', import.meta.url)), 'utf8');
const textOf = (html) => html.replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/&#39;|&apos;/g, "'").replace(/\s+/g, ' ');
const staticText = textOf(staticHtml);
const msg = (id) => spec.messages.find((m) => m.id == id).text;

// ── the spec, word for word ─────────────────────────────────────────────

test('inputs: labels, options and defaults match the spec', () => {
  for (const inp of spec.inputs) {
    assert.equal(L.DEFAULTS[inp.id], inp.default, inp.id);
    const c = L.CHECKLIST.find((x) => x.id == inp.id);
    if (c) {
      assert.equal(c.label, inp.label);
      assert.deepEqual(c.options, inp.options);
    }
  }
  assert.deepEqual(L.ZONES, spec.inputs.find((i) => i.id == 'requester_zone').options);
  assert.equal(L.MIN_DATE, spec.inputs.find((i) => i.id == 'submitted_date').min);
  assert.equal(L.MAX_DATE, spec.inputs.find((i) => i.id == 'submitted_date').max);
  assert.deepEqual(L.CHECKLIST.map((c) => c.id), spec.checklist_order);
  for (const c of L.CHECKLIST) assert.equal(c.missing, spec.missing_labels[c.id]);
});

test('messages: templates equal the spec text', () => {
  assert.equal(L.HELD_TO_BUYER, msg('held_to_buyer'));
  assert.equal(L.HELD_REMINDER, msg('held_reminder'));
  assert.equal(L.ESTIMATOR_TASK, msg('estimator_task'));
  assert.equal(L.CONFIRMATION + L.BY_EMAIL, msg('confirmation_email'));
  assert.equal(L.CONFIRMATION + L.BY_PHONE, msg('confirmation_phone'));
  assert.ok(spec.rules.some((r) => r.includes("'" + L.CLOCK_HELD + "'")));
  assert.ok(spec.rules.some((r) => r.includes("'" + L.CLOCK_NO_TIME + "'")));
  assert.ok(spec.rules.some((r) => r.includes("'" + L.NO_HOLIDAYS + "'")));
  assert.ok(spec.rules.some((r) => r.includes("'" + L.NOTE_WA + "'")));
  assert.ok(spec.rules.some((r) => r.includes("'" + L.NOTE_OUTSIDE + "'")));
});

// ── every test vector ───────────────────────────────────────────────────

for (const v of spec.test_vectors) {
  test('vector ' + v.name, () => {
    const r = L.run(v.inputs);
    const e = v.expected;
    assert.equal(r.gate, e.gate);
    assert.deepEqual(r.missing, e.missing);
    if (e.gate == 'held') {
      assert.equal(r.clock, null);
      assert.equal(r.clockText, L.CLOCK_HELD);
      if ('clock' in e) assert.equal(r.clockText, e.clock);
      return;
    }
    const c = r.clock;
    if ('gap_hours' in e) assert.equal(c.gapHours, e.gap_hours);
    if (e.submitted_perth) assert.equal(c.sentPerth, e.submitted_perth);
    if (e.submitted_canberra) assert.equal(c.sentCanberra, e.submitted_canberra);
    assert.equal(c.atOnce, e.picked_up_at_once);
    assert.equal(c.pickupPerth, e.pickup_perth);
    assert.equal(c.pickupCanberra, e.pickup_canberra);
    if (e.estimator_task_note) assert.equal(r.note, e.estimator_task_note);
    if (e.confirmation) assert.equal(r.messages[0].id, e.confirmation);
  });
}

test('vector 8, also: empty time keeps the gate but drops the clock', () => {
  const v = spec.test_vectors[7];
  const r = L.run({ ...v.inputs, submitted_time: '' });
  assert.equal(r.gate, 'complete');
  assert.equal(r.clock, null);
  assert.equal(r.clockText, 'Enter a date and time');
  assert.equal(r.messages[0].text, 'Hi Jordan, thanks for your request for a job made to a drawing or spec. It has everything we need to quote. We will reply by email.');
});

// ── the sample run, and the static example agreeing with it ─────────────

test('sample run: results and the confirmation sentence', () => {
  const sr = spec.sample_run;
  const r = L.run(sr.inputs);
  const x = sr.results;
  assert.equal(r.gate, x.gate);
  assert.equal(r.clock.sentCanberra, x.submitted_canberra);
  assert.equal(r.clock.sentPerth, x.submitted_perth);
  assert.equal(r.clock.gap, x.gap);
  assert.equal(r.clock.deskState, x.desk_state);
  assert.equal(r.clock.pickupPerth, x.pickup_perth);
  assert.equal(r.clock.pickupCanberra, x.pickup_canberra);
  assert.equal(r.clock.sentence, x.sentence);
  assert.equal(r.messages[0].text, 'Hi Jordan, thanks for your request for a job made to a drawing or spec. It has everything we need to quote. ' + x.sentence + ' We will reply by email.');
  assert.equal(r.task, 'Quote request from Example Buyer Pty Ltd: a job made to a drawing or spec, size or quantity as given, site Perth metro, needed by date given.');
  const held = L.run({ ...sr.inputs, ...sr.held_variation.changes });
  assert.equal(held.gate, 'held');
  assert.deepEqual(held.missing, sr.held_variation.missing);
});

test('static example contains every value and message of the sample run', () => {
  const sr = spec.sample_run;
  const r = L.run(sr.inputs);
  const held = L.run({ ...sr.inputs, ...sr.held_variation.changes });
  const must = [
    sr.business, sr.buyer_company, sr.buyer_contact_first_name, sr.estimator_first_name,
    ...Object.values(sr.results).filter((v) => typeof v == 'string'),
    r.messages[0].text, r.task, held.messages[0].text, held.reminder.text,
    L.CLOCK_HELD, L.CLOCK_NO_TIME, L.NO_HOLIDAYS, L.NOTE_WA, L.NOTE_OUTSIDE, L.BY_PHONE,
    'Fri 19 Feb, 8:00 am',
    ...sr.held_variation.missing,
    ...L.CHECKLIST.map((c) => c.label),
    ...Object.values(sr.inputs).filter((v) => !/\d/.test(v)),
  ];
  for (const m of must) assert.ok(staticText.includes(m), 'static example is missing: ' + m);
  assert.ok(/Example/.test(staticText));
  assert.ok(!/[–—]/.test(staticHtml), 'no en or em dashes');
  assert.ok(!/\b(hidden|style=|<form|<script|<noscript|<template)\b/.test(staticHtml));
  assert.ok(!/class="(?![^"]*\bdm-)[^"]*"/.test(staticHtml.replace(/class="([^"]*)"/g, (m, c) => (c.split(/\s+/).every((k) => k.startsWith('dm-')) ? '' : m))), 'every class starts with dm-');
  const words = staticText.split(' ').filter(Boolean).length;
  assert.ok(words >= 120, 'at least 120 words, got ' + words);
});

test('held variation: reminder is the next weekday at 8:00 am Perth time', () => {
  const sr = spec.sample_run;
  const held = L.run({ ...sr.inputs, ...sr.held_variation.changes });
  assert.equal(L.at(L.PERTH, held.reminder.ms), 'Fri 19 Feb, 8:00 am AWST');
  assert.equal(held.reminder.text, 'Hi Jordan, your quote request is still on hold at Example Perth Fabrication. We still need: company name, the type of job and the size or quantity. Reply with these and we will pick it up.');
  assert.equal(held.messages[0].text, 'Not sent yet. Example Perth Fabrication needs these before it can quote: company name, the type of job and the size or quantity. Everything you entered is kept. Add the missing items and send again.');
  // Friday evening holds remind on Monday.
  const fri = L.run({ ...sr.inputs, company_name: 'Left blank', requester_zone: 'Perth', submitted_date: '2027-02-19', submitted_time: '17:00' });
  assert.equal(L.at(L.PERTH, fri.reminder.ms), 'Mon 22 Feb, 8:00 am AWST');
  // No valid time: no reminder time, but the text is still there.
  const none = L.run({ ...sr.inputs, company_name: 'Left blank', submitted_time: '' });
  assert.equal(none.reminder.ms, null);
});

// ── R2: the gate ────────────────────────────────────────────────────────

test('R2: each item on its own holds the gate with its own label', () => {
  const cases = [
    ['company_name', 'Left blank'], ['contact_name', 'Left blank'], ['contact_method', 'Neither'],
    ['job_type', 'Not chosen'], ['size_or_quantity', 'Left blank'], ['site_location', 'Not given'],
    ['needed_by', 'Left blank'], ['drawing', 'Not attached'],
  ];
  for (const [id, v] of cases) {
    const r = L.run({ [id]: v });
    assert.equal(r.gate, 'held', id);
    assert.deepEqual(r.missing, [spec.missing_labels[id]], id);
  }
});

test('R2: the drawing is only needed for a job made to a drawing or spec', () => {
  for (const job of ['Supply only', 'Supply and install', 'Repair or maintenance']) {
    assert.equal(L.run({ job_type: job, drawing: 'Not attached' }).gate, 'complete', job);
    assert.equal(L.drawingNeeded({ job_type: job }), false);
  }
  assert.equal(L.drawingNeeded({ job_type: 'Made to a drawing or spec' }), true);
  assert.deepEqual(L.run({ job_type: 'Not chosen', drawing: 'Not attached' }).missing, ['the type of job']);
});

test('R2: at most seven can be missing at once, in checklist order', () => {
  const all = { company_name: 'Left blank', contact_name: 'Left blank', contact_method: 'Neither', size_or_quantity: 'Left blank',
    site_location: 'Not given', needed_by: 'Left blank', drawing: 'Not attached' };
  assert.deepEqual(L.run(all).missing, Object.values(spec.missing_labels).filter((x) => x != 'the type of job'));
  assert.deepEqual(L.run({ ...all, job_type: 'Not chosen' }).missing, Object.values(spec.missing_labels).slice(0, 7));
});

test('R2: unknown values count as missing, never as filled in', () => {
  assert.equal(L.run({ company_name: '' }).gate, 'held');
  assert.equal(L.run({ contact_method: 'Fax' }).gate, 'held');
  assert.equal(L.run({ job_type: undefined }).gate, 'held');
  assert.equal(L.run({}).gate, 'complete');
  assert.equal(L.run({ job_type: 'Welding' }).gate, 'held');
  assert.equal(L.run({ site_location: 'Mars' }).gate, 'held');
});

test('R2: list joining', () => {
  assert.equal(L.joinList([]), '');
  assert.equal(L.joinList(['a']), 'a');
  assert.equal(L.joinList(['a', 'b']), 'a and b');
  assert.equal(L.joinList(['a', 'b', 'c']), 'a, b and c');
});

// ── R4, R6: confirmation and estimator task ─────────────────────────────

test('R4: phone confirmation wording', () => {
  const r = L.run({ contact_method: 'Phone' });
  assert.equal(r.messages[0].id, 'confirmation_phone');
  assert.ok(r.messages[0].text.endsWith('We will call you on the number you gave.'));
  assert.ok(!r.messages[0].text.includes('  '));
});

test('R6: location notes never block', () => {
  assert.equal(L.run({ site_location: 'Perth metro' }).note, '');
  const wa = L.run({ site_location: 'Elsewhere in WA' });
  assert.equal(wa.gate, 'complete');
  assert.equal(wa.task, 'Quote request from Example Buyer Pty Ltd: a job made to a drawing or spec, size or quantity as given, site Elsewhere in WA, needed by date given. Check travel or freight to the site before pricing.');
  assert.equal(L.run({ site_location: 'Outside WA' }).note, 'Check interstate freight before pricing.');
  assert.equal(L.jobLabel('Supply and install'), 'supply and install');
  assert.equal(L.jobLabel('Repair or maintenance'), 'repair or maintenance');
});

// ── R7, R8: time zones from the real rules ──────────────────────────────

test('R7: offsets come from the zone rules', () => {
  const ms = (iso) => Date.parse(iso);
  assert.equal(L.offsetMinutes(L.PERTH, ms('2027-02-18T09:15:00Z')), 480);
  assert.equal(L.offsetMinutes(L.PERTH, ms('2027-07-01T00:00:00Z')), 480);
  assert.equal(L.offsetMinutes(L.CANBERRA, ms('2027-02-18T09:15:00Z')), 660);
  assert.equal(L.offsetMinutes(L.CANBERRA, ms('2027-07-01T00:00:00Z')), 600);
  // AEDT ends 3 am Sunday 4 April 2027 (16:00 UTC Saturday); starts 2 am Sunday 3 October 2027 (16:00 UTC Saturday).
  assert.equal(L.offsetMinutes(L.CANBERRA, ms('2027-04-03T15:59:00Z')), 660);
  assert.equal(L.offsetMinutes(L.CANBERRA, ms('2027-04-03T16:00:00Z')), 600);
  assert.equal(L.offsetMinutes(L.CANBERRA, ms('2027-10-02T15:59:00Z')), 600);
  assert.equal(L.offsetMinutes(L.CANBERRA, ms('2027-10-02T16:00:00Z')), 660);
});

test('R8: the gap is 3 hours in summer and 2 in winter', () => {
  assert.equal(L.run({ submitted_date: '2027-01-10', submitted_time: '12:00' }).clock.gap, 'Canberra is 3 hours ahead of Perth at this time of year.');
  assert.equal(L.run({ submitted_date: '2027-07-10', submitted_time: '12:00' }).clock.gap, 'Canberra is 2 hours ahead of Perth at this time of year.');
});

test('R7: daylight saving edges in Canberra', () => {
  // 2:30 am on 3 Oct 2027 does not exist in Canberra: read as 3:30 am AEDT.
  const gap = L.zonedToInstant('2027-10-03', '02:30', L.CANBERRA);
  assert.equal(L.at(L.CANBERRA, gap), 'Sun 3 Oct, 3:30 am AEDT');
  // 2:30 am on 4 Apr 2027 happens twice: the first (AEDT) is used.
  const twice = L.zonedToInstant('2027-04-04', '02:30', L.CANBERRA);
  assert.equal(L.at(L.CANBERRA, twice), 'Sun 4 Apr, 2:30 am AEDT');
  assert.equal(L.at(L.PERTH, twice), 'Sat 3 Apr, 11:30 pm AWST');
  // Just before and after the change.
  assert.equal(L.run({ submitted_date: '2027-04-04', submitted_time: '01:59' }).clock.gapHours, 3);
  assert.equal(L.run({ submitted_date: '2027-04-04', submitted_time: '03:00' }).clock.gapHours, 2);
  assert.equal(L.run({ submitted_date: '2027-10-03', submitted_time: '01:59' }).clock.gapHours, 2);
  assert.equal(L.run({ submitted_date: '2027-10-03', submitted_time: '03:00' }).clock.gapHours, 3);
});

test('R7: a Perth buyer is read in Perth time', () => {
  const c = L.run({ requester_zone: 'Perth', submitted_date: '2027-06-22', submitted_time: '07:00' }).clock;
  assert.equal(c.sentPerth, 'Tue 22 Jun, 7:00 am AWST');
  assert.equal(c.sentCanberra, 'Tue 22 Jun, 9:00 am AEST');
});

// ── R9, R10: pickup ─────────────────────────────────────────────────────

const pick = (zone, date, time) => L.run({ requester_zone: zone, submitted_date: date, submitted_time: time }).clock;

test('R9: desk boundaries at 8:00 am and 4:30 pm Perth time', () => {
  assert.equal(pick('Perth', '2027-02-18', '07:59').pickupPerth, 'Thu 18 Feb, 8:00 am AWST');
  assert.equal(pick('Perth', '2027-02-18', '07:59').atOnce, false);
  assert.equal(pick('Perth', '2027-02-18', '08:00').atOnce, true);
  assert.equal(pick('Perth', '2027-02-18', '08:00').pickupPerth, 'Thu 18 Feb, 8:00 am AWST');
  assert.equal(pick('Perth', '2027-02-18', '16:29').atOnce, true);
  assert.equal(pick('Perth', '2027-02-18', '16:30').pickupPerth, 'Fri 19 Feb, 8:00 am AWST');
  assert.equal(pick('Perth', '2027-02-20', '10:00').pickupPerth, 'Mon 22 Feb, 8:00 am AWST');
  assert.equal(pick('Perth', '2027-02-20', '10:00').deskState, 'closed (it is the weekend in Perth)');
  assert.equal(pick('Perth', '2027-02-22', '00:00').pickupPerth, 'Mon 22 Feb, 8:00 am AWST');
  assert.equal(pick('Perth', '2027-02-21', '23:59').pickupPerth, 'Mon 22 Feb, 8:00 am AWST');
});

test('R9: a Canberra Saturday that is still Friday in Perth', () => {
  // 1:00 am Sat in Canberra (AEDT) is 10:00 pm Fri in Perth: after the desk shuts, so Monday.
  const c = pick('Canberra', '2027-02-20', '01:00');
  assert.equal(c.sentPerth, 'Fri 19 Feb, 10:00 pm AWST');
  assert.equal(c.pickupPerth, 'Mon 22 Feb, 8:00 am AWST');
  // 10:00 am Mon in Canberra is 7:00 am in Perth: same day, 8:00 am.
  assert.equal(pick('Canberra', '2027-02-22', '10:00').pickupCanberra, 'Mon 22 Feb, 11:00 am AEDT');
  // 10:30 am Mon in Canberra is 7:30 am Perth in summer, 8:30 am in winter.
  assert.equal(pick('Canberra', '2027-02-22', '10:30').atOnce, false);
  assert.equal(pick('Canberra', '2027-06-21', '10:30').atOnce, true);
});

test('R9: year and month ends', () => {
  assert.equal(pick('Perth', '2027-12-31', '17:00').pickupPerth, 'Mon 3 Jan, 8:00 am AWST');
  assert.equal(pick('Perth', '2028-02-28', '17:00').pickupPerth, 'Tue 29 Feb, 8:00 am AWST');
  assert.equal(pick('Perth', '2030-12-31', '23:59').pickupPerth, 'Wed 1 Jan, 8:00 am AWST');
});

test('R10: sentences', () => {
  assert.equal(pick('Perth', '2027-02-19', '10:00').sentence, 'Sam, the estimator in Perth, picks this up now: the desk is open.');
  assert.equal(pick('Canberra', '2027-04-02', '19:45').sentence, 'Sam, the estimator in Perth, picks this up on Mon 5 Apr, 8:00 am Perth time, which is Mon 5 Apr, 10:00 am in Canberra.');
});

// ── R11, R12: invalid input and formatting ──────────────────────────────

test('R11: invalid or empty date or time', () => {
  for (const [d, t] of [['', '20:15'], ['2027-02-18', ''], ['2027-02-29', '10:00'], ['2027-02-18', '24:00'], ['2027-02-18', '9:5'],
    ['2025-12-31', '10:00'], ['2031-01-01', '10:00'], ['18/02/2027', '10:00'], ['2027-02-18', 'noon'], [undefined, null]]) {
    const r = L.run({ submitted_date: d, submitted_time: t });
    assert.equal(r.gate, 'complete', d + ' ' + t);
    assert.equal(r.clock, null, d + ' ' + t);
    assert.equal(r.clockText, 'Enter a date and time');
  }
  assert.ok(L.run({ submitted_date: '2026-01-01', submitted_time: '00:00' }).clock);
  assert.ok(L.run({ submitted_date: '2030-12-31', submitted_time: '23:59' }).clock);
  assert.ok(L.run({ submitted_date: '2028-02-29', submitted_time: '12:00' }).clock);
  assert.deepEqual(L.parseTime('20:15:00'), [20, 15]);
  // A held request with no time still says it is held.
  assert.equal(L.run({ company_name: 'Left blank', submitted_time: '' }).clockText, L.CLOCK_HELD);
});

test('R12: 12 hour clock', () => {
  assert.equal(L.clock12(0, 0), '12:00 am');
  assert.equal(L.clock12(12, 0), '12:00 pm');
  assert.equal(L.clock12(9, 5), '9:05 am');
  assert.equal(L.clock12(23, 59), '11:59 pm');
  assert.equal(L.stamp({ date: '2027-02-18', hh: 17, mm: 15 }), 'Thu 18 Feb, 5:15 pm');
});

// ── the dial and the line under the checklist ──────────────────────────

test('dial: four labels per ring, placed where the static drawing has them', () => {
  assert.deepEqual(L.dialPoint(0, 78), ['110.0', '32.0']);
  assert.deepEqual(L.dialPoint(6, 78), ['188.0', '110.0']);
  assert.deepEqual(L.dialPoint(12, 78), ['110.0', '188.0']);
  assert.deepEqual(L.dialPoint(18, 78), ['32.0', '110.0']);
  const svg = staticHtml.match(/<svg class="dm-pe-dial"[\s\S]*?<\/svg>/)[0];
  const group = (cls) => [...svg.match(new RegExp('<g class="' + cls + '">([\\s\\S]*?)</g>'))[1]
    .matchAll(/<text x="([\d.]+)" y="([\d.]+)">([^<]+)<\/text>/g)].map((m) => [m[3], Number(m[1]), Number(m[2])]);
  const labels = ['12am', '6am', '12pm', '6pm'];
  const outer = group('dm-pe-hours');
  assert.deepEqual(outer.map((t) => t[0]), labels);
  outer.forEach((t, i) => assert.deepEqual([t[1], t[2]], L.dialPoint(L.DIAL_HOURS[i], L.DIAL_OUTER_R).map(Number)));
  const inner = group('dm-pe-hours dm-pe-hours-in');
  assert.deepEqual(inner.map((t) => t[0]), labels);
  const gap = L.run(spec.sample_run.inputs).clock.gapHours;
  inner.forEach((t, i) => assert.deepEqual([t[1], t[2]], L.innerLabelPoints(gap)[i].map(Number)));
});

test('dial: inner labels turn with the gap and never land on top of each other', () => {
  for (const gap of [2, 3]) {
    const p = L.innerLabelPoints(gap).map((xy) => xy.map(Number));
    for (let i = 0; i < p.length; i++) for (let j = i + 1; j < p.length; j++) {
      assert.ok(Math.hypot(p[i][0] - p[j][0], p[i][1] - p[j][1]) > 60, 'labels too close at gap ' + gap);
    }
  }
  assert.notDeepEqual(L.innerLabelPoints(2), L.innerLabelPoints(3));
  assert.deepEqual(L.dialPoint(-3, 46), L.dialPoint(21, 46));
});

test('gate line under the checklist: count, singular and complete', () => {
  assert.equal(L.gateLine([]), 'Nothing is missing, so the request passes the gate.');
  assert.equal(L.gateLine(['company name']), '1 item is missing, so the gate holds the request.');
  const all = L.run({ ...L.DEFAULTS, company_name: 'Left blank', contact_name: 'Left blank', contact_method: 'Neither' });
  assert.equal(L.gateLine(all.missing), '3 items are missing, so the gate holds the request.');
  assert.ok(!/[–—]/.test(L.gateLine(['a', 'b'])));
});
