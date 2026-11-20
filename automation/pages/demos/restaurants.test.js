// node --test automation/pages/demos/restaurants.test.js
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import * as L from './restaurants.logic.js';

const spec = JSON.parse(readFileSync(fileURLToPath(new URL('../content/restaurants.workflow.json', import.meta.url)), 'utf8'));
const staticHtml = readFileSync(fileURLToPath(new URL('../content/restaurants.demo.html', import.meta.url)), 'utf8');
const textOf = (html) => html.replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ');
const D = L.DEFAULTS;
const withIn = (o) => ({ ...D, ...o });

// ── the spec's lists and words ──────────────────────────────────────────

test('inputs, labels, options and defaults match the spec word for word', () => {
  assert.deepEqual(spec.inputs.map((i) => i.id), Object.keys(L.OPTIONS));
  for (const i of spec.inputs) {
    assert.equal(L.LABELS[i.id], i.label);
    assert.deepEqual(L.OPTIONS[i.id], i.options);
    assert.equal(D[i.id], i.default);
  }
});

test('routes match the spec', () => {
  for (const k of ['A', 'B', 'C']) {
    assert.equal(L.ROUTES[k].entry, spec.routes[k].entry);
    const r = L.run(withIn({ entry: spec.routes[k].entry }));
    assert.deepEqual(r.screens.map((s) => s.name), spec.routes[k].screens);
    assert.equal(r.parts.entry, spec.routes[k].entry_taps);
  }
});

// QA fix: the spec's "on {day_label}" read as "for 4 on Tonight". The day label now carries
// its own preposition, so the templates are the spec's with "on {day_label}" made "{day_label}".
const specText = (t) => t.replace(/ on \{day_label\}/g, ' {day_label}');

test('message templates equal the spec, with the day label fix', () => {
  for (const m of spec.messages) {
    assert.equal(L.MESSAGES[m.id].text, specText(m.text));
    assert.equal(L.MESSAGES[m.id].channel, m.channel);
    assert.equal(L.MESSAGES[m.id].when, m.when);
  }
});

test('R13 line and unresolved flag are the spec wording', () => {
  assert.ok(spec.rules.some((r) => r.includes("'" + L.AUTHORITY + "'")));
  assert.ok(spec.rules.some((r) => r.includes("'" + L.UNRESOLVED + "'")));
});

// ── every test vector ───────────────────────────────────────────────────

for (const [i, v] of spec.test_vectors.entries()) {
  test('test vector ' + (i + 1), () => {
    const r = L.run(v.inputs);
    assert.equal(r.error, undefined);
    assert.equal(r.total, v.expected.total_taps);
    assert.equal(r.fewest, v.expected.fewest_taps);
    assert.equal(r.saved, v.expected.taps_saved);
    assert.equal(r.outcome, v.expected.route);
    assert.equal(r.unresolved, v.expected.allergen_unresolved);
    assert.equal(L.sum(r.parts), r.total);
  });
}

// ── the rules one by one ────────────────────────────────────────────────

test('R3: party taps for each control', () => {
  assert.equal(L.partyTaps('2', 'Row of size buttons'), 0);
  for (const p of ['1', '3', '4', '5', '6', '7', '8']) assert.equal(L.partyTaps(p, 'Row of size buttons'), 1);
  assert.deepEqual(L.PARTIES.map((p) => L.partyTaps(p, 'Plus and minus stepper')), [1, 0, 1, 2, 3, 4, 5, 6]);
});

test('R4 and R5: day and details taps', () => {
  assert.equal(L.parts(D).day, 0);
  assert.equal(L.parts(withIn({ day: 'Another day' })).day, 1);
  assert.equal(L.parts(D).details, 0);
  assert.equal(L.parts(withIn({ details: 'Diner types name and mobile' })).details, 2);
});

test('R6: allergen taps by route and where the information sits', () => {
  const q = { allergen_question: 'Diner has an allergen question' };
  assert.equal(L.parts(withIn({ ...q, entry: L.ENTRIES[0] })).allergen, 3);
  assert.equal(L.parts(withIn({ ...q, entry: L.ENTRIES[1] })).allergen, 1);
  assert.equal(L.parts(withIn({ ...q, entry: L.ENTRIES[2] })).allergen, 1);
  for (const e of L.ENTRIES) {
    const r = L.run(withIn({ ...q, entry: e, allergen_info: 'Not on the website' }));
    assert.equal(r.parts.allergen, 0);
    assert.equal(r.unresolved, true);
  }
  // no question: the location of the information does not matter
  assert.equal(L.parts(withIn({ allergen_info: 'Not on the website' })).allergen, 0);
  assert.equal(L.run(withIn({ allergen_info: 'Not on the website' })).unresolved, false);
});

