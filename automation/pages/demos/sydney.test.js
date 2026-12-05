// node --test automation/pages/demos/sydney.test.js
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import * as L from './sydney.logic.js';

const spec = JSON.parse(readFileSync(fileURLToPath(new URL('../content/sydney.workflow.json', import.meta.url)), 'utf8'));
const staticHtml = readFileSync(fileURLToPath(new URL('../content/sydney.demo.html', import.meta.url)), 'utf8');
const unescape = (s) => s.replace(/&amp;/g, '&').replace(/&#39;/g, "'").replace(/&quot;/g, '"');
const textOf = (html) => unescape(html.replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();
const ALL = L.PLACES.flatMap((p) => L.SENDS.map((sends) => ({ place: p.value, sends })));
const msg = (channel) => spec.messages.find((m) => m.channel == channel).text;

// ── rules (S2 to S4) ────────────────────────────────────────────────────

test('S2 and S4: suburbs are tidied, then the first row that lists them wins', () => {
  assert.equal(L.route('Parramatta').team, 'West team');
  assert.equal(L.route(' mosman ').team, 'North team');
  assert.equal(L.route('  MANLY').team, 'North team');
  assert.equal(L.route('Cronulla').team, 'South team');
  assert.equal(L.route('Cronulla Beach'), null);
  assert.equal(L.route('Newcastle'), null);
  assert.equal(L.route('   '), null);
  const overlap = L.AREAS.map((a) => (a.area == 'North' ? { ...a, suburbs: [...a.suburbs, 'Parramatta'] } : a));
  assert.equal(L.route('Parramatta', overlap).team, 'West team');
  const noSouth = L.AREAS.map((a) => (a.area == 'South' ? { ...a, suburbs: [] } : a));
  assert.equal(L.route('Cronulla', noSouth), null);
});

test('S3: the window includes its boundary and the repeat used here is inside it', () => {
  assert.equal(L.isDuplicate(2880), true);
  assert.equal(L.isDuplicate(2881), false);
  assert.equal(L.isDuplicate(1445, 24), false);
  assert.equal(L.isDuplicate(L.REPEAT_GAP_MINUTES), true);
  assert.equal(L.REPEAT_GAP_MINUTES, 1920 - 490, 'enquiry 4 minus enquiry 1 in the spec');
});

// ── spec agreement ──────────────────────────────────────────────────────

test('areas, window, people and jobs come from the spec', () => {
  const byId = Object.fromEntries(spec.inputs.map((i) => [i.id, i]));
  assert.deepEqual(L.AREAS, byId.areas.default);
  assert.equal(String(L.WINDOW_HOURS), byId.window_hours.default);
  for (const p of L.PLACES) {
    const e = byId.enquiries.default.find((x) => L.tidy(x.suburb).toLowerCase() == p.value.toLowerCase());
    assert.ok(e, p.value);
    assert.equal(p.name, e.name);
    assert.equal(p.job, e.job);
  }
  assert.equal(L.BUSINESS, spec.example_business);
});

test('the two messages are word for word the spec', () => {
  assert.equal(L.ROUTED, msg('Customer confirmation'));
  assert.equal(L.OUT_OF_AREA, msg('Customer reply, out of area'));
});

// ── the result ──────────────────────────────────────────────────────────

test('sample run: Priya in Parramatta goes to the West team, the office does nothing', () => {
  const r = L.result(L.DEFAULTS);
  assert.match(spec.sample_run.results['1'], /routed to West team/);
  assert.equal(r.outcome, 'Sent to the West team');
  assert.equal(r.office, 'Nothing.');
  assert.equal(r.msg, 'Hi Priya, thanks for your enquiry about gutter clean in Parramatta. Our West team will be in touch. This is an example message from Example Property Services.');
});

test('each listed suburb reaches its own team', () => {
  assert.equal(L.result({ ...L.DEFAULTS, place: 'Mosman' }).outcome, 'Sent to the North team');
  assert.equal(L.result({ ...L.DEFAULTS, place: 'Cronulla' }).outcome, 'Sent to the South team');
  assert.match(L.result({ ...L.DEFAULTS, place: 'Mosman' }).msg, /^Hi Dana, .* fence repair in Mosman\. Our North team/);
});

test('out of area: no team, the out-of-area reply, the office checks the list (S7)', () => {
  const r = L.result({ ...L.DEFAULTS, place: 'Newcastle' });
  assert.equal(r.outcome, 'Turned away politely');
  assert.match(r.happens, /not on any list, so no team is told/);
  assert.equal(r.msg, L.OUT_OF_AREA.replace('{first_name}', 'Mei').replace('{suburb}', 'Newcastle'));
  assert.match(r.office, /places you do not cover/);
});

test('sends it twice: caught as a repeat, nobody told twice, the first reply unchanged (S3)', () => {
  for (const p of L.PLACES) {
    const once = L.result({ place: p.value, sends: L.SENDS[0] });
    const twice = L.result({ place: p.value, sends: L.SENDS[1] });
    assert.equal(twice.msg, once.msg);
    assert.equal(twice.happens, once.happens);
    assert.equal(twice.outcome, once.outcome + ', just once');
    assert.match(twice.detail, /inside 48 hours .* caught as a repeat/);
  }
  assert.equal(L.result({ place: 'Parramatta', sends: L.SENDS[1] }).office, 'Nothing. The repeat is listed in case you want to look.');
});

test('unknown input falls back to the defaults', () => {
  assert.deepEqual(L.result({}), L.result(L.DEFAULTS));
  assert.deepEqual(L.result({ place: 'Bondi', sends: 'Never' }), L.result(L.DEFAULTS));
});

test('every combination gives short, complete, distinct sentences with no dashes', () => {
  const seen = new Set();
  for (const input of ALL) {
    const r = L.result(input);
    for (const k of ['happens', 'msg', 'outcome', 'detail', 'office', 'say']) {
      assert.ok(r[k] && !/[{}]/.test(r[k]), `${k} for ${JSON.stringify(input)}`);
      assert.ok(!/[–—]/.test(r[k]));
    }
    assert.ok(r.detail.split(/\s+/).length <= 30, r.detail);
    seen.add(r.outcome + r.msg);
  }
  assert.equal(seen.size, ALL.length);
});

// ── the static example ──────────────────────────────────────────────────

test('the static example is the default result, word for word', () => {
  const r = L.result(L.DEFAULTS);
  const outs = [...staticHtml.matchAll(/data-dm-out="(\w+)">([^<]*)</g)];
  assert.deepEqual(outs.map((m) => m[1]).sort(), ['detail', 'happens', 'msg', 'office', 'outcome']);
  for (const [, k, v] of outs) assert.equal(unescape(v), r[k], k);
});

test('the static buttons are the logic choices, defaults checked', () => {
  const groups = Object.fromEntries([...staticHtml.matchAll(/data-dm-key="(\w+)">([\s\S]*?)<\/div>/g)].map((m) => [m[1], m[2]]));
  const want = { place: L.PLACES.map((p) => [p.value, p.value]), sends: L.SENDS.map((s) => [s, s]) };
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
  assert.match(staticHtml, /^<div class="dm-root dm-s" id="dm-sydney" data-demo="sydney" data-pattern="simple">/);
  assert.equal((staticHtml.match(/class="dm-s-step"/g) || []).length, 3);
  assert.ok(textOf(staticHtml).includes('Example with made-up details. Nothing is sent or saved.'));
  assert.ok(!/data-dm-run|<form|<input|<select|<table|\shidden|style=|[–—]/.test(staticHtml));
  for (const cl of staticHtml.matchAll(/class="([^"]+)"/g)) for (const c of cl[1].split(' ')) assert.match(c, /^dm/);
  for (const id of staticHtml.matchAll(/\sid="([^"]+)"/g)) assert.match(id[1], /^dm-sydney/);
});
