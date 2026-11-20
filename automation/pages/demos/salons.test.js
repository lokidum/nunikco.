// node --test automation/pages/demos/salons.test.js
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import * as L from './salons.logic.js';

const spec = JSON.parse(readFileSync(fileURLToPath(new URL('../content/salons.workflow.json', import.meta.url)), 'utf8'));
const staticHtml = readFileSync(fileURLToPath(new URL('../content/salons.demo.html', import.meta.url)), 'utf8');
const textOf = (html) => html.replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/&#39;|&rsquo;/g, "'").replace(/\s+/g, ' ');
const staticText = textOf(staticHtml);
const msg = (id) => spec.messages.find((m) => m.id === id).text;
const fill = (t, o) => t.replace(/\{(\w+)\}/g, (_, k) => o[k]);

// ── inputs and example values match the spec ────────────────────────────

test('R1: option lists, defaults and durations match the spec', () => {
  const inp = Object.fromEntries(spec.inputs.map((i) => [i.id, i]));
  assert.deepEqual(L.SERVICES, inp.service.options);
  assert.deepEqual(L.HISTORIES, inp.colour_history.options);
  assert.deepEqual(L.STYLISTS, inp.stylist.options);
  assert.deepEqual(L.PROCESSING.map((p) => p.value), inp.processing.options);
  assert.deepEqual(L.PROCESSING.map((p) => p.label), [inp.processing.option_labels.False, inp.processing.option_labels.True]);
  assert.deepEqual(L.DEFAULTS, Object.fromEntries(spec.inputs.map((i) => [i.id, i.default])));
  assert.deepEqual(L.BOOKINGS, spec.day.existing_bookings_minutes_after_0900);
  for (const [k, v] of Object.entries(spec.service_segments)) assert.equal(L.MINUTES[k], v.total_minutes);
  assert.equal(L.SLOTS, spec.day.slots);
  assert.equal(L.STEP, spec.day.grid_minutes);
});

test('bookings in minutes agree with the HH:MM bookings', () => {
  for (const [n, list] of Object.entries(spec.day.existing_bookings_stylist_busy)) {
    assert.deepEqual(list.map(([a, b]) => [L.toMinutes(a), b === '17:00' ? 480 : L.toMinutes(b)]), L.BOOKINGS[n]);
  }
});

test('R4: busy segments of each service', () => {
  const seg = spec.service_segments;
  assert.deepEqual(L.busySegments('Full head colour', false), seg['Full head colour'].stylist_busy_when_blocked);
  assert.deepEqual(L.busySegments('Full head colour', true), seg['Full head colour'].stylist_busy_when_free_while_developing);
  assert.deepEqual(L.busySegments('Cut and blow-dry', true), seg['Cut and blow-dry'].stylist_busy);
  assert.deepEqual(L.busySegments('Colour consultation', true), seg['Colour consultation'].stylist_busy);
});

// ── R11 times ──────────────────────────────────────────────────────────

test('R11: minutes after 09:00 as HH:MM', () => {
  assert.equal(L.hhmm(0), '09:00');
  assert.equal(L.hhmm(45), '09:45');
  assert.equal(L.hhmm(60), '10:00');
  assert.equal(L.hhmm(465), '16:45');
  assert.equal(L.hhmm(480), '17:00');
  assert.equal(L.toMinutes('10:30'), 90);
  assert.equal(L.toMinutes('09:00'), 0);
  assert.equal(L.toMinutes('17:00'), null);
  assert.equal(L.toMinutes('08:59'), null);
  assert.equal(L.toMinutes('10:60'), null);
  assert.equal(L.toMinutes('1030'), null);
  assert.equal(L.toMinutes(''), null);
  assert.equal(L.toMinutes(undefined), null);
});

// ── R3 overlap ──────────────────────────────────────────────────────────

test('R3: intervals are start inclusive, end exclusive', () => {
  assert.equal(L.overlaps(0, 15, 15, 30), false);
  assert.equal(L.overlaps(0, 16, 15, 30), true);
  assert.equal(L.overlaps(30, 45, 0, 30), false);
  assert.equal(L.overlaps(10, 20, 0, 480), true);
});

