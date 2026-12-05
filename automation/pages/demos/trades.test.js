// node --test automation/pages/demos/trades.test.js
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import * as L from './trades.logic.js';

const spec = JSON.parse(readFileSync(fileURLToPath(new URL('../content/trades.workflow.json', import.meta.url)), 'utf8'));
const staticHtml = readFileSync(fileURLToPath(new URL('../content/trades.demo.html', import.meta.url)), 'utf8');
const unescape = (s) => s.replace(/&amp;/g, '&').replace(/&#39;/g, "'").replace(/&quot;/g, '"');
const textOf = (html) => unescape(html.replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();
const ALL = L.STAGES.flatMap((s) => L.HANDLED.map((handled) => ({ stage: s.value, handled })));
const OUTS = ['checks', 'rule', 'outcome', 'detail', 'todo'];

// ── spec agreement ──────────────────────────────────────────────────────

test('the four stages are the spec stages, in order', () => {
  const stages = [...spec.stages].sort((a, b) => a.order - b.order).map((s) => s.id);
  assert.deepEqual(L.STAGES.map((s) => s.value), stages);
  for (const s of stages) assert.ok(L.NAMES[s] && L.CHECKS[s] && L.PAGES[s], s);
});

test('R6 and R7: each stage points to the spec page, quote names cleaning then landscaping', () => {
  assert.deepEqual(Object.fromEntries(Object.entries(L.PAGES).map(([k, v]) => [k, v.map((p) => p.path)])), {
    found: ['/industries/trades/plumbing/'],
    first_contact: ['/industries/trades/electrical/'],
    quote: ['/industries/trades/cleaning/', '/industries/trades/landscaping/'],
    follow_up: ['/industries/trades/pest-control/'],
  });
  for (const pages of Object.values(L.PAGES)) for (const p of pages) assert.ok(spec.page_labels[p.path], p.path);
});

test('the sample run: quote is the leak, cleaning first then landscaping', () => {
  const res = spec.sample_run.results;
  assert.equal(L.DEFAULTS.stage, res.weakest_stage.toLowerCase());
  assert.equal(L.PAGES.quote[0].path, res.recommended_page);
  assert.equal(L.PAGES.quote[1].path, res.second_page);
  assert.equal(spec.sample_run.inputs.Q1, 'No');
  assert.equal(spec.sample_run.inputs.Q2, 'No');
});

test('the example business is the spec business', () => {
  assert.equal(L.BUSINESS, spec.example_business);
});

// ── the rules ───────────────────────────────────────────────────────────

test('R1: yes, the same way every time, so no gap and nothing to do', () => {
  for (const s of L.STAGES) {
    const r = L.result({ stage: s.value, handled: 'Yes' });
    assert.equal(r.outcome, 'No gap at ' + L.NAMES[s.value]);
    assert.equal(r.todo, 'Nothing at this stage.');
    assert.match(r.detail, /Pick another stage/);
    assert.ok(r.detail.includes(L.PAGES[s.value][0].trade + ' example'));
  }
});

test('R1: sometimes (only when someone remembers) counts as no, same leak as no', () => {
  for (const s of L.STAGES) {
    const a = L.result({ stage: s.value, handled: 'Sometimes' });
    const b = L.result({ stage: s.value, handled: 'No' });
    assert.equal(a.outcome, 'Your leak is ' + L.NAMES[s.value]);
    for (const k of ['outcome', 'detail', 'todo', 'checks']) assert.equal(a[k], b[k], k);
    assert.match(a.rule, /only when someone remembers, counts as no/);
    assert.notEqual(a.rule, b.rule);
  }
});

test('a leak names the page for that stage, quote names two', () => {
  const r = (stage) => L.result({ stage, handled: 'No' }).detail;
  assert.equal(r('found'), 'Read the plumbing example next. It shows what a page leads with.');
  assert.equal(r('first_contact'), 'Read the electrical example next. It shows urgent and planned jobs kept apart.');
  assert.equal(r('quote'), 'Read the cleaning example first for collecting the job details, then the landscaping one for screening a job before a visit.');
  assert.equal(r('follow_up'), 'Read the pest control example next. It shows reminders and a chase schedule.');
});

test('the checks shown are the two spec checks for that stage', () => {
  assert.match(L.CHECKS.found, /top of your page on a phone/);
  assert.match(L.CHECKS.first_contact, /urgent and planned jobs/);
  assert.match(L.CHECKS.quote, /size, access and photos/);
  assert.match(L.CHECKS.follow_up, /finished job prompt the next visit/);
});

test('unknown input falls back to the defaults', () => {
  assert.deepEqual(L.result({}), L.result(L.DEFAULTS));
  assert.deepEqual(L.result({ stage: 'invoice', handled: 'Maybe' }), L.result(L.DEFAULTS));
});

test('every combination gives complete, distinct sentences with no dashes', () => {
  const seen = new Set();
  for (const input of ALL) {
    const r = L.result(input);
    for (const k of [...OUTS, 'say']) {
      assert.ok(r[k] && !/[{}]|undefined/.test(r[k]), `${k} for ${JSON.stringify(input)}`);
      assert.ok(!/[–—]/.test(r[k]));
    }
    assert.ok(r.detail.split(/\s+/).length <= 25);
    seen.add(OUTS.map((k) => r[k]).join('|'));
  }
  assert.equal(seen.size, ALL.length);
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
  const want = { stage: L.STAGES.map((s) => [s.value, s.label]), handled: L.HANDLED.map((h) => [h, h]) };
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
  assert.match(staticHtml, /^<div class="dm-root dm-s" id="dm-trades" data-demo="trades" data-pattern="simple">/);
  assert.equal((staticHtml.match(/class="dm-s-step"/g) || []).length, 3);
  assert.ok(textOf(staticHtml).includes('Example with made-up details. Nothing is sent or saved.'));
  assert.ok(!/data-dm-run|<form|<input|<select|\shidden|style=|[–—]/.test(staticHtml));
  for (const cl of staticHtml.matchAll(/class="([^"]+)"/g)) for (const c of cl[1].split(' ')) assert.match(c, /^dm/);
  for (const id of staticHtml.matchAll(/\sid="([^"]+)"/g)) assert.match(id[1], /^dm-trades/);
});
