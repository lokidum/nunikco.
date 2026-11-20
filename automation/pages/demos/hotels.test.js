// node --test automation/pages/demos/hotels.test.js
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import * as L from './hotels.logic.js';

const read = (p) => readFileSync(fileURLToPath(new URL(p, import.meta.url)), 'utf8');
const spec = JSON.parse(read('../content/hotels.workflow.json'));
const staticHtml = read('../content/hotels.demo.html');
const textOf = (html) => html.replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ');
const staticText = textOf(staticHtml);
const D = L.DEFAULTS;
const at = (more) => L.run({ ...D, ...more });
const statusMap = (r) => Object.fromEntries(r.rooms.map((x) => [x.room.name, x.status]));

// ── spec agreement ──────────────────────────────────────────────────────

test('inputs: options and defaults are the spec, word for word', () => {
  const inp = Object.fromEntries(spec.inputs.map((i) => [i.id, i]));
  assert.deepEqual(L.NIGHTS, inp.nights.options);
  assert.deepEqual(L.GUESTS, inp.guests.options);
  assert.deepEqual(L.STEP_FREE, inp.step_free.options);
  assert.deepEqual(L.PICKS, inp.room_pick.options);
  for (const k of Object.keys(D)) assert.equal(D[k], inp[k].default, k);
  assert.equal(L.MIN_DATE, inp.check_in.min);
  assert.equal(L.MAX_DATE, inp.check_in.max);
});

test('rooms: every field matches the spec', () => {
  assert.equal(L.ROOMS.length, spec.rooms.length);
  spec.rooms.forEach((s, i) => {
    const r = L.ROOMS[i];
    assert.equal(r.name, s.name);
    assert.equal(r.code, s.code);
    assert.equal(r.beds, s.beds);
    assert.equal(r.sleeps, s.sleeps);
    assert.equal(r.access, s.access);
    assert.equal(r.stepFree, s.step_free);
    assert.equal(L.money(r.rate), s.rate_per_night);
    assert.equal(r.policy, s.policy);
    assert.deepEqual(r.soldOut, s.sold_out_nights);
  });
  assert.equal(L.PICKS.slice(1).join(), L.ROOMS.map((r) => r.name).join());
});

test('messages: templates equal the spec text', () => {
  const m = Object.fromEntries(spec.messages.map((x) => [x.id, x.text]));
  assert.equal(L.T.handoff, m.handoff_notice);
  assert.equal(L.T.engine, m.engine_confirmation);
  assert.equal(L.T.enquiry, m.enquiry_confirmation);
  assert.equal(L.T.staff, m.staff_enquiry);
  assert.equal(L.T.arrival, m.pre_arrival);
  assert.equal(L.T.min, spec.sample_run.alternates.saturday_one_night.message);
  const p = spec.message_placeholders.next_line;
  assert.ok(p.includes("'" + L.T.next + "'"));
  assert.ok(p.includes("'" + L.T.none + "'"));
});

// ── every test vector ───────────────────────────────────────────────────

for (const [i, v] of spec.test_vectors.entries()) {
  test('test vector ' + (i + 1) + ': ' + v.state, () => {
    const r = L.run(v.inputs);
    assert.equal(r.state, v.state);
    if (v.state == 'invalid') {
      assert.equal(r.rooms, undefined);
      assert.equal(r.error, 'Check the dates and numbers');
      return;
    }
    if (v.checkout) assert.equal(L.day(r.checkout), v.checkout);
    if (v.room_status) assert.deepEqual(statusMap(r), v.room_status);
    if (v.total) assert.equal(r.picked.total, v.total);
    if (v.handoff_url) assert.equal(r.url, v.handoff_url);
    if ('next_available' in v) {
      if (v.next_available === null) assert.equal(r.next, null);
      else {
        assert.equal(L.day(r.next.date), v.next_available.check_in);
        assert.equal(r.next.room, v.next_available.room);
      }
    }
    if (v.minimum_nights_needed) assert.equal(r.minNights, v.minimum_nights_needed);
    if (v.rooms_handed_off == 'none') assert.equal(r.url, undefined);
    if (v.picked_room_reason) assert.equal(r.reason, v.picked_room_reason);
    if (v.rooms_still_available) assert.deepEqual(r.available, v.rooms_still_available);
  });
}

// ── the sample run, and that the static example shows it ────────────────