test('R3 and R4: single cells', () => {
  assert.equal(L.cellState('Ari', 0, 'Cut and blow-dry', false), 'booked');
  assert.equal(L.cellState('Ari', 5, 'Cut and blow-dry', false), 'booked'); // 10:15 to 10:30
  assert.equal(L.cellState('Ari', 6, 'Cut and blow-dry', false), 'offered'); // 10:30 exactly fits 45
  assert.equal(L.cellState('Ari', 7, 'Cut and blow-dry', false), 'too_short'); // 10:45 runs into 11:15
  assert.equal(L.cellState('Cal', 29, 'Cut and blow-dry', false), 'offered'); // 16:15 ends 17:00
  assert.equal(L.cellState('Cal', 30, 'Cut and blow-dry', false), 'too_short'); // 16:30 ends after close
  assert.equal(L.cellState('Cal', 31, 'Colour consultation', false), 'too_short');
  assert.equal(L.cellState('Cal', 30, 'Colour consultation', false), 'offered'); // 16:30 ends 17:00
  assert.equal(L.cellState('Cal', 24, 'Full head colour', false), 'offered'); // 15:00 to 17:00 exactly
  assert.equal(L.cellState('Cal', 25, 'Full head colour', true), 'too_short'); // closing still applies
  // Ari 10:30 colour: blocked clashes with 11:15, free while developing does not.
  assert.equal(L.cellState('Ari', 6, 'Full head colour', false), 'too_short');
  assert.equal(L.cellState('Ari', 6, 'Full head colour', true), 'offered');
});

// ── every test vector ──────────────────────────────────────────────────

for (const v of spec.test_vectors) {
  test('vector: ' + v.case, () => {
    if (v.action === 'rebook_as_last_time') {
      const r = L.rebook(v.last_visit);
      for (const [k, val] of Object.entries(v.expected)) assert.deepEqual(r[k], val, k);
      return;
    }
    const r = L.run(v.inputs);
    if (v.expected.error) {
      assert.equal(r.error, v.expected.error);
      assert.equal(r.detail, v.expected.detail);
      assert.equal(r.cols, undefined); // no grid
      return;
    }
    assert.equal(r.effective, v.expected.effective_service);
    assert.equal(r.offered_count, v.expected.offered_count);
    assert.deepEqual(r.offered, v.expected.offered);
    assert.equal(r.earliest, v.expected.earliest);
    assert.deepEqual(r.cells, v.expected.cells);
    if ('earliest_other_stylist' in v.expected) assert.equal(r.earliest_other_stylist, v.expected.earliest_other_stylist);
  });
}

test('sample run and its alternates', () => {
  const sr = spec.sample_run;
  const r = L.run(sr.inputs);
  assert.equal(r.offered_count, sr.results.offered_count);
  assert.deepEqual(r.offered, sr.results.offered);
  assert.equal(r.earliest, sr.results.earliest);
  assert.deepEqual(r.cells, sr.results.per_stylist_cells);
  const dev = L.run({ ...sr.inputs, ...sr.alternates.stylist_free_while_developing.inputs });
  assert.equal(dev.offered_count, 8);
  assert.equal(dev.earliest, '10:30 Ari');
  const ari = L.run({ ...sr.inputs, stylist: 'Ari' });
  assert.equal(ari.offered_count, 0);
  assert.equal(ari.earliest_other_stylist, sr.alternates.ari_chosen.earliest_other_stylist);
  const nw = L.run({ ...sr.inputs, colour_history: 'New to colour here' });
  assert.equal(nw.effective, 'Colour consultation');
  assert.equal(nw.consultInstead, true);
  assert.equal(nw.offered_count, 37);
  const tap = L.rebook();
  assert.equal(tap.stylist + ' ' + tap.start + ' to ' + tap.end + ', exact ' + tap.exact, 'Bea 12:00 to 12:45, exact false');
});

// ── R6 consultation first ──────────────────────────────────────────────

