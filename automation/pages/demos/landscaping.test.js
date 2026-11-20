// node --test automation/pages/demos/landscaping.test.js
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import * as L from './landscaping.logic.js';

const spec = JSON.parse(readFileSync(fileURLToPath(new URL('../content/landscaping.workflow.json', import.meta.url)), 'utf8'));
const staticHtml = readFileSync(fileURLToPath(new URL('../content/landscaping.demo.html', import.meta.url)), 'utf8');
const textOf = (html) => html.replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/&#39;|&apos;/g, "'").replace(/&quot;/g, '"').replace(/\s+/g, ' ');
const staticText = textOf(staticHtml);
const inSpec = (id) => spec.inputs.find((i) => i.id === id);
const sr = spec.sample_run;

// ── inputs match the spec word for word ─────────────────────────────────

test('inputs: options and defaults equal the spec', () => {
  const map = { project_type: L.TYPES, access: L.ACCESS, slope: L.SLOPES, timing: L.TIMINGS, budget: L.BUDGETS };
  for (const [id, list] of Object.entries(map)) {
    assert.deepEqual(list, inSpec(id).options, id);
    assert.equal(L.DEFAULTS[id], inSpec(id).default, id);
  }
  assert.equal(L.BUDGETS.at(-1), 'Not sure', 'Not sure shown last');
  assert.deepEqual(L.TYPE_PHRASE, spec.type_phrases);
});

test('R2: maxima add to 100', () => {
  assert.deepEqual(L.FACTORS.map((f) => f.max), [35, 25, 15, 15, 10]);
  assert.equal(L.FACTORS.reduce((a, f) => a + f.max, 0), 100);
});

// ── R3, R4: budget bands ───────────────────────────────────────────────

test('R3: band numbers', () => {
  assert.equal(L.bandOf('Not sure'), 0);
  assert.equal(L.bandOf('Under $2,000'), 1);
  assert.equal(L.bandOf('Over $40,000'), 5);
  assert.equal(L.bandOf('$1 million'), -1);
  assert.equal(L.bandOf(undefined), -1);
});

test('R4: budget points at, one under, two or more under, above, unknown', () => {
  assert.equal(L.budgetPoints('$5,000 to $15,000', 'Retaining wall'), 35);
  assert.equal(L.budgetPoints('Over $40,000', 'Retaining wall'), 35);
  assert.equal(L.budgetPoints('$2,000 to $5,000', 'Retaining wall'), 14);
  assert.equal(L.budgetPoints('Under $2,000', 'Retaining wall'), 0);
  assert.equal(L.budgetPoints('Under $2,000', 'Full garden redesign'), 0);
  assert.equal(L.budgetPoints('Under $2,000', 'Planting and garden beds'), 35);
  assert.equal(L.budgetPoints('Under $2,000', 'Paving or patio'), 14);
  assert.equal(L.budgetPoints('Not sure', 'Full garden redesign'), 10);
});

// ── every test vector, and the sample run ──────────────────────────────

for (const v of spec.test_vectors) {
  test('vector: ' + v.note, () => {
    const r = L.run(v.inputs);
    assert.equal(r.error, '');
    assert.deepEqual(r.points, v.points);
    assert.equal(r.score, v.score);
    assert.deepEqual(r.visitReasons, v.visit_reasons);
    assert.equal(r.outcomeName, v.outcome);
    assert.deepEqual(r.reasonLines, v.reason_lines);
    assert.equal(r.outcomeLine, v.outcome_line);
    assert.deepEqual(r.questions, v.questions);
  });
}

for (const [name, v] of Object.entries(sr.alternates)) {
  test('alternate: ' + name, () => {
    const r = L.run(v.inputs);
    assert.equal(r.score, v.score);
    assert.equal(r.outcomeName, v.outcome);
    assert.deepEqual(r.reasonLines, v.reason_lines);
    assert.deepEqual(r.questions, v.questions);
  });
}

test('sample run equals spec results', () => {
  const r = L.run(sr.inputs);
  assert.deepEqual(sr.inputs, L.DEFAULTS);
  assert.equal(r.score, sr.results.score);
  assert.deepEqual(r.points, sr.results.points);
  assert.deepEqual(r.reasonLines, sr.results.reason_lines);
  assert.deepEqual(r.visitReasons, sr.results.visit_reasons);
  assert.equal(r.outcomeLine, sr.results.outcome_line);
  assert.deepEqual(r.questions, sr.results.questions);
  assert.equal(r.state, 'visit_offered');
  assert.equal(sr.business, L.BUSINESS);
  assert.equal(sr.customer_first_name, L.FIRST_NAME);
  assert.equal(sr.suburb, L.SUBURB);
});

// ── R7 boundaries ───────────────────────────────────────────────────────

