// node --test automation/pages/demos/hospitality.test.js
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import * as L from './hospitality.logic.js';

const spec = JSON.parse(readFileSync(fileURLToPath(new URL('../content/hospitality.workflow.json', import.meta.url)), 'utf8'));
const staticHtml = readFileSync(fileURLToPath(new URL('../content/hospitality.demo.html', import.meta.url)), 'utf8');
const textOf = (html) => html.replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/&#39;|&rsquo;/g, "'").replace(/\s+/g, ' ');
const staticText = textOf(staticHtml);
const rule = (n) => spec.rules.find((r) => r.startsWith('R' + n + '.'));

// ── inputs ──────────────────────────────────────────────────────────────

test('inputs: labels, options and defaults match the spec', () => {
  const by = Object.fromEntries(spec.inputs.map((i) => [i.id, i]));
  assert.deepEqual(L.ROWS.map((r) => r.label), by.customer.options);
  assert.deepEqual(L.COLS.map((c) => c.label), by.arrival.options);
  assert.deepEqual(L.APPT_TYPES, by.appointment_type.options);
  for (const id of ['customer', 'arrival', 'appointment_type']) {
    assert.equal(L.LABELS[id], by[id].label);
    assert.equal(L.DEFAULTS[id], by[id].default);
  }
});

test('R1: row and column ids from the spec', () => {
  const r1 = rule(1);
  for (const r of L.ROWS) assert.ok(r1.includes(r.label + '=' + r.id), r.label);
  for (const c of L.COLS) assert.ok(r1.includes(c.label + '=' + c.id), c.label);
  const keys = [];
  for (const r of L.ROWS) for (const c of L.COLS) keys.push(L.cellKey(r.label, c.label));
  assert.deepEqual(keys, Object.keys(spec.cells));
  assert.deepEqual(Object.keys(L.CELLS), Object.keys(spec.cells));
});

// ── cells (R3, R4) ──────────────────────────────────────────────────────

test('R3 and R4: every cell is word for word and step_count is the length of the steps', () => {
  for (const [key, want] of Object.entries(spec.cells)) {
    const got = L.CELLS[key];
    for (const f of ['entry', 'staff_see', 'failure_path', 'owner_sets_up']) assert.equal(got[f], want[f], key + ' ' + f);
    assert.deepEqual(got.steps, want.steps, key);
    assert.equal(want.steps.length, want.step_count, key + ' spec count');
    assert.equal(L.stepCount(key), want.step_count, key);
  }
  assert.equal(L.stepCount('nope|map'), 0);
});

test('R5: row minimums are 4, 6 and 3', () => {
  assert.equal(L.rowMin('diner'), 4);
  assert.equal(L.rowMin('overnight'), 6);
  assert.equal(L.rowMin('appointment'), 3);
});

test('R5: comparison wording, singular and plural', () => {
  assert.equal(L.comparisonText(0), 'This is the shortest route in this row.');
  assert.equal(L.comparisonText(1), '1 more step than the shortest route in this row.');
  assert.equal(L.comparisonText(2), '2 more steps than the shortest route in this row.');
  assert.equal(L.comparisonText(-1), 'This is the shortest route in this row.');
});

test('grid: counts, extras and shortest marks for all nine cells', () => {
  const g = L.grid();
  assert.deepEqual(g.map((row) => row.map((c) => c.count)), [[5, 6, 4], [6, 7, 6], [5, 5, 3]]);
  assert.deepEqual(g.map((row) => row.map((c) => c.extra)), [[1, 2, 0], [0, 1, 0], [2, 2, 0]]);
  assert.deepEqual(g.map((row) => row.map((c) => c.shortest)), [[false, false, true], [true, false, true], [false, false, true]]);
});

// ── R2: page to read ────────────────────────────────────────────────────

