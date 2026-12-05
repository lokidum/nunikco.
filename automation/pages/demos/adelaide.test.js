// node --test automation/pages/demos/adelaide.test.js
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import * as L from './adelaide.logic.js';

const spec = JSON.parse(readFileSync(fileURLToPath(new URL('../content/adelaide.workflow.json', import.meta.url)), 'utf8'));
const staticHtml = readFileSync(fileURLToPath(new URL('../content/adelaide.demo.html', import.meta.url)), 'utf8');
const unescape = (s) => s.replace(/&amp;/g, '&').replace(/&#39;|&apos;/g, "'").replace(/&quot;/g, '"');
const textOf = (html) => unescape(html.replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();
const ALL = L.PACKAGES.flatMap((p) => L.CARS.flatMap((trans) => L.SUBURBS.map((suburb) => ({ pkg: p.value, trans, suburb }))));
const by = Object.fromEntries(spec.inputs.map((i) => [i.id, i]));

// ── spec agreement ──────────────────────────────────────────────────────

test('choices are the spec options, with its defaults', () => {
  assert.deepEqual(L.PACKAGES.map((p) => p.label), by.pkg.options);
  for (const p of L.PACKAGES) {
    const row = spec.package_table[p.value];
    assert.equal(p.button, { 1: 'One', 5: 'Five', 10: 'Ten' }[row.lessons]);
    assert.deepEqual([p.label, p.phrase, p.lessons, p.price], [row.label, row.phrase, row.lessons, row.example_price_aud]);
  }
  assert.deepEqual(L.CARS, by.trans.options);
  assert.deepEqual(L.TRANS_PHRASE, spec.phrase_tables.transmission);
  for (const s of L.SUBURBS) assert.ok(by.suburb.options.includes(s), s);
  assert.equal(L.OTHER, 'Somewhere else');
  assert.deepEqual(Object.keys(L.SUBURB_BUTTON), L.SUBURBS);
  assert.equal(L.PACKAGES.find((p) => p.value == L.DEFAULTS.pkg).label, by.pkg.default);
  assert.equal(L.DEFAULTS.trans, by.trans.default);
  assert.equal(L.DEFAULTS.suburb, by.suburb.default);
  assert.equal(L.NAME, by.name.default);
  assert.equal(L.DAY, spec.phrase_tables.day[by.day.default]);
  assert.ok(spec.messages.find((m) => m.id == 'customer_prefill').text.endsWith(L.CLOSE));
});

// ── the message (R2 to R6) ──────────────────────────────────────────────

test('sample run message, word for word', () => {
  assert.equal(L.result(L.DEFAULTS).text, spec.sample_run.results.message);
});

for (const v of spec.test_vectors.filter((x) => x.inputs.name == 'Sam' && x.inputs.day == by.day.default)) {
  test('spec test vector: ' + (v.case || 'sample run'), () => {
    assert.equal(L.message(v.inputs.pkg, v.inputs.trans, v.inputs.suburb), v.message);
  });
}

test('R4: a listed suburb is named in the message', () => {
  assert.equal(L.message('single', 'Manual', 'Glenelg'),
    "Hi, it's Sam. I'd like to book a single lesson in a manual car, picking up in Glenelg. I'm free on weekdays after 4 pm. What is your first available time?");
});

test('R5: somewhere else asks the question and names no suburb', () => {
  const m = L.message('ten', 'Manual', 'Somewhere else');
  assert.equal(m, "Hi, it's Sam. I'd like to book the ten-lesson pack in a manual car. My suburb isn't on your list, do you cover it? I'm free on weekdays after 4 pm. What is your first available time?");
  assert.ok(!/Somewhere|picking up/.test(m));
});

test('R1: the price is never in the message', () => {
  for (const input of ALL) assert.ok(!/\$|\d{2,}/.test(L.result(input).text.replace('4 pm', '')));
});

// ── the result (R11, R12) ───────────────────────────────────────────────

test('default: a ready request from Marion, office offers times and confirms payment', () => {
  const r = L.result(L.DEFAULTS);
  assert.equal(r.pick, 'the five-lesson pack ($350, an example price)');
  assert.equal(r.outcome, 'A booking request from Marion, ready to answer');
  assert.match(r.detail, /Tuesday 4:30 pm or Thursday 5:00 pm/); // school_reply_listed times
  assert.equal(r.office, 'Offer two times with an automatic instructor and confirm how the pack is paid.');
});

test('single lesson: the office mentions the packs instead of payment', () => {
  const r = L.result({ ...L.DEFAULTS, pkg: 'single' });
  assert.equal(r.pick, 'a single lesson ($75, an example price)');
  assert.equal(r.office, 'Offer two times with an automatic instructor and mention the packs.');
});

test('car type changes the instructor the office offers', () => {
  assert.match(L.result({ ...L.DEFAULTS, trans: 'Manual' }).office, /with a manual instructor/);
  assert.match(L.result({ ...L.DEFAULTS, suburb: 'Somewhere else', trans: 'Manual' }).office, /with a manual instructor/);
});

test('somewhere else: a question first, the office checks the suburb', () => {
  const r = L.result({ ...L.DEFAULTS, suburb: 'Somewhere else' });
  assert.equal(r.outcome, "A question first: do you cover Sam's suburb?");
  assert.match(r.detail, /two times or an honest no/); // school_reply_other
  assert.equal(r.office, 'Check you cover the suburb, then offer two times with an automatic instructor or say no.');
});

test('unknown input falls back to the defaults', () => {
  assert.deepEqual(L.result({}), L.result(L.DEFAULTS));
  assert.deepEqual(L.result({ pkg: 'twenty', trans: 'Electric', suburb: 'Perth' }), L.result(L.DEFAULTS));
});

test('every combination gives complete, distinct, short sentences with no dashes', () => {
  const seen = new Set();
  for (const input of ALL) {
    const r = L.result(input);
    for (const k of ['pick', 'text', 'outcome', 'detail', 'office', 'say']) {
      assert.ok(r[k] && !/[{}]|undefined|null/.test(r[k]), k + ' ' + JSON.stringify(input));
      assert.ok(!/[–—]/.test(r[k]));
    }
    assert.ok(r.detail.split(/\s+/).length <= 25);
    assert.ok(r.office.split(/\s+/).length <= 25);
    seen.add(r.text + r.office);
  }
  assert.equal(seen.size, ALL.length, 'every combination has its own result');
});

// ── the static example ──────────────────────────────────────────────────

test('the static example is the default result, word for word', () => {
  const r = L.result(L.DEFAULTS);
  const outs = [...staticHtml.matchAll(/data-dm-out="(\w+)">([^<]*)</g)];
  assert.deepEqual(outs.map((m) => m[1]).sort(), ['detail', 'office', 'outcome', 'pick', 'text']);
  for (const [, k, v] of outs) assert.equal(unescape(v), r[k], k);
});

test('the static buttons are the logic choices, defaults checked', () => {
  const groups = Object.fromEntries([...staticHtml.matchAll(/data-dm-key="(\w+)">([\s\S]*?)<\/div>/g)].map((m) => [m[1], m[2]]));
  const want = { pkg: L.PACKAGES.map((p) => [p.value, p.button]), trans: L.CARS.map((c) => [c, c]), suburb: L.SUBURBS.map((s) => [s, L.SUBURB_BUTTON[s]]) };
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
  assert.match(staticHtml, /^<div class="dm-root dm-s" id="dm-adelaide" data-demo="adelaide" data-pattern="simple">/);
  assert.equal((staticHtml.match(/class="dm-s-step"/g) || []).length, 3);
  assert.ok(textOf(staticHtml).includes('Example with made-up details. Nothing is sent or saved.'));
  assert.ok(!/data-dm-run|<form|<input|<select|<a\s|wa\.me|\shidden|style=|[–—]/.test(staticHtml));
  for (const cl of staticHtml.matchAll(/class="([^"]+)"/g)) for (const c of cl[1].split(' ')) assert.match(c, /^dm/);
  for (const id of staticHtml.matchAll(/\sid="([^"]+)"/g)) assert.match(id[1], /^dm-adelaide/);
});