test('sample run: handoff for the Queen Room, $393', () => {
  const s = spec.sample_run;
  const r = L.run(s.inputs);
  assert.equal(r.state, s.results.state);
  assert.equal(L.day(r.checkIn), s.check_in_display);
  assert.equal(L.day(r.checkout), s.results.checkout);
  assert.deepEqual(statusMap(r), s.results.room_status);
  assert.equal(r.picked.total, s.results.total);
  assert.equal(r.picked.breakdown, s.results.total_breakdown);
  assert.equal(r.url, s.results.handoff_url);
  assert.equal(r.notice, 'You are going to the booking engine to finish. We have passed on: Queen Room, Fri 5 Mar 2027 to Sun 7 Mar 2027, 2 guests. Total $393, including the $15 fee. Nothing has been booked yet.');
  assert.equal(r.engine, 'Hi Jordan, your stay at Example Hotel is confirmed. Queen Room, Fri 5 Mar 2027 to Sun 7 Mar 2027, total $393. Free cancellation until 3 days before check-in. Pay at the hotel.');
  assert.equal(r.arrival, 'Hi Jordan, check-in at Example Hotel is from 2 pm on Fri 5 Mar 2027. Your room: Lift to the room. Shower over bath, so not step-free. Reply with your arrival time and anything we should know about access.');
  assert.equal(L.day(r.arrivalDate), 'Tue 2 Mar 2027');
});

test('sample run alternates', () => {
  const a = spec.sample_run.alternates;
  const sat = at({ check_in: '2027-03-06', nights: 1 });
  assert.equal(sat.state, a.saturday_one_night.state);
  assert.equal(sat.message, a.saturday_one_night.message);
  const full = at({ check_in: '2027-03-13', nights: 2 });
  assert.equal(full.state, 'enquiry');
  assert.equal(full.nextText, a.all_sold_out.next_available);
  const sf = at({ check_in: '2027-03-13', step_free: 'Needed' });
  assert.equal(sf.nextText, a.step_free_sold_out.next_available);
  const big = at({ guests: 4 });
  assert.equal(big.state, 'enquiry');
  assert.equal(big.next, null);
  assert.equal(big.nextLine, 'We found no date in the next 14 days that fits.');
});

test('static example shows every value and message of the sample run', () => {
  const r = L.run(spec.sample_run.inputs);
  const full = at({ check_in: '2027-03-13', room_pick: 'None yet' });
  const sf = at({ check_in: '2027-03-13', step_free: 'Needed', room_pick: 'None yet' });
  const big = at({ guests: 4, room_pick: 'None yet' });
  const must = [
    'Example Hotel', 'Jordan', 'Fri 5 Mar 2027', 'Sun 7 Mar 2027', '$393', '$353', '$453', r.picked.breakdown,
    r.notice, r.engine, r.arrival, 'Tue 2 Mar 2027', L.T.min, full.confirmation, full.staffTask,
    sf.nextLine, big.nextLine, 'Check the dates and numbers', 'Sat 6 Mar 2027', 'Thu 11 Mar 2027',
    '2 pm', '10 am', '$15',
  ];
  for (const x of must) assert.ok(staticText.includes(x), 'static example is missing: ' + x);
  assert.ok(staticHtml.includes(r.url.replace(/&/g, '&amp;')), 'static example is missing the handoff link');
  for (const room of L.ROOMS) for (const k of ['name', 'beds', 'access', 'policy']) assert.ok(staticText.includes(room[k]), room[k]);
  assert.ok(!/[–—]/.test(staticHtml), 'no en or em dashes');
  assert.ok(!/<a\s/i.test(staticHtml), 'the handoff link is plain text, not a link');
  for (const w of spec.terminology.avoid) assert.ok(!staticText.toLowerCase().includes(w.toLowerCase()), 'avoid: ' + w);
});

// ── rules ───────────────────────────────────────────────────────────────

test('R2: the checkout date is not a night slept', () => {
  assert.deepEqual(L.stayNights('2027-03-11', 2), ['2027-03-11', '2027-03-12']);
  assert.deepEqual(L.stayNights('2027-03-30', 3), ['2027-03-30', '2027-03-31', '2027-04-01']);
  assert.equal(L.roomStatus(L.ROOMS[0], '2027-03-11', 1, 2, 'Not needed'), 'available');
  assert.equal(L.roomStatus(L.ROOMS[0], '2027-03-11', 2, 2, 'Not needed'), 'sold_out');
  // Arriving the day after the last sold-out night is fine.
  assert.equal(L.roomStatus(L.ROOMS[2], '2027-03-16', 7, 3, 'Needed'), 'available');
  assert.equal(L.roomStatus(L.ROOMS[2], '2027-03-04', 7, 3, 'Needed'), 'available'); // 4 to 10 Mar, out on the 11th
  assert.equal(L.roomStatus(L.ROOMS[2], '2027-03-05', 7, 3, 'Needed'), 'sold_out');
  assert.equal(L.day(at({ check_in: '2027-04-30', nights: 7 }).checkout), 'Fri 7 May 2027');
});

