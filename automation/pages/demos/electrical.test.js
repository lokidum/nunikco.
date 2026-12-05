// node --test automation/pages/demos/electrical.test.js
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import * as L from './electrical.logic.js';

const spec = JSON.parse(readFileSync(fileURLToPath(new URL('../content/electrical.workflow.json', import.meta.url)), 'utf8'));
const staticHtml = readFileSync(fileURLToPath(new URL('../content/electrical.demo.html', import.meta.url)), 'utf8');
const unescape = (s) => s.replace(/&amp;/g, '&').replace(/&#39;/g, "'").replace(/&quot;/g, '"');
const textOf = (html) => unescape(html.replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();
const REQ = Object.keys(L.REQUESTS);
const ALL = REQ.flatMap((request) => L.ARRIVES.map((arrives) => ({ request, arrives })));
const msg = (id) => spec.messages.find((m) => m.id == id).text;

// ── hours (R2, R3) ──────────────────────────────────────────────────────

test('R2: service hours and their boundaries', () => {
  assert.equal(L.inHours('Fri', '4:59 pm'), true);
  assert.equal(L.inHours('Fri', '5:00 pm'), false);
  assert.equal(L.inHours('Mon', '7:00 am'), true);
  assert.equal(L.inHours('Mon', '6:30 am'), false);
  assert.equal(L.inHours('Sat', '8:00 am'), true);
  assert.equal(L.inHours('Sat', '7:59 am'), false);
  assert.equal(L.inHours('Sat', '11:59 am'), true);
  assert.equal(L.inHours('Sat', '12:00 pm'), false);
  assert.equal(L.inHours('Sun', '10:00 am'), false);
  assert.equal(L.minutes('12:00 pm'), 720);
  assert.equal(L.minutes('11:30 pm'), 1410);
  assert.equal(L.minutes('6:30 am'), 390);
});

test('R3: the next opening', () => {
  assert.equal(L.nextOpening('Wed', '6:30 am'), 'Wed 7:00 am');
  assert.equal(L.nextOpening('Thu', '7:30 pm'), 'Fri 7:00 am');
  assert.equal(L.nextOpening('Fri', '5:00 pm'), 'Sat 8:00 am');
  assert.equal(L.nextOpening('Sat', '7:59 am'), 'Sat 8:00 am');
  assert.equal(L.nextOpening('Sat', '12:00 pm'), 'Mon 7:00 am');
  assert.equal(L.nextOpening('Sun', '10:00 am'), 'Mon 7:00 am');
});

// ── routes (R4 to R8), against the spec's own vectors ───────────────────

for (const v of spec.test_vectors) {
  test(`spec test vector ${v.inputs.branch}, ${v.inputs.day} ${v.inputs.time}`, () => {
    const r = L.route(v.inputs);
    assert.equal(r.route, v.expected.route);
    if ('in_service_hours' in v.expected) assert.equal(L.inHours(v.inputs.day, v.inputs.time), v.expected.in_service_hours);
    if (v.expected.next_opening) assert.equal(r.next_opening, v.expected.next_opening);
    if (v.expected.contact_line) assert.equal(r.contact_line, v.expected.contact_line);
  });
}

test('spec sample run and its alternates', () => {
  const base = spec.sample_run.inputs;
  const r = L.route(base);
  assert.equal(r.route, spec.sample_run.results.route);
  assert.equal(r.next_opening, spec.sample_run.results.next_opening);
  assert.equal(r.contact_line, spec.sample_run.results.contact_line);
  for (const alt of Object.values(spec.sample_run.alternates)) {
    const { route, contact_line, texts, ...inputs } = alt;
    const a = L.route({ ...base, ...inputs });
    assert.equal(a.route, route);
    if (contact_line) assert.equal(a.contact_line, contact_line);
  }
});

// ── spec agreement ──────────────────────────────────────────────────────

test('the buttons stand for real spec answers', () => {
  const byId = Object.fromEntries(spec.inputs.map((i) => [i.id, i]));
  for (const answers of Object.values(L.REQUESTS)) {
    for (const [k, v] of Object.entries(answers)) if (k != 'work') assert.ok(byId[k].options.includes(v), k + ' ' + v);
  }
  for (const a of L.ARRIVES) {
    const [day, ...t] = a.split(' ');
    assert.ok(byId.day.options.includes(day));
    assert.ok(byId.time.options.includes(t.join(' ')));
  }
  assert.equal(L.REQUESTS[L.DEFAULTS.request].branch, spec.sample_run.inputs.branch);
  assert.equal(L.REQUESTS[L.DEFAULTS.request].a_extent, spec.sample_run.inputs.a_extent);
  assert.equal(L.DEFAULTS.arrives, spec.sample_run.inputs.day + ' ' + spec.sample_run.inputs.time);
});

test('messages are word for word the spec', () => {
  for (const [id, text] of Object.entries(L.MSG)) assert.equal(text, msg(id), id);
  assert.equal(L.BUSINESS, spec.example_business);
});

// ── the result ──────────────────────────────────────────────────────────

test('sample run: after-hours fault, office rings at the next opening', () => {
  const r = L.result(L.DEFAULTS);
  assert.equal(r.outcome, spec.sample_run.results.contact_line);
  assert.equal(r.text, L.fill(msg('callback_open'), { next_opening: 'Fri 7:00 am' }));
  assert.equal(r.office, 'Ring the customer at Fri 7:00 am.');
});

test('the same fault in hours rings the office now', () => {
  const r = L.result({ request: 'No power', arrives: 'Thu 10:00 am' });
  assert.equal(r.outcome, 'The office phone rings now');
  assert.equal(r.text, msg('call_now'));
  assert.equal(r.office, 'Answer the phone.');
});

test('on Sunday the fault waits for Monday', () => {
  const r = L.result({ request: 'No power', arrives: 'Sun 10:00 am' });
  assert.equal(r.outcome, 'Office rings at Mon 7:00 am');
  assert.match(r.text, /ring you at Mon 7:00 am/);
});

test('a street outage creates no job at any time', () => {
  for (const arrives of L.ARRIVES) {
    const r = L.result({ request: 'Whole street out', arrives });
    assert.equal(r.outcome, 'No job is created');
    assert.equal(r.text, msg('distributor_redirect'));
    assert.equal(r.office, 'Nothing.');
  }
});

test('EV charger: quote visit, with the photo and charger questions', () => {
  const r = L.result({ request: 'EV charger', arrives: 'Thu 10:00 am' });
  assert.equal(r.outcome, spec.sample_run.alternates.ev_charger.contact_line);
  assert.equal(r.text, [L.fill(msg('quote_visit_today'), { work: 'EV charger install' }), msg('photo_request'), msg('ev_questions')].join(' '));
  const s = L.result({ request: 'EV charger', arrives: 'Sun 10:00 am' });
  assert.equal(s.outcome, 'Office confirms a visit time at Mon 7:00 am');
  assert.match(s.text, /^Example Electrical: thanks for your EV charger install request\. We are closed now\./);
});

test('power points: quote visit, no photo questions', () => {
  const r = L.result({ request: 'New power points', arrives: 'Thu 7:30 pm' });
  assert.equal(r.outcome, 'Office confirms a visit time at Fri 7:00 am');
  assert.equal(r.text, L.fill(msg('quote_visit_after'), { work: 'extra lights or power points', next_opening: 'Fri 7:00 am' }));
  assert.equal(r.office, 'Pick a visit time and confirm it at Fri 7:00 am.');
});

test('unknown input falls back to the defaults', () => {
  assert.deepEqual(L.result({}), L.result(L.DEFAULTS));
  assert.deepEqual(L.result({ request: 'Solar', arrives: 'Mon 3:00 am' }), L.result(L.DEFAULTS));
});

test('every combination gives complete sentences with no dashes or placeholders', () => {
  const seen = new Set();
  for (const input of ALL) {
    const r = L.result(input);
    for (const k of ['happens', 'lead', 'text', 'outcome', 'detail', 'office', 'say']) {
      assert.ok(r[k] && !/[{}]/.test(r[k]), `${k} for ${JSON.stringify(input)}`);
      assert.ok(!/[–—]/.test(r[k]));
    }
    assert.ok(r.detail.split(/\s+/).length <= 25);
    seen.add(r.outcome);
  }
  assert.equal(seen.size, 7);
});

// ── the static example ──────────────────────────────────────────────────

test('the static example is the default result, word for word', () => {
  const r = L.result(L.DEFAULTS);
  const outs = [...staticHtml.matchAll(/data-dm-out="(\w+)">([^<]*)</g)];
  assert.deepEqual(outs.map((m) => m[1]).sort(), ['detail', 'happens', 'lead', 'office', 'outcome', 'text']);
  for (const [, k, v] of outs) assert.equal(unescape(v), r[k], k);
  assert.ok(staticHtml.includes('<p>' + L.HOURS.replace(/\u00a0/g, '&nbsp;') + '</p>'));
});

test('the static buttons are the logic choices, defaults checked', () => {
  const groups = Object.fromEntries([...staticHtml.matchAll(/data-dm-key="(\w+)">([\s\S]*?)<\/div>/g)].map((m) => [m[1], m[2]]));
  const want = { request: REQ, arrives: L.ARRIVES };
  assert.deepEqual(Object.keys(groups).sort(), Object.keys(want).sort());
  for (const [k, opts] of Object.entries(want)) {
    const btns = [...groups[k].matchAll(/aria-checked="(true|false)" tabindex="(0|-1)" data-dm-value="([^"]+)">([^<]+)</g)];
    assert.deepEqual(btns.map((b) => [b[3], b[4]]), opts.map((o) => [o, o]), k);
    assert.deepEqual(btns.filter((b) => b[1] == 'true').map((b) => b[3]), [L.DEFAULTS[k]], k);
    for (const b of btns) assert.equal(b[2], b[1] == 'true' ? '0' : '-1');
  }
});

test('static example keeps to the simple pattern', () => {
  const words = textOf(staticHtml).split(' ').length;
  assert.ok(words >= 90 && words <= 160, words + ' words');
  assert.match(staticHtml, /^<div class="dm-root dm-s" id="dm-electrical" data-demo="electrical" data-pattern="simple">/);
  assert.equal((staticHtml.match(/class="dm-s-step"/g) || []).length, 3);
  assert.ok(textOf(staticHtml).includes('Example with made-up details. Nothing is sent or saved.'));
  assert.ok(!/data-dm-run|<form|<input|<select|\shidden|style=|[–—]/.test(staticHtml));
  for (const cl of staticHtml.matchAll(/class="([^"]+)"/g)) for (const c of cl[1].split(' ')) assert.match(c, /^dm/);
  for (const id of staticHtml.matchAll(/\sid="([^"]+)"/g)) assert.match(id[1], /^dm-electrical/);
});
