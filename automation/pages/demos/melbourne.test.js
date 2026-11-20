// node --test automation/pages/demos/melbourne.test.js
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import * as L from './melbourne.logic.js';

const spec = JSON.parse(readFileSync(fileURLToPath(new URL('../content/melbourne.workflow.json', import.meta.url)), 'utf8'));
const staticHtml = readFileSync(fileURLToPath(new URL('../content/melbourne.demo.html', import.meta.url)), 'utf8');
const textOf = (html) => html.replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ');
const staticText = textOf(staticHtml);
const t = (x) => (x ? x.time : null);

// ── the spec, word for word ─────────────────────────────────────────────

test('inputs: options and defaults equal the spec', () => {
  const by = Object.fromEntries(spec.inputs.map((i) => [i.id, i]));
  assert.deepEqual(L.PARTIES, by.party.options);
  assert.deepEqual(L.TIMES, by.time.options);
  assert.deepEqual(L.ACCESS, by.access.options);
  assert.deepEqual(L.FLEX, by.flexibility.options);
  assert.deepEqual(L.CHOICES, by.choice.options);
  assert.deepEqual(L.RELEASES, by.release.options);
  for (const k of Object.keys(by)) assert.equal(L.DEFAULTS[k], by[k].default, k);
});

test('venue data equals the spec', () => {
  const v = spec.venue_example_data;
  assert.equal(L.SLOTS.length, v.slots.length);
  v.slots.forEach((s, i) => {
    const m = L.SLOTS[i];
    assert.equal(m.time, s.time);
    assert.equal(m.minutes, s.minutes);
    assert.equal(m.seats, s.seats_free);
    assert.equal(m.wheel, s.wheelchair_tables_free);
    assert.deepEqual(m.list, s.waitlist);
  });
  assert.equal(L.DOOR_OPENS, v.door_list_opens);
  assert.deepEqual(L.ACCESS_DETAILS, v.access_details_example);
  assert.deepEqual(L.TIMES, L.SLOTS.map((s) => s.time));
});

test('messages and on-screen text equal the spec', () => {
  for (const m of spec.messages) assert.equal(L.MESSAGES[m.id], m.text, m.id);
  assert.deepEqual(L.ACCESS_LINES, spec.messages.find((m) => m.id === 'booking_confirmed').access_lines);
  assert.deepEqual(L.SCREEN, spec.on_screen_text);
  const r9 = spec.rules.find((r) => r.startsWith('R9'));
  for (const reason of Object.values(L.REASONS)) assert.ok(r9.includes(reason), reason);
});

// ── rules ───────────────────────────────────────────────────────────────

test('R2: fit needs seats, and a wheelchair table only for the wheelchair need', () => {
  const six = L.slotAt('6:00 pm');
  const eightThirty = L.slotAt('8:30 pm');
  assert.equal(L.fits(six, 4, 'None'), true);
  assert.equal(L.fits(six, 5, 'None'), false);
  assert.equal(L.fits(six, 4, L.WHEELCHAIR), true);
  assert.equal(L.fits(eightThirty, 6, 'None'), true);
  assert.equal(L.fits(eightThirty, 2, L.WHEELCHAIR), false);
  for (const a of ['None', 'Step-free entrance', 'Quiet table']) assert.equal(L.fits(eightThirty, 2, a), true, a);
});

test('R4: radius from flexibility', () => {
  assert.equal(L.radiusFor('Exact time only'), 0);
  assert.equal(L.radiusFor('Within 1 hour either side'), 60);
  assert.equal(L.radiusFor('Any time this evening'), 1000000);
  assert.equal(L.radiusFor('nonsense'), 0);
});

test('R4: the window edge is inclusive (exactly one hour away counts)', () => {
  const n = L.nearest('7:00 pm', 4, L.WHEELCHAIR, 'Within 1 hour either side');
  assert.equal(t(n.earlier), '6:00 pm');
  const m = L.nearest('7:30 pm', 4, 'None', 'Within 1 hour either side');
  assert.equal(t(m.earlier), null); // 6:30 pm has 2 seats, 6:00 pm is 90 minutes away
  assert.equal(t(m.later), '8:30 pm');
});

