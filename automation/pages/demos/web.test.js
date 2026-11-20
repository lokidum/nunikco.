// node --test automation/pages/demos/web.test.js
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import * as L from './web.logic.js';

const spec = JSON.parse(readFileSync(fileURLToPath(new URL('../content/web.workflow.json', import.meta.url)), 'utf8'));
const staticHtml = readFileSync(fileURLToPath(new URL('../content/web.demo.html', import.meta.url)), 'utf8');
const textOf = (html) => html.replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/\s+/g, ' ');
const staticText = textOf(staticHtml);
const msg = (id) => spec.messages.find((m) => m.id === id).text;

// Spec test vectors use seo/logo booleans and retainer 'none' | '300' | '550', the logic's own values.
for (const v of spec.test_vectors) {
  test('vector: ' + v.name, () => {
    const r = L.run(v.inputs);
    const e = v.expected;
    if (e.error) {
      assert.equal(r.error, e.error);
      assert.equal(r.total, null);
      assert.equal(r.state, 'error');
      for (const bad of e.also_errors_for || []) {
        const rb = L.run({ ...v.inputs, hosting_months: bad });
        assert.equal(rb.error, e.error, 'hosting ' + JSON.stringify(bad));
        assert.equal(rb.total, null);
      }
      return;
    }
    assert.equal(r.error, null);
    for (const k of ['site', 'seo', 'logo', 'hosting', 'retainer']) if (k in e) assert.equal(r[k], e[k], k);
    if ('once_off' in e) assert.equal(r.once, e.once_off);
    if ('monthly' in e) assert.equal(r.monthly, e.monthly);
    if ('total' in e) assert.equal(r.total, e.total);
    if ('from_prefix' in e) assert.equal(r.totalDisplay.startsWith('From '), e.from_prefix);
    if ('total_display' in e) assert.equal(r.totalDisplay, e.total_display);
    if ('hosting_line_listed' in e) assert.equal(r.items.some((x) => x.key === 'hosting'), e.hosting_line_listed);
    if ('no_hosting_prompt' in e) assert.equal(!!r.noHosting, e.no_hosting_prompt);
  });
}

test('option lists and labels are word for word from the spec', () => {
  const opt = (id) => spec.inputs.find((x) => x.id === id);
  assert.deepEqual(L.SIZES.map((x) => x.label), opt('size').options);
  assert.deepEqual(L.ADD.map((x) => x.label), opt('seo').options);
  assert.deepEqual(L.ADD_LOGO.map((x) => x.label), opt('logo').options);
  assert.deepEqual(L.RETAINERS.map((x) => x.label), opt('retainer').options);
  assert.equal(L.LABELS.size, opt('size').label);
  assert.equal(L.LABELS.seo, opt('seo').label);
  assert.equal(L.LABELS.logo, opt('logo').label);
  assert.equal(L.LABELS.hosting, opt('hosting_months').label);
  assert.equal(L.LABELS.retainer, opt('retainer').label);
  assert.equal(L.LABELS.retainerMonths, opt('retainer_months').label);
  // Defaults line up with the spec defaults.
  assert.equal(L.SIZES.find((x) => x.value === L.DEFAULTS.size).label, opt('size').default);
  assert.equal(L.ADD.find((x) => x.value === L.DEFAULTS.seo).label, opt('seo').default);
  assert.equal(L.ADD_LOGO.find((x) => x.value === L.DEFAULTS.logo).label, opt('logo').default);
  assert.equal(L.RETAINERS.find((x) => x.value === L.DEFAULTS.retainer).label, opt('retainer').default);
  assert.equal(L.DEFAULTS.hosting_months, opt('hosting_months').default);
  assert.equal(L.DEFAULTS.retainer_months, opt('retainer_months').default);
});

test('prices are the published ones', () => {
  const p = spec.prices;
  assert.deepEqual(L.PRICE, {
    small: p.small_site_from, business: p.business_site_6_to_15_pages, seo: p.seo_foundation_with_build,
    logo: p.logo, hosting: p.hosting_per_month, low: p.retainer_low_per_month, high: p.retainer_high_per_month,
  });
});

