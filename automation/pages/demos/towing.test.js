// node --test automation/pages/demos/towing.test.js
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import * as L from './towing.logic.js';

const spec = JSON.parse(readFileSync(fileURLToPath(new URL('../content/towing.workflow.json', import.meta.url)), 'utf8'));
const staticHtml = readFileSync(fileURLToPath(new URL('../content/towing.demo.html', import.meta.url)), 'utf8');
const unescape = (s) => s.replace(/&amp;/g, '&').replace(/&#39;/g, "'").replace(/&quot;/g, '"');
const textOf = (html) => unescape(html.replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();
const msg = (id) => spec.messages.find((m) => m.id == id).text;
const ALL = L.SUBURBS.flatMap((s) => L.SAFETY.map((f) => ({ suburb: s.value, safety: f.value })));
const OUTS = ['lead', 'msg', 'outcome', 'detail', 'office'];

// ── spec agreement ──────────────────────────────────────────────────────

test('choices are a subset of the spec, with its defaults', () => {
  const byId = Object.fromEntries(spec.inputs.map((i) => [i.id, i]));
  for (const s of L.SUBURBS) assert.ok(byId.suburb.options.includes(s.value), s.value);
  assert.deepEqual(L.SAFETY.map((x) => x.value), byId.safety.options);
  assert.equal(L.DEFAULTS.suburb, byId.suburb.default);
  assert.equal(L.DEFAULTS.safety, byId.safety.default);
  assert.equal(L.VEHICLE, spec.sample_run.inputs.vehicle);
  assert.equal(L.UNLISTED, byId.suburb.options.at(-1));
});

test('R4: coverage and rings match the spec', () => {
  for (const [name, c] of Object.entries(L.COVERAGE)) {
    const s = spec.coverage.suburbs.find((x) => x.name == name);
    assert.equal(c.inArea, s.in_area, name);
    assert.equal(c.ring, s.ring, name);
  }
  assert.deepEqual(L.RANGES, spec.coverage.eta_bands_example);
});

test('the messages are word for word the spec', () => {
  for (const [id, text] of Object.entries(L.MESSAGES)) assert.equal(text, msg(id), id);
});

// ── the rules ───────────────────────────────────────────────────────────

test('R2: danger wins over every suburb, then area, then dispatch', () => {
  for (const s of L.SUBURBS) assert.equal(L.ending(s.value, 'Not safe, or someone is hurt'), 'danger');
  assert.equal(L.ending('Testville', 'Safe, but on or beside a live road'), 'handover_area');
  assert.equal(L.ending(L.UNLISTED, 'Safe and off the road'), 'handover_unlisted');
  assert.equal(L.ending('Mockvale', 'Safe and off the road'), 'dispatch_summary');
});

// The vectors this example can reach: a suburb it offers, and the sample vehicle if one is given.
const reachable = (v) => L.SUBURBS.some((s) => s.value == v.inputs.suburb) && (!v.inputs.vehicle || v.inputs.vehicle == L.VEHICLE);
for (const v of spec.test_vectors.filter(reachable)) {
  test(`spec test vector: ${v.name}`, () => {
    assert.equal(L.ending(v.inputs.suburb, v.inputs.safety), v.expected.ending);
    const r = L.result(v.inputs);
    if (v.expected.message) assert.equal(r.msg, L.fill(msg(v.expected.message), { suburb: v.inputs.suburb }));
    if (v.expected.arrival_range) assert.match(r.msg, new RegExp('Estimated arrival ' + v.expected.arrival_range));
    if (v.expected.priority) assert.match(r.outcome, v.expected.priority == 'Normal' ? /normal priority/ : /high priority/);
    if (v.expected.office_tasks.length) assert.equal(r.office, v.expected.office_tasks[0] + '.');
  });
}

test('R6: not listed gives the office a call to confirm the location', () => {
  const r = L.result({ suburb: L.UNLISTED, safety: 'Safe and off the road' });
  assert.equal(r.msg, msg('handover_unlisted'));
  assert.equal(r.office, spec.sample_run.alternates.not_listed.office_task + '.');
});

test('R5: outside the area names the suburb and creates no job', () => {
  const r = L.result({ suburb: 'Testville', safety: 'Safe and off the road' });
  assert.match(r.msg, /Testville is outside the area Example Towing covers/);
  assert.match(r.msg, /a towing operator that serves Testville\./);
  assert.equal(r.office, 'Nothing.');
});

test('R3 and R15: danger shows only the 000 message, whatever the suburb', () => {
  for (const s of L.SUBURBS) {
    const r = L.result({ suburb: s.value, safety: 'Not safe, or someone is hurt' });
    assert.equal(r.msg, 'If you are in danger or someone is hurt, call 000 now.');
    assert.equal(r.office, 'Nothing.');
    assert.doesNotMatch(r.lead + r.detail, /Testville|Mockvale/);
  }
});

test('R9 and R10: the ring sets the range, a live road raises the priority', () => {
  const calm = L.result({ suburb: 'Mockvale', safety: 'Safe and off the road' });
  assert.match(calm.msg, /Ute or 4WD at Mockvale, going to: a workshop \(address to confirm\)\. Estimated arrival 40 to 70 minutes, confirmed when a driver is assigned/);
  assert.equal(calm.outcome, 'Job EX-1042, normal priority');
  assert.equal(calm.detail, 'The ute is off the road, so priority stays normal. Arrival is 40 to 70 minutes, an example range you set.');
  const road = L.result(L.DEFAULTS);
  assert.equal(road.outcome, 'Job EX-1042, high priority');
  assert.match(road.detail, /^Priority is raised because the ute is beside a live road\./);
  assert.equal(road.office, 'Assign a driver. The summary is already on your screen.');
});

test('unknown input falls back to the defaults', () => {
  assert.deepEqual(L.result({}), L.result(L.DEFAULTS));
  assert.deepEqual(L.result({ suburb: 'Faraway Heights', safety: 'Fine' }), L.result(L.DEFAULTS));
});

test('every combination gives short, complete sentences with no dashes or promises', () => {
  const seen = new Set();
  for (const input of ALL) {
    const r = L.result(input);
    seen.add(r.ending);
    for (const k of [...OUTS, 'say']) {
      assert.ok(r[k] && !/[{}]/.test(r[k]), `${k} for ${JSON.stringify(input)}`);
      assert.ok(!/[–—]/.test(r[k]));
      assert.ok(!/24\/7|24 hour|guarantee|promise|instant|rescue/i.test(r[k]), k);
    }
    assert.ok(r.detail.split(/\s+/).length <= 25);
  }
  assert.deepEqual([...seen].sort(), ['danger', 'dispatch_summary', 'handover_area', 'handover_unlisted']);
});

// ── the static example ──────────────────────────────────────────────────

test('the static example is the default result, word for word', () => {
  const r = L.result(L.DEFAULTS);
  const outs = [...staticHtml.matchAll(/data-dm-out="(\w+)">([^<]*)</g)];
  assert.deepEqual(outs.map((m) => m[1]).sort(), [...OUTS].sort());
  for (const [, k, v] of outs) assert.equal(unescape(v), r[k], k);
});

test('the static buttons are the logic choices, defaults checked', () => {
  const groups = Object.fromEntries([...staticHtml.matchAll(/data-dm-key="(\w+)">([\s\S]*?)<\/div>/g)].map((m) => [m[1], m[2]]));
  const want = { suburb: L.SUBURBS.map((s) => [s.value, s.label]), safety: L.SAFETY.map((s) => [s.value, s.label]) };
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
  assert.match(staticHtml, /^<div class="dm-root dm-s" id="dm-towing" data-demo="towing" data-pattern="simple">/);
  assert.equal((staticHtml.match(/class="dm-s-step"/g) || []).length, 3);
  assert.ok(textOf(staticHtml).includes('Example with made-up details. Nothing is sent or saved.'));
  assert.ok(!/data-dm-run|<form|<input|<select|\shidden|style=|[–—]/.test(staticHtml));
  for (const cl of staticHtml.matchAll(/class="([^"]+)"/g)) for (const c of cl[1].split(' ')) assert.match(c, /^dm/);
  for (const id of staticHtml.matchAll(/\sid="([^"]+)"/g)) assert.match(id[1], /^dm-towing/);
});
