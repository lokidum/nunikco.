// node --test automation/pages/demos/sydney.test.js
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import * as L from './sydney.logic.js';

const spec = JSON.parse(readFileSync(fileURLToPath(new URL('../content/sydney.workflow.json', import.meta.url)), 'utf8'));
const staticHtml = readFileSync(fileURLToPath(new URL('../content/sydney.demo.html', import.meta.url)), 'utf8');
const textOf = (html) => html.replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/&#39;|&apos;/g, "'").replace(/\s+/g, ' ');
const staticText = textOf(staticHtml);

// Turn a result into the spec's vector shorthand.
const short = (r) => (r.state === 'routed' ? 'routed:' + r.team : r.state === 'duplicate' ? 'duplicate_of:' + r.original : r.state);
const byN = (out) => Object.fromEntries(out.results.map((r) => [String(r.n), short(r)]));
const summaryOf = (out) => {
  const o = {};
  out.teams.forEach((t) => { o[t.team] = t.count; });
  return { ...o, ...out.counts };
};
const edit = (fn) => { const a = L.AREAS.map((x) => ({ ...x, suburbs: x.suburbs.slice() })); fn(a); return a; };

// ── the spec and the logic agree ────────────────────────────────────────

test('inputs: table, window and enquiries equal the spec defaults', () => {
  const inp = Object.fromEntries(spec.inputs.map((i) => [i.id, i]));
  assert.deepEqual(L.AREAS, inp.areas.default);
  assert.equal(inp.areas.rows, L.AREAS.length);
  assert.deepEqual(L.WINDOWS, inp.window_hours.options);
  assert.equal(L.DEFAULT_WINDOW, inp.window_hours.default);
  assert.deepEqual(L.ENQUIRIES, inp.enquiries.default);
});

test('messages: templates equal the spec word for word', () => {
  const byChannel = Object.fromEntries(spec.messages.map((m) => [m.channel, m.text]));
  for (const k of Object.keys(L.MSG)) assert.equal(L.MSG[k], byChannel[L.CHANNEL[k]], k);
  assert.equal(Object.keys(L.MSG).length, spec.messages.length);
});

test('every state has a plain label', () => {
  for (const s of spec.states) assert.ok(L.STATE_LABEL[s] && !L.STATE_LABEL[s].includes('_'), s);
});

test('received times come out of the minutes', () => {
  for (const e of L.ENQUIRIES) assert.equal(L.whenText(e.minutes), e.when);
  assert.equal(L.whenText(0), 'Mon 00:00');
  assert.equal(L.whenText(10079), 'Sun 23:59');
  assert.equal(L.whenText(10080), 'Mon 00:00'); // a week later wraps
});

test('gap wording', () => {
  assert.equal(L.gapText(1430), '23 h 50 min');
  assert.equal(L.gapText(4275), '71 h 15 min');
  assert.equal(L.gapText(2880), '48 h');
  assert.equal(L.gapText(5), '5 min');
  assert.equal(L.gapText(0), '0 min');
});

// ── S2: tidy ─────────────────────────────────────────────────────────────

test('S2: tidy trims, collapses spaces and compares without case', () => {
  assert.equal(L.tidy(' mosman '), 'mosman');
  assert.equal(L.tidy('  Castle    Hill  '), 'Castle Hill');
  assert.equal(L.tidy('Castle\t Hill'), 'Castle Hill');
  assert.equal(L.tidy('   '), '');
  assert.equal(L.tidy(''), '');
  assert.equal(L.tidy(null), '');
  assert.equal(L.tidy(undefined), '');
  assert.ok(L.same(' mosman ', 'Mosman'));
  assert.ok(L.same('  MANLY', 'Manly'));
  assert.ok(!L.same('Cronulla Beach', 'Cronulla'));
});

// ── S4: routing ─────────────────────────────────────────────────────────

test('S4: exact match only, first row wins, spelling from the table', () => {
  assert.deepEqual(L.route(L.AREAS, ' mosman '), { row: 1, suburb: 'Mosman' });
  assert.deepEqual(L.route(L.AREAS, 'castle  hill'), { row: 0, suburb: 'Castle Hill' });
  assert.equal(L.route(L.AREAS, 'Cronulla Beach'), null);
  assert.equal(L.route(L.AREAS, 'Castle'), null);
  assert.equal(L.route(L.AREAS, ''), null);
  const both = edit((a) => a[1].suburbs.push('Parramatta'));
  assert.equal(L.route(both, 'Parramatta').row, 0);
});

// ── the test vectors, one by one ────────────────────────────────────────

