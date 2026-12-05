// node --test automation/pages/demos/home.test.js
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import * as L from './home.logic.js';

const spec = JSON.parse(readFileSync(fileURLToPath(new URL('../content/home.workflow.json', import.meta.url)), 'utf8'));
const staticHtml = readFileSync(fileURLToPath(new URL('../content/home.demo.html', import.meta.url)), 'utf8');
const unescape = (s) => s.replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&');
const textOf = (html) => unescape(html.replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();
const ALL = L.WHERE.flatMap((w) => L.SHOW.map((s) => ({ where: w.value, show: s.value })));
const path = (id) => spec.paths.find((p) => p.id == id);

// ── spec agreement ──────────────────────────────────────────────────────

test('the three paths are the spec paths, in its order, plus "Not sure yet"', () => {
  assert.deepEqual(L.WHERE.map((w) => w.value), [...spec.inputs[0].options, 'unsure']);
  for (const id of spec.inputs[0].options) assert.equal(L.PATHS[id], path(id).tab_label);
  assert.match(spec.closing.text, /"Not sure yet"/);
  assert.ok(L.HAPPENS.unsure.includes('"Tell us what is going on and we will work out the fit."'));
  assert.equal(L.DEFAULTS.where, spec.inputs[0].default);
});

test('every price shown is a published price from the spec', () => {
  const published = new Set(spec.paths.flatMap((p) => p.cost.lines.map((l) => l.price.replace(/^From /, '').replace(/ a month$/, ''))));
  for (const input of ALL) {
    const r = L.result(input);
    for (const m of (r.outcome + ' ' + r.detail).matchAll(/\$\d{1,3}(?:,\d{3})*/g)) assert.ok(published.has(m[0]), m[0] + ' for ' + JSON.stringify(input));
  }
  assert.ok(!/\$/.test(L.result({ where: 'automate', show: 'price' }).detail), 'no automation figure (L11)');
});

test('the client facts match the spec lines', () => {
  const rams = path('build').example.lines.join(' ');
  const acda = path('fix').example.lines.join(' ');
  const form = path('automate').example.lines.join(' ');
  assert.match(rams, /More than 100 Google reviews/);
  assert.match(rams, /about 5 new paying students a month/);
  assert.match(acda, /More than 150 clicks .* in the 28 days to 19 November 2026/);
  assert.match(acda, /thirteen page site/);
  assert.match(form, /six screens/);
  assert.match(form, /30 days/);
  assert.match(path('automate').cost.note, /Within one working day you have a scoped plan and a fixed price\. Take it or leave it\./);
  assert.match(L.GET.build.example[0], /Rams Driving Academy/);
  assert.match(L.GET.fix.example[0], /Adelaide Confident Driving Academy/);
  assert.match(L.GET.fix.example[1], /in the 28 days to 19 November 2026/, 'a total for those days, not a monthly rate');
});

test('no avoided words, no invented clients', () => {
  for (const input of ALL) {
    const r = L.result(input);
    const all = Object.values(r).join(' ').toLowerCase();
    for (const w of spec.terminology.avoid) assert.ok(!all.includes(w.toLowerCase()), w);
  }
});

// ── the result ──────────────────────────────────────────────────────────

test('default: no website yet, the price', () => {
  const r = L.result(L.DEFAULTS);
  assert.equal(r.outcome, 'From $1,250 for a small business website');
  assert.match(r.detail, /\$2,400/);
  assert.match(r.detail, /\$45 a month/);
  assert.equal(r.todo, 'Book a 15 minute call.');
});

test('each path gives its own steps and next step', () => {
  assert.match(L.result({ where: 'fix', show: 'price' }).happens, /redirected before launch/);
  assert.match(L.result({ where: 'fix', show: 'price' }).outcome, /\$650 for a logo/);
  assert.match(L.result({ where: 'automate', show: 'price' }).outcome, /fixed price within one working day/);
  assert.equal(L.result({ where: 'automate', show: 'example' }).todo, 'Send a short brief or book a 15 minute call.');
  assert.equal(L.result({ where: 'unsure', show: 'example' }).todo, 'Send a short brief.');
});

test('"Show me" switches between the price and a real example', () => {
  for (const w of L.WHERE) {
    const p = L.result({ where: w.value, show: 'price' });
    const e = L.result({ where: w.value, show: 'example' });
    assert.notEqual(p.outcome, e.outcome, w.value);
    assert.equal(p.happens, e.happens, 'the steps do not depend on what you see');
    assert.equal(p.todo, e.todo);
  }
});

test('unknown input falls back to the defaults', () => {
  assert.deepEqual(L.result({}), L.result(L.DEFAULTS));
  assert.deepEqual(L.result({ where: 'rebrand', show: 'quote' }), L.result(L.DEFAULTS));
});

test('every combination gives short, complete, different sentences with no dashes', () => {
  const seen = new Set();
  for (const input of ALL) {
    const r = L.result(input);
    for (const k of ['happens', 'outcome', 'detail', 'todo', 'say']) {
      assert.ok(r[k] && r[k].length > 5, `${k} for ${JSON.stringify(input)}`);
      assert.ok(!/[–—{}]/.test(r[k]));
    }
    assert.ok(r.outcome.split(/\s+/).length <= 12, r.outcome);
    assert.ok(r.detail.split(/\s+/).length <= 40, r.detail);
    assert.ok(r.happens.split(/\s+/).length <= 45, r.happens);
    seen.add(r.outcome + r.detail);
  }
  assert.equal(seen.size, ALL.length);
});

// ── the static example ──────────────────────────────────────────────────

test('the static example is the default result, word for word', () => {
  const r = L.result(L.DEFAULTS);
  const outs = [...staticHtml.matchAll(/data-dm-out="(\w+)">([^<]*)</g)];
  assert.deepEqual(outs.map((m) => m[1]).sort(), ['detail', 'happens', 'outcome', 'todo']);
  for (const [, k, v] of outs) assert.equal(unescape(v), r[k], k);
});

test('the static buttons are the logic choices, defaults checked', () => {
  const groups = Object.fromEntries([...staticHtml.matchAll(/data-dm-key="(\w+)">([\s\S]*?)<\/div>/g)].map((m) => [m[1], m[2]]));
  const want = { where: L.WHERE, show: L.SHOW };
  assert.deepEqual(Object.keys(groups).sort(), Object.keys(want).sort());
  for (const [k, opts] of Object.entries(want)) {
    const btns = [...groups[k].matchAll(/aria-checked="(true|false)" tabindex="(0|-1)" data-dm-value="([^"]+)">([^<]+)</g)];
    assert.deepEqual(btns.map((b) => [b[3], unescape(b[4])]), opts.map((o) => [o.value, o.label]), k);
    assert.deepEqual(btns.filter((b) => b[1] == 'true').map((b) => b[3]), [L.DEFAULTS[k]], k);
    for (const b of btns) assert.equal(b[2], b[1] == 'true' ? '0' : '-1');
  }
});

test('static example keeps to the simple pattern', () => {
  const words = textOf(staticHtml).split(' ').length;
  assert.ok(words >= 90 && words <= 160, words + ' words');
  assert.match(staticHtml, /^<div class="dm-root dm-s" id="dm-home" data-demo="home" data-pattern="simple">/);
  assert.equal((staticHtml.match(/class="dm-s-step"/g) || []).length, 3);
  assert.ok(textOf(staticHtml).includes('Real details from our own site. Nothing is sent or saved.'));
  assert.ok(!/data-dm-run|<form|<input|<select|<a\s|\shidden|style=|[–—]/.test(staticHtml));
  for (const cl of staticHtml.matchAll(/class="([^"]+)"/g)) for (const c of cl[1].split(' ')) assert.match(c, /^dm/);
  for (const id of staticHtml.matchAll(/\sid="([^"]+)"/g)) assert.match(id[1], /^dm-home/);
});