test('R7: cut-offs at 39, 40, 54, 55 and with no reasons', () => {
  assert.equal(L.outcomeOf(39, ['x']), 'not_yet');
  assert.equal(L.outcomeOf(39, []), 'not_yet');
  assert.equal(L.outcomeOf(40, []), 'photo');
  assert.equal(L.outcomeOf(40, ['x']), 'photo_first');
  assert.equal(L.outcomeOf(54, ['x']), 'photo_first');
  assert.equal(L.outcomeOf(55, ['x']), 'visit');
  assert.equal(L.outcomeOf(100, []), 'photo');
  assert.equal(L.outcomeOf(0, []), 'not_yet');
});

test('extremes: best and worst possible enquiries', () => {
  const best = L.run({ project_type: 'Paving or patio', access: 'Open, a vehicle reaches the work area', slope: 'Flat', timing: '1 to 3 months', budget: 'Over $40,000' });
  assert.equal(best.score, 100);
  assert.equal(best.outcome, 'photo');
  const worst = L.run({ project_type: 'Full garden redesign', access: 'Steps or a narrow gate, no machine', slope: 'Steep or terraced', timing: 'No date, just exploring', budget: 'Under $2,000' });
  assert.equal(worst.score, 17);
  assert.equal(worst.outcome, 'not_yet');
  assert.equal(worst.visitReasons.length, 3);
});

// ── R9, R10: questions and state wording ───────────────────────────────

test('R9: every project type has exactly one type question; R10 wording travels with the questions', () => {
  for (const t of L.TYPES) {
    assert.equal(typeof L.TYPE_Q[t], 'string', t + ' has a type question');
    assert.equal(L.questions('visit', t).length, 7, t + ' site visit asks 7');
    assert.equal(L.questions('photo', t).length, 6, t + ' photo quote asks 6');
    assert.equal(L.questions('photo_first', t).length, 6);
    assert.equal(L.questions('visit', t)[3], L.TYPE_Q[t]);
    assert.equal(L.questions('photo', t)[3], L.TYPE_Q[t]);
  }
  const q = L.questions('visit', 'Turf and lawn');
  assert.ok(q.includes(L.STATE_Q));
  for (const o of ['visit', 'photo', 'photo_first']) {
    assert.ok(L.questions(o, 'Retaining wall').some((x) => x.includes('Deposit limits and contract rules differ by state')));
  }
  assert.ok(L.questions('visit', 'Retaining wall').some((x) => x.includes('Height rules differ by state and council')));
  assert.deepEqual(L.questions('not_yet', 'Retaining wall'), L.NOT_YET_Q);
});

// ── messages ────────────────────────────────────────────────────────────

test('templates equal the spec messages', () => {
  const byId = Object.fromEntries(spec.messages.map((m) => [m.id, m.text]));
  assert.equal(L.TEMPLATES.visit, byId.site_visit);
  assert.equal(L.TEMPLATES.photo, byId.photo_quote);
  assert.equal(L.TEMPLATES.not_yet, byId.not_yet);
});

test('filled message: placeholders replaced and numbered list', () => {
  const r = L.run(L.DEFAULTS);
  assert.ok(r.message.startsWith('Hi Jordan, Example Landscapes here. Thanks for your retaining wall enquiry at Exampleton. A site visit is the right next step. Before we visit, please reply with: 1) Do you own'));
  assert.ok(r.message.includes(' 7) If the work needs council approval'));
  assert.ok(r.message.endsWith('when is the deposit due? We check for underground services before any digging starts.'));
  assert.ok(!/[{}]/.test(r.message));
  assert.ok(!r.message.includes('?.'));
  const ny = L.run(sr.alternates.tyre_kicker.inputs);
  assert.ok(ny.message.includes('full garden redesign enquiry'));
  assert.ok(ny.message.endsWith('finished? We will pick it up as soon as we hear back.'));
  const ph = L.run(sr.alternates.simple_job.inputs);
  assert.ok(ph.message.includes('We can give you a first range from photos.'));
});

// ── R11, R12: moves and unknowns ───────────────────────────────────────

test('R11: moves between two point sets', () => {
  const a = L.points({ ...L.DEFAULTS, budget: '$2,000 to $5,000' });
  const b = L.points(L.DEFAULTS);
  assert.deepEqual(L.moves(a, b), [{ key: 'budget', label: 'Budget', delta: 21 }]);
  assert.equal('Budget ' + L.signed(21), 'Budget +21');
  assert.equal(L.signed(-6), '-6');
  assert.deepEqual(L.moves(b, b), []);
  assert.deepEqual(L.moves(null, b), []);
  // changing project type can move budget and type at once
  const c = L.points({ ...L.DEFAULTS, project_type: 'Full garden redesign' });
  assert.deepEqual(L.moves(b, c).map((m) => m.key + m.delta), ['budget-21', 'type-5']);
});

test('R12: Not sure scores points and two or more flag the card', () => {
  const r = L.run(sr.alternates.all_unknown.inputs);
  assert.deepEqual(r.unknowns, ['Budget', 'Access', 'Slope']);
  assert.equal(r.askFirst, true);
  for (const k of ['budget', 'access', 'slope']) assert.ok(r.points[k] > 0);
  assert.equal(L.run(L.DEFAULTS).askFirst, false);
  assert.equal(L.run({ ...L.DEFAULTS, budget: 'Not sure' }).askFirst, false);
});