test('R6: consultation first only for a full head colour from someone new to colour', () => {
  assert.equal(L.effectiveService('Full head colour', 'New to colour here'), 'Colour consultation');
  assert.equal(L.effectiveService('Full head colour', 'Colour with us before'), 'Full head colour');
  assert.equal(L.effectiveService('Cut and blow-dry', 'New to colour here'), 'Cut and blow-dry');
  const r = L.run({ ...L.DEFAULTS, service: 'Cut and blow-dry', colour_history: 'New to colour here' });
  assert.equal(r.consultInstead, false);
  // processing has no effect once the consultation replaces the colour
  const a = L.run({ ...L.DEFAULTS, colour_history: 'New to colour here', processing: true });
  const b = L.run({ ...L.DEFAULTS, colour_history: 'New to colour here', processing: false });
  assert.deepEqual(a.offered, b.offered);
  assert.equal(a.developing, false);
});

test('R4: processing only changes a full head colour', () => {
  for (const service of ['Cut and blow-dry', 'Colour consultation']) {
    const a = L.run({ ...L.DEFAULTS, service, processing: true });
    const b = L.run({ ...L.DEFAULTS, service, processing: false });
    assert.deepEqual(a.cols, b.cols);
  }
});

// ── R7 and R8 stylist choice ───────────────────────────────────────────

test('R7 and R8: a named stylist limits the offered list but not the other columns', () => {
  const any = L.run(L.DEFAULTS);
  const bea = L.run({ ...L.DEFAULTS, stylist: 'Bea' });
  assert.deepEqual(bea.selectable, ['Bea']);
  assert.deepEqual(any.selectable, ['Ari', 'Bea', 'Cal']);
  assert.deepEqual(bea.cols, any.cols);
  assert.deepEqual(bea.offered, ['14:30 Bea', '14:45 Bea', '15:00 Bea']);
  assert.equal(bea.earliest, '14:30 Bea');
  assert.equal(bea.earliest_other_stylist, null);
  // ordering: same start, stylist order Ari, Bea, Cal
  const c = L.run({ ...L.DEFAULTS, service: 'Colour consultation' });
  assert.deepEqual(c.offered.slice(7, 10), ['12:00 Ari', '12:00 Bea', '12:00 Cal']);
  // counts always add up to 32 per column
  for (const n of L.NAMES) assert.equal(Object.values(c.cells[n]).reduce((a, b) => a + b, 0), 32);
});

// ── R12 invalid input ──────────────────────────────────────────────────

test('R12: invalid input returns invalid_input and no grid', () => {
  const bad = [
    null,
    undefined,
    {},
    { ...L.DEFAULTS, service: '' },
    { ...L.DEFAULTS, service: 'full head colour' },
    { ...L.DEFAULTS, colour_history: 'Maybe' },
    { ...L.DEFAULTS, processing: 'false' },
    { ...L.DEFAULTS, processing: 0 },
    { ...L.DEFAULTS, processing: undefined },
    { ...L.DEFAULTS, stylist: 'ari' },
    { ...L.DEFAULTS, stylist: 'Dev' },
  ];
  for (const b of bad) {
    const r = L.run(b);
    assert.equal(r.error, 'invalid_input', JSON.stringify(b));
    assert.equal(r.cols, undefined);
    assert.ok(r.detail);
  }
});

// ── R9 one tap rebook ──────────────────────────────────────────────────

test('R9: rebook edges', () => {
  assert.equal(L.rebook().text, "Your usual 10:30 with Bea is taken. Booked the nearest time after it: 12:00 to 12:45.");
  const exact = L.rebook({ service: 'Cut and blow-dry', stylist: 'Bea', start: '14:45' });
  assert.equal(exact.text, 'Booked: cut and blow-dry with Bea, 14:45 to 15:30, the same as last time.');
  // off-grid start rounds forward
  assert.equal(L.rebook({ service: 'Cut and blow-dry', stylist: 'Cal', start: '10:40' }).start, '11:00');
  // first and last possible starts
  assert.equal(L.rebook({ service: 'Cut and blow-dry', stylist: 'Cal', start: '16:15' }).exact, true);
  assert.equal(L.rebook({ service: 'Cut and blow-dry', stylist: 'Cal', start: '16:30' }).status, 'show_grid');
  assert.equal(L.rebook({ service: 'Cut and blow-dry', stylist: 'Ari', start: '09:00' }).start, '10:30');
  // invalid last visit
  for (const lv of [null, { service: 'Cut and blow-dry', stylist: 'Dev', start: '10:30' },
    { service: 'Perm', stylist: 'Bea', start: '10:30' }, { service: 'Cut and blow-dry', stylist: 'Bea', start: '18:00' },
    { service: 'Cut and blow-dry', stylist: 'Bea', start: 'soon' }]) {
    assert.equal(L.rebook(lv).error, 'invalid_input');
  }
});

