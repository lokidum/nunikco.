// node --test automation/pages/demos/massage-parlours.test.js
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import * as L from './massage-parlours.logic.js';

const spec = JSON.parse(readFileSync(fileURLToPath(new URL('../content/massage-parlours.workflow.json', import.meta.url)), 'utf8'));
const staticHtml = readFileSync(fileURLToPath(new URL('../content/massage-parlours.demo.html', import.meta.url)), 'utf8');
const unescape = (s) => s.replace(/&amp;/g, '&').replace(/&#39;/g, "'").replace(/&quot;/g, '"');
const textOf = (html) => unescape(html.replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();
const ALL = L.GOALS.flatMap((g) => L.LENGTHS.flatMap((l) => L.NEEDS.map((n) => ({ goal: g.value, length: l.value, need: n.value }))));
const ids = (s) => L.fits(s).map((t) => t.id);
// Spec test vector inputs in this demo's shape (only those this demo can express).
const asSpec = (s) => ({ goal: s.goal, duration: s.length, step_free: s.need == 'step_free', fully_clothed: false, low_sensory: false });

// ── spec agreement ──────────────────────────────────────────────────────

test('the menu is the spec example menu, in menu order', () => {
  assert.deepEqual(L.MENU.map((t) => t.id), spec.menu_order);
  for (const t of L.MENU) {
    const s = spec.treatments.find((x) => x.id == t.id);
    assert.equal(t.name, s.name);
    assert.deepEqual(t.lengths, s.lengths_min);
    assert.deepEqual(t.tags, s.tags);
    for (const k of ['step_free', 'fully_clothed', 'low_sensory']) assert.equal(t[k], s[k], t.id + ' ' + k);
  }
});

test('choices are a subset of the spec options, with its defaults', () => {
  const byId = Object.fromEntries(spec.inputs.map((i) => [i.id, i]));
  for (const g of L.GOALS) assert.ok(byId.goal.option_ids.includes(g.value));
  for (const l of L.LENGTHS) assert.ok(byId.duration.option_ids.includes(l.value));
  assert.deepEqual(L.NEEDS.map((n) => n.value), ['none', 'step_free']);
  assert.equal(byId.step_free.default, false);
  assert.equal(byId.goal.options[byId.goal.option_ids.indexOf(L.DEFAULTS.goal)], byId.goal.default);
  assert.equal(L.DEFAULTS.length + ' minutes', byId.duration.default);
  assert.equal(L.DEFAULTS.need, 'none');
});

// ── the rules (R2 to R5, R12) ───────────────────────────────────────────

test('R3: the goal keeps only treatments with that tag', () => {
  assert.deepEqual(ids({ goal: 'relax', length: null, need: 'none' }), ['relax', 'stone', 'foot']);
  assert.deepEqual(ids({ goal: 'firm', length: null, need: 'none' }), ['seated', 'deep', 'neck', 'remedial']);
  assert.deepEqual(ids({ goal: 'area', length: null, need: 'none' }), ['seated', 'neck', 'remedial', 'foot']);
});

test('R4: the length must be offered exactly, no rounding', () => {
  assert.deepEqual(ids({ goal: null, length: '45', need: 'none' }), ['deep', 'neck', 'foot']);
  assert.deepEqual(ids({ goal: null, length: '75', need: 'none' }), []);
});

test('R5: an access need keeps only treatments that meet it', () => {
  assert.deepEqual(ids({ goal: null, length: null, need: 'step_free' }), ['seated', 'relax', 'deep', 'neck', 'foot']);
});

test('spec test vectors this demo can express give the same treatments', () => {
  assert.deepEqual(ids({ goal: 'relax', length: '20', need: 'none' }), [], 'relax_20_zero');
  assert.deepEqual(ids({ goal: 'area', length: '90', need: 'none' }), ['remedial'], 'one_area_90');
  let n = 0;
  for (const s of ALL) {
    const v = spec.test_vectors.find((x) => JSON.stringify(x.inputs) == JSON.stringify(asSpec(s)));
    if (!v) continue;
    n++;
    assert.deepEqual(ids(s), v.stay, v.id);
  }
  assert.ok(n >= 1);
});

test('sample run: firm pressure, 45 minutes keeps Deep tissue and Neck and shoulder', () => {
  assert.deepEqual(ids(L.DEFAULTS), spec.sample_run.stays.map((x) => x.id));
});

test('R12: with nothing left, the single change that brings back the most', () => {
  assert.deepEqual(L.bestChange({ goal: 'area', length: '60', need: 'step_free' }), { key: 'length', n: 3 });
  assert.deepEqual(L.bestChange({ goal: 'relax', length: '20', need: 'none' }), { key: 'length', n: 3 }, 'spec relax_20_zero: drop length, 3 stay');
  const zero = ALL.filter((s) => !ids(s).length);
  assert.deepEqual(zero, [{ goal: 'area', length: '60', need: 'step_free' }], 'the one awkward path');
});

// ── the result ──────────────────────────────────────────────────────────

test('default: two fit, the client books online, the front desk does nothing', () => {
  const r = L.result(L.DEFAULTS);
  assert.equal(r.kept, 'two: Deep tissue massage, and Neck and shoulder focus');
  assert.equal(r.why, 'Each one is listed as firm pressure and is offered at 45 minutes. The other five drop out, each with a one-line reason.');
  assert.equal(r.outcome, 'Booked online: Deep tissue massage, 45 minutes');
  assert.match(r.office, /^Nothing\./);
});

test('one fit: firm, 60 minutes, step-free leaves only Deep tissue massage', () => {
  const r = L.result({ goal: 'firm', length: '60', need: 'step_free' });
  assert.equal(r.kept, 'one: Deep tissue massage');
  assert.equal(r.why, 'It is listed as firm pressure, is offered at 60 minutes and has a step-free room. The other six drop out, each with a one-line reason.');
  assert.equal(r.outcome, 'Booked online: Deep tissue massage, 60 minutes');
  assert.match(r.detail, /^The client presses Book this/);
});

test('nothing fits: the page names the change to make, the desk only replies', () => {
  const r = L.result({ goal: 'area', length: '60', need: 'step_free' });
  assert.equal(r.kept, 'none of them');
  assert.equal(r.why, 'No example treatment fits all of these. Changing the length would bring back three.');
  assert.equal(r.outcome, 'No dead end: they change the length');
  assert.match(r.detail, /contact the studio/);
  assert.equal(r.office, 'Reply if they get in touch. Nothing else.');
});

test('unknown input falls back to the defaults', () => {
  assert.deepEqual(L.result({}), L.result(L.DEFAULTS));
  assert.deepEqual(L.result({ goal: 'xyz', length: '75', need: 'fully_clothed' }), L.result(L.DEFAULTS));
});

test('every combination gives a specific, complete result with no dashes or health claims', () => {
  for (const input of ALL) {
    const r = L.result(input);
    const n = ids(input).length;
    for (const k of ['kept', 'why', 'outcome', 'detail', 'office', 'say']) {
      assert.ok(r[k] && !/[{}]|undefined|null/.test(r[k]), `${k} for ${JSON.stringify(input)}`);
      assert.ok(!/[–—]/.test(r[k]));
      assert.ok(!/cure|heal|relieve|detox|guarantee|rebate|therapeutic/i.test(r[k]));
    }
    assert.ok(r.detail.split(/\s+/).length <= 25, r.detail);
    for (const t of L.fits(normalised(input))) assert.ok(r.kept.includes(t.name));
    if (n) assert.ok(r.outcome.includes(input.length + ' minutes'));
    else assert.match(r.outcome, /^No dead end/);
  }
});

function normalised(input) {
  return L.normalise(input);
}

// ── the static example ──────────────────────────────────────────────────

test('the static example is the default result, word for word', () => {
  const r = L.result(L.DEFAULTS);
  const outs = [...staticHtml.matchAll(/data-dm-out="(\w+)">([^<]*)</g)];
  assert.deepEqual(outs.map((m) => m[1]).sort(), ['detail', 'kept', 'office', 'outcome', 'why']);
  for (const [, k, v] of outs) assert.equal(unescape(v), r[k], k);
});

test('the static buttons are the logic choices, defaults checked', () => {
  const groups = Object.fromEntries([...staticHtml.matchAll(/data-dm-key="(\w+)">([\s\S]*?)<\/div>/g)].map((m) => [m[1], m[2]]));
  const want = { goal: L.GOALS, length: L.LENGTHS, need: L.NEEDS };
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
  assert.match(staticHtml, /^<div class="dm-root dm-s" id="dm-massage-parlours" data-demo="massage-parlours" data-pattern="simple">/);
  assert.equal((staticHtml.match(/class="dm-s-step"/g) || []).length, 3);
  assert.ok(textOf(staticHtml).includes('Example with made-up details. Nothing is sent or saved.'));
  assert.ok(textOf(staticHtml).includes('asks no health questions and stores nothing'), 'R14 health notice');
  assert.ok(!/data-dm-run|<form|<input|<select|\shidden|style=|[–—]/.test(staticHtml));
  for (const cl of staticHtml.matchAll(/class="([^"]+)"/g)) for (const c of cl[1].split(' ')) assert.match(c, /^dm/);
  for (const id of staticHtml.matchAll(/\sid="([^"]+)"/g)) assert.match(id[1], /^dm-massage-parlours/);
});