const V = Object.fromEntries(spec.test_vectors.map((v) => [v.name, v]));
const vec = (i) => spec.test_vectors[i];

test('vector 1: the sample run', () => {
  const v = vec(0);
  const out = L.run({ windowHours: v.window_hours });
  const got = byN(out);
  for (let n = 1; n <= 7; n++) assert.equal(got[n], v.expected[n], 'enquiry ' + n);
  assert.deepEqual(summaryOf(out), v.expected.summary);
  assert.deepEqual(out.warnings, v.expected.warnings);
  assert.equal(out.summary, spec.sample_run.summary);
  assert.equal(out.results[3].gap, 1430);
  assert.equal(out.results[5].suburb, 'Mosman');
  assert.equal(out.results[5].tidied, true);
});

test('vector 2: Mosman moved from North to South', () => {
  const v = vec(1);
  const areas = L.moveSuburb(L.AREAS, 1, L.AREAS[1].suburbs.indexOf('Mosman'), 2);
  assert.deepEqual(areas[1].suburbs, ['Chatswood', 'Manly', 'Hornsby']);
  assert.deepEqual(areas[2].suburbs, ['Cronulla', 'Sutherland', 'Miranda', 'Kogarah', 'Mosman']);
  const out = L.run({ areas, windowHours: v.window_hours });
  const base = byN(L.run());
  const got = byN(out);
  assert.equal(got[6], v.expected[6]);
  for (const n of [1, 2, 3, 4, 5, 7]) assert.equal(got[n], base[n]);
  assert.deepEqual(summaryOf(out), v.expected.summary);
  assert.deepEqual(out.warnings, v.expected.warnings);
  // the default table is not changed by an edit
  assert.ok(L.AREAS[1].suburbs.includes('Mosman'));
});

test('vector 3: Parramatta also in North gives one overlap warning', () => {
  const v = vec(2);
  const { areas, error } = L.addSuburb(L.AREAS, 1, 'Parramatta');
  assert.equal(error, '');
  const out = L.run({ areas, windowHours: v.window_hours });
  assert.equal(byN(out)[1], v.expected[1]);
  assert.deepEqual(summaryOf(out), v.expected.summary);
  assert.deepEqual(out.warnings, v.expected.warnings);
});

test('vector 4: exactly the window is a duplicate, one minute more is not', () => {
  const v = vec(3);
  const out = L.run({ windowHours: v.window_hours, enquiries: v.enquiries });
  const got = byN(out);
  assert.equal(got[1], 'routed:North team');
  assert.equal(got[2], 'duplicate_of:1');
  assert.equal(out.results[1].gap, 2880);
  assert.equal(got[3], 'routed:North team');
  assert.deepEqual(summaryOf(out), v.expected.summary);
  assert.equal(out.results[1].messages[0].text, 'Enquiry 2 looks like a repeat of enquiry 1 (same contact, same job, 48 h later). Not routed again.');
});

test('vector 5: same contact, different job is new', () => {
  const v = vec(4);
  const out = L.run({ windowHours: v.window_hours, enquiries: v.enquiries });
  const got = byN(out);
  for (const k of ['1', '2']) assert.equal(got[k], v.expected[k]);
  assert.deepEqual(summaryOf(out), v.expected.summary);
});

test('vector 6: a repeat of an out-of-area enquiry is a duplicate; Cronulla Beach is not Cronulla', () => {
  const v = vec(5);
  const out = L.run({ windowHours: v.window_hours, enquiries: v.enquiries });
  const got = byN(out);
  for (const k of ['1', '2', '3']) assert.equal(got[k], v.expected[k]);
  assert.deepEqual(summaryOf(out), v.expected.summary);
});

test('vector 7: empty suburb is held and is never the original', () => {
  const v = vec(6);
  const out = L.run({ windowHours: v.window_hours, enquiries: v.enquiries });
  const got = byN(out);
  assert.equal(got[1], 'needs_review');
  assert.equal(got[2], 'routed:North team');
  assert.equal(out.results[1].suburb, 'Manly');
  assert.deepEqual(summaryOf(out), v.expected.summary);
  assert.equal(out.results[0].messages.length, 1);
  assert.match(out.results[0].messages[0].text, /^Enquiry 1 from .*has no suburb\. Held for a person to check\.$/);
});

test('vector 8: empty row and a 24 hour window', () => {
  const v = vec(7);
  const areas = edit((a) => { a[2].suburbs = []; });
  const out = L.run({ areas, windowHours: v.window_hours, enquiries: v.enquiries });
  const got = byN(out);
  assert.equal(got[1], 'out_of_area');
  assert.equal(got[2], 'out_of_area');
  assert.deepEqual(summaryOf(out), v.expected.summary);
  assert.deepEqual(out.warnings, v.expected.warnings);
});