test('R3: Saturday minimum stay is checked before room status', () => {
  const r = at({ check_in: '2027-03-13', nights: 1, guests: 4 });
  assert.equal(r.state, 'min_stay');
  assert.ok(r.rooms.every((x) => x.status === null));
  assert.equal(at({ check_in: '2027-03-06', nights: 2 }).state, 'handoff');
  assert.equal(at({ check_in: '2027-03-07', nights: 1 }).state, 'handoff'); // Sunday
  assert.equal(at({ check_in: '2027-03-05', nights: 1 }).state, 'handoff'); // Friday
  assert.equal(L.breaksMinStay('2027-04-24', 1), true);
});

test('R4: status order, first match wins', () => {
  const k = L.ROOMS[2];
  assert.equal(L.roomStatus(k, '2027-03-12', 1, 4, 'Needed'), 'too_small'); // too small beats sold out
  assert.equal(L.roomStatus(L.ROOMS[0], '2027-03-12', 1, 2, 'Needed'), 'not_step_free'); // beats sold out
  assert.equal(L.roomStatus(L.ROOMS[0], '2027-03-05', 1, 3, 'Needed'), 'too_small'); // beats not step-free
  assert.equal(L.roomStatus(k, '2027-03-05', 1, 3, 'Needed'), 'available');
  assert.equal(L.roomStatus(k, '2027-03-05', 1, 1, 'Not needed'), 'available');
});

test('R5: one total for the stay, fee included', () => {
  assert.equal(L.total(L.ROOMS[0], 2), 393);
  assert.equal(L.total(L.ROOMS[0], 1), 204);
  assert.equal(L.total(L.ROOMS[1], 7), 1198);
  assert.equal(L.total(L.ROOMS[2], 7), 1548);
  assert.equal(L.breakdown(L.ROOMS[1], 1), '1 night x $169 = $169, plus $15 compulsory fee');
  const r = at({});
  assert.deepEqual(r.rooms.map((x) => x.total), ['$393', '$353', '$453']);
});

test('R6: choose and pick_unavailable states', () => {
  const c = at({ room_pick: 'None yet' });
  assert.equal(c.state, 'choose');
  assert.equal(c.url, undefined);
  const p = at({ step_free: 'Needed', room_pick: 'Queen Room' });
  assert.equal(p.state, 'pick_unavailable');
  assert.equal(p.reason, 'not_step_free');
  assert.deepEqual(p.available, ['Accessible King Room']);
  const t = at({ guests: 3, room_pick: 'Twin Room' });
  assert.equal(t.reason, 'too_small');
  // Unknown pick reads as no pick yet.
  assert.equal(at({ room_pick: 'Penthouse' }).state, 'choose');
  // Enquiry beats a pick when nothing is free.
  assert.equal(at({ check_in: '2027-03-13', room_pick: 'Twin Room' }).state, 'enquiry');
});

test('R7: handoff link, built from the inputs', () => {
  assert.equal(L.handoffUrl('2027-04-01', '2027-04-08', 1, 'twin'),
    'https://book.example.invalid/example-hotel?checkin=2027-04-01&checkout=2027-04-08&adults=1&room=twin');
  const r = at({ check_in: '2027-04-29', nights: 3, guests: 1, room_pick: 'Twin Room' });
  assert.equal(r.url, 'https://book.example.invalid/example-hotel?checkin=2027-04-29&checkout=2027-05-02&adults=1&room=twin');
  assert.equal(r.notice, 'You are going to the booking engine to finish. We have passed on: Twin Room, Thu 29 Apr 2027 to Sun 2 May 2027, 1 guest. Total $522, including the $15 fee. Nothing has been booked yet.');
});

