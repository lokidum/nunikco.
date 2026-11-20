// node --test automation/pages/demos/massage-parlours.test.js
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import * as L from './massage-parlours.logic.js';

const spec = JSON.parse(readFileSync(fileURLToPath(new URL('../content/massage-parlours.workflow.json', import.meta.url)), 'utf8'));
const staticHtml = readFileSync(fileURLToPath(new URL('../content/massage-parlours.demo.html', import.meta.url)), 'utf8');
const textOf = (html) => html.replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ');
const staticText = textOf(staticHtml);
const msg = (id) => spec.messages.find((m) => m.id === id).text;
// The vectors spell some filter names differently from the input ids.
const KEY = { goal: 'goal', duration: 'duration', stepfree: 'step_free', clothed: 'fully_clothed', lowsensory: 'low_sensory' };
const ids = (r) => r.rows.filter((x) => x.stays).map((x) => x.id);
const removed = (r) => r.rows.filter((x) => !x.stays).map((x) => ({ id: x.id, failed: x.failed }));

// ── the spec, word for word ───────────────────────────────────────────

test('inputs match the spec: labels, options, ids and defaults', () => {
  const [goal, duration, ...toggles] = spec.inputs;
  assert.deepEqual(L.GOALS, goal.options);
  assert.deepEqual(L.GOAL_IDS, goal.option_ids);
  assert.deepEqual(L.DURATIONS, duration.options);
  assert.deepEqual(L.DURATION_IDS, duration.option_ids);
  assert.equal(L.LABELS.goal, goal.label);
  assert.equal(L.LABELS.duration, duration.label);
  assert.equal(L.GOAL_IDS[L.GOALS.indexOf(goal.default)], L.DEFAULTS.goal);
  assert.equal(L.DURATION_IDS[L.DURATIONS.indexOf(duration.default)], L.DEFAULTS.duration);
  assert.deepEqual(L.TOGGLES, toggles.map((t) => [t.id, t.label]));
  for (const t of toggles) assert.equal(L.DEFAULTS[t.id], t.default);
});

test('R1: the example menu matches the spec, in menu order', () => {
  assert.deepEqual(L.MENU.map((t) => t.id), spec.menu_order);
  for (const t of L.MENU) {
    const s = spec.treatments.find((x) => x.id === t.id);
    assert.equal(t.name, s.name);
    assert.deepEqual(t.lengths, s.lengths_min);
    assert.deepEqual(t.tags, s.tags);
    assert.equal(t.summary, s.summary);
    for (const k of ['step_free', 'fully_clothed', 'low_sensory']) assert.equal(t[k], s[k], t.id + ' ' + k);
  }
});

test('messages and reason lines equal the spec', () => {
  for (const id of Object.keys(L.MSG)) assert.equal(L.MSG[id], msg(id), id);
  for (const g of ['relax', 'firm', 'area']) {
    assert.equal(L.STAYS[g], spec.reason_stays.goal[g]);
    assert.equal(L.REMOVED[g], spec.reason_removed.goal[g]);
  }
  for (const k of ['duration', 'step_free', 'fully_clothed', 'low_sensory']) {
    assert.equal(L.STAYS[k], spec.reason_stays[k]);
    assert.equal(L.REMOVED[k], spec.reason_removed[k]);
  }
  assert.equal(L.STAYS.none, spec.reason_stays.none);
  assert.deepEqual(L.LOOSEN, spec.loosen_labels);
});

// ── every test vector ───────────────────────────────────────────────────

for (const v of spec.test_vectors) {
  test('vector ' + v.id, () => {
    const r = L.match(v.inputs);
    assert.deepEqual(ids(r), v.stay);
    assert.deepEqual(removed(r), v.removed.map((x) => ({ id: x.id, failed: KEY[x.first_failed_filter] })));
    assert.equal(r.rows.length, 7, 'R7: every treatment accounted for');
    assert.equal(r.summary, v.stay.length + ' of 7 example treatments stay.');
    if (v.loosen_suggestions) {
      assert.deepEqual(r.suggestions.map((x) => ({ drop: x.key, n: x.n })),
        v.loosen_suggestions.map((x) => ({ drop: KEY[x.drop], n: x.would_stay })));
    }
  });
}

// ── the sample run, and the static example agrees with it ──────────────

