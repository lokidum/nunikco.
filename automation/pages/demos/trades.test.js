// node --test automation/pages/demos/trades.test.js
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import * as L from './trades.logic.js';

const spec = JSON.parse(readFileSync(fileURLToPath(new URL('../content/trades.workflow.json', import.meta.url)), 'utf8'));
const staticHtml = readFileSync(fileURLToPath(new URL('../content/trades.demo.html', import.meta.url)), 'utf8');
const textOf = (html) => html.replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ');
const staticText = textOf(staticHtml);
const all = (v) => Object.fromEntries(L.CHECKS.map((c) => [c.id, v]));
// Spec reading: the result messages end at the page names. The spec's trailing ": /path/ and /path/"
// is dropped from the visible prose (the link cards under the message carry the paths).
const PATHS_TAIL = /: \/industries\/\S*( and \/industries\/\S*)?$/;
const specMsg = (text) => text.replace(PATHS_TAIL, '.');

// ── the logic copies the spec word for word ─────────────────────────────

test('R1: checks, questions, order and stages match the spec', () => {
  assert.deepEqual(L.CHECKS.map((c) => c.id), ['F1', 'F2', 'C1', 'C2', 'Q1', 'Q2', 'U1', 'U2']);
  for (const inp of spec.inputs) {
    const c = L.CHECKS.find((x) => x.id === inp.id);
    assert.equal(c.q, inp.label);
    assert.equal(c.stage, inp.stage);
    assert.equal(c.short, spec.check_short_labels[inp.id]);
    assert.deepEqual(inp.options, ['Yes', 'No']);
    assert.equal(L.DEFAULTS[inp.id], inp.default);
  }
  assert.deepEqual(L.STAGES.map((s) => [s.id, s.label, s.checks]), spec.stages.sort((a, b) => a.order - b.order).map((s) => [s.id, s.label, s.checks]));
});

test('page labels and fixed messages match the spec', () => {
  assert.deepEqual(Object.fromEntries(L.PAGES.map((p) => [p.path, p.label])), spec.page_labels);
  assert.deepEqual(L.PAGES.map((p) => p.path), Object.keys(spec.page_labels));
  const msg = (when) => spec.messages.find((m) => m.when === when).text;
  assert.equal(L.NO_GAP, msg('Total is 8'));
  assert.equal(L.UNDER, msg('Always, under the result'));
  assert.equal(L.prompt(3), msg('Fewer than eight answered').replace('{k}', '3'));
});

// ── test vectors ────────────────────────────────────────────────────────

for (const v of spec.test_vectors) {
  test('vector: ' + v.name, () => {
    const r = L.audit(v.inputs);
    if (v.expected.result === 'none') {
      assert.equal(r.state, 'incomplete');
      assert.equal(r.complete, false);
      assert.equal(r.total, null);
      assert.equal(r.weakest, null);
      assert.equal(r.message, '');
      assert.equal(r.prompt, v.expected.message);
      return;
    }
    assert.equal(r.total, v.expected.total);
    assert.deepEqual(r.scores, v.expected.stage_scores);
    assert.equal(r.weakest, v.expected.weakest);
    assert.equal(r.page, v.expected.page);
    assert.equal(r.also, v.expected.also);
  });
}

// ── sample run ──────────────────────────────────────────────────────────

test('sample run: every result in the spec', () => {
  const s = spec.sample_run;
  assert.equal(s.business, L.BUSINESS);
  assert.deepEqual(s.inputs, L.DEFAULTS);
  const r = L.audit(s.inputs);
  assert.equal(r.answered + ' of 8', s.results.answered);
  assert.equal(r.totalText, s.results.total);
  for (const st of L.STAGES) assert.equal(r.scores[st.id] + ' of 2', s.results.stage_scores[st.label]);
  assert.equal(L.stageLabel(r.weakest), s.results.weakest_stage);
  assert.equal(r.page, s.results.recommended_page);
  assert.equal(L.page(r.page).label, s.results.recommended_label);
  assert.equal(r.also, s.results.second_page);
  assert.equal(L.page(r.also).label, s.results.second_label);
  assert.equal(r.state, s.results.state);
  assert.deepEqual(r.todo.map((t) => t.stage + ': ' + t.text), s.results.to_do_list);
  assert.equal(r.message, specMsg(spec.messages.find((m) => m.when.startsWith('Result, weakest stage is quote')).text));
  assert.equal(r.message, 'Your weakest stage is Quote, with 0 of 2 checks in place. Read the Recurring-clean scope builder example first, then the Project-fit worksheet.');
  assert.deepEqual(r.links.map((p) => p.path), [s.results.recommended_page, s.results.second_page]);
});