test('message texts are word for word', () => {
  assert.equal(L.ERR_HOSTING, msg('error_hosting'));
  assert.equal(L.ERR_RETAINER, msg('error_retainer'));
  assert.equal(L.NO_HOSTING, msg('no_hosting'));
  assert.equal(L.SMALL_NOTE, msg('small_note'));
  const r9 = spec.rules.find((x) => x.startsWith('R9'));
  for (const line of L.NOT_IN_TOTAL) assert.ok(r9.includes("'" + line + "'"), line);
  assert.ok(spec.rules.find((x) => x.startsWith('R10')).includes("'" + L.EXAMPLE_NOTE + "'"));
  assert.ok(spec.rules.find((x) => x.startsWith('R3')).includes("'" + L.GST_TEXT + "'"));
});

test('sample run: lines, subtotals and summary', () => {
  const sr = spec.sample_run.results;
  const r = L.run(L.DEFAULTS);
  assert.deepEqual(r.items.map((x) => x.label + ': ' + x.display), sr.line_items);
  assert.equal(r.onceDisplay, sr.once_off_subtotal);
  assert.equal(r.monthlyDisplay, sr.monthly_subtotal);
  assert.equal(r.totalDisplay, sr.first_year_total);
  assert.equal(r.smallNote, sr.note);
  const expected = msg('summary')
    .replace('{line_items}', () => sr.line_items.join('; '))
    .replace('{once_off}', () => sr.once_off_subtotal)
    .replace('{monthly}', () => sr.monthly_subtotal)
    .replace('{total}', () => sr.first_year_total)
    .replace('{small_note}', () => sr.note);
  assert.equal(r.summary, expected);
});

test('summary for a business site has no trailing note or space', () => {
  const r = L.run({ size: 'business', seo: true, logo: true, hosting_months: 12, retainer: '300', retainer_months: 3 });
  assert.equal(r.summary, 'Example Hardware Supplies, first-year scope. Business website, 6 to 15 pages: $2,400; SEO, AEO and GEO foundation: $600; Logo design: $650; Hosting and support, 12 months x $45: $540; SEO retainer, 3 months x $300: $900. Once-off: $3,650. Monthly costs: $1,440. GST: $0. First-year total: $5,090.');
  assert.equal(r.smallNote, '');
});

test('alternate sample: business site with logo and retainer', () => {
  const a = spec.sample_run.alternates.business_site_with_logo_and_retainer;
  const map = { 'Business website, 6 to 15 pages ($2,400)': 'business', 'Add it ($600)': true, 'Add it ($650)': true, '$300 a month': '300' };
  const r = L.run({ size: map[a.inputs.size], seo: map[a.inputs.seo], logo: map[a.inputs.logo], hosting_months: a.inputs.hosting_months, retainer: map[a.inputs.retainer], retainer_months: a.inputs.retainer_months });
  assert.equal(r.onceDisplay, a.once_off_subtotal);
  assert.equal(r.monthlyDisplay, a.monthly_subtotal);
  assert.equal(r.totalDisplay, a.first_year_total);
  assert.equal(L.run({ ...L.DEFAULTS, hosting_months: 13 }).error, spec.sample_run.alternates.invalid_hosting.error);
});

test('R6: order and only the items that apply', () => {
  const r = L.run({ size: 'small', seo: true, logo: true, hosting_months: 6, retainer: '550', retainer_months: 3 });
  assert.deepEqual(r.items.map((x) => x.key), ['site', 'seo', 'logo', 'hosting', 'retainer']);
  assert.equal(r.items[3].label, 'Hosting and support, 6 months x $45');
  assert.equal(r.items[4].label, 'SEO retainer, 3 months x $550');
  assert.equal(r.items[0].display, 'From $1,250');
  const bare = L.run({ size: 'business', seo: false, logo: false, hosting_months: 0, retainer: 'none' });
  assert.deepEqual(bare.items.map((x) => x.key), ['site']);
  assert.equal(bare.items[0].display, '$2,400');
});

test('R7: hosting months boundaries and odd values', () => {
  for (const ok of [0, 1, 12, '0', ' 7 ', '12']) assert.equal(L.run({ ...L.DEFAULTS, hosting_months: ok }).error, null, JSON.stringify(ok));
  for (const bad of [-1, 13, 2.5, '', ' ', '2.5', '-1', 'abc', '1e1', null, undefined, NaN, Infinity, 1e9, '13', '12abc'])
    assert.equal(L.run({ ...L.DEFAULTS, hosting_months: bad }).error, L.ERR_HOSTING, JSON.stringify(bad));
});

