// node --test automation/pages/demos/services.test.js
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import * as L from './services.logic.js';

const spec = JSON.parse(readFileSync(fileURLToPath(new URL('../content/services.workflow.json', import.meta.url)), 'utf8'));
const staticHtml = readFileSync(fileURLToPath(new URL('../content/services.demo.html', import.meta.url)), 'utf8');
const textOf = (html) => html.replace(/<[^>]+>/g, ' ').replace(/&quot;/g, '"').replace(/&amp;/g, '&').replace(/\s+/g, ' ');
const staticText = textOf(staticHtml);

test('statements, weights, services and defaults match the spec word for word', () => {
  const opts = spec.inputs[0].options;
  assert.equal(L.LABEL, spec.inputs[0].label);
  assert.deepEqual(L.STATEMENTS.map((s) => [s.id, s.text]), opts.map((o) => [o.id, o.statement]));
  assert.deepEqual(L.STATEMENTS.map((s) => [s.id, s.text, s.w]), spec.statements.map((s) => [s.id, s.text, s.weights]));
  for (const k of L.ORDER) assert.deepEqual(L.SERVICES[k], spec.services[k]);
  assert.deepEqual(L.DEFAULT_TICKED, spec.inputs[0].default);
  assert.deepEqual(L.SAMPLE_TICKED, spec.sample_run.ticked);
});

test('R1: every weight is a whole number from 0 to 3', () => {
  for (const s of L.STATEMENTS) for (const k of L.ORDER) {
    assert.ok(Number.isInteger(s.w[k]) && s.w[k] >= 0 && s.w[k] <= 3, s.id + ' ' + k);
  }
});

test('every test vector in the spec', () => {
  for (const v of spec.test_vectors) {
    const r = L.run(v.ticked);
    assert.equal(r.result, v.result, v.note);
    assert.deepEqual(r.scores, v.scores, v.note);
    assert.deepEqual(r.order, v.order, v.note);
  }
});

test('sample run: scores and order', () => {
  const r = L.run(spec.sample_run.ticked);
  assert.deepEqual(r.scores, spec.sample_run.scores);
  assert.deepEqual(r.order, spec.sample_run.order);
});

test('R2: repeated ids count once, unknown ids are ignored, input order does not matter', () => {
  assert.deepEqual(L.normalise(['S9', 'S99', 'S9', 'S1']), ['S1', 'S9']);
  assert.deepEqual(L.run(['S3', 'S1', 'S3', 'S6', 'S6']).scores, { web: 3, automation: 3, brand: 4 });
  assert.deepEqual(L.run(['S6', 'S3', 'S1']), L.run(['S1', 'S3', 'S6']));
});

test('edge: empty, missing and invalid input give the empty state', () => {
  for (const bad of [[], undefined, null, 'S1', 42, {}, ['S0', 's1', '', null, 3, 'S11']]) {
    const r = L.run(bad);
    assert.equal(r.result, 'empty', JSON.stringify(bad));
    assert.deepEqual(r.order, []);
    assert.deepEqual(r.items, []);
    assert.deepEqual(r.scores, { web: 0, automation: 0, brand: 0 });
    assert.equal(r.prompt, 'Tick at least one statement to see an order.');
  }
});

test('R7: the empty prompt is the spec wording and carries no links or scores', () => {
  assert.ok(spec.rules.some((x) => x.includes("'" + L.PROMPT + "'")));
  const r = L.run([]);
  assert.equal(L.announceText(r), L.PROMPT);
});

test('R5: all three services are always listed with a link once anything is ticked', () => {
  for (const s of L.STATEMENTS) {
    const r = L.run([s.id]);
    assert.equal(r.items.length, 3);
    assert.deepEqual(r.items.map((i) => i.rank), [1, 2, 3]);
    assert.deepEqual(new Set(r.items.map((i) => i.key)), new Set(L.ORDER));
    for (const it of r.items) assert.equal(it.link, spec.services[it.key].link);
  }
});

test('R6: the example reason in the spec is reproduced exactly', () => {
  const r = L.run(['S1', 'S9']);
  assert.equal(r.items[0].key, 'web');
  assert.equal(r.items[0].reason,
    'Ranked 1: you ticked "People find us but do not enquire" (3 points) and "We do not show up when people search for what we do" (3 points). Total 6.');
  assert.ok(spec.rules.find((x) => x.startsWith('R6')).includes(r.items[0].reason));
});

