// node --test automation/pages/demos/industries.test.js
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import * as L from './industries.logic.js';

const spec = JSON.parse(readFileSync(fileURLToPath(new URL('../content/industries.workflow.json', import.meta.url)), 'utf8'));
const staticHtml = readFileSync(fileURLToPath(new URL('../content/industries.demo.html', import.meta.url)), 'utf8');
const textOf = (html) => html.replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/&#39;|&rsquo;/g, "'").replace(/\s+/g, ' ');
const staticText = textOf(staticHtml);

// The shape the spec's test vectors use.
function flat(r) {
  return r.result
    ? { questions_asked: r.questions_asked, page: r.result.page, label: r.result.label, reason: r.result.reason }
    : { questions_asked: r.questions_asked, result: null, prompt: r.prompt };
}

// ── the spec, word for word ─────────────────────────────────────────────

test('inputs: labels and options match the spec', () => {
  const [q1, q2, q3] = spec.inputs;
  assert.equal(L.Q1_LABEL, q1.label);
  assert.deepEqual(L.Q1.map((o) => [o.value, o.label]), q1.options.map((o) => [o.id, o.label]));
  assert.deepEqual(L.Q2_LABEL, q2.label);
  for (const k of Object.keys(q2.options)) {
    assert.deepEqual(L.Q2[k].map((o) => [o.value, o.label, o.to]), q2.options[k].map((o) => [o.id, o.label, o.goes_to]));
  }
  assert.deepEqual(Object.keys(L.Q2), Object.keys(q2.options));
  assert.equal(L.Q3_LABEL, q3.label);
  assert.deepEqual(L.Q3.map((o) => [o.value, o.label, o.to]), q3.options.map((o) => [o.id, o.label, o.goes_to]));
  assert.equal(q1.default, null);
});

test('routes table agrees with the option lists', () => {
  for (const [k, m] of Object.entries(spec.routes.q2_to_page)) {
    for (const [id, path] of Object.entries(m)) assert.equal(L.Q2[k].find((o) => o.value === id).to, path);
    assert.equal(L.Q2[k].filter((o) => o.to !== 'q3').length, Object.keys(m).length);
  }
  for (const [id, path] of Object.entries(spec.routes.q3_to_hub)) assert.equal(L.Q3.find((o) => o.value === id).to, path);
});

test('reasons, hub sentences and messages are word for word', () => {
  assert.deepEqual(L.PAGES, spec.reasons);
  assert.deepEqual(L.HUBS, spec.hub_sentence);
  assert.deepEqual(L.HUB_LEAD, spec.hub_lead);
  assert.deepEqual(L.HUB_PLACE, spec.hub_place);
  assert.equal(L.PROMPT, spec.messages[0].text);
  assert.equal(L.JUDGEMENT, spec.messages[1].text);
});

test('every niche page has a reason and every route ends somewhere real', () => {
  for (const list of Object.values(L.Q2)) {
    for (const o of list) assert.ok(o.to === 'q3' || L.PAGES[o.to], o.to);
    assert.equal(list.at(-1).value, 'other');
  }
  assert.equal(L.allPages().length, 18);
  assert.equal(new Set(L.allPages().map((p) => p.path)).size, 18);
});

// ── test vectors and sample run ─────────────────────────────────────────

test('every test vector', () => {
  for (const v of spec.test_vectors) assert.deepEqual(flat(L.run(v.inputs)), v.expected, v.note);
});

test('sample run and its alternates', () => {
  const sr = spec.sample_run;
  const r = L.run(sr.inputs);
  assert.equal(r.questions_asked, sr.questions_asked);
  assert.deepEqual(flat(r), sr.result);
  for (const alt of Object.values(sr.alternates)) assert.deepEqual(flat(L.run(alt.inputs)), alt.result);
});

// ── rules ───────────────────────────────────────────────────────────────