test('R2: page by row, and by appointment type for the appointment row only', () => {
  const r2 = rule(2);
  for (const p of Object.values(L.PAGES)) assert.ok(r2.includes(p.href + ' (' + p.label + ')'), p.href);
  assert.equal(L.pageFor('diner', L.BY_NEED).href, '/industries/hospitality/restaurants/');
  assert.equal(L.pageFor('overnight', L.BY_NEED).href, '/industries/hospitality/hotels/');
  assert.equal(L.pageFor('appointment', L.TIMED).href, '/industries/hospitality/salons/');
  assert.equal(L.pageFor('appointment', L.BY_NEED).href, '/industries/hospitality/massage-parlours/');
  assert.equal(L.pageFor('appointment', undefined).href, '/industries/hospitality/salons/');
  assert.equal(L.pageFor('appointment', 'Something else').href, '/industries/hospitality/salons/');
  assert.equal(L.pageFor('nope'), null);
});

test('R2: the column never changes the page', () => {
  for (const r of L.ROWS) {
    for (const t of L.APPT_TYPES) {
      const pages = new Set(L.COLS.map((c) => L.run({ customer: r.label, arrival: c.label, appointment_type: t }).page.href));
      assert.equal(pages.size, 1, r.label + ' ' + t);
    }
  }
});

// ── test vectors ────────────────────────────────────────────────────────

for (const v of spec.test_vectors) {
  test('vector: ' + v.name, () => {
    const r = L.run(v.inputs);
    if ('message' in v.expected) {
      assert.equal(r.message, v.expected.message);
      assert.equal(r.page, v.expected.page);
      assert.equal(r.cell, null);
      return;
    }
    assert.equal(r.cell, v.expected.cell);
    assert.equal(r.step_count, v.expected.step_count);
    assert.equal(r.comparison, v.expected.comparison);
    assert.equal(r.page.href, v.expected.page);
    assert.equal(r.fixed_line, L.FIXED_LINE);
  });
}

// ── R6 and edges ────────────────────────────────────────────────────────

test('R6: one axis missing, unknown values, empty and no input', () => {
  const none = { cell: null, message: 'Pick who is booking and how they arrive.', page: null, fixed_line: L.FIXED_LINE };
  assert.ok(rule(6).includes(L.NOTHING));
  assert.deepEqual(L.run({ customer: 'Diner' }), none);
  assert.deepEqual(L.run({ arrival: 'Map listing' }), none);
  assert.deepEqual(L.run({ customer: 'Diner', arrival: null }), none);
  assert.deepEqual(L.run({ customer: '', arrival: '' }), none);
  assert.deepEqual(L.run({ customer: 'diner ', arrival: 'Map listing' }), none);
  assert.deepEqual(L.run({ customer: 'Walk-in', arrival: 'Map listing' }), none);
  assert.deepEqual(L.run({ customer: 'Diner', arrival: 'Billboard' }), none);
  assert.deepEqual(L.run({}), none);
  assert.deepEqual(L.run(), none);
  assert.deepEqual(L.run(null), none);
  assert.deepEqual(L.run({ customer: 42, arrival: {} }), none);
});

test('R1: ids are accepted as well as labels', () => {
  assert.equal(L.cellKey('overnight', 'repeat'), 'overnight|repeat');
  assert.equal(L.run({ customer: 'appointment', arrival: 'social', appointment_type: L.BY_NEED }).page.href, '/industries/hospitality/massage-parlours/');
});

test('appointment type is only reported for the appointment row', () => {
  assert.equal(L.run({ customer: 'Diner', arrival: 'Map listing', appointment_type: L.BY_NEED }).appointment_type, null);
  assert.equal(L.run({ customer: 'Appointment client', arrival: 'Map listing' }).appointment_type, L.TIMED);
  assert.equal(L.run({ customer: 'Appointment client', arrival: 'Map listing', appointment_type: L.BY_NEED }).appointment_type, L.BY_NEED);
});

test('run returns copies, so a caller cannot change the cells', () => {
  const r = L.run(L.DEFAULTS);
  r.steps.push('extra');
  assert.equal(L.CELLS['diner|map'].steps.length, 5);
});