// ── empty and invalid input ────────────────────────────────────────────

test('empty and invalid input give an error, not a score', () => {
  assert.match(L.run(null).error, /All five answers/);
  assert.match(L.run({}).error, /Budget is missing/);
  assert.match(L.run({ ...L.DEFAULTS, slope: '' }).error, /Slope is missing/);
  assert.match(L.run({ ...L.DEFAULTS, timing: 'Yesterday' }).error, /Timing is not one of/);
  assert.equal(L.run({ ...L.DEFAULTS, project_type: 'Pool' }).score, undefined);
});

test('every combination scores between 0 and 100 with a known outcome', () => {
  let n = 0;
  for (const project_type of L.TYPES) for (const access of L.ACCESS) for (const slope of L.SLOPES)
    for (const timing of L.TIMINGS) for (const budget of L.BUDGETS) {
      const r = L.run({ project_type, access, slope, timing, budget });
      assert.ok(r.score >= 0 && r.score <= 100);
      assert.ok(L.OUTCOME_NAME[r.outcome]);
      assert.equal(r.reasonLines.length, 6);
      assert.ok(r.reasonLines.slice(0, 5).every((l, i) => l.endsWith(' of ' + L.FACTORS[i].max + '.')));
      n++;
    }
  assert.equal(n, 6 * 4 * 4 * 4 * 6);
});

// ── the static example agrees with the logic ───────────────────────────

test('static example shows the sample run exactly', () => {
  const r = L.run(L.DEFAULTS);
  for (const v of Object.values(sr.inputs)) assert.ok(staticText.includes(v), v);
  for (const l of r.reasonLines) assert.ok(staticText.includes(l), l);
  for (const l of r.visitReasons) assert.ok(staticText.includes(l), l);
  for (const q of r.questions) assert.ok(staticText.includes(q), q);
  assert.ok(staticText.includes(r.outcomeLine));
  assert.ok(staticText.includes(r.message), 'filled site visit message');
  assert.ok(staticText.includes('Deposit limits and contract rules differ by state'));
  assert.ok(staticText.includes('Height rules differ by state and council'));
  const ty = L.run(sr.alternates.tyre_kicker.inputs);
  assert.ok(staticText.includes(ty.outcomeLine));
  assert.ok(staticText.includes(ty.message), 'not yet message');
  for (const l of [ty.reasonLines[0], ty.reasonLines[1], ty.reasonLines[5]]) assert.ok(staticText.includes(l), l);
  const pf = L.run(sr.alternates.visit_needed_but_low_score.inputs);
  assert.ok(staticText.includes(pf.outcomeLine));
  assert.ok(staticText.includes(pf.score + ' of 100'));
});

test('static example follows the markup rules', () => {
  assert.ok(!/[–—]/.test(staticHtml), 'no en or em dashes');
  assert.ok(!/\shidden|display:\s*none|<form|<script|style=|<template|<noscript|href="#/.test(staticHtml));
  for (const m of staticHtml.matchAll(/class="([^"]+)"/g)) for (const c of m[1].split(/\s+/)) assert.ok(c.startsWith('dm-'), c);
  for (const m of staticHtml.matchAll(/id="([^"]+)"/g)) assert.ok(m[1].startsWith('dm-landscaping'), m[1]);
  const words = staticText.split(' ').filter(Boolean).length;
  assert.ok(words >= 120, 'words ' + words);
});

test('logic file has no dashes', () => {
  const src = readFileSync(fileURLToPath(new URL('./landscaping.logic.js', import.meta.url)), 'utf8');
  assert.ok(!/[–—]/.test(src));
});

// Vectors for the two types the spec's vectors leave out (finding: R9 promises one type question for every outcome).
test('vector: turf and lawn site visit has 7 questions with its scope question', () => {
  const r = L.run({ project_type: 'Turf and lawn', access: 'Open, a vehicle reaches the work area', slope: 'Steep or terraced', timing: '1 to 3 months', budget: '$2,000 to $5,000' });
  assert.equal(r.score, 35 + 25 + 12 + 15 + 3);
  assert.equal(r.outcome, 'visit');
  assert.equal(r.questions.length, 7);
  assert.equal(r.questions[3], 'Roughly how big is the lawn area, and does the old grass or soil need to come out first?');
  assert.ok(r.message.includes('4) Roughly how big is the lawn area'));
  assert.ok(r.message.includes('7) If the work needs council approval'));
});

test('vector: full garden redesign site visit has 7 questions with its scope question', () => {
  const r = L.run({ ...L.DEFAULTS, project_type: 'Full garden redesign', budget: '$15,000 to $40,000' });
  assert.equal(r.outcome, 'visit');
  assert.equal(r.questions.length, 7);
  assert.equal(r.questions[3], 'Which parts do you want included (paving, walls, planting, lighting), and is it one job or done in stages?');
  assert.ok(r.message.includes('4) Which parts do you want included'));
});