test('R7: retainer months only checked with a retainer', () => {
  for (const ok of [3, 12, '3', '12']) assert.equal(L.run({ ...L.DEFAULTS, retainer: '300', retainer_months: ok }).error, null);
  for (const bad of [2, 13, 0, 3.5, '', 'x', -3])
    assert.equal(L.run({ ...L.DEFAULTS, retainer: '550', retainer_months: bad }).error, L.ERR_RETAINER, JSON.stringify(bad));
  for (const any of [2, '', 'x', 99]) assert.equal(L.run({ ...L.DEFAULTS, retainer: 'none', retainer_months: any }).error, null);
});

test('R7: both invalid shows the hosting error first and flags both fields', () => {
  const r = L.run({ ...L.DEFAULTS, hosting_months: 20, retainer: '300', retainer_months: 1 });
  assert.equal(r.error, L.ERR_HOSTING);
  assert.equal(r.errors.retainer, L.ERR_RETAINER);
  assert.deepEqual(r.items, []);
});

test('R5: money format', () => {
  assert.equal(L.money(0), '$0');
  assert.equal(L.money(540), '$540');
  assert.equal(L.money(1250), '$1,250');
  assert.equal(L.money(10790), '$10,790');
  assert.equal(L.money(1234567), '$1,234,567');
});

test('extreme: everything at the maximum', () => {
  const r = L.run({ size: 'business', seo: true, logo: true, hosting_months: 12, retainer: '550', retainer_months: 12 });
  assert.equal(r.total, 2400 + 600 + 650 + 540 + 6600);
  assert.equal(r.totalDisplay, '$10,790');
});

test('empty input falls back to the defaults', () => {
  assert.equal(L.run({}).totalDisplay, 'From $2,390');
  assert.equal(L.run().totalDisplay, 'From $2,390');
});

test('year strip covers the chosen months from month 1', () => {
  const s = L.yearStrip(L.run({ ...L.DEFAULTS, hosting_months: 6, retainer: '300', retainer_months: 4 }));
  assert.equal(s.hosting.filter(Boolean).length, 6);
  assert.equal(s.retainer.filter(Boolean).length, 4);
  assert.equal(s.hosting.length, 12);
  assert.deepEqual(L.yearStrip(L.run(L.DEFAULTS)).retainer, Array(12).fill(false));
});

test('static example shows the sample run word for word', () => {
  const r = L.run(L.DEFAULTS);
  assert.ok(staticText.includes(r.summary), 'summary');
  for (const x of r.items) {
    assert.ok(staticText.includes(x.label + ' ' + x.display), x.label);
  }
  for (const s of ['Once-off subtotal From $1,850', 'Monthly subtotal $540', 'First-year total From $2,390', L.SMALL_NOTE, L.EXAMPLE_NOTE, L.GST_TEXT,
    L.ERR_HOSTING, L.ERR_RETAINER, L.NO_HOSTING, '$3,650', '$1,440', '$5,090', 'Not in this total'])
    assert.ok(staticText.includes(s), s);
  for (const line of L.NOT_IN_TOTAL) assert.ok(staticText.includes(line), line);
  const inputs = spec.sample_run.inputs;
  for (const k of ['size', 'seo', 'logo', 'retainer']) assert.ok(staticText.includes(inputs[k]), k);
  assert.ok(staticText.includes(L.BUSINESS));
});

test('static example keeps to the contract', () => {
  assert.doesNotMatch(staticHtml, /[\u2013\u2014]/);
  assert.doesNotMatch(staticHtml, /\shidden\b|style=|<form|<script|<template|<noscript|href="#|aria-hidden/);
  for (const c of staticHtml.match(/class="([^"]+)"/g)) {
    for (const name of c.slice(7, -1).split(/\s+/)) assert.ok(name.startsWith('dm-'), name);
  }
  for (const id of staticHtml.match(/\sid="([^"]+)"/g) || []) assert.ok(id.includes('dm-web'), id);
  const words = staticText.split(' ').filter(Boolean).length;
  assert.ok(words >= 120, 'words ' + words);
  for (const bad of spec.terminology.avoid) assert.ok(!staticText.toLowerCase().includes(bad.toLowerCase()), bad);
});