test('sample run: firm pressure, 45 minutes', () => {
  const sr = spec.sample_run;
  const r = L.match(L.DEFAULTS);
  assert.equal(r.summary, sr.summary);
  for (const st of sr.stays) {
    const row = r.rows.find((x) => x.id === st.id);
    assert.equal(row.name, st.name);
    assert.equal(row.lengthsLine, st.lengths_line);
    assert.deepEqual(row.reasons, st.reasons);
  }
  for (const rm of sr.removed) assert.equal(r.rows.find((x) => x.id === rm.id).reason, rm.reason);
  assert.equal(r.rows.find((x) => x.id === 'neck').handoff, sr.handoff_if_neck_pressed);
  assert.equal(r.state, 'narrowed');
});

test('sample run alternates: fully clothed, and Unwind with 20 minutes', () => {
  const c = L.match({ ...L.DEFAULTS, fully_clothed: true });
  assert.deepEqual(ids(c), spec.sample_run.alternates.tick_fully_clothed.stays);
  assert.equal(c.rows.find((x) => x.id === 'deep').reason, spec.sample_run.alternates.tick_fully_clothed.deep_removed_reason);
  const z = L.match({ ...L.DEFAULTS, goal: 'relax', duration: '20' });
  assert.equal(z.n, 0);
  assert.equal(z.state, 'no_match');
  assert.equal(z.message, msg('no_match'));
  assert.deepEqual(z.suggestions.map((x) => x.text), ['Change the length: 3 would stay.', 'Change the pressure or focus choice: 1 would stay.']);
});

test('static example shows every line of the sample run and its failure path', () => {
  const sr = spec.sample_run;
  const r = L.match(L.DEFAULTS);
  const must = [
    sr.business, sr.suburb, sr.summary, sr.handoff_if_neck_pressed, msg('health_notice'), msg('no_match'), msg('no_single_fix'),
    'Firm pressure', '45 minutes', 'Change the length: 3 would stay.', 'Change the pressure or focus choice: 1 would stay.',
    'Not done fully clothed.', L.STAYS.none, spec.treatment_menu_note,
  ];
  for (const row of r.rows) {
    must.push(row.name, row.summary);
    if (row.stays) must.push(row.lengthsLine, ...row.reasons);
    else must.push(row.reason);
  }
  for (const m of must) assert.ok(staticText.includes(m), 'static is missing: ' + m);
});

