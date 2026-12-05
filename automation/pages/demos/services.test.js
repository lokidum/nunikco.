// node --test automation/pages/demos/services.test.js
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import * as L from './services.logic.js';

const spec = JSON.parse(readFileSync(fileURLToPath(new URL('../content/services.workflow.json', import.meta.url)), 'utf8'));
const staticHtml = readFileSync(fileURLToPath(new URL('../content/services.demo.html', import.meta.url)), 'utf8');
const unescape = (s) => s.replace(/&amp;/g, '&').replace(/&#39;/g, "'").replace(/&quot;/g, '"');
const textOf = (html) => unescape(html.replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();
const ALL = L.MAIN.flatMap((m) => L.ALSO.map((a) => ({ main: m.value, also: a.value })));
const name = (k) => spec.services[k].name.toLowerCase();

// ── spec agreement ──────────────────────────────────────────────────────

test('the points are the spec weights for the statements used', () => {
  const byId = Object.fromEntries(spec.statements.map((s) => [s.id, s.weights]));
  for (const [id, w] of Object.entries(L.STATEMENTS)) assert.deepEqual(w, byId[id], id);
  for (const o of [...L.MAIN, ...L.ALSO]) assert.ok(o.value == 'none' || L.STATEMENTS[o.value], o.value);
  for (const k of L.ORDER) assert.equal(L.NAMES[k], name(k));
});

test('the defaults are the spec default ticks', () => {
  assert.deepEqual([L.DEFAULTS.main, L.DEFAULTS.also], spec.inputs[0].default);
});

// ── the rules ───────────────────────────────────────────────────────────

test('R2: scores add up, unknown ids are ignored, a repeated id counts once', () => {
  assert.deepEqual(L.scores(['S1', 'S3']), { web: 3, automation: 3, brand: 1 });
  assert.deepEqual(L.scores(['S99', 'S2', 'S2']), { web: 3, automation: 0, brand: 0 });
  assert.deepEqual(L.scores([]), { web: 0, automation: 0, brand: 0 });
});

for (const v of spec.test_vectors.filter((x) => x.result == 'ranked' && x.ticked.every((id) => id == 'S99' || L.STATEMENTS[id]))) {
  test(`spec test vector: ${v.note}`, () => {
    const sc = L.scores(v.ticked);
    assert.deepEqual(sc, v.scores);
    assert.deepEqual(L.order(sc), v.order);
  });
}

test('R3 and R4: highest first, ties go web, then automation, then brand', () => {
  assert.deepEqual(L.order({ web: 3, automation: 3, brand: 4 }), ['brand', 'web', 'automation']);
  assert.deepEqual(L.order({ web: 1, automation: 3, brand: 3 }), ['automation', 'brand', 'web']);
  assert.deepEqual(L.order({ web: 0, automation: 0, brand: 0 }), ['web', 'automation', 'brand']);
});

// ── the result ──────────────────────────────────────────────────────────

test('default: a tie between web design and automation, the website goes first', () => {
  const r = L.result(L.DEFAULTS);
  assert.equal(r.points, 'Web design 3, automation 3, brand identity 1.');
  assert.equal(r.outcome, 'Start with web design');
  assert.match(r.detail, /^It ties with automation on 3, and the website comes first because that is where enquiries arrive\./);
  assert.equal(r.office, 'read the Web design page.');
});

test('a tie without web design says the usual order decides', () => {
  const r = L.result({ main: 'S4', also: 'S6' });
  assert.equal(r.outcome, 'Start with automation');
  assert.equal(r.detail, 'It ties with brand identity on 3, and the usual order puts automation first. Then brand identity, then web design. Web design scores nothing.');
});

test('brand overtakes web, and a clear winner gives its score', () => {
  const r = L.result({ main: 'S1', also: 'S6' });
  assert.equal(r.outcome, 'Start with brand identity');
  assert.equal(r.detail, 'It scores 4, the most of the three. Then web design, then automation. Automation scores nothing.');
  assert.equal(r.office, 'read the Brand identity page.');
});

test('R5: services that score nothing are still listed and named', () => {
  const r = L.result({ main: 'S4', also: 'none' });
  assert.equal(r.points, 'Web design 0, automation 3, brand identity 0.');
  assert.equal(r.detail, 'It scores 3, the most of the three. Then web design, then brand identity. The other two score nothing.');
  assert.equal(L.result({ main: 'S10', also: 'S6' }).detail, 'It scores 3, the most of the three. Then automation, then web design.');
});

test('unknown input falls back to the defaults', () => {
  assert.deepEqual(L.result({}), L.result(L.DEFAULTS));
  assert.deepEqual(L.result({ main: 'S99', also: 'S5' }), L.result(L.DEFAULTS));
});

test('every combination names all three services once, in order, in short sentences with no dashes', () => {
  for (const input of ALL) {
    const r = L.result(input);
    const sc = L.scores([input.main, input.also]);
    const ord = L.order(sc);
    assert.equal(r.outcome, 'Start with ' + name(ord[0]));
    assert.ok(r.detail.includes('Then ' + name(ord[1]) + ', then ' + name(ord[2]) + '.'), JSON.stringify(input));
    assert.equal(r.points.toLowerCase(), L.ORDER.map((k) => name(k) + ' ' + sc[k]).join(', ') + '.');
    for (const k of ['points', 'outcome', 'detail', 'office', 'say']) {
      assert.ok(r[k] && !/[{}]|undefined|NaN/.test(r[k]), `${k} for ${JSON.stringify(input)}`);
      assert.ok(!/[–—]/.test(r[k]));
    }
    assert.ok(r.detail.split(/\s+/).length <= 30, r.detail);
  }
});

// ── the static example ──────────────────────────────────────────────────

test('the static example is the default result, word for word', () => {
  const r = L.result(L.DEFAULTS);
  const outs = [...staticHtml.matchAll(/data-dm-out="(\w+)">([^<]*)</g)];
  assert.deepEqual(outs.map((m) => m[1]).sort(), ['detail', 'office', 'outcome', 'points']);
  for (const [, k, v] of outs) assert.equal(unescape(v), r[k], k);
});

test('the static buttons are the logic choices, defaults checked', () => {
  const groups = Object.fromEntries([...staticHtml.matchAll(/data-dm-key="(\w+)">([\s\S]*?)<\/div>/g)].map((m) => [m[1], m[2]]));
  const want = { main: L.MAIN.map((o) => [o.value, o.label]), also: L.ALSO.map((o) => [o.value, o.label]) };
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
  assert.match(staticHtml, /^<div class="dm-root dm-s" id="dm-services" data-demo="services" data-pattern="simple">/);
  assert.equal((staticHtml.match(/class="dm-s-step"/g) || []).length, 3);
  assert.ok(textOf(staticHtml).includes('Example with made-up details. Nothing is sent or saved.'));
  assert.ok(!/data-dm-run|<form|<input|<select|\shidden|style=|[–—]/.test(staticHtml));
  for (const cl of staticHtml.matchAll(/class="([^"]+)"/g)) for (const c of cl[1].split(' ')) assert.match(c, /^dm/);
  for (const id of staticHtml.matchAll(/\sid="([^"]+)"/g)) assert.match(id[1], /^dm-services/);
});
