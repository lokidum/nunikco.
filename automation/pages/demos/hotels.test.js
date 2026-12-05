// node --test automation/pages/demos/hotels.test.js
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import * as L from './hotels.logic.js';

const spec = JSON.parse(readFileSync(fileURLToPath(new URL('../content/hotels.workflow.json', import.meta.url)), 'utf8'));
const staticHtml = readFileSync(fileURLToPath(new URL('../content/hotels.demo.html', import.meta.url)), 'utf8');
const unescape = (s) => s.replace(/&amp;/g, '&').replace(/&#39;/g, "'").replace(/&quot;/g, '"');
const textOf = (html) => unescape(html.replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();
const room = (name) => L.ROOMS.find((r) => r.name == name);
const ALL = L.ARRIVALS.flatMap((a) => L.STEP_FREE.flatMap((access) => L.PICKS.map((p) => ({ arrive: a.value, access, room: p.value }))));

// ── spec agreement ──────────────────────────────────────────────────────

test('rooms, rates and sold-out nights are the spec rooms', () => {
  assert.equal(L.ROOMS.length, spec.rooms.length);
  for (const s of spec.rooms) {
    const r = room(s.name);
    assert.equal(r.beds, s.beds);
    assert.equal(r.sleeps, s.sleeps);
    assert.equal(r.stepFree, s.step_free);
    assert.equal('$' + r.rate, s.rate_per_night);
    assert.deepEqual(r.sold, s.sold_out_nights);
    assert.equal(/not step-free/.test(r.short), !s.step_free);
    assert.equal(/non-refundable/.test(r.short), /Non-refundable/.test(s.policy));
  }
});

test('choices are a subset of the spec, with its defaults', () => {
  const byId = Object.fromEntries(spec.inputs.map((i) => [i.id, i]));
  for (const a of L.ARRIVALS) assert.ok(a.value >= byId.check_in.min && a.value <= byId.check_in.max);
  assert.equal(L.DEFAULTS.arrive, byId.check_in.default);
  assert.equal(String(L.NIGHTS), byId.nights.default);
  assert.equal(String(L.GUESTS), byId.guests.default);
  assert.deepEqual(L.STEP_FREE, byId.step_free.options);
  assert.equal(L.DEFAULTS.access, byId.step_free.default);
  for (const p of L.PICKS) assert.ok(byId.room_pick.options.includes(p.value));
  assert.equal(L.DEFAULTS.room, byId.room_pick.default);
  assert.equal(L.NAME, spec.sample_run.guest_first_name);
});

test('the messages are word for word the spec', () => {
  assert.equal(L.HANDOFF, spec.messages.find((m) => m.id == 'handoff_notice').text);
  assert.equal(L.ENQUIRY, spec.messages.find((m) => m.id == 'enquiry_confirmation').text);
});

// ── the rules ───────────────────────────────────────────────────────────

test('R2: the checkout day is not a night slept', () => {
  assert.deepEqual(L.nightsOf('2027-03-11'), ['2027-03-11', '2027-03-12']);
  assert.equal(L.status(room('Queen Room'), '2027-03-11', false, 1), 'available');
  assert.equal(L.status(room('Queen Room'), '2027-03-11', false, 2), 'sold_out');
});

test('R4: too small, then not step-free, then sold out', () => {
  assert.equal(L.status(room('Queen Room'), '2027-03-13', true, 2, 4), 'too_small');
  assert.equal(L.status(room('Queen Room'), '2027-03-13', true), 'not_step_free');
  assert.equal(L.status(room('Queen Room'), '2027-03-13', false), 'sold_out');
  assert.equal(L.status(room('Accessible King Room'), '2027-03-05', true, 2, 3), 'available');
});

test('R5: one total with the $15 fee', () => {
  assert.equal(L.total(room('Queen Room')), spec.sample_run.results.total);
  assert.equal(L.total(room('Queen Room'), 1), '$204');
  assert.equal(L.total(room('Accessible King Room')), '$453');
  assert.equal(L.total(room('Twin Room')), '$353');
});

// Every spec test vector that the rules above cover (min stay and invalid input are not in this example).
for (const v of spec.test_vectors.filter((x) => x.room_status)) {
  test(`spec test vector ${v.inputs.check_in}, ${v.inputs.nights} nights, ${v.inputs.guests} guests, step-free ${v.inputs.step_free}`, () => {
    const i = v.inputs;
    const need = i.step_free == 'Needed';
    for (const [name, want] of Object.entries(v.room_status)) assert.equal(L.status(room(name), i.check_in, need, i.nights, i.guests), want, name);
    if ('next_available' in v) {
      const n = L.nextAvailable(i.check_in, need, i.nights, i.guests);
      if (v.next_available) assert.deepEqual([L.day(n.date), n.room.name], [v.next_available.check_in, v.next_available.room]);
      else assert.equal(n, null);
    }
    if (v.total) assert.equal(L.total(room(i.room_pick), i.nights), v.total);
  });
}

// ── the result ──────────────────────────────────────────────────────────

test('sample run: Jordan books the Queen Room direct, the front desk does nothing', () => {
  const r = L.result(L.DEFAULTS);
  assert.equal(r.stay, 'Fri 5 Mar to Sun 7 Mar');
  assert.equal(r.outcome, 'Queen Room booked direct, $393');
  assert.equal(r.office, 'Nothing.');
  assert.equal(r.msg, 'You are going to the booking engine to finish. We have passed on: Queen Room, Fri 5 Mar 2027 to Sun 7 Mar 2027, 2 guests. Total $393, including the $15 fee. Nothing has been booked yet.');
});

test('the picked room is handed off when it fits', () => {
  assert.equal(L.result({ ...L.DEFAULTS, room: 'Twin Room' }).outcome, 'Twin Room booked direct, $353');
  assert.equal(L.result({ ...L.DEFAULTS, access: 'Needed', room: 'Accessible King Room' }).outcome, 'Accessible King Room booked direct, $453');
  assert.equal(L.result({ ...L.DEFAULTS, arrive: '2027-03-11', room: 'Twin Room' }).outcome, 'Twin Room booked direct, $353');
});

test('a picked room that does not fit says why and the guest takes the one that does', () => {
  const a = L.result({ ...L.DEFAULTS, access: 'Needed' });
  assert.match(a.seen, /Queen Room says plainly it is not step-free/);
  assert.equal(a.outcome, 'Accessible King Room booked direct instead, $453');
  assert.match(a.msg, /passed on: Accessible King Room,/);
  const b = L.result({ ...L.DEFAULTS, arrive: '2027-03-11' });
  assert.match(b.seen, /Queen Room shows sold out on Fri 12 Mar 2027\. The Twin Room is free/);
  assert.equal(b.outcome, 'Twin Room booked direct instead, $353');
  assert.equal(b.office, 'Nothing.');
});

test('sold out: an enquiry with the next free date, and a reply for the front desk', () => {
  const a = L.result({ ...L.DEFAULTS, arrive: '2027-03-13' });
  assert.equal(a.msg, 'Thanks Jordan. We are full for Sat 13 Mar 2027 to Mon 15 Mar 2027 for 2 guests. The next date we have a room for you is Sun 14 Mar 2027, the Queen Room. A person at Example Hotel will reply by 5 pm on the next business day.');
  assert.equal(a.office, 'Reply to Jordan by 5 pm the next business day (an example target).');
  const b = L.result({ ...L.DEFAULTS, arrive: '2027-03-11', access: 'Needed' });
  assert.match(b.msg, /for 2 guests \(step-free needed\)\. The next date we have a room for you is Tue 16 Mar 2027, the Accessible King Room\./);
  assert.match(b.seen, /one step-free room/);
  assert.deepEqual(L.result({ ...L.DEFAULTS, arrive: '2027-03-13', room: 'Twin Room' }), a, 'the pick does not matter when every room is full');
});

test('unknown input falls back to the defaults', () => {
  assert.deepEqual(L.result({}), L.result(L.DEFAULTS));
  assert.deepEqual(L.result({ arrive: '2027-02-30', access: 'Maybe', room: 'Suite' }), L.result(L.DEFAULTS));
});

test('every combination gives short, complete sentences with no dashes', () => {
  const outcomes = new Set();
  for (const input of ALL) {
    const r = L.result(input);
    for (const k of ['stay', 'seen', 'lead', 'msg', 'outcome', 'detail', 'office', 'say']) {
      assert.ok(r[k] && !/[{}]|undefined|null|NaN/.test(r[k]), `${k} for ${JSON.stringify(input)}`);
      assert.ok(!/[–—]/.test(r[k]));
    }
    assert.ok(r.detail.split(/\s+/).length <= 25);
    assert.ok(r.seen.split(/\s+/).length <= 25);
    assert.ok(!/commission|parity/i.test(Object.values(r).join(' ')), 'R12');
    outcomes.add(r.outcome);
  }
  assert.ok(outcomes.size >= 6);
});

// ── the static example ──────────────────────────────────────────────────

test('the static example is the default result, word for word', () => {
  const r = L.result(L.DEFAULTS);
  const outs = [...staticHtml.matchAll(/data-dm-out="(\w+)">([^<]*)</g)];
  assert.deepEqual(outs.map((m) => m[1]).sort(), ['detail', 'lead', 'msg', 'office', 'outcome', 'seen', 'stay']);
  for (const [, k, v] of outs) assert.equal(unescape(v), r[k], k);
});

test('the static buttons are the logic choices, defaults checked', () => {
  const groups = Object.fromEntries([...staticHtml.matchAll(/data-dm-key="(\w+)">([\s\S]*?)<\/div>/g)].map((m) => [m[1], m[2]]));
  const want = { arrive: L.ARRIVALS.map((a) => [a.value, a.label]), access: L.STEP_FREE.map((a) => [a, a]), room: L.PICKS.map((p) => [p.value, p.label]) };
  assert.deepEqual(Object.keys(groups).sort(), Object.keys(want).sort());
  for (const [k, opts] of Object.entries(want)) {
    const btns = [...groups[k].matchAll(/aria-checked="(true|false)" tabindex="(0|-1)" data-dm-value="([^"]+)">([^<]+)</g)];
    assert.deepEqual(btns.map((b) => [b[3], b[4]]), opts, k);
    assert.deepEqual(btns.filter((b) => b[1] == 'true').map((b) => b[3]), [L.DEFAULTS[k]], k);
    for (const b of btns) assert.equal(b[2], b[1] == 'true' ? '0' : '-1');
  }
});

test('static example keeps to the simple pattern', () => {
  const words = textOf(staticHtml).split(' ').length;
  assert.ok(words >= 90 && words <= 160, words + ' words');
  assert.match(staticHtml, /^<div class="dm-root dm-s" id="dm-hotels" data-demo="hotels" data-pattern="simple">/);
  assert.equal((staticHtml.match(/class="dm-s-step"/g) || []).length, 3);
  assert.ok(textOf(staticHtml).includes('Example with made-up details. Nothing is sent or saved.'));
  assert.ok(!/data-dm-run|<form|<input|<select|<table|\shidden|style=|[–—]/.test(staticHtml));
  for (const cl of staticHtml.matchAll(/class="([^"]+)"/g)) for (const c of cl[1].split(' ')) assert.match(c, /^dm/);
  for (const id of staticHtml.matchAll(/\sid="([^"]+)"/g)) assert.match(id[1], /^dm-hotels/);
});