test('static fragment follows the contract', () => {
  assert.ok(!/<(form|script|template|noscript)\b/i.test(staticHtml));
  assert.ok(!/\shidden\b|style=|\son[a-z]+=|href="#/i.test(staticHtml));
  assert.ok(!/[–—]/.test(staticHtml));
  for (const c of staticHtml.matchAll(/class="([^"]+)"/g)) for (const k of c[1].split(/\s+/)) assert.ok(k.startsWith('dm-'), k);
  for (const i of staticHtml.matchAll(/id="([^"]+)"/g)) assert.ok(i[1].startsWith('dm-massage-parlours'), i[1]);
  assert.ok(staticText.split(' ').length > 180);
});

// ── rules one by one ───────────────────────────────────────────────────

test('R2, R8: no filters set keeps all seven with the single line', () => {
  const r = L.match({ goal: 'any', duration: 'any' });
  assert.equal(r.n, 7);
  assert.equal(r.state, 'browsing');
  for (const row of r.rows) {
    assert.deepEqual(row.reasons, ['No filters set, so every treatment stays.']);
    assert.deepEqual(row.gates, ['off', 'off', 'off', 'off', 'off']);
  }
});

test('R8: one reason per active filter, in filter order', () => {
  const r = L.match({ goal: 'area', duration: '30', step_free: true, fully_clothed: true, low_sensory: true });
  assert.deepEqual(ids(r), ['neck', 'foot']);
  assert.deepEqual(r.rows.find((x) => x.id === 'foot').reasons,
    ['Works on one area.', 'Offered at 30 minutes.', 'Step-free room.', 'Done fully clothed.', 'Low-sensory room available.']);
  assert.deepEqual(r.rows.find((x) => x.id === 'neck').gates, ['pass', 'pass', 'pass', 'pass', 'pass']);
});

test('R9: only the first failed filter is shown, with lengths for duration', () => {
  const r = L.match({ goal: 'relax', duration: '20', step_free: true, fully_clothed: true, low_sensory: true });
  const stone = r.rows.find((x) => x.id === 'stone');
  assert.equal(stone.reason, 'Not offered at 20 minutes (offered at 60, 90 minutes).');
  assert.deepEqual(stone.gates, ['pass', 'fail', 'skip', 'skip', 'skip']);
  assert.deepEqual(L.match({ goal: 'relax', fully_clothed: true }).rows[1].gates, ['pass', 'off', 'off', 'fail', 'off']);
  assert.equal(r.rows.find((x) => x.id === 'seated').reason, 'Not listed as light to medium pressure.');
  const a = L.match({ goal: 'area' });
  assert.equal(a.rows.find((x) => x.id === 'deep').reason, 'Not listed as one-area work.');
  assert.equal(L.match({ low_sensory: true }).rows[0].reason, 'No low-sensory room for this one.');
  assert.equal(L.match({ step_free: true }).rows.find((x) => x.id === 'remedial').reason, 'Room has a step.');
});

test('R4: exact lengths only, no rounding', () => {
  assert.deepEqual(ids(L.match({ duration: '90' })), ['relax', 'deep', 'remedial', 'stone']);
  assert.deepEqual(ids(L.match({ duration: '20' })), ['seated']);
  assert.deepEqual(ids(L.match({ duration: '60' })), ['relax', 'deep', 'remedial', 'stone']);
});

test('R10: lengths line, ascending when no length is chosen', () => {
  const r = L.match({ goal: 'relax' });
  assert.equal(r.rows.find((x) => x.id === 'relax').lengthsLine, 'Lengths: 30, 60, 90 minutes');
  assert.equal(L.match({ duration: '60' }).rows.find((x) => x.id === 'deep').lengthsLine, 'Length: 60 minutes');
});

test('R11: summary wording is the same for every count', () => {
  assert.equal(L.match({ duration: '20' }).summary, '1 of 7 example treatments stay.');
  assert.equal(L.match({ goal: 'relax', duration: '20' }).summary, '0 of 7 example treatments stay.');
});

test('R12: ties keep filter order; counts above zero only', () => {
  const r = L.match({ goal: 'firm', duration: '60', step_free: true, fully_clothed: true, low_sensory: true });
  assert.deepEqual(r.suggestions.map((x) => x.text), ['Change the length: 1 would stay.', 'Change fully clothed: 1 would stay.']);
  // every reachable empty list has at least one single fix with this example menu
  for (const g of L.GOAL_IDS) for (const d of L.DURATION_IDS) for (let m = 0; m < 8; m++) {
    const z = L.match({ goal: g, duration: d, step_free: !!(m & 1), fully_clothed: !!(m & 2), low_sensory: !!(m & 4) });
    if (z.n === 0) assert.ok(z.suggestions.length > 0 && z.message === L.MSG.no_match);
    else assert.equal(z.suggestions, undefined);
  }
});

test('R13: hand-off with and without a chosen length', () => {
  const r = L.match({ goal: 'relax' });
  assert.equal(r.rows.find((x) => x.id === 'stone').handoff,
    'Hand-off (simulated): the booking page opens with Hot stone massage chosen. You pick a length there: 60, 90 minutes. Nothing was sent or saved.');
  assert.equal(r.rows.find((x) => x.id === 'relax').removed, undefined);
  assert.equal(r.rows.find((x) => x.id === 'seated').handoff, undefined, 'removed rows have no Book this');
});

// ── edges: empty, invalid, extreme ─────────────────────────────────────

test('R6: empty, missing and invalid inputs fall back to any or off', () => {
  for (const bad of [undefined, null, {}, { goal: '', duration: '' }, { goal: 'FIRM', duration: 45 }, { goal: 'xyz', duration: '75' },
    { step_free: 'true', fully_clothed: 1, low_sensory: 'yes' }, { duration: '-30' }, { duration: '45.0' }, { goal: '__proto__' }]) {
    const r = L.match(bad);
    assert.equal(r.n, 7, JSON.stringify(bad));
    assert.deepEqual(r.active, []);
  }
});

test('extreme: every filter on at once', () => {
  const r = L.match({ goal: 'area', duration: '45', step_free: true, fully_clothed: true, low_sensory: true });
  assert.deepEqual(ids(r), ['neck', 'foot']);
  assert.equal(r.rows.find((x) => x.id === 'neck').handoff,
    'Hand-off (simulated): the booking page opens with Neck and shoulder focus, 45 minutes, already chosen. Nothing was sent or saved.');
});

test('no output contains an em or en dash or an internal id', () => {
  const runs = spec.test_vectors.map((v) => L.match(v.inputs));
  const all = JSON.stringify([L.MSG, L.STAYS, L.REMOVED, runs.map((r) => r.rows.map((x) => [x.reason, x.reasons, x.handoff, x.lengthsLine]))]);
  assert.ok(!/[–—]/.test(all));
  assert.ok(!/step_free|fully_clothed|low_sensory|no_match/.test(JSON.stringify(runs.map((r) => r.rows.map((x) => [x.reason, x.reasons])))));
});