// ── R10 confirmation and messages ──────────────────────────────────────

test('R10: confirmation panel and messages, word for word', () => {
  const r = L.run(L.DEFAULTS);
  const c = L.confirm(r, 'Cal', 8);
  assert.equal(c.start, '11:00');
  assert.equal(c.end, '13:00');
  assert.equal(c.devText, null);
  assert.equal(c.text, fill(msg('confirm_booking'), { first_name: 'Jess', service: 'full head colour', stylist: 'Cal', start: '11:00', end: '13:00' }));
  const d = L.run({ ...L.DEFAULTS, processing: true });
  const dc = L.confirm(d, 'Ari', 6);
  assert.equal(dc.freeFrom, '11:00');
  assert.equal(dc.freeTo, '11:45');
  assert.equal(dc.devText, fill(msg('developing_window'), { free_from: '11:00', free_to: '11:45' }));
  assert.equal(L.CONSULT_INSTEAD, msg('consult_instead'));
  assert.equal(L.noneText('Ari', 'Full head colour', '11:00 Cal'), fill(msg('none_with_stylist'), { stylist: 'Ari', service: 'full head colour', earliest_other: '11:00 Cal' }));
  assert.equal(L.noneText('Ari', 'Full head colour', null), 'Ari has nothing long enough for full head colour today.');
  assert.equal(L.rebook().text, fill(msg('one_tap_nearest'), { last_start: '10:30', stylist: 'Bea', start: '12:00', end: '12:45' }));
  assert.equal(L.rebook({ ...L.LAST_VISIT, start: '14:45' }).text, fill(msg('one_tap_exact'), { service: 'cut and blow-dry', stylist: 'Bea', start: '14:45', end: '15:30' }));
});

// ── drawing helpers ────────────────────────────────────────────────────

test('groups merge runs but keep each offered cell on its own', () => {
  const g = L.groups(L.run(L.DEFAULTS).cols.Cal);
  assert.deepEqual(g.slice(0, 4), [
    { kind: 'booked', from: 0, len: 8, mark: '' },
    { kind: 'offered', from: 8, len: 1, mark: '' },
    { kind: 'offered', from: 9, len: 1, mark: '' },
    { kind: 'offered', from: 10, len: 1, mark: '' },
  ]);
  assert.equal(g.reduce((a, x) => a + x.len, 0), 32);
  assert.deepEqual(L.groups([]), []);
});

test('marks show the new booking and the developing time', () => {
  const m = L.marks({ slot: 6 }, true, 120);
  assert.deepEqual(m.slice(6, 14), ['fp', 'fp', 'dev', 'dev', 'dev', 'fp', 'fp', 'fp']);
  assert.equal(m[5], '');
  assert.equal(m[14], '');
  assert.ok(L.marks({ slot: 8 }, false, 120).slice(8, 16).every((x) => x === 'fp'));
  assert.ok(L.marks(null, false, 45).every((x) => x === ''));
  // a mark splits a merged run, so Ari's 11:15 booking shows inside the developing time
  const d = L.run({ ...L.DEFAULTS, processing: true });
  const g = L.groups(d.cols.Ari, L.marks({ slot: 6 }, true, 120));
  assert.ok(g.some((x) => x.kind === 'booked' && x.mark === 'dev' && x.from === 9 && x.len === 2));
});

