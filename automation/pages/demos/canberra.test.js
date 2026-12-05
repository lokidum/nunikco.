// node --test automation/pages/demos/canberra.test.js
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import * as L from './canberra.logic.js';

const spec = JSON.parse(readFileSync(fileURLToPath(new URL('../content/canberra.workflow.json', import.meta.url)), 'utf8'));
const staticHtml = readFileSync(fileURLToPath(new URL('../content/canberra.demo.html', import.meta.url)), 'utf8');
const unescape = (s) => s.replace(/&amp;/g, '&').replace(/&#39;/g, "'").replace(/&quot;/g, '"');
const textOf = (html) => unescape(html.replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();
const ALL = L.LOOKS.flatMap((look) => L.PLACES.flatMap((place) => L.CONTACTS.map((contact) => ({ look, place, contact }))));
const stop = (id) => spec.sample_run.stops.find((s) => s.id == id);
const quotes = (id) => stop(id).sees.map((x) => x.text).join(' ') + ' ' + stop(id).note;
const KEYS = ['find', 'where', 'outcome', 'detail', 'you', 'say'];

// ── facts come from the live pages (the spec's quotes) ──────────────────

test('every fact is quoted in the spec', () => {
  assert.match(quotes('first-screen'), /start at \$1,250, with no GST on top and no lock-in contract/);
  assert.ok(quotes('first-screen').includes(L.PRICE_FROM));
  assert.match(quotes('proof'), /Both are owner-run driving schools in Adelaide\./);
  assert.match(quotes('calendar'), /If you are in the ACT, we will come to you\. If you are remote, the link below picks a fifteen minute window\./);
  assert.match(quotes('calendar'), /Coffee in Canberra\./);
  assert.ok(quotes('calendar').includes('Email ' + L.EMAIL + ' with two times that suit and we will confirm one.'));
  assert.ok(quotes('calendar').includes(L.CALL_GIVES));
  assert.match(quotes('calendar'), /No pitch deck\. No obligation\./);
  assert.ok(quotes('brief').includes(L.BRIEF_REPLY));
  assert.match(quotes('brief'), /Six short screens, about a minute\./);
  assert.match(quotes('brief'), /What is the one thing you want fixed\?/);
  assert.match(quotes('brief'), /at least 10 words/);
});

// ── the rules ───────────────────────────────────────────────────────────

test('default: price first, in the ACT, books a call', () => {
  const r = L.result(L.DEFAULTS);
  assert.match(r.find, /from \$1,250, with no GST on top and no lock-in contract/);
  assert.equal(r.where, 'You are in the ACT, so we will come to you for a coffee.');
  assert.equal(r.outcome, 'Coffee in Canberra, or a fifteen minute call');
  assert.equal(r.you, 'Pick a time that suits.');
});

test('past results says the clients are in Adelaide, not Canberra', () => {
  const r = L.result({ ...L.DEFAULTS, look: 'Past results' });
  assert.match(r.find, /Adelaide, not Canberra/);
  assert.doesNotMatch(r.find, /\$/);
});

test('outside the ACT: a call in your own timezone, no coffee', () => {
  const r = L.result({ ...L.DEFAULTS, place: 'Outside the ACT' });
  assert.match(r.where, /fifteen minute window/);
  assert.equal(r.outcome, 'A fifteen minute call, in your own timezone');
  assert.doesNotMatch(r.outcome + r.where, /coffee/i);
});

test('write a brief: six screens, reply within one working day, ten words needed', () => {
  for (const place of L.PLACES) {
    const r = L.result({ ...L.DEFAULTS, place, contact: 'Write a brief' });
    assert.equal(r.outcome, 'A brief sent in about a minute');
    assert.ok(r.detail.endsWith(L.BRIEF_REPLY));
    assert.match(r.you, /ten words/);
  }
});

test('calendar will not load: the email fallback', () => {
  for (const place of L.PLACES) {
    const r = L.result({ ...L.DEFAULTS, place, contact: 'Calendar will not load' });
    assert.equal(r.outcome, 'An email instead of the calendar');
    assert.match(r.detail, /email hello@nunik\.co with two times that suit/);
    assert.equal(r.you, 'Send two times that suit.');
  }
});

test('unknown input falls back to the defaults', () => {
  assert.deepEqual(L.result({}), L.result(L.DEFAULTS));
  assert.deepEqual(L.result({ look: 'Reviews', place: 'Mars', contact: 'Fax' }), L.result(L.DEFAULTS));
});

test('every combination gives short, complete, distinct sentences with no dashes or banned words', () => {
  const seen = new Set();
  for (const input of ALL) {
    const r = L.result(input);
    for (const k of KEYS) {
      assert.ok(r[k] && typeof r[k] == 'string', `${k} for ${JSON.stringify(input)}`);
      assert.ok(!/[–—{}]/.test(r[k]), k);
      for (const w of spec.terminology.avoid) assert.ok(!r[k].toLowerCase().includes(w), w);
    }
    assert.ok(r.detail.split(/\s+/).length <= 25);
    const shown = KEYS.filter((k) => k != 'say').map((k) => r[k]).join('|');
    assert.ok(!seen.has(shown), 'two combinations look the same: ' + JSON.stringify(input));
    seen.add(shown);
  }
  assert.equal(seen.size, 12);
});

// ── the static example ──────────────────────────────────────────────────

test('the static example is the default result, word for word', () => {
  const r = L.result(L.DEFAULTS);
  const outs = [...staticHtml.matchAll(/data-dm-out="(\w+)">([^<]*)</g)];
  assert.deepEqual(outs.map((m) => m[1]).sort(), ['detail', 'find', 'outcome', 'where', 'you']);
  for (const [, k, v] of outs) assert.equal(unescape(v), r[k], k);
});

test('the static buttons are the logic choices, defaults checked', () => {
  const groups = Object.fromEntries([...staticHtml.matchAll(/data-dm-key="(\w+)">([\s\S]*?)<\/div>/g)].map((m) => [m[1], m[2]]));
  const want = { look: L.LOOKS, place: L.PLACES, contact: L.CONTACTS };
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
  assert.match(staticHtml, /^<div class="dm-root dm-s" id="dm-canberra" data-demo="canberra" data-pattern="simple">/);
  assert.equal((staticHtml.match(/class="dm-s-step"/g) || []).length, 3);
  assert.ok(textOf(staticHtml).includes('Example with real details from our own site. Nothing is sent or saved.'));
  assert.ok(!/data-dm-run|<form|<input|<select|<a\s|\shidden|style=|[–—]/.test(staticHtml));
  for (const cl of staticHtml.matchAll(/class="([^"]+)"/g)) for (const c of cl[1].split(' ')) assert.match(c, /^dm/);
  for (const id of staticHtml.matchAll(/\sid="([^"]+)"/g)) assert.match(id[1], /^dm-canberra/);
});