test('R6 and R11: allergen taps land on the menu screen (B, C) or the booking screen (A)', () => {
  const q = { allergen_question: 'Diner has an allergen question' };
  const b = L.run(withIn(q));
  assert.deepEqual(b.screens[1].actions.map((a) => a.label), ['allergen information', 'Book a table']);
  const c = L.run(withIn({ ...q, entry: L.ENTRIES[2] }));
  assert.deepEqual(c.screens[2].actions.map((a) => a.label), ['allergen information', 'Book a table']);
  const a = L.run(withIn({ ...q, entry: L.ENTRIES[0] }));
  assert.deepEqual(a.screens[1].actions.slice(0, 3).map((x) => x.label), ['menu', 'allergen information', 'back']);
});

test('R7 and R8: the online limit is 6', () => {
  const six = L.run(withIn({ party: '6' }));
  assert.equal(six.outcome, 'booked');
  assert.equal(six.parts.time, 1);
  assert.equal(six.screens.at(-1).name, 'Confirmation');
  const seven = L.run(withIn({ party: '7' }));
  assert.equal(seven.outcome, 'enquiry');
  assert.equal(seven.state, 'enquiry_sent');
  assert.equal(seven.parts.time, 0);
  assert.equal(seven.screens.at(-1).name, 'Group enquiry received');
  assert.equal(seven.screens.at(-2).actions.at(-1).label, 'Send group enquiry');
  assert.ok(!seven.screens.at(-2).actions.some((a) => a.label === D.time));
});

test('R10: fewest taps, best route and ties', () => {
  // Reserve route with party 2: already the lowest
  const r = L.run(withIn({ entry: L.ENTRIES[0], party: '2' }));
  assert.equal(r.total, 3);
  assert.equal(r.saved, 0);
  assert.equal(r.best, 'A');
  assert.equal(L.savedLine(r), 'Taps saved by the best route: 0');
  // With an allergen link, route A costs 1 + 3 and route B 2 + 1: the menu route is best
  const q = { party: '2', allergen_question: 'Diner has an allergen question' };
  const t = L.run(withIn({ ...q, entry: L.ENTRIES[0] }));
  assert.deepEqual(t.totals, { A: 6, B: 5, C: 6 });
  assert.equal(t.best, 'B');
  assert.equal(t.bestEntry, 'Menu link on the map listing');
  assert.equal(t.saved, 1);
  assert.equal(L.run(withIn({ ...q, entry: L.ENTRIES[1] })).saved, 0);
  // A and C tie above the lowest: neither is best
  assert.equal(L.run(withIn({ ...q, entry: L.ENTRIES[2] })).best, 'B');
});

test('extremes: most and fewest taps possible', () => {
  let lo = Infinity, hi = 0;
  const keys = Object.keys(L.OPTIONS);
  const walk = (i, cur) => {
    if (i === keys.length) { const n = L.run(cur).total; lo = Math.min(lo, n); hi = Math.max(hi, n); return; }
    for (const o of L.OPTIONS[keys[i]]) walk(i + 1, { ...cur, [keys[i]]: o });
  };
  walk(0, {});
  assert.equal(lo, 3); // Reserve, party 2, tonight, autofill
  // Website first (3), allergen (1), stepper to 8 (6), another day (1), no time, typed (2), group enquiry (1)
  assert.equal(hi, 14);
});

// ── invalid and empty input ─────────────────────────────────────────────

test('invalid inputs give an error, not a count', () => {
  assert.ok(L.run(undefined).error);
  assert.ok(L.run({}).error);
  assert.ok(L.run(withIn({ party: '0' })).error);
  assert.ok(L.run(withIn({ party: '9' })).error);
  assert.ok(L.run(withIn({ party: 4 })).error); // a number, not the option text
  assert.ok(L.run(withIn({ party: '' })).error);
  assert.ok(L.run(withIn({ time: '7:00 pm' })).error);
  assert.ok(L.run(withIn({ entry: 'Phone the venue' })).error);
  assert.match(L.run(withIn({ day: 'tonight' })).error, /Day/);
});

// ── messages ────────────────────────────────────────────────────────────

test('messages: booked gets confirmation and reminder, a group gets the enquiry email', () => {
  const r = L.run(D);
  assert.deepEqual(r.messages.map((m) => m.id), ['confirmation', 'reminder']);
  assert.equal(r.messages[0].text, 'Example Bistro: your table for 4 tonight at 7:30 pm is booked. To change or cancel, reply CHANGE. Reply STOP to opt out.');
  assert.equal(r.messages[1].text, 'Example Bistro: see you tonight at 7:30 pm for 4. Reply CHANGE to move or cancel your table. Reply STOP to opt out.');
  const g = L.run(withIn({ party: '8', party_control: 'Plus and minus stepper' }));
  assert.deepEqual(g.messages.map((m) => m.id), ['group_enquiry_ack']);
  assert.equal(g.messages[0].text, 'Subject: We have your group enquiry. Thanks for asking about a table for 8 tonight. A person at Example Bistro will reply about your group. This is an example message; nothing was sent.');
  for (const m of [...r.messages, ...g.messages]) assert.ok(!/\{|\}/.test(m.text));
});

