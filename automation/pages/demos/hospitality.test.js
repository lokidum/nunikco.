// node --test automation/pages/demos/hospitality.test.js
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import * as L from './hospitality.logic.js';

const spec = JSON.parse(readFileSync(fileURLToPath(new URL('../content/hospitality.workflow.json', import.meta.url)), 'utf8'));
const staticHtml = readFileSync(fileURLToPath(new URL('../content/hospitality.demo.html', import.meta.url)), 'utf8');
const unescape = (s) => s.replace(/&amp;/g, '&').replace(/&#39;/g, "'").replace(/&quot;/g, '"');
const textOf = (html) => unescape(html.replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();
const ALL = L.KINDS.flatMap((k) => L.ARRIVALS.flatMap((a) => L.FIRSTS.map((f) => ({ kind: k.value, arrival: a.value, first: f.value }))));
const KEYS = ['path', 'pick', 'gets', 'text', 'outcome', 'detail', 'office'];

// ── spec agreement ──────────────────────────────────────────────────────

test('step counts are the spec cells, counted from their step lists (R4)', () => {
  for (const [cell, c] of Object.entries(spec.cells)) {
    assert.equal(L.STEPS[cell], c.steps.length, cell);
    assert.equal(L.STEPS[cell], c.step_count, cell);
  }
  assert.deepEqual(Object.keys(L.STEPS).sort(), Object.keys(spec.cells).sort());
});

test('the choices cover the spec rows and columns', () => {
  const rows = { Diner: 'diner', 'Overnight guest': 'overnight', 'Appointment client': 'appointment' };
  for (const label of spec.inputs.find((i) => i.id == 'customer').options) assert.ok(L.KINDS.some((k) => k.row == rows[label]), label);
  assert.deepEqual(L.ARRIVALS.map((a) => a.value), ['map', 'social', 'repeat']);
  assert.equal(L.KINDS.find((k) => k.value == L.DEFAULTS.kind).row, 'diner');
  assert.equal(L.DEFAULTS.arrival, 'map');
});

test('confirmations are word for word the spec messages', () => {
  const byId = Object.fromEntries(spec.messages.map((m) => [m.id, m.text]));
  assert.equal(L.MESSAGES.table, byId.table_confirmation);
  assert.equal(L.MESSAGES.room, byId.room_confirmation);
  assert.equal(L.MESSAGES.appointment, byId.appointment_confirmation);
});

// ── the rules ───────────────────────────────────────────────────────────

test('R5: extra steps against the shortest route in the same row', () => {
  assert.equal(L.extraSteps('diner', 'map'), 1);
  assert.equal(L.extraSteps('diner', 'social'), 2);
  assert.equal(L.extraSteps('diner', 'repeat'), 0);
  assert.equal(L.extraSteps('overnight', 'map'), 0);
  assert.equal(L.extraSteps('overnight', 'social'), 1);
  assert.equal(L.extraSteps('overnight', 'repeat'), 0);
  assert.equal(L.extraSteps('appointment', 'map'), 2);
  assert.equal(L.extraSteps('appointment', 'repeat'), 0);
});

for (const v of spec.test_vectors.filter((x) => x.expected.step_count)) {
  test(`spec test vector: ${v.name}`, () => {
    const kind = { Diner: 'table', 'Overnight guest': 'room' }[v.inputs.customer]
      || (/^Treatment/.test(v.inputs.appointment_type || '') ? 'massage' : 'hair');
    const arrival = { 'Map listing': 'map', 'Social profile': 'social', 'Repeat customer': 'repeat' }[v.inputs.arrival];
    const r = L.result({ kind, arrival, first: 'free' });
    assert.match(r.path, new RegExp('That is ' + v.expected.step_count + ' steps in this example, '));
    const m = v.expected.comparison.match(/^(\d+) more/);
    if (m) assert.match(r.path, new RegExp(', ' + m[1] + ' more than the shortest route for '));
    else assert.match(r.path, /, the shortest route for /);
  });
}

// ── the result ──────────────────────────────────────────────────────────

test('sample run: Mia books a table from the Google listing', () => {
  const r = L.result(L.DEFAULTS);
  assert.equal(r.path, 'Mia taps Reserve on your Google listing. That is 5 steps in this example, 1 more than the shortest route for a table.');
  assert.equal(r.text, 'Example Hospitality Group: table for 2 on Fri 17 Sep at 7:00 pm is confirmed under Mia. Reply to this message to change it.');
  assert.equal(r.outcome, 'Table for 2 booked at 7:00 pm');
});

test('first pick taken: nearest time, nearest dates, or the next day with a long enough gap', () => {
  const t = L.result({ kind: 'table', arrival: 'map', first: 'taken' });
  assert.match(t.pick, /nearest times either side and a waiting list/);
  assert.match(t.text, /at 7:30 pm is confirmed/);
  const room = L.result({ kind: 'room', arrival: 'social', first: 'taken' });
  assert.match(room.pick, /sold out/);
  assert.match(room.text, /from Sat 18 Sep to Mon 20 Sep/);
  for (const kind of ['hair', 'massage']) {
    const a = L.result({ kind, arrival: 'repeat', first: 'taken' });
    assert.match(a.pick, /next day that has one, not a shorter slot/);
    assert.match(a.text, /on Sat 18 Sep at 10:00 am/);
    assert.equal(a.outcome, 'Booked for Sat 18 Sep instead');
  }
});

test('the kind changes the message and the person', () => {
  assert.equal(L.result({ ...L.DEFAULTS, kind: 'room' }).gets, 'Theo gets this email:');
  assert.match(L.result({ ...L.DEFAULTS, kind: 'room' }).text, /^Subject: Booking confirmed, Fri 17 Sep to Sun 19 Sep\. Hi Theo, your Example Garden Room/);
  assert.match(L.result({ ...L.DEFAULTS, kind: 'hair' }).text, /Example cut and colour on Fri 17 Sep at 10:00 am, about 90 minutes, is confirmed for Ana/);
  assert.match(L.result({ ...L.DEFAULTS, kind: 'massage' }).text, /Example back and shoulder massage .* about 60 minutes/);
});

test('the way in changes the route, what your team sees and the set up', () => {
  const s = L.result({ kind: 'room', arrival: 'social', first: 'free' });
  assert.match(s.path, /opens your rooms page from your Instagram bio\. That is 7 steps/);
  assert.match(s.detail, /social profile/);
  assert.match(s.office, /rooms page that compares room types/);
  const r = L.result({ kind: 'hair', arrival: 'repeat', first: 'free' });
  assert.match(r.path, /Rebook in her last appointment text\. That is 3 steps in this example, the shortest route for an appointment\./);
  assert.match(r.detail, /record/);
});

test('confirmations carry only the facts of the booking (R9)', () => {
  for (const input of ALL) assert.ok(!/https?:|www\.|offer|discount|review|menu/i.test(L.result(input).text), JSON.stringify(input));
});

test('unknown input falls back to the defaults', () => {
  assert.deepEqual(L.result({}), L.result(L.DEFAULTS));
  assert.deepEqual(L.result({ kind: 'tour', arrival: 'radio', first: 'maybe' }), L.result(L.DEFAULTS));
});

test('every combination gives complete sentences with no dashes', () => {
  const seen = new Set();
  for (const input of ALL) {
    const r = L.result(input);
    for (const k of [...KEYS, 'say']) {
      assert.ok(r[k] && !/[{}]|undefined/.test(r[k]), `${k} for ${JSON.stringify(input)}`);
      assert.ok(!/[–—]/.test(r[k]));
    }
    for (const k of ['path', 'pick', 'detail', 'office']) assert.ok(r[k].split(/\s+/).length <= 28, k + ' ' + r[k]);
    seen.add(r.path + r.pick + r.text + r.office);
  }
  assert.equal(seen.size, ALL.length, 'every combination reads differently');
});

// ── the static example ──────────────────────────────────────────────────

test('the static example is the default result, word for word', () => {
  const r = L.result(L.DEFAULTS);
  const outs = [...staticHtml.matchAll(/data-dm-out="(\w+)">([^<]*)</g)];
  assert.deepEqual(outs.map((m) => m[1]).sort(), [...KEYS].sort());
  for (const [, k, v] of outs) assert.equal(unescape(v), r[k], k);
});

test('the static buttons are the logic choices, defaults checked', () => {
  const groups = Object.fromEntries([...staticHtml.matchAll(/data-dm-key="(\w+)">([\s\S]*?)<\/div>/g)].map((m) => [m[1], m[2]]));
  const want = { kind: L.KINDS, arrival: L.ARRIVALS, first: L.FIRSTS };
  assert.deepEqual(Object.keys(groups).sort(), Object.keys(want).sort());
  for (const [k, opts] of Object.entries(want)) {
    const btns = [...groups[k].matchAll(/aria-checked="(true|false)" tabindex="(0|-1)" data-dm-value="([^"]+)">([^<]+)</g)];
    assert.deepEqual(btns.map((b) => [b[3], b[4]]), opts.map((o) => [o.value, o.label]), k);
    assert.deepEqual(btns.filter((b) => b[1] == 'true').map((b) => b[3]), [L.DEFAULTS[k]], k);
    for (const b of btns) assert.equal(b[2], b[1] == 'true' ? '0' : '-1');
  }
});

test('static example keeps to the simple pattern', () => {
  const words = textOf(staticHtml).split(' ').length;
  assert.ok(words >= 90 && words <= 160, words + ' words');
  assert.match(staticHtml, /^<div class="dm-root dm-s" id="dm-hospitality" data-demo="hospitality" data-pattern="simple">/);
  assert.equal((staticHtml.match(/class="dm-s-step"/g) || []).length, 3);
  assert.ok(textOf(staticHtml).includes('Example with made-up details. Nothing is sent or saved.'));
  assert.ok(!/data-dm-run|<form|<input|<select|<table|\shidden|style=|[–—]/.test(staticHtml));
  for (const cl of staticHtml.matchAll(/class="([^"]+)"/g)) for (const c of cl[1].split(' ')) assert.match(c, /^dm/);
  for (const id of staticHtml.matchAll(/\sid="([^"]+)"/g)) assert.match(id[1], /^dm-hospitality/);
});