test('R1: which question is being asked', () => {
  assert.equal(L.run({}).asking, 'q1');
  assert.equal(L.run({ q1: 'quote' }).asking, 'q2');
  assert.equal(L.run({ q1: 'quote', q2: 'other' }).asking, 'q3');
  assert.equal(L.run({ q1: 'quote', q2: 'clean' }).asking, null);
  assert.equal(L.run({ q1: 'quote', q2: 'other', q3: 'property' }).asking, null);
});

test('R1: q3 is never used unless q2 is other', () => {
  const r = L.run({ q1: 'urgent', q2: 'water', q3: 'vehicle' });
  assert.equal(r.answers.q3, null);
  assert.equal(r.questions_asked, 2);
  assert.equal(r.result.page, '/industries/trades/plumbing/');
});

test('R2: an id from another branch is ignored', () => {
  assert.equal(L.run({ q1: 'reservation', q2: 'water' }).result, null);
  assert.equal(L.run({ q1: 'quote', q2: 'repeat' }).questions_asked, 1);
  // "vehicle" is a q2 id under urgent and a q3 id: never confused.
  assert.equal(L.run({ q1: 'reservation', q2: 'vehicle' }).result, null);
  assert.equal(L.run({ q1: 'urgent', q2: 'vehicle' }).result.page, '/industries/automotive/towing/');
});

test('R4: q1 changes only the first half of the hub reason', () => {
  for (const q1 of ['urgent', 'reservation', 'quote']) {
    const r = L.run({ q1, q2: 'other', q3: 'property' });
    assert.equal(r.result.page, '/industries/trades/');
    assert.equal(r.questions_asked, 3);
    assert.ok(r.result.reason.startsWith(spec.hub_lead[q1] + ' and the work happens '));
    assert.ok(r.result.reason.endsWith(spec.hub_sentence['/industries/trades/'].text));
  }
});

test('R6: changing an earlier answer clears every later answer', () => {
  let s = L.choose({}, 'q1', 'quote');
  s = L.choose(s, 'q2', 'other');
  s = L.choose(s, 'q3', 'venue');
  assert.equal(L.run(s).result.page, '/industries/hospitality/');
  const same = L.choose(s, 'q1', 'quote');
  assert.deepEqual(same, s, 'picking the same answer again changes nothing');
  const changed = L.choose(s, 'q1', 'urgent');
  assert.deepEqual(changed, { q1: 'urgent', q2: null, q3: null });
  assert.deepEqual(flat(L.run(changed)), spec.test_vectors[9].expected);
  const q2changed = L.choose(s, 'q2', 'clean');
  assert.deepEqual(q2changed, { q1: 'quote', q2: 'clean', q3: null });
  assert.deepEqual(L.choose(s, 'q2', 'other'), s);
  assert.deepEqual(L.choose(s, 'q3', 'vehicle'), { q1: 'quote', q2: 'other', q3: 'vehicle' });
  assert.deepEqual(L.choose(s, 'nope', 'x'), s);
});

test('R7: no result and the prompt until the run ends', () => {
  for (const input of [{}, { q1: 'urgent' }, { q1: 'urgent', q2: 'other' }]) {
    const r = L.run(input);
    assert.equal(r.result, null);
    assert.equal(r.prompt, 'Choose one answer to continue');
    assert.equal(r.note, null);
  }
});

test('R8: a result carries the judgement line', () => {
  const r = L.run({ q1: 'reservation', q2: 'table' });
  assert.equal(r.note, spec.messages[1].text);
  assert.equal(r.prompt, null);
});

// ── the board of pages ──────────────────────────────────────────────────

test('reachable pages narrow with each answer', () => {
  assert.equal(L.reachable({}).length, 18);
  assert.equal(L.reachable({ q1: 'urgent' }).length, 6);
  assert.equal(L.reachable({ q1: 'reservation' }).length, 10);
  assert.equal(L.reachable({ q1: 'quote' }).length, 8);
  assert.deepEqual(L.reachable({ q1: 'quote', q2: 'other' }), ['/industries/trades/', '/industries/hospitality/', '/industries/automotive/']);
  assert.deepEqual(L.reachable({ q1: 'urgent', q2: 'water' }), ['/industries/trades/plumbing/']);
  assert.deepEqual(L.reachable({ q1: 'quote', q2: 'other', q3: 'venue' }), ['/industries/hospitality/']);
  // the result is always on the board
  for (const v of spec.test_vectors) {
    const r = L.run(v.inputs);
    if (r.result) assert.deepEqual(r.reachable, [r.result.page]);
  }
});

