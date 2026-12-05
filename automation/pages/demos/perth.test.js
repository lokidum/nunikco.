// node --test automation/pages/demos/perth.test.js
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import * as L from './perth.logic.js';

const spec = JSON.parse(readFileSync(fileURLToPath(new URL('../content/perth.workflow.json', import.meta.url)), 'utf8'));
const staticHtml = readFileSync(fileURLToPath(new URL('../content/perth.demo.html', import.meta.url)), 'utf8');
const unescape = (s) => s.replace(/&amp;/g, '&').replace(/&#39;/g, "'").replace(/&quot;/g, '"');
const textOf = (html) => unescape(html.replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();
const ALL = L.REQUESTS.flatMap((q) => L.ZONES.flatMap((zone) => L.TIMES.map((t) => ({ request: q.value, zone, time: t.value }))));
const perthAt = (ms) => L.stamp(L.wallClock(L.PERTH, ms));
const canberraAt = (ms) => L.stamp(L.wallClock(L.CANBERRA, ms));

// ── time zones and the desk (R7 to R10, R12) ────────────────────────────

test('R7 and R8: one instant read in both zones, gap 3 hours in summer and 2 in winter', () => {
  const ms = L.zonedToInstant('2027-02-18 20:15', L.CANBERRA);
  assert.equal(perthAt(ms), 'Thu 18 Feb, 5:15 pm');
  assert.equal(canberraAt(ms), 'Thu 18 Feb, 8:15 pm');
  assert.equal(L.gapHours(ms), 3);
  assert.equal(L.gapHours(L.zonedToInstant('2027-06-22 09:00', L.CANBERRA)), 2);
});

test('R12: 12 hour clock, midnight and noon', () => {
  assert.equal(L.clock12(0, 0), '12:00 am');
  assert.equal(L.clock12(12, 0), '12:00 pm');
  assert.equal(L.clock12(17, 5), '5:05 pm');
});

test('R9: desk open, early, late, the 4:30 pm boundary and the weekend', () => {
  const p = (s) => L.pickup(L.zonedToInstant(s, L.PERTH));
  assert.deepEqual([p('2027-02-19 16:29').atOnce, p('2027-02-19 16:29').why], [true, 'open']);
  assert.equal(perthAt(p('2027-02-19 16:30').ms), 'Mon 22 Feb, 8:00 am');
  assert.equal(p('2027-02-18 07:00').why, 'early');
  assert.equal(perthAt(p('2027-02-18 07:00').ms), 'Thu 18 Feb, 8:00 am');
  assert.equal(p('2027-02-20 11:00').why, 'weekend');
});

for (const v of spec.test_vectors.filter((x) => x.expected.pickup_perth)) {
  test(`spec test vector ${v.name}`, () => {
    const i = v.inputs;
    const ms = L.zonedToInstant(i.submitted_date + ' ' + i.submitted_time, i.requester_zone == 'Perth' ? L.PERTH : L.CANBERRA);
    const pk = L.pickup(ms);
    assert.equal(pk.atOnce, v.expected.picked_up_at_once);
    assert.equal(perthAt(pk.ms), v.expected.pickup_perth.replace(/ AWST$/, ''));
    assert.equal(canberraAt(pk.ms), v.expected.pickup_canberra.replace(/ AE[DS]T$/, ''));
    if (v.expected.gap_hours) assert.equal(L.gapHours(ms), v.expected.gap_hours);
  });
}

// ── spec agreement ──────────────────────────────────────────────────────

test('choices and messages come from the spec', () => {
  const byId = Object.fromEntries(spec.inputs.map((i) => [i.id, i]));
  assert.deepEqual(L.ZONES, byId.requester_zone.options);
  assert.equal(L.DEFAULTS.zone, byId.requester_zone.default);
  assert.equal(L.DEFAULTS.time, byId.submitted_date.default + ' ' + byId.submitted_time.default);
  for (const q of L.REQUESTS) for (const m of q.missing) assert.ok(Object.values(spec.missing_labels).includes(m));
  assert.equal(L.HELD_TO_BUYER, spec.messages.find((m) => m.id == 'held_to_buyer').text);
  assert.equal(L.CONFIRMATION_EMAIL, spec.messages.find((m) => m.id == 'confirmation_email').text);
  assert.equal(L.NAME, spec.sample_run.buyer_contact_first_name);
  assert.equal(L.ESTIMATOR, spec.sample_run.estimator_first_name);
});

// ── the result ──────────────────────────────────────────────────────────

test('sample run: complete, Canberra buyer after the Perth desk shuts', () => {
  const r = L.result(L.DEFAULTS);
  const res = spec.sample_run.results;
  assert.equal(r.sent, 'Thu 18 Feb, 8:15 pm in Canberra');
  assert.equal(r.other, 'which is 5:15 pm in Perth');
  assert.equal(r.outcome, 'Sam picks it up Fri 19 Feb, 8:00 am Perth time');
  assert.equal(r.msg, 'Hi Jordan, thanks for your request for a job made to a drawing or spec. It has everything we need to quote. ' + res.sentence + ' We will reply by email.');
  assert.equal(r.office, 'Price the job.');
});

test('R2 and R3: a missing size or drawing holds the request with the spec message', () => {
  const size = L.result({ ...L.DEFAULTS, request: 'No size given' });
  assert.equal(size.msg, 'Not sent yet. Example Perth Fabrication needs these before it can quote: the size or quantity. Everything you entered is kept. Add the missing items and send again.');
  assert.equal(size.outcome, 'Held until Jordan adds the size or quantity');
  assert.equal(size.office, 'Nothing until it is complete.');
  const drawing = L.result({ ...L.DEFAULTS, request: 'No drawing' });
  assert.match(drawing.msg, /quote: a drawing or specification\./);
  assert.equal(drawing.outcome, 'Held until Jordan adds the drawing or specification');
  assert.match(drawing.detail, /one reminder the next weekday/);
});

test('a Perth buyer during desk hours is picked up straight away', () => {
  const r = L.result({ ...L.DEFAULTS, zone: 'Perth', time: '2027-02-18 10:00' });
  assert.equal(r.outcome, 'Sam picks it up straight away');
  assert.equal(r.other, 'which is 1:00 pm in Canberra');
  assert.match(r.msg, /picks this up now: the desk is open\./);
});

test('a Canberra buyer at 10:00 am is before the Perth desk opens', () => {
  const r = L.result({ ...L.DEFAULTS, time: '2027-02-18 10:00' });
  assert.equal(r.other, 'which is 7:00 am in Perth');
  assert.equal(r.outcome, 'Sam picks it up Thu 18 Feb, 8:00 am Perth time');
  assert.match(r.detail, /before your desk opens/);
});

test('a weekend request waits for Monday', () => {
  for (const zone of L.ZONES) {
    const r = L.result({ ...L.DEFAULTS, zone, time: '2027-02-20 11:00' });
    assert.equal(r.outcome, 'Sam picks it up Mon 22 Feb, 8:00 am Perth time');
    assert.match(r.detail, /weekend/);
  }
});

test('unknown input falls back to the defaults', () => {
  assert.deepEqual(L.result({}), L.result(L.DEFAULTS));
  assert.deepEqual(L.result({ request: 'Half', zone: 'Sydney', time: 'soon' }), L.result(L.DEFAULTS));
});

test('every combination gives short, complete sentences with no dashes', () => {
  const seen = new Set();
  for (const input of ALL) {
    const r = L.result(input);
    for (const k of ['sent', 'other', 'check', 'msg', 'outcome', 'detail', 'office', 'say']) {
      assert.ok(r[k] && !/[{}]/.test(r[k]), `${k} for ${JSON.stringify(input)}`);
      assert.ok(!/[–—]/.test(r[k]));
    }
    assert.ok(r.detail.split(/\s+/).length <= 25, r.detail);
    assert.match(r.other, /^which is \d{1,2}:\d\d [ap]m in (Perth|Canberra)$/);
    seen.add(r.outcome);
  }
  assert.ok(seen.size >= 5, 'the choices change the outcome');
});

// ── the static example ──────────────────────────────────────────────────

test('the static example is the default result, word for word', () => {
  const r = L.result(L.DEFAULTS);
  const outs = [...staticHtml.matchAll(/data-dm-out="(\w+)">([^<]*)</g)];
  assert.deepEqual(outs.map((m) => m[1]).sort(), ['check', 'detail', 'msg', 'office', 'other', 'outcome', 'sent']);
  for (const [, k, v] of outs) assert.equal(unescape(v), r[k], k);
});

test('the static buttons are the logic choices, defaults checked', () => {
  const groups = Object.fromEntries([...staticHtml.matchAll(/data-dm-key="(\w+)">([\s\S]*?)<\/div>/g)].map((m) => [m[1], m[2]]));
  const want = { request: L.REQUESTS.map((q) => [q.value, q.label]), zone: L.ZONES.map((z) => [z, z]), time: L.TIMES.map((t) => [t.value, t.label]) };
  assert.deepEqual(Object.keys(groups).sort(), Object.keys(want).sort());
  for (const [k, opts] of Object.entries(want)) {
    const btns = [...groups[k].matchAll(/aria-checked="(true|false)" tabindex="(0|-1)" data-dm-value="([^"]+)">([^<]+)</g)];
    assert.deepEqual(btns.map((b) => [b[3], b[4]]), opts, k);
    assert.deepEqual(btns.filter((b) => b[1] == 'true').map((b) => b[3]), [L.DEFAULTS[k]], k);
    for (const b of btns) assert.equal(b[2], b[1] == 'true' ? '0' : '-1');
  }
});

test('the time buttons say the right weekday and time', () => {
  for (const t of L.TIMES) {
    const ms = L.zonedToInstant(t.value, L.CANBERRA);
    const s = canberraAt(ms);
    assert.equal(s.slice(0, 3) + ' ' + s.split(', ')[1], t.label);
  }
});

test('static example keeps to the simple pattern', () => {
  const words = textOf(staticHtml).split(' ').length;
  assert.ok(words >= 90 && words <= 160, words + ' words');
  assert.match(staticHtml, /^<div class="dm-root dm-s" id="dm-perth" data-demo="perth" data-pattern="simple">/);
  assert.equal((staticHtml.match(/class="dm-s-step"/g) || []).length, 3);
  assert.ok(textOf(staticHtml).includes('Example with made-up details. Nothing is sent or saved.'));
  assert.ok(!/data-dm-run|<form|<input|<select|\shidden|style=|[–—]/.test(staticHtml));
  for (const cl of staticHtml.matchAll(/class="([^"]+)"/g)) for (const c of cl[1].split(' ')) assert.match(c, /^dm/);
  for (const id of staticHtml.matchAll(/\sid="([^"]+)"/g)) assert.match(id[1], /^dm-perth/);
});