test('R6: the waitlist cap of 5', () => {
  assert.deepEqual(L.waitlist(L.slotAt('7:00 pm')), { ahead: 3, open: true, position: 4 });
  assert.deepEqual(L.waitlist(L.slotAt('7:30 pm')), { ahead: 5, open: false, position: null });
  assert.deepEqual(L.waitlist(L.slotAt('6:30 pm')), { ahead: 0, open: true, position: 1 });
});

test('R3: an available time ignores the choice and release', () => {
  for (const choice of L.CHOICES) {
    const r = L.run({ party: 2, time: '9:00 pm', access: L.WHEELCHAIR, choice, release: L.RELEASES[1] });
    assert.equal(r.status, 'available');
    assert.equal(r.booked, '9:00 pm');
    assert.equal(r.after, undefined);
    assert.deepEqual(r.messages, ['Booked: table for 2 at Example Laneway Dining, Friday 9:00 pm. Table with wheelchair space noted. Reply CHANGE to move it. Reply STOP to opt out.']);
  }
});

test('booking text: no access line leaves no double space', () => {
  assert.equal(L.bookingText(2, '6:00 pm', 'None'), 'Booked: table for 2 at Example Laneway Dining, Friday 6:00 pm. Reply CHANGE to move it. Reply STOP to opt out.');
  assert.equal(L.bookingText(3, '8:30 pm', 'Quiet table'), 'Booked: table for 3 at Example Laneway Dining, Friday 8:30 pm. Quiet table requested, confirmed when you arrive. Reply CHANGE to move it. Reply STOP to opt out.');
});

test('R7: walk-in lines', () => {
  const r = L.run(L.DEFAULTS);
  assert.deepEqual(r.lines.walkIn, [
    'Door list opens 5:30 pm. If you arrive without a booking you join the end of the same list, at position 4.',
    'Tell the host about the wheelchair space when you arrive: it goes first to the first waiting party that needs it.',
  ]);
  const full = L.run({ party: 4, time: '7:30 pm', access: 'None', choice: 'Walk in' });
  assert.deepEqual(full.lines.walkIn, ['The list for 7:30 pm is full, so we would ask you to come at one of the times above.']);
  assert.deepEqual(full.messages, []);
});

test('R8: access details in every status', () => {
  const avail = L.run({ party: 2, time: '6:00 pm', access: 'Quiet table' });
  assert.deepEqual(avail.accessLines, [L.ACCESS_DETAILS['Quiet table']]);
  const wheel = L.run(L.DEFAULTS);
  assert.deepEqual(wheel.accessLines, [L.ACCESS_DETAILS['Step-free entrance'], L.ACCESS_DETAILS[L.WHEELCHAIR], L.WHEEL_LIMITED]);
  assert.deepEqual(L.run({ access: 'Step-free entrance' }).accessLines, [L.ACCESS_DETAILS['Step-free entrance']]);
  assert.deepEqual(L.run({ access: 'None' }).accessLines, []);
});

test('R9: leave without booking keeps every branch', () => {
  const r = L.run({ ...L.DEFAULTS, choice: 'Leave without booking' });
  assert.equal(r.state, 'left');
  assert.deepEqual(r.messages, []);
  assert.equal(t(r.earlier), '6:00 pm');
  assert.equal(r.lines.later, 'Nothing later within your window. The first later opening is 9:00 pm.');
  assert.equal(r.lines.list, '3 parties ahead. You would be number 4.');
});

test('R9: take the later time books it with the text', () => {
  const r = L.run({ party: 2, time: '8:00 pm', access: 'Step-free entrance', flexibility: 'Within 1 hour either side', choice: 'Take the later time' });
  assert.equal(r.state, 'booked');
  assert.equal(r.booked, '8:30 pm');
  assert.deepEqual(r.messages, ['Booked: table for 2 at Example Laneway Dining, Friday 8:30 pm. Step-free entrance noted: use the side entrance from the laneway. Reply CHANGE to move it. Reply STOP to opt out.']);
});

