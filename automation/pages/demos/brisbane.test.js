// node --test automation/pages/demos/brisbane.test.js
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import * as L from './brisbane.logic.js';

const spec = JSON.parse(readFileSync(fileURLToPath(new URL('../content/brisbane.workflow.json', import.meta.url)), 'utf8'));
const staticHtml = readFileSync(fileURLToPath(new URL('../content/brisbane.demo.html', import.meta.url)), 'utf8');
const unescape = (s) => s.replace(/&amp;/g, '&').replace(/&#39;/g, "'").replace(/&quot;/g, '"');
const textOf = (html) => unescape(html.replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();
const ALL = L.DAYS.flatMap((d) => L.EXTENTS.flatMap((extent) => L.LOADS.map((l) => ({ day: d.value, extent, load: l.value }))));
const specInputs = (v) => ({ day: v.inputs.day, extent: v.inputs.extent, load: v.inputs.load });
// Spec vectors this simple example covers: day marked disrupted, technician B working, severe weather.
const VECTORS = spec.test_vectors.filter((v) => v.inputs.day_status == 'Disrupted' && L.DAYS.some((d) => d.value == v.inputs.day)
  && v.inputs.technician_b == 'Working');

// ── spec agreement ──────────────────────────────────────────────────────

test('choices are a subset of the spec, with its defaults', () => {
  const byId = Object.fromEntries(spec.inputs.map((i) => [i.id, i]));
  assert.deepEqual(L.DAYS.map((d) => d.value), byId.day.options);
  for (const d of L.DAYS) assert.match(byId.day.display[d.value], new RegExp('^\\w{3} ' + d.label + ' 2027$'));
  assert.deepEqual(L.EXTENTS, byId.extent.options);
  assert.deepEqual(L.LOADS.map((l) => l.value), byId.load.options);
  for (const k of ['day', 'extent', 'load']) assert.equal(L.DEFAULTS[k], byId[k].default, k);
  assert.equal(L.REASON, byId.reason.default.toLowerCase());
});

test('jobs, booked hours and messages are word for word the spec', () => {
  assert.deepEqual(L.JOBS.map((j) => [j.id, j.tech, j.start, j.hours, j.type, j.name, j.service, j.suburb, j.consent]),
    spec.jobs_on_the_day.map((j) => [j.id, j.technician, j.start, j.hours, j.type, j.first_name, j.service, j.suburb, j.text_consent]));
  for (const load of ['Usual', 'Heavy']) {
    const t = spec.already_booked_hours_on_next_working_days[load];
    assert.deepEqual(L.BOOKED[load], [t.day_1, t.day_2, t.day_3], load);
  }
  for (const m of spec.messages) assert.equal(L.TEMPLATES[m.id], m.text, m.id);
  assert.deepEqual(Object.keys(L.HOLIDAYS), spec.example_public_holidays.map((h) => h.slice(0, 10)));
});

// ── the rules ───────────────────────────────────────────────────────────

test('R3: whole day affects every outdoor job, morning only the morning outdoor jobs, never indoor', () => {
  assert.deepEqual(L.affectedJobs('Whole day').map((j) => j.id), ['J1', 'J4', 'J6', 'J3', 'J7']);
  assert.deepEqual(L.affectedJobs('Morning only').map((j) => j.id), ['J1', 'J4', 'J6']);
});

test('R4: weekends and the example public holidays are skipped', () => {
  const lbl = (d) => L.nextWorkingDays(d).days.map(L.dayLabel);
  assert.deepEqual(lbl('2027-01-25'), ['Wed 27 Jan', 'Thu 28 Jan', 'Fri 29 Jan']);
  assert.deepEqual(lbl('2027-01-28'), ['Fri 29 Jan', 'Mon 1 Feb', 'Tue 2 Feb']);
  assert.deepEqual(lbl('2027-08-10'), ['Thu 12 Aug', 'Fri 13 Aug', 'Mon 16 Aug']);
  assert.deepEqual(L.nextWorkingDays('2027-01-25').holidays, ['2027-01-26']);
  assert.deepEqual(L.nextWorkingDays('2027-01-28').holidays, []);
});

test('R7: own technician first, then most spare hours, ties A, B, C', () => {
  assert.deepEqual(L.tryOrder('C', { A: 1, B: 3, C: 0 }), ['C', 'B', 'A']);
  assert.deepEqual(L.tryOrder('B', { A: 2, B: 0, C: 2 }), ['B', 'A', 'C']);
});

for (const v of VECTORS) {
  test(`spec test vector ${v.id}: placements, messages and office tasks`, () => {
    const jobs = L.place(v.inputs.day, v.inputs.extent, v.inputs.load);
    assert.deepEqual(jobs.map((j) => j.id), v.affected_in_order);
    for (const m of v.moved) {
      const j = jobs.find((x) => x.id == m.job);
      assert.equal(j.newDay, m.new_day, m.job);
      assert.equal(j.newTech, m.new_technician, m.job);
      assert.equal(j.window, m.window, m.job);
    }
    const reason = v.inputs.reason.toLowerCase();
    if (reason == L.REASON) assert.deepEqual(jobs.filter((j) => j.message).map((j) => j.message), v.messages.map((m) => m.text));
    const tasks = jobs.filter((j) => j.task).map((j) => (j.task == 'find' ? 'Phone ' + j.name + ' to find a new day' : 'Phone ' + j.name + ': offer ' + j.newDay + ', ' + j.window));
    assert.deepEqual(tasks, v.office_tasks.map((t) => t.task));
  });
}

// ── the result ──────────────────────────────────────────────────────────

test('sample run: five jobs move, Priya is texted, the office phones Kerry', () => {
  const r = L.result(L.DEFAULTS);
  assert.equal(r.day, spec.sample_run.disrupted_day_display);
  assert.equal(r.text, spec.test_vectors[0].messages[0].text);
  assert.equal(r.outcome, 'All five jobs have a new day');
  assert.equal(r.detail, 'Three other customers get a text like it. Indoor jobs stay as booked.');
  assert.equal(r.office, 'Phone Kerry, who gets no texts, about Wed 27 Jan, morning.');
  assert.match(r.moves, /^The five outdoor jobs .* Tue 26 Jan, Australia Day, is skipped\.$/);
});

test('the day changes which day is skipped', () => {
  assert.match(L.result({ ...L.DEFAULTS, day: '2027-01-28' }).moves, /The weekend is skipped\.$/);
  assert.match(L.result({ ...L.DEFAULTS, day: '2027-08-10' }).moves, /Wed 11 Aug, the Royal Queensland Show holiday in Brisbane, is skipped\.$/);
});

test('morning only: three jobs, afternoon jobs stay', () => {
  const r = L.result({ ...L.DEFAULTS, extent: 'Morning only' });
  assert.match(r.moves, /^The three morning outdoor jobs/);
  assert.equal(r.outcome, 'All three jobs have a new day');
  assert.equal(r.detail, 'One other customer gets a text like it. Afternoon and indoor jobs stay as booked.');
});

test('busy days: no day is promised that cannot be kept, the office phones (R10, R11)', () => {
  const r = L.result({ ...L.DEFAULTS, load: 'Heavy' });
  assert.equal(r.outcome, 'One of five jobs has a new day');
  assert.equal(r.office, 'Phone Kerry, Tomas, Dana and Hana to find a new day.');
  assert.match(r.detail, /you will phone/);
  const m = L.result({ day: '2027-01-28', extent: 'Morning only', load: 'Heavy' });
  assert.equal(m.outcome, 'One of three jobs has a new day');
  assert.equal(m.office, 'Phone Kerry and Tomas to find a new day.');
});

test('unknown input falls back to the defaults', () => {
  assert.deepEqual(L.result({}), L.result(L.DEFAULTS));
  assert.deepEqual(L.result({ day: '2027-02-30', extent: 'Evening', load: 'Light' }), L.result(L.DEFAULTS));
});

test('every combination gives short, complete sentences with no dashes', () => {
  const seen = new Set();
  for (const input of ALL) {
    const r = L.result(input);
    for (const k of ['day', 'moves', 'text', 'outcome', 'detail', 'office', 'say']) {
      assert.ok(r[k] && !/[{}]|undefined|null/.test(r[k]), `${k} for ${JSON.stringify(input)}`);
      assert.ok(!/[–—]/.test(r[k]));
    }
    assert.match(r.text, /^Hi Priya, /);
    assert.ok(r.detail.split(/\s+/).length <= 25);
    seen.add(r.moves + r.outcome + r.office);
  }
  assert.equal(seen.size, ALL.length, 'every combination gives its own result');
});

// ── the static example ──────────────────────────────────────────────────

test('the static example is the default result, word for word', () => {
  const r = L.result(L.DEFAULTS);
  const outs = [...staticHtml.matchAll(/data-dm-out="(\w+)">([^<]*)</g)];
  assert.deepEqual(outs.map((m) => m[1]).sort(), ['day', 'detail', 'moves', 'office', 'outcome', 'text']);
  for (const [, k, v] of outs) assert.equal(unescape(v), r[k], k);
});

test('the static buttons are the logic choices, defaults checked', () => {
  const groups = Object.fromEntries([...staticHtml.matchAll(/data-dm-key="(\w+)">([\s\S]*?)<\/div>/g)].map((m) => [m[1], m[2]]));
  const want = { day: L.DAYS.map((d) => [d.value, d.label]), extent: L.EXTENTS.map((e) => [e, e]), load: L.LOADS.map((l) => [l.value, l.label]) };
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
  assert.match(staticHtml, /^<div class="dm-root dm-s" id="dm-brisbane" data-demo="brisbane" data-pattern="simple">/);
  assert.equal((staticHtml.match(/class="dm-s-step"/g) || []).length, 3);
  assert.ok(textOf(staticHtml).includes('Example with made-up details. Nothing is sent or saved.'));
  assert.ok(!/data-dm-run|<form|<input|<select|\shidden|style=|[–—]/.test(staticHtml));
  for (const cl of staticHtml.matchAll(/class="([^"]+)"/g)) for (const c of cl[1].split(' ')) assert.match(c, /^dm/);
  for (const id of staticHtml.matchAll(/\sid="([^"]+)"/g)) assert.match(id[1], /^dm-brisbane/);
});