// ── R2 to R8 ────────────────────────────────────────────────────────────

test('R2: total counts every Yes, 0 to 8', () => {
  assert.equal(L.audit(all('Yes')).total, 8);
  assert.equal(L.audit(all('No')).total, 0);
  assert.equal(L.audit({ ...all('No'), U2: 'Yes' }).totalText, '1 of 8 checks in place');
});

test('R3: no result until all eight are answered', () => {
  assert.equal(L.audit({}).prompt, '0 of 8 answered. Answer the remaining checks to see your result.');
  assert.equal(L.audit({ F1: 'Yes' }).prompt, '1 of 8 answered. Answer the remaining checks to see your result.');
  const seven = { ...all('Yes'), C2: null };
  const r = L.audit(seven);
  assert.equal(r.state, 'incomplete');
  assert.equal(r.prompt, '7 of 8 answered. Answer the last check to see your result.');
  assert.deepEqual(r.todo, []);
  assert.deepEqual(r.links, []);
  // the stage scores still count what is answered, so the pipe can show them
  assert.equal(r.scores.first_contact, 1);
});

test('R3 edge: missing, invalid and odd inputs count as unanswered', () => {
  for (const bad of [undefined, null, 'Yes', 42, [], {}]) {
    const r = L.audit(bad);
    assert.equal(r.answered, 0);
    assert.equal(r.state, 'incomplete');
  }
  const odd = { ...all('Yes'), F1: 'yes', F2: true, C1: 'Y', C2: ' No', X9: 'No' };
  const r = L.audit(odd);
  assert.equal(r.answered, 4);
  assert.equal(r.state, 'incomplete');
  assert.equal(r.prompt, '4 of 8 answered. Answer the remaining checks to see your result.');
  assert.equal(L.clean(odd).X9, undefined);
});

test('R4: ties go to the earliest stage', () => {
  // found and follow-up tie at 1
  const r = L.audit({ ...all('Yes'), F1: 'No', U1: 'No' });
  assert.equal(r.weakest, 'found');
  // quote and follow-up tie at 0, quote is earlier
  const q = L.audit({ ...all('Yes'), Q1: 'No', Q2: 'No', U1: 'No', U2: 'No' });
  assert.equal(q.weakest, 'quote');
  assert.equal(q.page, '/industries/trades/cleaning/');
  assert.equal(q.also, '/industries/trades/landscaping/');
});

test('R5: total 8 names no stage and lists all five pages', () => {
  const r = L.audit(all('Yes'));
  assert.equal(r.state, 'no_gap');
  assert.equal(r.message, L.NO_GAP);
  assert.deepEqual(r.links.map((p) => p.path), Object.keys(spec.page_labels));
  assert.deepEqual(r.todo, []);
});

test('R6, R7: routing for every stage', () => {
  const only = (ids) => ({ ...all('Yes'), ...Object.fromEntries(ids.map((i) => [i, 'No'])) });
  assert.equal(L.audit(only(['F1'])).page, '/industries/trades/plumbing/');
  assert.equal(L.audit(only(['C1'])).page, '/industries/trades/electrical/');
  assert.equal(L.audit(only(['U2'])).page, '/industries/trades/pest-control/');
  const q1 = L.audit(only(['Q1']));
  assert.equal(q1.page, '/industries/trades/cleaning/');
  assert.equal(q1.also, null);
  const q2 = L.audit(only(['Q2']));
  assert.equal(q2.page, '/industries/trades/landscaping/');
  assert.equal(q2.also, null);
  assert.equal(L.route('nowhere', {}), null);
});

test('gap message without a second page fills the spec template', () => {
  const tpl = spec.messages.find((m) => m.when === 'Result, gap found, no second page').text;
  const r = L.audit({ ...all('Yes'), C2: 'No' });
  const want = tpl.replace('{stage_label}', 'First contact').replace('{stage_score}', '1')
    .replace('{page_label}', 'Electrical job intake router').replace('{page_path}', '/industries/trades/electrical/');
  assert.equal(r.message, specMsg(want));
  assert.equal(r.message, 'Your weakest stage is First contact, with 1 of 2 checks in place. Read the Electrical job intake router example next.');
  assert.deepEqual(r.links.map((p) => p.path), ['/industries/trades/electrical/']);
});

