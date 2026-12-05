// node --test automation/pages/demos/web.test.js
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import * as L from './web.logic.js';

const spec = JSON.parse(readFileSync(fileURLToPath(new URL('../content/web.workflow.json', import.meta.url)), 'utf8'));
const staticHtml = readFileSync(fileURLToPath(new URL('../content/web.demo.html', import.meta.url)), 'utf8');
const unescape = (s) => s.replace(/&amp;/g, '&').replace(/&#39;/g, "'").replace(/&quot;/g, '"');
const textOf = (html) => unescape(html.replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();
const ALL = L.PAGES.flatMap((pages) => L.EXTRAS.flatMap((extras) => L.HOSTING.map((hosting) => ({ pages, extras, hosting }))));

// ── prices and money (R1 to R5) ─────────────────────────────────────────

test('prices are the published prices in the spec', () => {
  const p = spec.prices;
  assert.deepEqual(L.PRICES, { small: p.small_site_from, business: p.business_site_6_to_15_pages, seo: p.seo_foundation_with_build, logo: p.logo, hosting: p.hosting_per_month });
});

test('R5: whole dollars with a thousands comma', () => {
  assert.equal(L.money(0), '$0');
  assert.equal(L.money(540), '$540');
  assert.equal(L.money(2390), '$2,390');
  assert.equal(L.money(10790), '$10,790');
  assert.equal(L.money(1234567), '$1,234,567');
});

// Spec test vectors with no retainer and 0 or 12 months of hosting are the ones this example can reach.
const reachable = spec.test_vectors.filter((v) => v.inputs.retainer == 'none' && [0, 12].includes(v.inputs.hosting_months) && !v.expected.error);
test('the reachable spec test vectors are covered', () => assert.equal(reachable.length, 4));
for (const v of reachable) {
  test(`spec test vector: ${v.name}`, () => {
    const i = v.inputs;
    const input = {
      pages: i.size == 'small' ? 'Up to 5' : '6 to 15',
      extras: i.logo ? 'SEO and logo' : i.seo ? 'SEO' : 'None',
      hosting: i.hosting_months ? '12 months' : 'None',
    };
    const t = L.totals(input);
    assert.equal(t.onceOff, v.expected.once_off);
    assert.equal(t.total, v.expected.total);
    assert.equal(L.result(input).outcome, v.expected.total_display + ' for the first year');
    if (v.expected.no_hosting_prompt) assert.match(L.result(input).next, /ask where the site will be hosted and what that costs/);
  });
}

test('R1 to R3: every total is the sum of its parts, nothing added on top', () => {
  const want = {
    'Up to 5': { None: 1250, 'SEO': 1850, 'SEO and logo': 2500 },
    '6 to 15': { None: 2400, 'SEO': 3000, 'SEO and logo': 3650 },
  };
  for (const [pages, row] of Object.entries(want)) {
    for (const [extras, onceOff] of Object.entries(row)) {
      assert.equal(L.totals({ pages, extras, hosting: '12 months' }).total, onceOff + 540);
      assert.equal(L.totals({ pages, extras, hosting: 'None' }).total, onceOff);
    }
  }
});

test('R4: only the small site is shown as a starting price', () => {
  assert.match(L.result({ ...L.DEFAULTS, pages: 'Up to 5' }).outcome, /^From \$/);
  assert.match(L.result({ ...L.DEFAULTS, pages: '6 to 15' }).outcome, /^\$/);
  assert.match(L.result({ ...L.DEFAULTS, pages: 'Up to 5' }).next, /fixed price is confirmed in writing/);
  assert.match(L.result({ ...L.DEFAULTS, pages: '6 to 15' }).next, /before paying a deposit/);
});

// ── the result ──────────────────────────────────────────────────────────

test('sample run: small site, SEO foundation, 12 months of hosting', () => {
  const r = L.result(L.DEFAULTS);
  const res = spec.sample_run.results;
  assert.equal(r.outcome, res.first_year_total + ' for the first year');
  assert.equal(r.detail, '$1,850 once-off plus ' + res.monthly_subtotal + ' for hosting. No GST is added, as Nunik Co. is not registered for GST.');
  assert.equal(r.site, 'Up to 5 pages: the small business website, from $1,250.');
  assert.equal(r.extras, 'Added: the SEO foundation ($600) and 12 months of hosting and support at $45 a month ($540).');
  assert.equal(r.next, 'Send a short brief. The fixed price is confirmed in writing.');
});

test('business site with a logo and hosting', () => {
  const r = L.result({ pages: '6 to 15', extras: 'SEO and logo', hosting: '12 months' });
  assert.equal(r.site, '6 to 15 pages: the business website, $2,400.');
  assert.equal(r.extras, 'Added: the SEO foundation ($600), a logo ($650) and 12 months of hosting and support at $45 a month ($540).');
  assert.equal(r.outcome, '$4,190 for the first year');
  assert.equal(r.detail, '$3,650 once-off plus $540 for hosting. No GST is added, as Nunik Co. is not registered for GST.');
});

test('R8: no hosting drops the hosting line and asks about hosting', () => {
  const r = L.result({ pages: 'Up to 5', extras: 'None', hosting: 'None' });
  assert.equal(r.extras, 'No extras and no hosting.');
  assert.equal(r.outcome, 'From $1,250 for the first year');
  assert.match(r.detail, /^All of it is once-off\./);
  assert.equal(r.next, 'Send a short brief. The fixed price is confirmed in writing. Also ask where the site will be hosted and what that costs.');
});

test('more than 15 pages: no total, a separate written quote', () => {
  for (const extras of L.EXTRAS) {
    for (const hosting of L.HOSTING) {
      const r = L.result({ pages: 'Over 15', extras, hosting });
      assert.equal(r.site, 'Over 15 pages: not covered by the published prices.');
      assert.equal(r.outcome, 'A written quote, not a set price');
      assert.ok(!/\$\d/.test(r.outcome + r.detail), 'no total for a quote-only site');
      assert.match(r.next, /^Ask for a separate written quote\./);
      assert.equal(/hosted/.test(r.next), hosting == 'None');
      assert.equal(L.totals({ pages: 'Over 15', extras, hosting }).total, null);
    }
  }
});

test('unknown input falls back to the defaults', () => {
  assert.deepEqual(L.result({}), L.result(L.DEFAULTS));
  assert.deepEqual(L.result({ pages: '40', extras: 'Retainer', hosting: '13 months' }), L.result(L.DEFAULTS));
});

test('every combination gives a specific, complete result with no dashes', () => {
  assert.equal(ALL.length, 18);
  const outcomes = new Set();
  for (const input of ALL) {
    const r = L.result(input);
    for (const k of ['site', 'extras', 'outcome', 'detail', 'next', 'say']) {
      assert.ok(r[k] && !/undefined|null|NaN|[{}]/.test(r[k]), `${k} for ${JSON.stringify(input)}`);
      assert.ok(!/[–—]/.test(r[k]));
    }
    assert.ok(r.detail.split(/\s+/).length <= 25);
    outcomes.add(r.outcome);
  }
  assert.equal(outcomes.size, 13, 'each priced choice has its own total, and over 15 pages is one quote');
});

// ── the static example ──────────────────────────────────────────────────

test('the static example is the default result, word for word', () => {
  const r = L.result(L.DEFAULTS);
  const outs = [...staticHtml.matchAll(/data-dm-out="(\w+)">([^<]*)</g)];
  assert.deepEqual(outs.map((m) => m[1]).sort(), ['detail', 'extras', 'next', 'outcome', 'site']);
  for (const [, k, v] of outs) assert.equal(unescape(v), r[k], k);
});

test('the static buttons are the logic choices, defaults checked', () => {
  const groups = Object.fromEntries([...staticHtml.matchAll(/data-dm-key="(\w+)">([\s\S]*?)<\/div>/g)].map((m) => [m[1], m[2]]));
  const want = { pages: L.PAGES, extras: L.EXTRAS, hosting: L.HOSTING };
  assert.deepEqual(Object.keys(groups).sort(), Object.keys(want).sort());
  for (const [k, opts] of Object.entries(want)) {
    const btns = [...groups[k].matchAll(/aria-checked="(true|false)" tabindex="(0|-1)" data-dm-value="([^"]+)">([^<]+)</g)];
    assert.deepEqual(btns.map((b) => [b[3], b[4]]), opts.map((o) => [o, o]), k);
    assert.deepEqual(btns.filter((b) => b[1] == 'true').map((b) => b[3]), [L.DEFAULTS[k]], k);
    for (const b of btns) assert.equal(b[2], b[1] == 'true' ? '0' : '-1');
  }
});

test('static example keeps to the simple pattern', () => {
  const words = textOf(staticHtml).split(' ').length;
  assert.ok(words >= 90 && words <= 160, words + ' words');
  assert.match(staticHtml, /^<div class="dm-root dm-s" id="dm-web" data-demo="web" data-pattern="simple">/);
  assert.equal((staticHtml.match(/class="dm-s-step"/g) || []).length, 3);
  assert.ok(textOf(staticHtml).includes('Example with made-up details. Nothing is sent or saved.'));
  assert.ok(!/data-dm-run|<form|<input|<select|<table|\shidden|style=|[–—]/.test(staticHtml));
  for (const cl of staticHtml.matchAll(/class="([^"]+)"/g)) for (const c of cl[1].split(' ')) assert.match(c, /^dm/);
  for (const id of staticHtml.matchAll(/\sid="([^"]+)"/g)) assert.match(id[1], /^dm-web/);
});