test('R10 and R11: an offer to you sends the table text', () => {
  const r = L.run({ party: 3, time: '6:30 pm', access: 'None', flexibility: 'Exact time only', choice: 'Join the waitlist', release: L.RELEASES[1] });
  assert.equal(r.state, 'offered');
  assert.deepEqual(r.messages, [
    'You are number 1 on the waitlist for Friday 6:30 pm, party of 3. We will text if a table opens and hold it for 10 minutes. Reply LEAVE to come off the list. Reply STOP to opt out.',
    'A table for 3 has opened at Example Laneway Dining for 6:30 pm. Reply YES within 10 minutes to take it. After that it goes to the next party. Reply STOP to opt out.',
  ]);
});

test('R10: nothing released keeps your place', () => {
  const r = L.run({ ...L.DEFAULTS, release: 'Nothing released yet' });
  assert.equal(r.state, 'waitlisted');
  assert.equal(r.after.offered, null);
  assert.equal(r.after.position, 4);
  assert.equal(r.messages.length, 1);
});

test('no time anywhere later: the plain no-opening line', () => {
  const r = L.run({ party: 6, time: '9:00 pm', access: L.WHEELCHAIR, flexibility: 'Exact time only' });
  assert.equal(r.status, 'available'); // 9:00 pm always fits in this example
  // With "Any time this evening" R5 does not apply, so a missing later time gets the plain line.
  const s = L.run({ party: 6, time: '8:00 pm', access: L.WHEELCHAIR, flexibility: 'Any time this evening', choice: 'Walk in' });
  assert.equal(t(s.later), '9:00 pm');
  assert.equal(s.lines.later, null);
});

// ── edges: empty, invalid, boundary, extreme ────────────────────────────

test('invalid party sizes give an error, not a result', () => {
  assert.equal(L.run({ party: 7 }).error, L.OVER_SIX);
  assert.equal(L.run({ party: 40 }).error, L.OVER_SIX);
  for (const p of [0, 1, -3, 2.5, NaN, '4', null, Infinity]) assert.ok(L.run({ party: p }).error, String(p));
  assert.equal(L.run({ party: 2 }).error, undefined);
  assert.equal(L.run({ party: 6 }).error, undefined);
});

test('unknown time and access: time is an error, access falls back to None', () => {
  assert.ok(L.run({ time: '10:00 pm' }).error);
  assert.ok(L.run({ time: '' }).error);
  assert.deepEqual(L.run({ access: 'Jetpack' }).accessLines, []);
});

test('an empty input gives the default run', () => {
  assert.deepEqual(L.run({}).after, L.run(L.DEFAULTS).after);
  assert.equal(L.run({}).state, 'waitlisted');
});

test('every combination runs without throwing and lands in a known state', () => {
  for (const party of L.PARTIES) for (const time of L.TIMES) for (const access of L.ACCESS)
    for (const flexibility of L.FLEX) for (const choice of L.CHOICES) for (const rel of L.RELEASES) {
      const r = L.run({ party, time, access, flexibility, choice, release: rel });
      assert.ok(spec.states.includes(r.state) || r.state === 'booked', r.state);
      if (r.state === 'booked') assert.ok(r.booked);
      if (r.state === 'offered') assert.equal(r.after.position, null);
      if (r.status === 'fully_booked') {
        if (r.earlier) assert.ok(L.fits(r.earlier, party, access));
        if (r.later) assert.ok(L.fits(r.later, party, access));
        assert.ok(r.later || r.lines.later);
      }
    }
});

// ── test vectors ────────────────────────────────────────────────────────