test('R8: to-do list keeps stage grouping and check order', () => {
  const r = L.audit(all('No'));
  assert.deepEqual(r.todo.map((t) => t.stage), ['Found', 'Found', 'First contact', 'First contact', 'Quote', 'Quote', 'Follow-up', 'Follow-up']);
  assert.deepEqual(r.todo.map((t) => t.text), L.CHECKS.map((c) => c.short));
});

test('R2, R11: no message compares or values anything', () => {
  for (const v of spec.test_vectors) {
    const r = L.audit(v.inputs);
    const t = (r.message + ' ' + (r.prompt || '')).toLowerCase();
    assert.doesNotMatch(t, /average|benchmark|other businesses|percent|\$|worth/);
  }
});

test('result messages carry no page path (no unbreakable string in the prose)', () => {
  const cases = [L.DEFAULTS, all('Yes'), all('No'), ...spec.test_vectors.map((v) => v.inputs)];
  for (const s of ['F1', 'F2', 'C1', 'C2', 'Q1', 'Q2', 'U1', 'U2']) cases.push({ ...all('Yes'), [s]: 'No' });
  for (const inp of cases) {
    const r = L.audit(inp);
    assert.doesNotMatch(r.message, /\//, r.message);
    assert.doesNotMatch(L.summary(r), /\//);
    for (const w of r.message.split(' ')) assert.ok(w.length <= 20, 'long word: ' + w);
    if (r.state === 'gap_found') {
      assert.ok(r.message.endsWith('.'));
      for (const p of r.links) assert.ok(r.message.includes(p.label), p.label);
    }
  }
});

test('summary: running total and weakest stage for the top of the pipe', () => {
  assert.equal(L.summary(L.audit({})), '0 of 8 answered');
  assert.equal(L.summary(L.audit({ ...all('Yes'), U2: null })), '7 of 8 answered');
  assert.equal(L.summary(L.audit(L.DEFAULTS)), '3 of 8 checks in place. Weakest stage: Quote.');
  assert.equal(L.summary(L.audit(all('No'))), '0 of 8 checks in place. Weakest stage: Found.');
  assert.equal(L.summary(L.audit(all('Yes'))), '8 of 8 checks in place. No gap found.');
});

test('static example does not put page paths in visible prose', () => {
  assert.doesNotMatch(staticText, /\/industries\//);
});

test('audit does not change the answers it is given', () => {
  const a = { ...L.DEFAULTS };
  L.audit(a);
  assert.deepEqual(a, L.DEFAULTS);
});

// ── the static example agrees with the logic ────────────────────────────

test('static example shows the sample run word for word', () => {
  const r = L.audit(L.DEFAULTS);
  assert.ok(staticText.includes(L.BUSINESS));
  assert.ok(staticText.includes(r.totalText));
  assert.ok(staticText.includes(r.message), 'gap message');
  assert.ok(staticText.includes(L.summary(r)), 'running total');
  assert.ok(staticText.includes(L.UNDER));
  assert.ok(staticText.includes(L.NO_GAP));
  assert.ok(staticText.includes(L.prompt(7)));
  for (const c of L.CHECKS) assert.ok(staticText.includes(c.q), c.id);
  for (const t of r.todo) assert.ok(staticText.includes(t.text), t.text);
  for (const p of L.PAGES) {
    assert.ok(staticText.includes(p.label), p.label);
    assert.ok(staticHtml.includes('href="' + p.path + '"'), p.path);
  }
  for (const s of L.STAGES) assert.ok(staticText.includes(s.label + ' ' + r.scores[s.id] + ' of 2'), s.label);
  // every failure path, in plain words (the spec's check and rule numbers are never shown)
  const lower = staticText.toLowerCase();
  for (const st of spec.steps) {
    const fp = st.failure_path.replace(/ \(R\d+\)/g, '').replace('C2', 'the acknowledgement check');
    assert.ok(lower.includes(fp.split(': ')[1].split('.')[0].toLowerCase()), 'step ' + st.n);
  }
});

test('static example has no dashes, ids or hidden content', () => {
  assert.doesNotMatch(staticHtml, /[–—]/);
  assert.doesNotMatch(staticHtml, /\b(hidden|display:\s*none|<form|<script|style=)/);
  assert.doesNotMatch(staticText, /\b(gap_found|no_gap|first_contact|follow_up|[FCQU][12])\b/);
});