test('move: arrows wrap round the three by three matrix', () => {
  assert.equal(L.move('diner|map', 'right'), 'diner|social');
  assert.equal(L.move('diner|repeat', 'right'), 'diner|map');
  assert.equal(L.move('diner|map', 'left'), 'diner|repeat');
  assert.equal(L.move('diner|map', 'up'), 'appointment|map');
  assert.equal(L.move('appointment|social', 'down'), 'diner|social');
  assert.equal(L.move('overnight|social', 'home'), 'overnight|map');
  assert.equal(L.move('overnight|social', 'end'), 'overnight|repeat');
  assert.equal(L.move('overnight|social', 'sideways'), 'overnight|social');
  assert.equal(L.move('bad|key', 'right'), 'diner|map');
});

test('describeCell reads as plain words', () => {
  assert.equal(L.describeCell('diner|map'), 'Diner from a map listing');
  assert.equal(L.describeCell('overnight|social'), 'Overnight guest from a social profile');
  assert.equal(L.describeCell('appointment|repeat'), 'Appointment client booking again');
});

test('extraName: separated words for the hollow dots, nothing for the shortest cell', () => {
  assert.equal(L.extraName(0), '');
  assert.equal(L.extraName(1), ', 1 more than the shortest');
  assert.equal(L.extraName(2), ', 2 more than the shortest');
  assert.equal(L.extraName(-1), '');
  assert.equal(L.extraName(undefined), '');
  for (const c of L.grid().flat()) {
    const name = c.row.label + ', ' + c.col.label + ': ' + c.count + ' steps' + L.extraName(c.extra);
    assert.match(name, /steps(, \d more than the shortest)?$/);
    assert.doesNotMatch(name, /steps[A-Za-z]/);
  }
});

// ── messages (R9) ───────────────────────────────────────────────────────

test('messages: templates word for word, meta from channel and timing', () => {
  const rowFor = { table_confirmation: 'diner', room_confirmation: 'overnight', appointment_confirmation: 'appointment' };
  for (const m of spec.messages) {
    const ours = L.MESSAGES[rowFor[m.id]];
    assert.equal(ours.text, m.text, m.id);
    assert.equal(ours.meta, m.channel + ', ' + m.when[0].toLowerCase() + m.when.slice(1), m.id);
  }
});

test('R9: confirmations are filled completely and carry only booking facts', () => {
  for (const r of L.ROWS) {
    for (const t of L.APPT_TYPES) {
      const c = L.confirmation(r.id, t);
      assert.doesNotMatch(c.text, /\{|\}/, r.id);
      assert.doesNotMatch(c.text, /https?:|www\.|\.com|offer|review|menu|special|discount/i, r.id);
      assert.match(c.text, /Example|Hi /);
    }
  }
  assert.equal(L.confirmation('nope'), null);
  assert.equal(L.confirmation('appointment', L.BY_NEED).text,
    'Example Hospitality Group: Example back and shoulder massage on Fri 17 Sep at 10:00 am, about 60 minutes, is confirmed for Ana. Reply to this message to change it.');
});

test('fill leaves unknown placeholders alone', () => {
  assert.equal(L.fill('{a} and {b}', { a: '1' }), '1 and {b}');
});

test('R7: the fixed line is word for word', () => {
  assert.ok(rule(7).includes("'" + L.FIXED_LINE + "'"));
  assert.ok(rule(7).includes(L.TRAVEL.href + ' (' + L.TRAVEL.label + ')'));
});

// ── sample run and the static example ───────────────────────────────────

test('sample run: logic agrees with the spec', () => {
  const sr = spec.sample_run;
  const r = L.run(sr.inputs);
  assert.equal(r.cell, sr.cell);
  assert.equal(r.entry, sr.entry);
  assert.deepEqual(r.steps, sr.steps);
  assert.equal(r.step_count, sr.step_count);
  assert.equal(r.comparison, sr.comparison);
  assert.equal(r.page.href, sr.page.href);
  assert.equal(r.page.label, sr.page.label);
  assert.equal(r.fixed_line, sr.fixed_line);
  const a = sr.alternates;
  const on = L.run({ customer: 'Overnight guest', arrival: 'Map listing' });
  assert.equal(on.step_count, a['overnight|map'].step_count);
  assert.equal(on.comparison, a['overnight|map'].comparison);
  assert.equal(on.page.href, a['overnight|map'].page);
  const ap = L.run({ customer: 'Appointment client', arrival: 'Repeat customer', appointment_type: L.BY_NEED });
  assert.equal(ap.step_count, a['appointment|repeat treatment'].step_count);
  assert.equal(ap.comparison, a['appointment|repeat treatment'].comparison);
  assert.equal(ap.page.href, a['appointment|repeat treatment'].page);
});