test('all eight vectors are covered', () => {
  assert.equal(spec.test_vectors.length, 8);
  assert.ok(V['Default table, default window (the sample run)']);
});

// ── messages for the sample run ─────────────────────────────────────────

test('S8: routed enquiries get two messages, others one, filled exactly', () => {
  const out = L.run();
  const r1 = out.results[0];
  assert.deepEqual(r1.messages.map((m) => m.text), [
    'Hi Priya, thanks for your enquiry about Gutter clean in Parramatta. Our West team will be in touch. This is an example message from Example Property Services.',
    'New enquiry for West team: Gutter clean in Parramatta. Customer: Priya, ref C-101. Received Mon 08:10.',
  ]);
  assert.equal(out.results[2].messages[0].text, 'Hi Mei, thanks for getting in touch. We do not cover Newcastle at the moment, so we cannot take this job. If you have another address in one of our areas, please send it through. This is an example message from Example Property Services.');
  assert.equal(out.results[3].messages[0].text, 'Enquiry 4 looks like a repeat of enquiry 1 (same contact, same job, 23 h 50 min later). Not routed again.');
  assert.match(out.results[5].messages[0].text, /Fence repair in Mosman\. Our North team/);
  for (const r of out.results) {
    assert.equal(r.messages.length, r.state === 'routed' ? 2 : 1, 'enquiry ' + r.n);
    for (const m of r.messages) assert.doesNotMatch(m.text, /\{\w+\}/);
  }
});

test('S9: counts add up to the number of enquiries, in table order', () => {
  const areas = L.moveRowUp(L.AREAS, 2);
  const out = L.run({ areas });
  assert.deepEqual(out.teams.map((t) => t.team), ['West team', 'South team', 'North team']);
  assert.equal(out.summary, 'West team 1, South team 1, North team 3, out of area 1, duplicate 1, needs review 0 (total 7)');
  const total = out.teams.reduce((s, t) => s + t.count, 0) + out.counts.out_of_area + out.counts.duplicate + out.counts.needs_review;
  assert.equal(total, 7);
});

test('S3: wider window turns enquiry 7 into a duplicate of 2, narrower keeps 4 a duplicate', () => {
  const g72 = byN(L.run({ windowHours: '72' }));
  assert.equal(g72[7], 'duplicate_of:2');
  const g24 = byN(L.run({ windowHours: '24' }));
  assert.equal(g24[4], 'duplicate_of:1');
  assert.equal(g24[7], 'routed:North team');
});

test('S3: a duplicate never restarts the window, and links to the most recent original', () => {
  const e = (n, minutes, job = 'Gutter clean') => ({ n, minutes, contact_ref: 'C-9', suburb: 'Manly', job, name: 'Ex' });
  // 1 original, 2 dup of 1, 3 at 2881 after 1 is new, 4 dup of 3 (most recent original)
  const out = L.run({ enquiries: [e(1, 0), e(2, 100), e(3, 2881), e(4, 2900)] });
  assert.deepEqual(Object.values(byN(out)), ['routed:North team', 'duplicate_of:1', 'routed:North team', 'duplicate_of:3']);
});

test('S3: the suburb is not part of the duplicate key', () => {
  const out = L.run({ enquiries: [
    { n: 1, minutes: 0, contact_ref: 'C-1', suburb: 'Manly', job: 'Gutter clean' },
    { n: 2, minutes: 60, contact_ref: 'C-1', suburb: 'Penrith', job: 'Gutter clean' },
  ] });
  assert.equal(byN(out)[2], 'duplicate_of:1');
});

test('S10: the result does not depend on the order of edits', () => {
  const a = L.moveSuburb(L.addSuburb(L.AREAS, 0, 'Newcastle').areas, 1, 2, 2);
  const b = L.addSuburb(L.moveSuburb(L.AREAS, 1, 2, 2), 0, 'Newcastle').areas;
  assert.deepEqual(a, b);
  assert.deepEqual(L.run({ areas: a }), L.run({ areas: b }));
  assert.equal(byN(L.run({ areas: a }))[3], 'routed:West team');
});

test('enquiries out of time order are sorted first', () => {
  const rev = L.ENQUIRIES.slice().reverse();
  assert.deepEqual(byN(L.run({ enquiries: rev })), byN(L.run()));
});

// ── table edits and their edges ─────────────────────────────────────────

