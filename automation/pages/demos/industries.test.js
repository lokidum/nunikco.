// node --test automation/pages/demos/industries.test.js
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import * as L from './industries.logic.js';

const spec = JSON.parse(readFileSync(fileURLToPath(new URL('../content/industries.workflow.json', import.meta.url)), 'utf8'));
const staticHtml = readFileSync(fileURLToPath(new URL('../content/industries.demo.html', import.meta.url)), 'utf8');
const unescape = (s) => s.replace(/&amp;/g, '&').replace(/&#39;/g, "'").replace(/&quot;/g, '"');
const textOf = (html) => unescape(html.replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();
const ALL = L.REACH.flatMap((r) => L.PLACE.map((p) => ({ reach: r.value, place: p.value })));

// ── spec agreement ──────────────────────────────────────────────────────

test('the choices are the spec ids for q1 and q3', () => {
  const byId = Object.fromEntries(spec.inputs.map((i) => [i.id, i]));
  assert.deepEqual(L.REACH.map((x) => x.value), byId.q1.options.map((o) => o.id));
  assert.deepEqual(L.PLACE.map((x) => x.value), byId.q3.options.map((o) => o.id));
});

test('the sentences are word for word the spec hub_lead, hub_place and hub_sentence', () => {
  assert.deepEqual(L.LEAD, spec.hub_lead);
  assert.deepEqual(L.WHERE, spec.hub_place);
  for (const [place, hub] of Object.entries(L.HUB)) {
    assert.equal(hub.path, spec.routes.q3_to_hub[place]);
    assert.equal(hub.label, spec.hub_sentence[hub.path].label);
    assert.equal(hub.text, spec.hub_sentence[hub.path].text);
  }
});

test('the pages to read are the spec routes, with the spec labels, in spec order', () => {
  for (const [reach, pages] of Object.entries(L.PAGES)) {
    assert.deepEqual(pages.map(([p]) => p), Object.values(spec.routes.q2_to_page[reach]));
    for (const [path, label] of pages) assert.equal(label, spec.reasons[path].label);
  }
});

test('spec test vectors that end on a hub: same hub and the same match sentence (R4, R5)', () => {
  for (const v of spec.test_vectors.filter((x) => x.inputs.q3 && x.expected.page)) {
    const r = L.result({ reach: v.inputs.q1, place: v.inputs.q3 });
    assert.equal(r.outcome, 'Start with ' + v.expected.label);
    assert.equal(r.match + ' ' + r.detail, v.expected.reason);
  }
});

test('spec test vectors that end on a niche page: that page is named in its hub', () => {
  for (const v of spec.test_vectors.filter((x) => !x.inputs.q3 && x.expected.page)) {
    const place = Object.entries(spec.routes.q3_to_hub).find(([, hub]) => v.expected.page.startsWith(hub))[0];
    const r = L.result({ reach: v.inputs.q1, place });
    assert.ok(r.next.includes(v.expected.label), v.note);
  }
});

// ── the rules ───────────────────────────────────────────────────────────

test('where the work happens chooses the hub, whatever the first move (R4)', () => {
  for (const input of ALL) assert.equal(L.result(input).outcome, 'Start with ' + L.HUB[input.place].label);
});

test('list wording', () => {
  assert.equal(L.either([]), '');
  assert.equal(L.either(['A']), 'A');
  assert.equal(L.either(['A', 'B']), 'A or B');
  assert.equal(L.either(['A', 'B', 'C', 'D']), 'A, B, C or D');
});

test('the default: in a hurry, at their place', () => {
  const r = L.result(L.DEFAULTS);
  assert.equal(r.match, "Your customers reach you in a hurry and the work happens at the customer's property.");
  assert.equal(r.outcome, 'Start with Trades');
  assert.equal(r.next, 'Electrical or Plumbing.');
});

test('each combination names the right pages', () => {
  const want = {
    'urgent property': 'Electrical or Plumbing.',
    'urgent venue': 'any of its pages. None starts with an urgent call yet.',
    'urgent vehicle': 'Towing.',
    'reservation property': 'Pest Control.',
    'reservation venue': 'Restaurants, Hotels, Salons or Massage Therapy.',
    'reservation vehicle': 'Mechanics or Car Detailing.',
    'quote property': 'Cleaning or Landscaping.',
    'quote venue': 'Travel Agencies.',
    'quote vehicle': 'Removalists or Scratch and Dent Repair.',
  };
  for (const input of ALL) assert.equal(L.result(input).next, want[input.reach + ' ' + input.place]);
});

test('unknown input falls back to the defaults', () => {
  assert.deepEqual(L.result({}), L.result(L.DEFAULTS));
  assert.deepEqual(L.result({ reach: 'table', place: 'moon' }), L.result(L.DEFAULTS));
});

test('every combination gives short, complete sentences with no dashes', () => {
  for (const input of ALL) {
    const r = L.result(input);
    for (const k of ['match', 'outcome', 'detail', 'next', 'say']) {
      assert.ok(r[k] && !/[{}]|undefined/.test(r[k]), `${k} for ${JSON.stringify(input)}`);
      assert.ok(!/[–—]/.test(r[k]));
    }
    assert.ok(r.detail.split(/\s+/).length <= 25);
  }
});

// ── the static example ──────────────────────────────────────────────────

test('the static example is the default result, word for word', () => {
  const r = L.result(L.DEFAULTS);
  const outs = [...staticHtml.matchAll(/data-dm-out="(\w+)">([^<]*)</g)];
  assert.deepEqual(outs.map((m) => m[1]).sort(), ['detail', 'match', 'next', 'outcome']);
  for (const [, k, v] of outs) assert.equal(unescape(v), r[k], k);
});

test('the static buttons are the logic choices, defaults checked', () => {
  const groups = Object.fromEntries([...staticHtml.matchAll(/data-dm-key="(\w+)">([\s\S]*?)<\/div>/g)].map((m) => [m[1], m[2]]));
  const want = { reach: L.REACH.map((x) => [x.value, x.label]), place: L.PLACE.map((x) => [x.value, x.label]) };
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
  assert.match(staticHtml, /^<div class="dm-root dm-s" id="dm-industries" data-demo="industries" data-pattern="simple">/);
  assert.equal((staticHtml.match(/class="dm-s-step"/g) || []).length, 3);
  assert.ok(textOf(staticHtml).includes('Example with made-up details. Nothing is sent or saved.'));
  assert.ok(!/data-dm-run|<form|<input|<select|\shidden|style=|[–—]/.test(staticHtml));
  for (const cl of staticHtml.matchAll(/class="([^"]+)"/g)) for (const c of cl[1].split(' ')) assert.match(c, /^dm/);
  for (const id of staticHtml.matchAll(/\sid="([^"]+)"/g)) assert.match(id[1], /^dm-industries/);
});
