// node --test automation/pages/demos/cleaning.test.js
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import * as L from './cleaning.logic.js';

const spec = JSON.parse(readFileSync(fileURLToPath(new URL('../content/cleaning.workflow.json', import.meta.url)), 'utf8'));
const staticHtml = readFileSync(fileURLToPath(new URL('../content/cleaning.demo.html', import.meta.url)), 'utf8');
const unescape = (s) => s.replace(/&amp;/g, '&').replace(/&#39;/g, "'").replace(/&quot;/g, '"');
const textOf = (html) => unescape(html.replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();
const ALL = L.SERVICES.flatMap((s) => L.SIZES.flatMap((z) => L.KEYS.map((k) => ({ service: s.value, size: z.value, key: k.value }))));
const byId = Object.fromEntries(spec.inputs.map((i) => [i.id, i]));

// ── spec agreement ──────────────────────────────────────────────────────

test('choices are spec options, with the spec defaults', () => {
  for (const s of L.SERVICES) assert.ok(byId.service.options.includes(s.value));
  for (const k of L.KEYS) assert.ok(byId.key.options.includes(k.spec));
  assert.equal(L.DEFAULTS.service, byId.service.default);
  assert.equal(L.KEYS.find((k) => k.value == L.DEFAULTS.key).spec, byId.key.default);
  assert.equal(L.NAME, spec.sample_run.customer_first_name);
  for (const s of L.SERVICES) assert.equal(L.FREQUENCY[s.value], byId.frequency.default_by_service[s.value]);
});

test('each size button stands for spec options, typical home being the sample run', () => {
  for (const sz of Object.values(L.SIZE_INPUTS.home)) {
    assert.ok(byId.bedrooms.options.includes(sz.bedrooms));
    assert.ok(byId.bathrooms.options.includes(sz.bathrooms));
    assert.ok(byId.storeys.options.includes(sz.storeys));
  }
  for (const sz of Object.values(L.SIZE_INPUTS.commercial)) {
    assert.ok(byId.area.options.includes(sz.area));
    assert.ok(byId.toilets.options.includes(sz.toilets));
  }
  const run = spec.sample_run.inputs;
  assert.deepEqual(L.SIZE_INPUTS.home.Typical, { bedrooms: run.bedrooms, bathrooms: run.bathrooms, storeys: run.storeys });
  assert.equal(L.SIZE_INPUTS.commercial.Typical.area, byId.area.default);
  assert.equal(L.SIZE_INPUTS.commercial.Typical.toilets, byId.toilets.default);
});

test('R5: size lines match the spec test vectors', () => {
  assert.equal(L.sizeLine('Regular home clean', 'Typical'), spec.sample_run.results.size);
  assert.equal(L.sizeLine('Regular home clean', 'Very large'), spec.test_vectors[3].expected.size);
  assert.equal(L.sizeLine('Commercial clean', 'Very large'), spec.test_vectors[4].expected.size);
  assert.equal(L.sizeLine('Commercial clean', 'Typical'), '100 to 300 square metres, 3 to 5 toilets');
});

// ── the rules ───────────────────────────────────────────────────────────

test('R6: very large is photos or visit first, otherwise any question means quote after answers', () => {
  for (const input of ALL) {
    const s = L.scope(input);
    const want = input.size == 'Very large' ? 'Photos or visit first' : s.qs.length ? 'Quote after answers' : 'Ready to quote';
    assert.equal(s.status, want, JSON.stringify(input));
  }
  assert.deepEqual(L.scope({ ...L.DEFAULTS, key: 'Someone on site' }).qs, []);
});

test('R7: questions come in the fixed order and only when their condition holds', () => {
  assert.deepEqual(L.scope(L.DEFAULTS).qs, ['Lockbox']);
  assert.deepEqual(L.scope({ service: 'Regular home clean', size: 'Very large', key: 'Someone on site' }).qs, ['size_home', 'height']);
  assert.deepEqual(L.scope({ service: 'End of lease clean', size: 'Typical', key: 'Agent' }).qs,
    ['Agent', 'eol_report', 'eol_dates']);
  assert.deepEqual(L.scope({ service: 'End of lease clean', size: 'Very large', key: 'Lockbox' }).qs,
    ['Lockbox', 'size_home', 'height', 'eol_report', 'eol_dates']);
  assert.deepEqual(L.scope({ service: 'Commercial clean', size: 'Typical', key: 'Someone on site' }).qs, ['commercial_site']);
  assert.deepEqual(L.scope({ service: 'Commercial clean', size: 'Very large', key: 'Agent' }).qs,
    ['Agent', 'size_commercial', 'commercial_site']);
});

test('every question the logic can raise is a spec question', () => {
  const w = spec.question_wording;
  const known = { Lockbox: w.key['Lockbox or hidden key'], Agent: w.key['Key with agent or building manager'], size_home: w.size_home, height: w.height, size_commercial: w.size_commercial,
    eol_report: w.eol_report, eol_dates: w.eol_dates, commercial_site: w.commercial_site };
  for (const id of Object.keys(L.NEEDS)) assert.ok(known[id], id);
});

// ── the result ──────────────────────────────────────────────────────────

test('default: a regular home with a lockbox needs one answer', () => {
  assert.deepEqual(L.result(L.DEFAULTS), {
    brief: 'Regular home clean, fortnightly. 3 bedrooms, 2 bathrooms, two storeys. Key in a lockbox.',
    outcome: 'Quote after one answer',
    detail: 'The brief lists the one thing still missing: the lockbox code.',
    office: 'Ask Sam, then write the quote.',
    say: 'Quote after one answer. Office: Ask Sam, then write the quote.',
  });
});

test('someone there and a typical home: ready to quote', () => {
  const r = L.result({ ...L.DEFAULTS, key: 'Someone on site' });
  assert.equal(r.outcome, 'Ready to quote');
  assert.equal(r.office, 'Write the quote.');
});

test('very large: photos or visit first, then the other questions', () => {
  const r = L.result({ service: 'End of lease clean', size: 'Very large', key: 'Lockbox' });
  assert.equal(r.outcome, 'Photos or visit first');
  assert.match(r.detail, /photos or a floor plan, or a short visit/);
  assert.equal(r.office, 'Check the photos or visit, ask the four other questions on the brief, then quote.');
  const c = L.result({ service: 'Commercial clean', size: 'Very large', key: 'Someone on site' });
  assert.match(c.detail, /floor plan and a site visit/);
  assert.equal(c.office, 'Visit the site, ask the one other question on the brief, then quote.');
  assert.equal(c.brief, 'Commercial clean, three nights a week. Over 1000 square metres, 6 or more toilets. Someone is there to let the team in.');
});

test('end of lease always asks for the condition report and dates', () => {
  const r = L.result({ service: 'End of lease clean', size: 'Typical', key: 'Someone on site' });
  assert.equal(r.outcome, 'Quote after two answers');
  assert.equal(r.detail, 'The brief lists the two things still missing: the entry condition report and the move-out and key return dates.');
  assert.match(r.brief, /^End of lease clean, one-off\./);
});

test('unknown input falls back to the defaults', () => {
  assert.deepEqual(L.result({}), L.result(L.DEFAULTS));
  assert.deepEqual(L.result({ service: 'Window clean', size: 'Huge', key: 'Doormat' }), L.result(L.DEFAULTS));
});

test('every combination gives short, complete sentences with no dashes, prices or times', () => {
  const seen = new Set();
  for (const input of ALL) {
    const r = L.result(input);
    for (const k of ['brief', 'outcome', 'detail', 'office', 'say']) {
      assert.ok(r[k] && !/[{}]|undefined|null|NaN/.test(r[k]), `${k} for ${JSON.stringify(input)}`);
      assert.ok(!/[–—]/.test(r[k]));
      assert.ok(!/\$|\bhours? of\b|\bminutes?\b/.test(r[k]));
    }
    assert.ok(r.detail.split(/\s+/).length <= 30, r.detail);
    assert.ok(r.office.split(/\s+/).length <= 16, r.office);
    seen.add(r.brief + r.outcome + r.detail + r.office);
  }
  assert.equal(seen.size, ALL.length, 'every combination reads differently');
});

// ── the static example ──────────────────────────────────────────────────

test('the static example is the default result, word for word', () => {
  const r = L.result(L.DEFAULTS);
  const outs = [...staticHtml.matchAll(/data-dm-out="(\w+)">([^<]*)</g)];
  assert.deepEqual(outs.map((m) => m[1]).sort(), ['brief', 'detail', 'office', 'outcome']);
  for (const [, k, v] of outs) assert.equal(unescape(v), r[k], k);
});

test('the static buttons are the logic choices, defaults checked', () => {
  const groups = Object.fromEntries([...staticHtml.matchAll(/data-dm-key="(\w+)">([\s\S]*?)<\/div>/g)].map((m) => [m[1], m[2]]));
  const want = { service: L.SERVICES, size: L.SIZES, key: L.KEYS };
  assert.deepEqual(Object.keys(groups).sort(), Object.keys(want).sort());
  for (const [k, opts] of Object.entries(want)) {
    const btns = [...groups[k].matchAll(/aria-checked="(true|false)" tabindex="(0|-1)" data-dm-value="([^"]+)">([^<]+)</g)];
    assert.deepEqual(btns.map((b) => [b[3], b[4]]), opts.map((o) => [o.value, o.label]), k);
    assert.deepEqual(btns.filter((b) => b[1] == 'true').map((b) => b[3]), [L.DEFAULTS[k]], k);
    for (const b of btns) assert.equal(b[2], b[1] == 'true' ? '0' : '-1');
  }
});

test('static example keeps to the simple pattern', () => {
  const words = textOf(staticHtml).split(' ').length;
  assert.ok(words >= 90 && words <= 160, words + ' words');
  assert.match(staticHtml, /^<div class="dm-root dm-s" id="dm-cleaning" data-demo="cleaning" data-pattern="simple">/);
  assert.equal((staticHtml.match(/class="dm-s-step"/g) || []).length, 3);
  assert.ok(textOf(staticHtml).includes('Example with made-up details. Nothing is sent or saved.'));
  assert.ok(!/data-dm-run|<form|<input|<select|\shidden|style=|[–—]/.test(staticHtml));
  for (const cl of staticHtml.matchAll(/class="([^"]+)"/g)) for (const c of cl[1].split(' ')) assert.match(c, /^dm/);
  for (const id of staticHtml.matchAll(/\sid="([^"]+)"/g)) assert.match(id[1], /^dm-cleaning/);
});