test('addSuburb: tidies, refuses empty, too long and repeats', () => {
  assert.equal(L.addSuburb(L.AREAS, 0, '   ').error, 'Type a suburb first.');
  assert.equal(L.addSuburb(L.AREAS, 0, '').error, 'Type a suburb first.');
  assert.equal(L.addSuburb(L.AREAS, 0, 'x'.repeat(41)).error, 'Keep the suburb under 40 letters.');
  assert.equal(L.addSuburb(L.AREAS, 0, 'x'.repeat(40)).error, '');
  assert.equal(L.addSuburb(L.AREAS, 0, ' parramatta ').error, 'Parramatta is already in West.');
  const ok = L.addSuburb(L.AREAS, 2, '  Bondi   Junction ');
  assert.equal(ok.error, '');
  assert.equal(ok.areas[2].suburbs.at(-1), 'Bondi Junction');
  assert.equal(L.AREAS[2].suburbs.length, 4);
});

test('a visitor suburb with markup is kept as plain text', () => {
  const { areas } = L.addSuburb(L.AREAS, 0, '<b>Newcastle</b>');
  assert.equal(areas[0].suburbs.at(-1), '<b>Newcastle</b>');
  assert.equal(byN(L.run({ areas }))[3], 'out_of_area');
});

test('removeSuburb and moveSuburb edges', () => {
  const r = L.removeSuburb(L.AREAS, 0, 0);
  assert.deepEqual(r[0].suburbs, ['Blacktown', 'Penrith', 'Castle Hill']);
  assert.equal(byN(L.run({ areas: r }))[1], 'out_of_area');
  // moving to a row that already has it just removes it from the source
  const both = L.addSuburb(L.AREAS, 1, 'Parramatta').areas;
  const m = L.moveSuburb(both, 0, 0, 1);
  assert.equal(m[1].suburbs.filter((s) => s === 'Parramatta').length, 1);
  assert.ok(!m[0].suburbs.includes('Parramatta'));
});

test('emptying every row sends everything out of area (or duplicate)', () => {
  const areas = edit((a) => a.forEach((r) => { r.suburbs = []; }));
  const out = L.run({ areas });
  assert.equal(out.counts.out_of_area, 6);
  assert.equal(out.counts.duplicate, 1);
  assert.equal(out.warnings.length, 3);
  assert.equal(out.warnings[0], 'West has no suburbs, so nothing will reach West team.');
});

test('S5: one warning per suburb even across three rows, with tidy matching', () => {
  const areas = edit((a) => { a[1].suburbs.push(' parramatta'); a[2].suburbs.push('PARRAMATTA'); });
  assert.deepEqual(L.warnings(areas), ['Parramatta is in West, North and South. The first row in the table wins.']);
});

test('moveRowUp: swaps, ignores the top row and changes who wins an overlap', () => {
  assert.equal(L.moveRowUp(L.AREAS, 0), L.AREAS);
  assert.equal(L.moveRowUp(L.AREAS, 3), L.AREAS);
  const both = L.addSuburb(L.AREAS, 1, 'Parramatta').areas;
  const up = L.moveRowUp(both, 1);
  assert.deepEqual(up.map((a) => a.area), ['North', 'West', 'South']);
  assert.equal(byN(L.run({ areas: up }))[1], 'routed:North team');
  assert.deepEqual(L.warnings(up), ['Parramatta is in North and West. The first row in the table wins.']);
});

test('bad input is refused', () => {
  assert.throws(() => L.run({ areas: L.AREAS.slice(0, 2) }), RangeError);
  assert.throws(() => L.run({ windowHours: 'soon' }), RangeError);
  assert.throws(() => L.run({ windowHours: -1 }), RangeError);
  assert.deepEqual(L.run({ enquiries: [] }).results, []);
  assert.equal(L.run({ enquiries: [] }).summary, 'West team 0, North team 0, South team 0, out of area 0, duplicate 0, needs review 0 (total 0)');
});

// ── the static example shows the sample run ─────────────────────────────

// Enquiries 1, 3, 4 and 6 show their messages in full; 2, 5 and 7 repeat the routed pair, so they get one line each.
const FULL = [1, 3, 4, 6];