test('messages read as English for both days (no "on Tonight", no "on Another day")', () => {
  assert.equal(L.dayLabel('Tonight'), 'tonight');
  assert.equal(L.dayLabel('Another day'), 'on another day');
  const b = L.run(withIn({ party: '6', day: 'Another day' }));
  assert.equal(b.messages[0].text, 'Example Bistro: your table for 6 on another day at 7:30 pm is booked. To change or cancel, reply CHANGE. Reply STOP to opt out.');
  const g = L.run(withIn({ party: '8', day: 'Another day' }));
  assert.match(g.messages[0].text, /a table for 8 on another day\. /);
  for (const p of L.PARTIES) for (const day of L.DAYS) for (const m of L.run(withIn({ party: p, day })).messages) {
    assert.ok(!/ on (Tonight|Another day|tonight)\b/.test(m.text), m.text);
    assert.ok(!/\bundefined\b/.test(m.text), m.text);
  }
});

test('tapWord: singular for 1, plural otherwise', () => {
  assert.equal(L.tapWord(0), '0 taps');
  assert.equal(L.tapWord(1), '1 tap');
  assert.equal(L.tapWord(2), '2 taps');
});

// ── live counter ────────────────────────────────────────────────────────

test('R11: live counter follows the screens and ends on the total', () => {
  const r = L.run(D);
  const none = { allergen: 0, time: false, fields: 0, final: false };
  assert.equal(L.soFar(D, r, 0, none), 0);
  assert.equal(L.soFar(D, r, 1, none), 1);
  assert.equal(L.soFar(D, r, 2, none), 3); // party of 4 is one tap on the row
  assert.equal(L.soFar(D, r, 2, { ...none, time: true }), 4);
  assert.equal(L.soFar(D, r, 2, { ...none, time: true, final: true }), 5);
  assert.equal(L.soFar(D, r, 3, none), 5);
  const typed = withIn({ details: 'Diner types name and mobile', party: '8' });
  const g = L.run(typed);
  assert.equal(L.soFar(typed, g, 2, { ...none, time: true, fields: 2 }), 2 + 1 + 2); // no time tap on a group
  assert.deepEqual(L.missing(typed, g, none), ['tap the name and mobile fields']);
  assert.deepEqual(L.missing(D, r, none), ['pick a time']);
  assert.deepEqual(L.missing(D, r, { time: true }), []);
  const a = withIn({ entry: L.ENTRIES[0], allergen_question: 'Diner has an allergen question' });
  const ra = L.run(a);
  assert.deepEqual(L.missing(a, ra, { allergen: 2, time: true }), ['check the allergen information']);
  assert.equal(L.soFar(a, ra, 1, { allergen: 3, time: true, final: true }), ra.total);
});

// ── the sample run, and that the static example shows it ────────────────

test('sample run: totals, parts, best route and the running count', () => {
  const sr = spec.sample_run;
  const r = L.run(sr.inputs);
  assert.deepEqual(r.screens.map((s) => s.name), sr.screens);
  assert.deepEqual(L.countLines(r), sr.running_count);
  assert.equal(r.total, sr.results.total_taps);
  assert.deepEqual(r.parts, sr.results.parts);
  assert.equal(r.fewest, sr.results.fewest_taps);
  assert.equal(r.bestEntry, sr.results.best_route);
  assert.equal(r.saved, sr.results.taps_saved);
  assert.equal(r.outcome, sr.results.route);
  assert.equal(r.unresolved, false);
});

test('sample run alternates', () => {
  const alt = spec.sample_run.alternates;
  const a = L.run(withIn({ entry: L.ENTRIES[0], party: '2' }));
  assert.equal(a.total, alt.reserve_button_party_2.total_taps);
  assert.equal(a.saved, alt.reserve_button_party_2.taps_saved);
  const g = L.run(withIn({ party: '8', party_control: 'Plus and minus stepper' }));
  assert.equal(g.total, alt.group_of_8.total_taps);
  assert.equal(g.outcome, alt.group_of_8.route);
  const n = L.run(withIn({ allergen_question: 'Diner has an allergen question', allergen_info: 'Not on the website' }));
  assert.equal(n.total, alt.allergen_not_on_site.total_taps);
  assert.equal(n.unresolved, true);
  assert.equal(L.UNRESOLVED, alt.allergen_not_on_site.flag);
});

test('the static example shows the sample run exactly', () => {
  const t = textOf(staticHtml);
  const r = L.run(spec.sample_run.inputs);
  const g = L.run(withIn({ party: '8', party_control: 'Plus and minus stepper' }));
  const must = [
    ...L.countLines(r),
    ...r.messages.map((m) => m.text),
    g.messages[0].text,
    L.savedLine(r),
    L.UNRESOLVED,
    L.AUTHORITY,
    r.bestEntry,
    ...Object.values(L.LABELS),
    ...Object.values(spec.sample_run.inputs),
  ];
  for (const s of must) assert.ok(t.includes(s), 'static example is missing: ' + s);
  for (const k of ['A', 'B', 'C']) assert.ok(t.includes(L.ROUTES[k].entry));
  assert.ok(!/[\u2013\u2014]/.test(staticHtml), 'no en or em dashes');
  assert.ok(!/\b(hidden|style=|<form|<script|<template|<noscript)\b/.test(staticHtml));
});
