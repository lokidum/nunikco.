// node --test automation/pages/demos/automotive.test.js
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import * as L from './automotive.logic.js';

const spec = JSON.parse(readFileSync(fileURLToPath(new URL('../content/automotive.workflow.json', import.meta.url)), 'utf8'));
const staticHtml = readFileSync(fileURLToPath(new URL('../content/automotive.demo.html', import.meta.url)), 'utf8');
const unescape = (s) => s.replace(/&amp;/g, '&').replace(/&#39;/g, "'").replace(/&quot;/g, '"');
const textOf = (html) => unescape(html.replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();
const ALL = L.JOB_CHOICES.flatMap((j) => L.WHERE_CHOICES.map((w) => ({ job: j.value, where: w.value })));
const laneName = (k) => (k ? L.LANE_NAMES[k] : null);

// ── routing (R2 to R4, R7, R9) ──────────────────────────────────────────

for (const v of spec.test_vectors) {
  test(`spec test vector: ${v.name}`, () => {
    const r = L.route(v.inputs.job, v.inputs.location);
    assert.equal(laneName(r.lane), v.expected.lane);
    assert.equal(r.page, v.expected.niche_page);
    assert.equal(r.override, v.expected.override);
    assert.equal(r.message, v.expected.message_id);
  });
}

test('R4: stuck on the road moves only the vehicle jobs to dispatch', () => {
  for (const job of Object.keys(L.JOBS)) {
    const safe = L.route(job, L.SAFE);
    const stuck = L.route(job, L.STUCK);
    if (safe.lane == 'booked' || safe.lane == 'photo') {
      assert.equal(stuck.lane, 'dispatch', job);
      assert.equal(stuck.override, true, job);
      assert.equal(stuck.page, L.TOWING, job);
    } else {
      assert.deepEqual(stuck, safe, job);
    }
  }
});

// ── spec agreement ──────────────────────────────────────────────────────

test('choices are a subset of the spec, with its defaults', () => {
  const byId = Object.fromEntries(spec.inputs.map((i) => [i.id, i]));
  assert.deepEqual(Object.keys(L.JOBS), byId.job.options);
  for (const c of L.JOB_CHOICES) assert.ok(byId.job.options.includes(c.value), c.value);
  assert.deepEqual(L.WHERE_CHOICES.map((c) => c.value), byId.location.options);
  assert.equal(L.DEFAULTS.job, byId.job.default);
  assert.equal(L.DEFAULTS.where, byId.location.default);
  for (const [job, j] of Object.entries(L.JOBS)) {
    assert.equal(j.page, spec.job_map[job].niche_page, job);
    assert.equal(j.label, spec.job_map[job].job_label, job);
  }
  assert.equal(L.NAME, spec.sample_run.customer_first_name);
  assert.equal(L.BUSINESS, spec.sample_run.business);
});

test('the texts are the spec messages word for word, less the "(Example)" tag', () => {
  for (const [id, text] of Object.entries(L.MESSAGES)) {
    assert.equal(text + ' (Example)', spec.messages.find((m) => m.id == id).text, id);
  }
});

// ── the result ──────────────────────────────────────────────────────────

test('sample run: a dent goes to the photo quote form and the office sends a quote', () => {
  const r = L.result(L.DEFAULTS);
  assert.match(r.how, /photo quote form/);
  assert.equal(r.text, 'Hi Jordan, thanks for your dent or paint repair enquiry. To give you a written quote we need 4 photos: the whole car from the front left, the whole car from the rear right, the damaged panel straight on, and a close-up of the worst spot. Reply here with them.');
  assert.equal(r.office, 'Send a written quote by the next business day (an example target).');
});

test('a service is booked in and the office does nothing', () => {
  const r = L.result({ ...L.DEFAULTS, job: 'Service, repair or warning light' });
  assert.match(r.how, /booking form/);
  assert.match(r.text, /thanks for booking a service or repair/);
  assert.equal(r.office, 'Nothing.');
});

test('a breakdown goes to dispatch wherever the customer is', () => {
  const a = L.result({ job: 'Broken down, flat battery or crashed', where: L.SAFE });
  const b = L.result({ job: 'Broken down, flat battery or crashed', where: L.STUCK });
  assert.deepEqual(a, b);
  assert.match(a.how, /urgent dispatch form/);
  assert.match(a.office, /^Phone Jordan/);
});

test('stuck on the road: service and dent skip their form and go to dispatch (R4)', () => {
  const s = L.result({ job: 'Service, repair or warning light', where: L.STUCK });
  assert.match(s.how, /^Jordan is stuck, so your site skips the booking form and opens the urgent dispatch form\./);
  const d = L.result({ job: 'Dent, scratch or paint damage', where: L.STUCK });
  assert.match(d.how, /skips the photo quote form/);
  for (const r of [s, d]) {
    assert.match(r.text, /^Hi Jordan, we have your location\./);
    assert.match(r.office, /^Phone Jordan/);
  }
});

test('a removal is a quote, and the location changes nothing but one sentence', () => {
  const a = L.result({ job: 'Home or office move', where: L.SAFE });
  const b = L.result({ job: 'Home or office move', where: L.STUCK });
  assert.match(a.how, /moving quote form/);
  assert.match(a.text, /thanks for your move enquiry/);
  assert.match(b.how, /^A removal is not a car job, so where Jordan is changes nothing\./);
  assert.deepEqual({ ...b, how: '' }, { ...a, how: '' });
});

test('unknown input falls back to the defaults', () => {
  assert.deepEqual(L.result({}), L.result(L.DEFAULTS));
  assert.deepEqual(L.result({ job: '', where: 'Mars' }), L.result(L.DEFAULTS));
  assert.deepEqual(L.result({ job: 'Wash, polish or detailing' }), L.result(L.DEFAULTS), 'wash is not a button');
});

test('every combination gives short, complete sentences with no dashes', () => {
  const seen = new Set();
  for (const input of ALL) {
    const r = L.result(input);
    for (const k of ['how', 'text', 'outcome', 'detail', 'office', 'say']) {
      assert.ok(r[k] && !/[{}]/.test(r[k]), `${k} for ${JSON.stringify(input)}`);
      assert.ok(!/[–—]/.test(r[k]));
    }
    assert.match(r.office, /\.$/);
    assert.ok(r.detail.split(/\s+/).length <= 25);
    assert.ok(r.how.split(/\s+/).length <= 40);
    seen.add(r.how + r.outcome);
  }
  assert.equal(seen.size, 7, 'only the two breakdown choices share a result');
});

// ── the static example ──────────────────────────────────────────────────

test('the static example is the default result, word for word', () => {
  const r = L.result(L.DEFAULTS);
  const outs = [...staticHtml.matchAll(/data-dm-out="(\w+)">([^<]*)</g)];
  assert.deepEqual(outs.map((m) => m[1]).sort(), ['detail', 'how', 'office', 'outcome', 'text']);
  for (const [, k, v] of outs) assert.equal(unescape(v), r[k], k);
});

test('the static buttons are the logic choices, defaults checked', () => {
  const groups = Object.fromEntries([...staticHtml.matchAll(/data-dm-key="(\w+)">([\s\S]*?)<\/div>/g)].map((m) => [m[1], m[2]]));
  const want = { job: L.JOB_CHOICES.map((c) => [c.value, c.label]), where: L.WHERE_CHOICES.map((c) => [c.value, c.label]) };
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
  assert.match(staticHtml, /^<div class="dm-root dm-s" id="dm-automotive" data-demo="automotive" data-pattern="simple">/);
  assert.equal((staticHtml.match(/class="dm-s-step"/g) || []).length, 3);
  assert.ok(textOf(staticHtml).includes('Example with made-up details. Nothing is sent or saved.'));
  assert.ok(!/data-dm-run|<form|<input|<select|\shidden|style=|[–—]/.test(staticHtml));
  for (const cl of staticHtml.matchAll(/class="([^"]+)"/g)) for (const c of cl[1].split(' ')) assert.match(c, /^dm/);
  for (const id of staticHtml.matchAll(/\sid="([^"]+)"/g)) assert.match(id[1], /^dm-automotive/);
});