test('cells covered by the new booking show the booking, not Too short', () => {
  // a cut with Ari at 10:30: 10:45 and 11:00 are part of the booking
  const cut = L.run({ ...L.DEFAULTS, service: 'Cut and blow-dry', stylist: 'Ari' });
  const shown = L.display(cut.cols.Ari, L.marks({ slot: 6 }, cut.developing, cut.minutes));
  assert.deepEqual(shown.slice(6, 10), ['offered', 'new', 'new', 'booked']);
  const g = L.groups(cut.cols.Ari, L.marks({ slot: 6 }, cut.developing, cut.minutes));
  assert.ok(g.some((x) => x.kind === 'new' && x.from === 7 && x.len === 2 && x.mark === 'fp'));
  assert.ok(!g.some((x) => x.kind === 'too_short' && x.mark));
  // a colour with Ari at 10:30, free while it develops: 11:00 developing, 11:15 to 11:30 Ari's
  // other client, 11:45 to 12:15 the finish
  const dev = L.run({ ...L.DEFAULTS, processing: true, stylist: 'Ari' });
  const m = L.marks({ slot: 6 }, true, 120);
  assert.deepEqual(L.display(dev.cols.Ari, m).slice(6, 15),
    ['offered', 'new', 'developing', 'booked', 'booked', 'new', 'new', 'new', 'booked']);
  // no mark, nothing changes
  assert.deepEqual(L.display(dev.cols.Ari, L.marks(null, true, 120)), dev.cols.Ari);
  assert.deepEqual(L.display(dev.cols.Ari), dev.cols.Ari);
});

// ── static example agrees with the logic ───────────────────────────────

test('static example shows the sample run, every message and the failure paths', () => {
  const r = L.run(L.DEFAULTS);
  for (const o of r.offered) assert.ok(staticText.includes(o), o);
  const c = L.confirm(r, 'Cal', 8);
  const d = L.confirm(L.run({ ...L.DEFAULTS, processing: true }), 'Ari', 6);
  for (const t of [
    c.text, d.devText, L.CONSULT_INSTEAD,
    L.noneText('Ari', 'Full head colour', '11:00 Cal'),
    L.rebook().text,
    L.rebook({ ...L.LAST_VISIT, start: '14:45' }).text,
    'Example Hair Studio', 'Too short', 'Booked',
  ]) assert.ok(staticText.includes(t), t);
  // the grid has 32 rows of start times and the per-stylist counts
  const rows = staticHtml.match(/<th scope="row"[^>]*>\d\d:\d\d<\/th>/g) || [];
  assert.equal(rows.length, 32);
  const cells = staticHtml.match(/<td[^>]*>[\s\S]*?<\/td>/g) || [];
  const count = (k) => cells.filter((x) => x.includes('dm-sa-' + k)).length;
  assert.equal(count('of'), 7);
  for (const n of L.NAMES) assert.ok(staticText.includes(n));
  assert.ok(!/[\u2013\u2014]/.test(staticHtml), 'no en or em dashes');
  assert.ok(!/style=|<form|<script|hidden|href="#/.test(staticHtml));
});

test('static grid matches the logic cell by cell', () => {
  // each <tr> lists its row's starting cells in column order; rebuild the columns from rowspans
  const r = L.run(L.DEFAULTS);
  const rows = staticHtml.split('<tbody>')[1].split('</tbody>')[0].split('</tr>').slice(0, 32);
  const cols = { Ari: [], Bea: [], Cal: [] };
  const open = { Ari: 0, Bea: 0, Cal: 0 };
  rows.forEach((row) => {
    const tds = row.match(/<td[^>]*>/g) || [];
    let k = 0;
    for (const n of L.NAMES) {
      if (open[n] > 0) { open[n]--; continue; }
      const td = tds[k++];
      const span = +((/rowspan="(\d+)"/.exec(td) || [])[1] || 1);
      const kind = td.includes('dm-sa-bk') ? 'booked' : td.includes('dm-sa-of') ? 'offered'
        : td.includes('dm-sa-nw') ? 'new' : td.includes('dm-sa-dv') ? 'developing' : 'too_short';
      for (let i = 0; i < span; i++) cols[n].push(kind);
      open[n] = span - 1;
    }
  });
  // the static example shows Cal's new booking from 11:00, so Cal's column is drawn with it
  assert.deepEqual(cols, { ...r.cols, Cal: L.display(r.cols.Cal, L.marks({ slot: 8 }, false, 120)) });
  assert.ok(cols.Cal.slice(11, 16).every((k) => k === 'new'));
});

test('no dashes in the logic messages', () => {
  const src = readFileSync(fileURLToPath(new URL('./salons.logic.js', import.meta.url)), 'utf8');
  assert.ok(!/[\u2013\u2014]/.test(src));
});