test('R5: a service that scores 0 says nothing ticked points to it', () => {
  const r = L.run(['S1']);
  assert.equal(r.items[2].key, 'automation');
  assert.equal(r.items[2].reason, 'Ranked 3: nothing you ticked points to it. Total 0.');
  assert.equal(r.items[1].reason, 'Ranked 2: you ticked "People find us but do not enquire" (1 point). Total 1.');
});

test('ties: the reason shows the equal totals', () => {
  const r = L.run(['S2', 'S6']);
  assert.equal(r.items[0].reason, 'Ranked 1: you ticked "Our website is out of date, or we cannot change it ourselves" (3 points). Total 3. Tied on 3 with Brand identity. ' + L.TIE_NOTE);
  assert.equal(r.items[1].reason, 'Ranked 2: you ticked "Our logo, colours and fonts look different on the van, the invoice and the site" (3 points). Total 3. Tied on 3 with Web design. ' + L.TIE_NOTE);
  assert.deepEqual(r.items[2].tiedWith, []);
  const z = L.run(['S3', 'S5']);
  assert.deepEqual(z.items[1].tiedWith, ['brand']);
  assert.match(z.items[1].reason, /^Ranked 2: nothing you ticked points to it\. Total 0\. Tied on 0 with Brand identity\./);
});

test('extreme: everything ticked lists three statements with commas and "and"', () => {
  const r = L.run(L.STATEMENTS.map((s) => s.id));
  assert.deepEqual(r.scores, { web: 11, automation: 11, brand: 10 });
  const web = r.items[0];
  assert.equal(web.lines.length, 5);
  assert.match(web.reason, /\(3 points\), "Our website/);
  assert.match(web.reason, /\(3 points\) and "Quotes and bookings/);
  assert.match(web.reason, /Total 11\. Tied on 11 with Automation\./);
});

test('points and weight text', () => {
  assert.equal(L.points(1), '1 point');
  assert.equal(L.points(0), '0 points');
  assert.equal(L.points(3), '3 points');
  assert.equal(L.weightText(L.STATEMENTS[0]), 'Web design 3, Brand identity 1');
  assert.equal(L.weightText(L.STATEMENTS[9]), 'Web design 1, Automation 2');
});

test('announce text', () => {
  assert.equal(L.announceText(L.run(L.SAMPLE_TICKED)), 'Order: Brand identity 4, then Web design 3, then Automation 3.');
});

test('static example shows the sample run: every statement, reason and link, and the failure paths', () => {
  const r = L.run(spec.sample_run.ticked);
  for (const s of L.STATEMENTS) assert.ok(staticText.includes(s.text), s.id);
  for (const it of r.items) {
    assert.ok(staticText.includes(it.reason), it.key + ': ' + it.reason);
    assert.ok(staticHtml.includes('href="' + it.link + '"'), it.link);
  }
  assert.ok(staticText.includes('Example Plumbing Co'));
  assert.ok(staticText.includes(L.PROMPT));
  const tie = L.run(['S2', 'S6']);
  assert.ok(staticText.includes(tie.items[0].reason));
  const order = r.items.map((it) => staticHtml.indexOf('href="' + it.link + '"'));
  assert.deepEqual(order.slice().sort((a, b) => a - b), order, 'static result is in ranked order');
});

test('no dashes the site bans, in logic or static markup', () => {
  const logic = readFileSync(fileURLToPath(new URL('./services.logic.js', import.meta.url)), 'utf8');
  for (const src of [logic, staticHtml]) assert.ok(!/[–—]/.test(src));
});

test('static copy: a zero-score service is not always last (S3 and S5 put web 0 second)', () => {
  const z = L.run(['S3', 'S5']);
  assert.deepEqual(z.items.map((i) => i.key), ['automation', 'web', 'brand']);
  assert.equal(z.scores.web, 0);
  const text = textOf(staticHtml);
  assert.doesNotMatch(text, /still listed, last/);
  assert.match(text, /still listed, below every service that scored, with its link/);
});
