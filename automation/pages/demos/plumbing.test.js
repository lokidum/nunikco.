// node --test automation/pages/demos/plumbing.test.js
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import * as L from './plumbing.logic.js';

const spec = JSON.parse(readFileSync(fileURLToPath(new URL('../content/plumbing.workflow.json', import.meta.url)), 'utf8'));
const staticHtml = readFileSync(fileURLToPath(new URL('../content/plumbing.demo.html', import.meta.url)), 'utf8');
const unescape = (s) => s.replace(/&amp;/g, '&').replace(/&#39;/g, "'").replace(/&quot;/g, '"');
const textOf = (html) => unescape(html.replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();
const ALL = L.JOBS.flatMap((j) => L.TIMES.flatMap((t) => L.CREWS.map((c) => ({ job: j.value, time: t.value, crew: c.value }))));
const at = (o) => L.result({ ...L.DEFAULTS, ...o });
const [BURST, DRAIN, HOT, PLANNED] = L.JOBS.map((j) => j.value);
const [IN, AFTER] = L.TIMES.map((t) => t.value);
const [FREE, BUSY, OUT] = L.CREWS.map((c) => c.value);

// ── spec agreement ──────────────────────────────────────────────────────

test('choices are the spec options word for word, with its defaults', () => {
  const byId = Object.fromEntries(spec.inputs.map((i) => [i.id, i]));
  assert.deepEqual(L.JOBS.map((x) => x.value), byId.job.options);
  assert.deepEqual(L.TIMES.map((x) => x.value), byId.time.options);
  assert.deepEqual(L.CREWS.map((x) => x.value), byId.crew.options);
  for (const k of ['job', 'time', 'crew']) assert.equal(L.DEFAULTS[k], byId[k].default, k);
  assert.equal(L.SUBURB, byId.suburb.default);
});

test('spec test vectors for Exampleton: banner, slots and block order (R2, R6 to R10)', () => {
  const vs = spec.test_vectors.filter((v) => v.input.suburb == 'Exampleton');
  assert.ok(vs.length >= 3);
  for (const v of vs) {
    const j = L.JOBS.findIndex((x) => x.value == v.input.job);
    const after = v.input.time == AFTER;
    const c = L.CREWS.findIndex((x) => x.value == v.input.crew);
    assert.equal(L.banner(j, after, c), v.expected.banner, v.id);
    assert.deepEqual(L.slots(j, after, c), v.expected.slots, v.id);
    assert.deepEqual(L.ORDERS[j], v.expected.order, v.id);
  }
});

test('R2 orders and R10 lists are the spec text', () => {
  const r2 = spec.rules[1];
  for (const o of L.ORDERS) assert.ok(r2.includes(o.join(', ')), o.join(', '));
  const r10 = spec.rules[9];
  for (const list of [L.PL, L.FREE, L.BUSY, L.TOM]) assert.ok(r10.includes('[' + list.join(', ') + ']'));
});

test('every banner line is spec wording (R6, R7, R8)', () => {
  const rules = spec.rules.slice(5, 8).join(' ').replace('{eta}', String(L.ETA));
  for (let j = 0; j < 3; j++) for (const after of [false, true]) for (let c = 0; c < 3; c++) {
    assert.ok(rules.includes("'" + L.banner(j, after, c) + "'"), `${j} ${after} ${c}`);
  }
  assert.equal(L.banner(3, false, 0), null);
});

// ── the result ──────────────────────────────────────────────────────────

test('sample run: burst pipe in hours, crew free, call button first and the phone rings', () => {
  const r = L.result(L.DEFAULTS);
  assert.equal(r.banner, 'At the top it says: "' + spec.sample_run.result.banner + '"');
  assert.equal(r.first, 'the call button');
  assert.equal(r.then, ', then the suburb check, booking times, a short form and your licence number.');
  assert.equal(r.outcome, 'Your phone rings');
  assert.equal(r.office, 'Answer and send the crew.');
});

test('the job decides what comes first', () => {
  assert.equal(at({ job: BURST }).first, 'the call button');
  assert.equal(at({ job: DRAIN }).first, 'the suburb check');
  assert.equal(at({ job: HOT }).first, 'booking times');
  assert.equal(at({ job: PLANNED }).first, 'a brief form');
  assert.match(at({ job: PLANNED }).then, /site visit times/);
  assert.match(at({ job: PLANNED }).banner, /^No crew status at the top/);
});

test('booked jobs take the first open time for the crew status', () => {
  assert.equal(at({ job: DRAIN }).outcome, 'Booked for Today 11:30 am to 12:30 pm');
  assert.equal(at({ job: DRAIN, crew: BUSY }).outcome, 'Booked for Today 3:30 to 4:30 pm');
  assert.equal(at({ job: HOT, crew: OUT }).outcome, 'Booked for Wed 8:00 to 9:00 am');
  assert.equal(at({ job: HOT, time: AFTER, crew: FREE }).outcome, 'Booked for Wed 8:00 to 9:00 am');
  assert.match(at({ job: HOT }).detail, /Hot water\.$/);
  assert.equal(at({ job: DRAIN }).office, 'Nothing.');
});

test('burst pipe after hours: on-call rings when free, callback when busy or booked out', () => {
  const free = at({ time: AFTER });
  assert.equal(free.outcome, 'Your on-call phone rings');
  assert.match(free.then, /Same-night times are given on the phone\.$/);
  assert.doesNotMatch(free.then, /booking times/);
  for (const crew of [BUSY, OUT]) {
    const r = at({ time: AFTER, crew });
    assert.equal(r.outcome, 'A callback request');
    assert.equal(r.office, 'Call them back within 20 minutes.');
  }
});

test('burst pipe in hours with no crew free: they join the urgent list', () => {
  assert.match(at({ crew: BUSY }).detail, /3:30 pm/);
  assert.match(at({ crew: OUT }).detail, /No crew is free today/);
  assert.equal(at({ crew: OUT }).office, 'Answer and add them to the urgent list.');
});

test('planned work is a brief, whatever the time or crew', () => {
  const r = at({ job: PLANNED });
  for (const input of ALL.filter((x) => x.job == PLANNED)) assert.deepEqual(L.result(input), r);
  assert.equal(r.outcome, 'A brief in your inbox');
  assert.match(r.detail, /1 business day/);
});

test('unknown input falls back to the defaults', () => {
  assert.deepEqual(L.result({}), L.result(L.DEFAULTS));
  assert.deepEqual(L.result({ job: 'Gas leak', time: 'Noon', crew: 'Asleep' }), L.result(L.DEFAULTS));
});

test('every combination gives short, complete sentences with no dashes or ids', () => {
  assert.equal(ALL.length, 24);
  for (const input of ALL) {
    const r = L.result(input);
    for (const k of ['banner', 'first', 'then', 'outcome', 'detail', 'office', 'say']) {
      assert.ok(r[k] && !/[{}]/.test(r[k]), `${k} for ${JSON.stringify(input)}`);
      assert.ok(!/[–—]/.test(r[k]));
      assert.ok(!/\b(banner|slots|licence\b(?! number)|area)\b/.test(r[k].replace(/^At the top/, '')), `${k}: ${r[k]}`);
    }
    assert.ok(r.detail.split(/\s+/).length <= 25);
    assert.ok(r.office.endsWith('.'));
  }
});

// ── the static example ──────────────────────────────────────────────────

test('the static example is the default result, word for word', () => {
  const r = L.result(L.DEFAULTS);
  const outs = [...staticHtml.matchAll(/data-dm-out="(\w+)">([^<]*)</g)];
  assert.deepEqual(outs.map((m) => m[1]).sort(), ['banner', 'detail', 'first', 'office', 'outcome', 'then']);
  for (const [, k, v] of outs) assert.equal(unescape(v), r[k], k);
});

test('the static buttons are the logic choices, defaults checked', () => {
  const groups = Object.fromEntries([...staticHtml.matchAll(/data-dm-key="(\w+)">([\s\S]*?)<\/div>/g)].map((m) => [m[1], m[2]]));
  const want = { job: L.JOBS, time: L.TIMES, crew: L.CREWS };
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
  assert.match(staticHtml, /^<div class="dm-root dm-s" id="dm-plumbing" data-demo="plumbing" data-pattern="simple">/);
  assert.equal((staticHtml.match(/class="dm-s-step"/g) || []).length, 3);
  assert.ok(textOf(staticHtml).includes('Example with made-up details. Nothing is sent or saved.'));
  assert.ok(!/data-dm-run|<form|<input|<select|\shidden|style=|[–—]/.test(staticHtml));
  for (const cl of staticHtml.matchAll(/class="([^"]+)"/g)) for (const c of cl[1].split(' ')) assert.match(c, /^dm/);
  for (const id of staticHtml.matchAll(/\sid="([^"]+)"/g)) assert.match(id[1], /^dm-plumbing/);
});