// ── edges ───────────────────────────────────────────────────────────────

test('empty, invalid and odd inputs never throw and never show a result', () => {
  for (const input of [undefined, null, {}, { q1: '' }, { q1: 'URGENT' }, { q1: 'other' }, { q1: 0 },
    { q1: '__proto__' }, { q1: 'toString', q2: 'water' }, { q2: 'water' }, { q3: 'venue' }, { q2: 'other', q3: 'venue' },
    { q1: 'urgent', q2: 'other', q3: 'nowhere' }, { q1: 'urgent', q2: ' water' }, { q1: ['urgent'] }]) {
    const r = L.run(input);
    assert.equal(r.result, null, JSON.stringify(input));
    assert.equal(r.prompt, L.PROMPT);
  }
  assert.equal(L.run({ q1: 'URGENT' }).questions_asked, 0);
  assert.equal(L.run({ q2: 'other', q3: 'venue' }).questions_asked, 0);
  assert.equal(L.hubReason('urgent', 'nowhere'), '');
  assert.equal(L.hubReason('nope', 'venue'), '');
});

test('every possible complete run gives a page with a label and a reason', () => {
  let n = 0;
  for (const q1 of L.Q1) {
    for (const q2 of L.Q2[q1.value]) {
      const q3s = q2.value === 'other' ? L.Q3.map((o) => o.value) : [null];
      for (const q3 of q3s) {
        const r = L.run({ q1: q1.value, q2: q2.value, q3 });
        assert.ok(r.result && r.result.label && r.result.reason.length > 40);
        assert.ok(r.questions_asked <= 3);
        n++;
      }
    }
  }
  assert.equal(n, 3 + 7 + 5 + 9);
});

// ── the static example agrees with the logic ────────────────────────────

test('static example shows the sample run word for word', () => {
  const sr = spec.sample_run;
  const r = L.run(sr.inputs);
  for (const t of [L.Q1_LABEL, L.Q2_LABEL.urgent, r.result.label, r.result.reason, L.PROMPT, L.JUDGEMENT, L.Q3_LABEL]) {
    assert.ok(staticText.includes(t), t);
  }
  for (const o of L.Q1.concat(L.Q2.urgent, L.Q3)) assert.ok(staticText.includes(o.label), o.label);
  assert.ok(staticHtml.includes('href="' + r.result.page + '"'));
  for (const alt of Object.values(sr.alternates)) {
    const a = L.run(alt.inputs).result;
    assert.ok(staticText.includes(a.reason), a.reason);
    assert.ok(staticHtml.includes('href="' + a.page + '"'), a.page);
  }
  for (const p of L.allPages()) assert.ok(staticText.includes(p.label), p.label);
});

test('other routes are short steps, not run-on paragraphs', () => {
  const alt = staticHtml.slice(staticHtml.indexOf('class="dm-in-alt"'));
  assert.ok(/<ol class="dm-in-walk">/.test(alt));
  for (const o of L.Q3) assert.ok(alt.includes('<li>"' + o.label + '"'), o.label);
  const items = alt.slice(0, alt.indexOf('</ul>\n    </div>')).split(/<li[^>]*>/).slice(1);
  for (const li of items) {
    const words = li.replace(/<[^>]+>/g, ' ').trim().split(/\s+/).length;
    assert.ok(words <= 60, words + ' words: ' + li.slice(0, 60));
  }
});

test('no em or en dashes anywhere the visitor reads', () => {
  const all = JSON.stringify([L.Q1, L.Q2, L.Q3, L.PAGES, L.HUBS, L.HUB_LEAD, L.HUB_PLACE, L.ARRIVAL]) + staticHtml;
  assert.ok(!/[–—]/.test(all));
});