test('static example: inputs, every result, every message and the summary', () => {
  const out = L.run();
  for (const a of L.AREAS) for (const s of a.suburbs) assert.ok(staticText.includes(s), s);
  assert.ok(staticText.includes('48 hours'));
  for (const r of out.results) {
    assert.ok(staticText.includes(r.when), r.when);
    assert.ok(staticText.includes(r.name + ' (ref ' + r.contact_ref + ')'), 'enquiry ' + r.n);
    if (FULL.includes(r.n)) for (const m of r.messages) assert.ok(staticText.includes(m.text), m.text);
    else {
      // a one-line entry: routed, with the same two messages as a full entry (only names and times differ)
      assert.equal(r.state, 'routed');
      assert.deepEqual(r.messages.map((m) => m.key), ['routed_customer', 'routed_team']);
      assert.ok(!staticText.includes(r.messages[0].text), 'enquiry ' + r.n + ' should be one line');
    }
  }
  // every kind of message in the run appears in full at least once
  const kinds = new Set(out.results.filter((r) => FULL.includes(r.n)).flatMap((r) => r.messages.map((m) => m.key)));
  assert.deepEqual([...kinds].sort(), ['duplicate', 'out_of_area', 'routed_customer', 'routed_team']);
  assert.ok(staticText.includes(spec.sample_run.summary.replace(/\(total 7\)/, '').trim()), 'summary');
  assert.ok(staticText.includes('71 h 15 min'));
  assert.ok(staticText.includes('Example Property Services'));
});

test('static example: failure paths are filled from the same rules', () => {
  // Dana leaving the suburb blank
  const blank = L.ENQUIRIES.map((e) => (e.n === 6 ? { ...e, suburb: '  ' } : e));
  const nr = L.run({ enquiries: blank }).results[5];
  assert.equal(nr.state, 'needs_review');
  assert.ok(staticText.includes(nr.messages[0].text));
  // Parramatta also in North
  assert.ok(staticText.includes(L.run({ areas: L.addSuburb(L.AREAS, 1, 'Parramatta').areas }).warnings[0]));
  // South with no suburbs
  const empty = edit((a) => { a[2].suburbs = []; });
  assert.ok(staticText.includes(L.warnings(empty)[0]));
  // 72 hour window
  const d = L.run({ windowHours: '72' }).results[6];
  assert.ok(staticText.includes(d.messages[0].text));
  // Cronulla Beach
  assert.ok(staticText.includes('Cronulla Beach'));
});

test('static example: plain words only, no internal names or dashes', () => {
  assert.doesNotMatch(staticText, /out_of_area|needs_review|routed_|S\d\b|contact_ref|window_hours/);
  assert.doesNotMatch(staticHtml, /[\u2013\u2014]/);
  assert.doesNotMatch(staticHtml, /\shidden[\s>=]|display:\s*none|<form|<script|style=|<template|<noscript|href="#/);
});

test('why: the plain reason matches the static example', () => {
  const out = L.run();
  for (const r of out.results) {
    if (r.n === 6 || r.n === 7) continue; // the static example says more for these two
    assert.ok(staticText.includes(L.why(r, '48')), 'enquiry ' + r.n);
  }
  assert.match(L.why(out.results[5]), /^Mosman is in row 2/);
  assert.equal(L.why({ state: 'needs_review' }), 'No suburb, so it is held for a person to check.');
  for (const r of out.results) if (FULL.includes(r.n)) for (const m of r.messages) assert.ok(!m.meta || staticText.includes(m.meta), m.meta);
});

test('addSuburb: a suburb already in another row keeps that spelling', () => {
  const { areas } = L.addSuburb(L.AREAS, 1, ' parramatta ');
  assert.equal(areas[1].suburbs.at(-1), 'Parramatta');
  assert.deepEqual(L.warnings(L.moveRowUp(areas, 1)), ['Parramatta is in North and West. The first row in the table wins.']);
});

test('addSuburb: a new suburb starts each word with a capital, so messages never say "in newcastle"', () => {
  const { areas, error } = L.addSuburb(L.AREAS, 2, 'newcastle');
  assert.equal(error, '');
  assert.equal(areas[2].suburbs.at(-1), 'Newcastle');
  const mei = L.run({ areas }).results[2];
  assert.equal(mei.state, 'routed');
  assert.equal(mei.suburb, 'Newcastle');
  assert.equal(mei.suburbRaw, 'Newcastle');
  assert.equal(L.why(mei), 'Newcastle is in row 3, so it goes to the South team.');
  for (const m of mei.messages) assert.match(m.text, /in Newcastle\b/);
  assert.equal(L.addSuburb(L.AREAS, 0, '  bondi   junction ').areas[0].suburbs.at(-1), 'Bondi Junction');
  assert.equal(L.addSuburb(L.AREAS, 0, 'west-ryde').areas[0].suburbs.at(-1), 'West-Ryde');
  // only a lower-case first letter changes; the rest is kept as typed
  assert.equal(L.titleCase('McMahons point'), 'McMahons Point');
  assert.equal(L.titleCase('Newcastle'), 'Newcastle');
  assert.equal(L.titleCase('<b>x</b>'), '<b>x</b>');
});