for (const v of spec.test_vectors) {
  test('vector: ' + v.name, () => {
    const r = L.run(v.inputs);
    const e = v.expected;
    assert.equal(r.status, e.status);
    if ('booked' in e) assert.equal(r.booked, e.booked);
    if (e.status === 'available') return;
    assert.equal(t(r.earlier), e.earlier);
    assert.equal(t(r.later), e.later);
    assert.equal(t(r.firstLaterAny), e.first_later_any);
    assert.equal(r.list.open, e.waitlist_open);
    assert.equal(r.list.position, e.waitlist_position);
    assert.equal(r.state, e.state);
    if (e.after_release) {
      assert.equal(L.entryName(r.after), e.after_release.offered_to);
      assert.equal(r.after.position, e.after_release.position);
    }
  });
}

// ── the static example shows the sample run ─────────────────────────────

test('sample run: logic agrees with the spec', () => {
  const r = L.run(spec.sample_run.inputs);
  assert.equal(r.status, 'fully_booked');
  assert.equal(r.state, spec.sample_run.results.state);
  assert.equal(t(r.earlier), '6:00 pm');
  assert.equal(r.later, null);
  assert.equal(t(r.firstLaterAny), '9:00 pm');
  assert.equal(r.list.position, 4);
  assert.equal(L.entryName(r.after), 'queue entry 3 (2, w)');
  assert.equal(r.after.position, 3);
});

test('static example contains every input, line and text of the sample run', () => {
  const r = L.run(spec.sample_run.inputs);
  const want = [
    ...Object.values(spec.sample_run.inputs).map(String),
    r.lines.heading, r.lines.later, r.lines.list, ...r.lines.walkIn, ...r.accessLines, ...r.messages,
    // failure paths and other branches the static example also shows
    L.bookingText(4, '6:00 pm', L.WHEELCHAIR), L.REASONS.later, L.OVER_SIX,
    L.fill(L.SCREEN.waitlist_full, { time: '7:30 pm' }),
    L.fill(L.MESSAGES.table_offered, { party: 3, time: '6:30 pm' }),
    'Example', L.VENUE,
  ];
  for (const s of want) assert.ok(staticText.includes(s), 'missing: ' + s);
  for (const slot of L.SLOTS) assert.ok(staticText.includes(slot.time), slot.time);
});

test('static example follows the markup rules', () => {
  assert.ok(!/[\u2013\u2014]/.test(staticHtml), 'no en or em dashes');
  assert.ok(!/\shidden\b|style=|<form|<script|<template|<noscript|href="#/.test(staticHtml));
  for (const m of staticHtml.matchAll(/class="([^"]+)"/g)) for (const c of m[1].split(/\s+/)) assert.ok(c.startsWith('dm-'), c);
  for (const m of staticHtml.matchAll(/id="([^"]+)"/g)) assert.ok(m[1].startsWith('dm-melbourne'), m[1]);
  for (const m of staticHtml.matchAll(/aria-hidden/g)) assert.ok(staticHtml.slice(m.index - 60, m.index).includes('<svg'), 'aria-hidden only on svg');
  assert.ok(staticText.split(' ').length > 180);
});

// The customer card shows the joining position (r.list.position); the release only moves the host's list.
test('a waitlisted customer always has a joining position, and the default matches the static pill', () => {
  for (const party of L.PARTIES) for (const time of L.TIMES) for (const access of L.ACCESS)
    for (const flexibility of L.FLEX) for (const rel of L.RELEASES) {
      const r = L.run({ party, time, access, flexibility, choice: L.CHOICES[2], release: rel });
      if (r.state === 'waitlisted') assert.ok(Number.isInteger(r.list.position) && r.list.position >= 1);
    }
  const d = L.run(L.DEFAULTS);
  assert.equal(d.state, 'waitlisted');
  assert.equal(d.after.position, 3);
  assert.ok(staticText.includes('On the waitlist, number ' + d.list.position));
  assert.ok(!staticText.includes('On the waitlist, number ' + d.after.position));
});

test('no access need gives an empty list of access lines, not a falsy number to render', () => {
  assert.deepEqual(L.run({ ...L.DEFAULTS, access: L.ACCESS[0] }).accessLines, []);
});