test('R8: next-available search skips Saturdays for one night and stops at 14 days', () => {
  // One night from Fri 12 Mar, step-free: King sold out to the 15th; Sat 13 skipped anyway.
  assert.deepEqual(L.nextAvailable('2027-03-12', 1, 2, 'Needed'), { date: '2027-03-16', room: 'Accessible King Room' });
  // Searching from a Friday for one night skips the Saturday and lands on Sunday.
  assert.deepEqual(L.nextAvailable('2027-03-05', 1, 2, 'Not needed'), { date: '2027-03-07', room: 'Queen Room' });
  assert.equal(L.nextAvailable('2027-03-05', 2, 4, 'Not needed'), null);
  // Search may run past the calendar's last day (R9 has no upper limit).
  assert.deepEqual(L.nextAvailable('2027-04-30', 2, 2, 'Not needed'), { date: '2027-05-01', room: 'Queen Room' });
});

test('R10: enquiry messages, with and without step-free', () => {
  const full = at({ check_in: '2027-03-13', room_pick: 'None yet' });
  assert.equal(full.confirmation, 'Thanks Jordan. We are full for Sat 13 Mar 2027 to Mon 15 Mar 2027 for 2 guests. The next date we have a room for you is Sun 14 Mar 2027, the Queen Room. A person at Example Hotel will reply by 5 pm on the next business day.');
  assert.equal(full.staffTask, 'Enquiry: Jordan, Sat 13 Mar 2027 to Mon 15 Mar 2027, 2 guests, step-free Not needed. Next available found: Sun 14 Mar 2027, Queen Room. Reply by 5 pm next business day.');
  const sf = at({ check_in: '2027-03-13', step_free: 'Needed' });
  assert.equal(sf.confirmation, 'Thanks Jordan. We are full for Sat 13 Mar 2027 to Mon 15 Mar 2027 for 2 guests (step-free needed). The next date we have a room for you is Tue 16 Mar 2027, the Accessible King Room. A person at Example Hotel will reply by 5 pm on the next business day.');
  const big = at({ guests: 4 });
  assert.equal(big.staffTask, 'Enquiry: Jordan, Fri 5 Mar 2027 to Sun 7 Mar 2027, 4 guests, step-free Not needed. Next available found: none. Reply by 5 pm next business day.');
  assert.ok(big.confirmation.includes('We found no date in the next 14 days that fits.'));
});

test('R11: invalid inputs give no results', () => {
  const bad = [
    { check_in: '' }, { check_in: undefined }, { check_in: '2027-02-30' }, { check_in: '2027-02-28' },
    { check_in: '2027-05-01' }, { check_in: '05/03/2027' }, { check_in: '2027-3-5' },
    { nights: '0' }, { nights: '8' }, { nights: '1.5' }, { nights: '' }, { nights: 'two' }, { nights: -1 },
    { guests: '0' }, { guests: '5' }, { guests: null }, { guests: '2e0' },
  ];
  for (const b of bad) {
    const r = at(b);
    assert.equal(r.state, 'invalid', JSON.stringify(b));
    assert.equal(r.rooms, undefined);
  }
  // Boundaries are fine.
  assert.equal(at({ check_in: '2027-03-01' }).state, 'handoff');
  assert.equal(at({ check_in: '2027-04-30', nights: '7' }).state, 'handoff');
  assert.equal(at({ check_in: '2027-03-08', nights: 5 }).state, 'pick_unavailable'); // Queen sold out on 12 Mar
  assert.equal(at({ nights: 7, guests: 1 }).state, 'handoff'); // 5 to 11 Mar, Queen free
  assert.equal(at({ nights: ' 3 ' }).state, 'handoff');
});

test('wiring: every control in hotels.js reads and writes a key run() uses', () => {
  // The step-free group was once wired to s.sf, which run() never reads.
  const src = read('./hotels.js');
  const keys = new Set([...src.matchAll(/(?<![.\w])(?:pick|set)\('(\w+)'/g)].map((m) => m[1]));
  for (const k of keys) assert.ok(k in D, k + ' is not an input key');
  for (const k of Object.keys(D)) assert.ok(keys.has(k), k + ' has no control');
  // Test vector 3 through those same keys: step-free needed on 13 Mar.
  const s = { ...D };
  s.step_free = 'Needed';
  s.check_in = '2027-03-13';
  const r = L.run(s);
  assert.equal(r.state, 'enquiry');
  assert.equal(r.stepFree, 'Needed');
  assert.equal(r.nextText, 'Tue 16 Mar 2027, Accessible King Room');
  assert.equal(statusMap(L.run({ ...D, step_free: 'Needed' }))['Queen Room'], 'not_step_free');
});

test('logic is pure: no DOM names in the source', () => {
  const src = read('./hotels.logic.js').replace(/^\s*\/\/.*$/gm, '');
  assert.ok(!/\b(document|window|navigator)\b/.test(src));
  assert.ok(!/https?:\/\//.test(src));
});
