// node --test automation/pages/demos/home.test.js
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import * as L from './home.logic.js';

const spec = JSON.parse(readFileSync(fileURLToPath(new URL('../content/home.workflow.json', import.meta.url)), 'utf8'));
const staticHtml = readFileSync(fileURLToPath(new URL('../content/home.demo.html', import.meta.url)), 'utf8');
const unescape = (s) => s.replace(/&quot;/g, '"').replace(/&#x27;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
const textOf = (html) => unescape(html.replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ');
const staticText = textOf(staticHtml);
const sr = spec.sample_run;

// ── spec and logic agree ────────────────────────────────────────────────

test('tabs, labels and signs match the spec', () => {
  const tab = spec.inputs.find((i) => i.id === 'tab');
  assert.deepEqual(L.TABS, tab.options);
  assert.equal(L.DEFAULT_TAB, tab.default);
  const signs = spec.inputs.find((i) => i.id === 'signs');
  assert.deepEqual(L.TABS.flatMap((t) => L.SIGNS[t]), signs.items);
  for (const p of spec.paths) {
    assert.equal(L.LABELS[p.id], p.tab_label);
    assert.deepEqual(L.SIGNS[p.id], p.signs.map((s) => s.id));
  }
  assert.deepEqual(spec.paths, sr.paths, 'sample_run paths equal the spec paths');
});

// ── L3: keys ────────────────────────────────────────────────────────────

test('L3: every key vector from the spec', () => {
  for (const v of spec.test_vectors.filter((x) => x.key)) {
    const got = L.nextTab(v.selected, v.key);
    assert.equal(got === null ? v.selected : got, v.expect.selected, v.name);
  }
  const he = spec.test_vectors.find((x) => x.name === 'home and end');
  let sel = he.selected;
  sel = L.nextTab(sel, 'Home');
  assert.equal(sel, he.expect.after_Home);
  sel = L.nextTab(sel, 'End');
  assert.equal(sel, he.expect.after_End);
});

test('L3: full cycles and wrapping both ways', () => {
  assert.equal(L.nextTab('build', 'ArrowRight'), 'fix');
  assert.equal(L.nextTab('fix', 'ArrowRight'), 'automate');
  assert.equal(L.nextTab('automate', 'ArrowDown'), 'build');
  assert.equal(L.nextTab('build', 'ArrowUp'), 'automate');
  assert.equal(L.nextTab('automate', 'ArrowLeft'), 'fix');
  assert.equal(L.nextTab('fix', 'ArrowUp'), 'build');
  assert.equal(L.nextTab('automate', 'Home'), 'build');
  assert.equal(L.nextTab('build', 'End'), 'automate');
  let t = 'build';
  for (let i = 0; i < 300; i++) t = L.nextTab(t, 'ArrowRight');
  assert.equal(t, 'build', '300 presses is a whole number of cycles');
});

test('L3: other keys and bad input do nothing', () => {
  for (const k of ['a', 'Enter', ' ', 'Tab', 'Escape', 'PageDown', '', undefined, 'arrowright']) {
    assert.equal(L.nextTab('fix', k), null, String(k));
  }
  assert.equal(L.nextTab('nope', 'ArrowRight'), null);
  assert.equal(L.nextTab(undefined, 'Home'), null);
});

// ── L5 and L6: closest path and summary ─────────────────────────────────

test('L5, L6: every count vector from the spec', () => {
  for (const v of spec.test_vectors.filter((x) => x.counts && x.expect.kind)) {
    const r = L.closest(v.counts);
    assert.equal(r.kind, v.expect.kind, v.name);
    assert.equal(r.closest, v.expect.closest, v.name);
    assert.equal(r.summary, v.expect.summary, v.name);
  }
});

test('default vector: nothing ticked on start', () => {
  const v = spec.test_vectors.find((x) => x.name === 'default tab');
  assert.equal(L.DEFAULT_TAB, v.expect.selected);
  assert.deepEqual(L.TABS, v.expect.tab_order);
  const r = L.closest(L.countTicks([]));
  assert.equal(r.summary, v.expect.summary);
  assert.equal(r.closest, v.expect.closest);
});

test('ticking does not move the tab, and counts the right path', () => {
  const v = spec.test_vectors.find((x) => x.name === 'ticking does not move the tab');
  const r = L.closest(L.countTicks(['build_1', 'build_2']));
  assert.equal(r.closest, v.expect.closest);
  assert.equal(r.summary, v.expect.summary);
  // Logic has no notion of the selected tab, so ticking cannot change it.
  assert.equal(L.closest.length, 1);
});

test('reset vector: an empty tick set counts zero everywhere', () => {
  const v = spec.test_vectors.find((x) => x.name === 'reset');
  assert.deepEqual(L.countTicks(new Set()), v.expect.counts);
});

test('countTicks: repeats and unknown ids are ignored, any iterable works', () => {
  assert.deepEqual(L.countTicks(['fix_1', 'fix_1', 'fix_1']), { build: 0, fix: 1, automate: 0 });
  assert.deepEqual(L.countTicks(['build_4', 'fix_0', 'automate', '', null, 'x']), { build: 0, fix: 0, automate: 0 });
  assert.deepEqual(L.countTicks(new Set(['automate_1', 'automate_3', 'fix_2'])), { build: 0, fix: 1, automate: 2 });
  assert.deepEqual(L.countTicks(null), { build: 0, fix: 0, automate: 0 });
  assert.deepEqual(L.countTicks(undefined), { build: 0, fix: 0, automate: 0 });
  const all = L.TABS.flatMap((t) => L.SIGNS[t]);
  assert.deepEqual(L.countTicks(all), { build: 3, fix: 3, automate: 3 });
});

test('closest: every tick ticked is a three-way tie at 3', () => {
  const r = L.closest({ build: 3, fix: 3, automate: 3 });
  assert.equal(r.kind, 'tie');
  assert.equal(r.summary, 'More than one path fits: Build something new, Fix what you have and Automate the busywork. Start with the one that is costing you enquiries today.');
});

test('closest: build and automate tie, fix lower, keeps the fixed order', () => {
  const r = L.closest({ automate: 2, fix: 1, build: 2 });
  assert.equal(r.summary, 'More than one path fits: Build something new and Automate the busywork. Start with the one that is costing you enquiries today.');
});

test('closest: one tick, every path in turn', () => {
  for (const t of L.TABS) {
    const r = L.closest({ [t]: 1 });
    assert.equal(r.kind, 'clear');
    assert.equal(r.closest, t);
    assert.equal(r.summary, 'Closest path: ' + L.LABELS[t] + '. 1 of 3 signs ticked.');
  }
});

test('closest: empty, missing and invalid counts are read as 0, extremes are clamped to 3', () => {
  for (const c of [{}, null, undefined, { build: -2 }, { build: 'x', fix: NaN, automate: Infinity * 0 }]) {
    assert.equal(L.closest(c).kind, 'none', JSON.stringify(c));
    assert.equal(L.closest(c).summary, L.NONE_SUMMARY);
  }
  assert.equal(L.closest({ fix: 99 }).summary, 'Closest path: Fix what you have. 3 of 3 signs ticked.');
  assert.equal(L.closest({ fix: 2.7 }).summary, 'Closest path: Fix what you have. 2 of 3 signs ticked.');
  assert.equal(L.closest({ fix: '2' }).closest, 'fix');
  assert.equal(L.closest({ build: 50, fix: 3 }).kind, 'tie', '50 is clamped to 3, so it ties with 3');
});

test('joinLabels', () => {
  assert.equal(L.joinLabels([]), '');
  assert.equal(L.joinLabels(['A']), 'A');
  assert.equal(L.joinLabels(['A', 'B']), 'A and B');
  assert.equal(L.joinLabels(['A', 'B', 'C']), 'A, B and C');
});

test('L7: tab announcement', () => {
  assert.equal(L.showing('fix'), 'Showing: Fix what you have');
  assert.equal(L.showing('automate'), 'Showing: Automate the busywork');
});

test('pathOf', () => {
  assert.equal(L.pathOf('automate_2'), 'automate');
  assert.equal(L.pathOf('build_1'), 'build');
  assert.equal(L.pathOf('Build_1'), null);
});

// ── S1: the static example is exactly sample_run ────────────────────────

test('S1: static example has the intro, closing and note word for word', () => {
  assert.ok(staticText.includes(sr.intro));
  assert.ok(staticText.includes(sr.closing.text));
  assert.ok(staticText.includes(sr.note));
  assert.ok(staticHtml.includes(`<p class="dm-tag">${sr.tag}</p>`));
  assert.ok(staticHtml.includes(`href="${sr.closing.link.href}">${sr.closing.link.label}</a>`));
});

test('S1: three paths in order, each an h3 then five blocks in order', () => {
  const articles = staticHtml.split('<article').slice(1);
  assert.equal(articles.length, 3);
  sr.paths.forEach((p, i) => {
    const a = articles[i];
    assert.ok(a.includes(`id="dm-home-${p.id}"`), p.id);
    assert.match(a, new RegExp(`<h3[^>]*>${p.tab_label}</h3>`));
    const heads = [...a.matchAll(/<h4>([^<]+)<\/h4>/g)].map((m) => m[1]);
    assert.deepEqual(heads, ['signs', 'steps', 'example', 'cost', 'next'].map((k) => sr.headings[k]));
    const t = textOf(a);
    const want = [p.tab_label, p.summary, ...p.signs.map((s) => s.text), ...p.steps, p.example.label, ...p.example.lines,
      ...(p.example.link ? [p.example.link.label] : []),
      ...p.cost.lines.flatMap((l) => [l.item, l.price]), p.cost.note,
      p.next.primary.label, ...p.next.secondary.map((s) => s.label)];
    let at = 0;
    for (const w of want) {
      const j = t.indexOf(w, at);
      assert.ok(j >= 0, `${p.id}: missing or out of order: ${w}`);
      at = j + w.length;
    }
  });
});

test('S1 and L8: links are plain, external ones carry noopener noreferrer', () => {
  for (const p of sr.paths) {
    const all = [p.next.primary, ...p.next.secondary, ...(p.example.link ? [p.example.link] : [])];
    for (const l of all) {
      const rx = new RegExp(`<a [^>]*href="${l.href.replace(/[.?]/g, '\\$&')}"[^>]*>${l.label}</a>`);
      assert.match(staticHtml, rx, l.href);
    }
    if (p.example.link) {
      assert.match(staticHtml, new RegExp(`href="${p.example.link.href.replace(/\./g, '\\.')}" rel="noopener noreferrer"`));
    }
  }
  assert.doesNotMatch(staticHtml, /href="#/);
  assert.doesNotMatch(staticHtml, /target=/);
});

test('static fragment follows the kit contract', () => {
  assert.doesNotMatch(staticHtml, /[\u2013\u2014]/, 'no en or em dashes');
  assert.doesNotMatch(staticHtml, /\shidden[\s>=]|<form|<script|\sstyle=|\son[a-z]+=|<template|<noscript/i);
  for (const m of staticHtml.matchAll(/class="([^"]+)"/g)) {
    for (const c of m[1].split(/\s+/)) assert.ok(c.startsWith('dm-'), c);
  }
  for (const m of staticHtml.matchAll(/\sid="([^"]+)"/g)) assert.ok(m[1].startsWith('dm-home'), m[1]);
  assert.ok(staticHtml.includes('data-dm-run'));
  for (const w of spec.terminology.avoid) {
    assert.ok(!staticText.toLowerCase().includes(w.toLowerCase()), 'avoided word: ' + w);
  }
});

test('L11: only the published prices appear', () => {
  const allowed = new Set(['$1,250', '$2,400', '$600', '$650', '$45']);
  for (const m of staticText.matchAll(/\$[\d,]+/g)) assert.ok(allowed.has(m[0]), m[0]);
});

test('static failure path: the summary lines for no ticks, a tie and a clear path come from the logic', () => {
  const block = staticHtml.slice(staticHtml.indexOf('dm-hm-rule"'));
  assert.ok(block.length > 0);
  const rows = [...block.matchAll(/build (\d), fix (\d), automate (\d)<\/p><p class="dm-hm-said">([^<]+)<\/p>/g)];
  assert.equal(rows.length, 3);
  const kinds = rows.map(([, b, f, a, said]) => {
    const r = L.closest({ build: +b, fix: +f, automate: +a });
    assert.equal(said, r.summary);
    return r.kind;
  });
  assert.deepEqual(kinds, ['none', 'tie', 'clear']);
  for (const [, , , , said] of rows) {
    assert.ok(spec.test_vectors.some((v) => v.expect && v.expect.summary === said), 'summary is one of the spec vectors: ' + said);
  }
});