test('static example shows the whole sample run', () => {
  const sr = spec.sample_run;
  const r = L.run(sr.inputs);
  for (const v of Object.values(sr.inputs)) assert.ok(staticText.includes(v), v);
  assert.ok(staticText.includes(sr.entry));
  for (const s of sr.steps) assert.ok(staticText.includes(s), s);
  assert.ok(staticText.includes(sr.step_count + ' steps'));
  assert.ok(staticText.includes(sr.comparison));
  for (const f of ['staff_see', 'failure_path', 'owner_sets_up']) assert.ok(staticText.includes(r[f]), f);
  assert.ok(staticHtml.includes('href="' + sr.page.href + '">' + sr.page.label + '</a>'));
  assert.ok(staticText.includes(sr.fixed_line));
  assert.ok(staticHtml.includes('href="' + L.TRAVEL.href + '"'));
  assert.ok(staticText.includes(L.NOTHING), 'failure path: nothing chosen');
  // every message, filled
  assert.ok(staticText.includes(r.confirmation.text));
  assert.ok(staticText.includes(L.confirmation('overnight').text));
  assert.ok(staticText.includes(L.confirmation('appointment', L.BY_NEED).text));
  for (const m of Object.values(L.MESSAGES)) assert.ok(staticText.includes(m.meta), m.meta);
  // the alternates
  for (const k of ['overnight|map', 'appointment|repeat']) assert.ok(staticText.toLowerCase().includes(L.CELLS[k].entry.toLowerCase()), k);
  for (const p of [L.PAGES.overnight, L.PAGES.need]) assert.ok(staticHtml.includes('href="' + p.href + '">' + p.label + '</a>'), p.href);
});

test('static matrix: every cell count, chosen cell and shortest marks', () => {
  for (const row of L.grid()) {
    for (const c of row) {
      assert.ok(staticHtml.includes('data-cell="' + c.key + '"><span class="dm-hp-box"><span class="dm-hp-n">' + c.count + ' steps<'), c.key);
    }
  }
  assert.match(staticHtml, /class="dm-hp-cell dm-hp-pick" data-cell="diner\|map"/);
  assert.equal((staticHtml.match(/>Shortest</g) || []).length, 4);
  for (const r of L.ROWS) assert.ok(staticHtml.includes('>' + r.label + '<'), r.label);
  for (const c of L.COLS) assert.ok(staticHtml.includes('>' + c.label + '<'), c.label);
});

test('static example keeps to the contract', () => {
  assert.doesNotMatch(staticHtml, /[–—]/);
  assert.doesNotMatch(staticHtml, /\shidden[\s>=]|display:\s*none|<template|<noscript|<form|<script|\sstyle=|\son[a-z]+=|href="#|aria-hidden/);
  for (const m of staticHtml.matchAll(/class="([^"]+)"/g)) for (const c of m[1].split(/\s+/)) assert.match(c, /^dm-/, c);
  for (const m of staticHtml.matchAll(/\sid="([^"]+)"/g)) assert.match(m[1], /^dm-hospitality/);
  for (const m of staticHtml.matchAll(/href="([^"]+)"/g)) assert.match(m[1], /^\/industries\/hospitality\/[a-z-]+\/$/);
  assert.ok(staticText.includes('Example'));
  const words = staticText.split(' ').filter(Boolean).length;
  assert.ok(words >= 120, 'words ' + words);
});

test('no internal ids or dashes in visible logic text', () => {
  const all = JSON.stringify([L.CELLS, L.MESSAGES, L.EXAMPLE_VALUES, L.PAGES, L.NOTHING, L.FIXED_LINE, L.ROWS, L.COLS]);
  assert.doesNotMatch(all, /[–—]/);
});
