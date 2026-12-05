// node --test automation/pages/demos/salons.test.js
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import * as L from './salons.logic.js';

const spec = JSON.parse(readFileSync(fileURLToPath(new URL('../content/salons.workflow.json', import.meta.url)), 'utf8'));
const staticHtml = readFileSync(fileURLToPath(new URL('../content/salons.demo.html', import.meta.url)), 'utf8');
const unescape = (s) => s.replace(/&amp;/g, '&').replace(/&#39;/g, "'").replace(/&quot;/g, '"');
const textOf = (html) => unescape(html.replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();
const ALL = L.SERVICES.flatMap((service) => L.STYLISTS.map((stylist) => ({ service, stylist })));
const label = (o) => L.hhmm(o.start) + ' ' + o.name;
const msg = (id) => spec.messages.find((m) => m.id == id).text;

// ── the rules ───────────────────────────────────────────────────────────

test('R11: times are 24 hour HH:MM from 09:00', () => {
  assert.equal(L.hhmm(0), '09:00');
  assert.equal(L.hhmm(90), '10:30');
  assert.equal(L.hhmm(330), '14:30');
  assert.equal(L.hhmm(480), '17:00');
});

test('R3: intervals are start inclusive, end exclusive', () => {
  assert.equal(L.overlaps(0, 15, 15, 30), false);
  assert.equal(L.overlaps(0, 16, 15, 30), true);
  assert.equal(L.overlaps(20, 25, 15, 30), true);
});

test('R4: a start fits only when the whole service is free and ends by 17:00', () => {
  assert.equal(L.fits('Ari', 90, 'Cut and blow-dry'), true, 'Ari 10:30, exact 45 minute gap');
  assert.equal(L.fits('Ari', 90, 'Full head colour'), false, 'a colour does not fit a 45 minute gap');
  assert.equal(L.fits('Cal', 360, 'Full head colour'), true, 'Cal 15:00 to 17:00 fits exactly');
  assert.equal(L.fits('Cal', 375, 'Full head colour'), false, 'would run past closing');
  assert.equal(L.fits('Bea', 0, 'Cut and blow-dry'), false, 'booked');
});

test('free gaps match the spec', () => {
  assert.equal(L.longestGap('Ari'), 90);
  assert.equal(L.longestGap('Bea'), 150);
  assert.equal(L.longestGap('Cal'), 150);
  assert.equal(L.gapAt('Ari', 90), 45);
  assert.equal(L.gapAt('Bea', 180), 45);
  assert.equal(L.gapAt('Cal', 120), 150);
  assert.equal(L.gapAt('Cal', 0), 0);
});

// ── spec agreement ──────────────────────────────────────────────────────

test('choices and data are a subset of the spec, with its defaults', () => {
  const byId = Object.fromEntries(spec.inputs.map((i) => [i.id, i]));
  for (const s of L.SERVICES) assert.ok(byId.service.options.includes(s));
  assert.deepEqual(L.STYLISTS, byId.stylist.options);
  assert.equal(L.DEFAULTS.service, byId.service.default);
  assert.equal(L.DEFAULTS.stylist, byId.stylist.default);
  assert.deepEqual(L.BOOKINGS, spec.day.existing_bookings_minutes_after_0900);
  for (const [s, v] of Object.entries(spec.service_segments)) assert.equal(L.MINUTES[s], v.total_minutes);
  assert.equal(L.CLIENT, spec.sample_run.client_first_name);
  assert.equal(L.BUSINESS, spec.sample_run.business);
});

test('messages are word for word from the spec', () => {
  assert.equal(L.CONFIRM, msg('confirm_booking'));
  assert.equal(L.NONE, msg('none_with_stylist'));
});

for (const v of spec.test_vectors.filter((x) => x.inputs && !x.expected.error && x.inputs.processing === false
  && x.inputs.colour_history == 'Colour with us before' && L.SERVICES.includes(x.inputs.service))) {
  test(`spec test vector: ${v.case}`, () => {
    const pick = v.inputs.stylist == 'Any stylist' ? L.NAMES : [v.inputs.stylist];
    const list = L.starts(v.inputs.service, pick);
    assert.deepEqual(list.map(label), v.expected.offered);
    if (v.expected.earliest_other_stylist) assert.equal(label(L.starts(v.inputs.service)[0]), v.expected.earliest_other_stylist);
  });
}

// ── the result ──────────────────────────────────────────────────────────

test('sample run: 7 start times, Jess booked with Cal at 11:00', () => {
  const r = L.result(L.DEFAULTS);
  assert.match(r.found, /^7 start times fit on Saturday\. None are with Ari, whose longest gap is 90 minutes\.$/);
  assert.equal(r.outcome, 'Booked 11:00 to 13:00 with Cal');
  assert.equal(r.text, 'Hi Jess, Example Hair Studio here. You are booked for full head colour with Cal at 11:00, finishing about 13:00. Reply to this text if you need to change it.');
});

test('Ari has nothing long enough: the earliest time with someone else (R8)', () => {
  const r = L.result({ service: 'Full head colour', stylist: 'Ari' });
  const alt = spec.sample_run.alternates.ari_chosen;
  assert.equal(r.found, 'Ari has nothing long enough for full head colour today. The earliest time with someone else is ' + alt.earliest_other_stylist + '.');
  assert.equal(r.outcome, 'Booked 11:00 to 13:00 with Cal');
  assert.match(r.detail, /^Ari's short gaps stay free/);
});

test('a cut fills an exact 45 minute gap', () => {
  const a = L.result({ service: 'Cut and blow-dry', stylist: 'Ari' });
  assert.equal(a.found, '6 start times fit with Ari on Saturday.');
  assert.equal(a.outcome, 'Booked 10:30 to 11:15 with Ari');
  assert.match(a.detail, /fills Ari's 45 minute gap exactly/);
  const b = L.result({ service: 'Cut and blow-dry', stylist: 'Bea' });
  assert.equal(b.outcome, 'Booked 12:00 to 12:45 with Bea');
  const c = L.result({ service: 'Cut and blow-dry', stylist: 'Cal' });
  assert.equal(c.found, '14 start times fit with Cal on Saturday.');
  assert.doesNotMatch(c.detail, /exactly/);
});

test('unknown input falls back to the defaults', () => {
  assert.deepEqual(L.result({}), L.result(L.DEFAULTS));
  assert.deepEqual(L.result({ service: 'Balayage', stylist: 'Dev' }), L.result(L.DEFAULTS));
});

test('every combination gives short, complete sentences with no dashes', () => {
  const seen = new Set();
  for (const input of ALL) {
    const r = L.result(input);
    for (const k of ['need', 'found', 'text', 'outcome', 'detail', 'say']) {
      assert.ok(r[k] && !/[{}]|undefined|null|NaN/.test(r[k]), `${k} for ${JSON.stringify(input)}`);
      assert.ok(!/[–—]/.test(r[k]));
    }
    assert.ok(r.text.includes(r.outcome.replace(/^Booked (\S+) to (\S+) with (\w+)$/, 'with $3 at $1, finishing about $2')));
    assert.ok(r.detail.split(/\s+/).length <= 25);
    assert.match(r.need, new RegExp(L.MINUTES[input.service] + ' minutes'));
    if (input.stylist != 'Any stylist' && !/nothing long enough/.test(r.found)) assert.match(r.outcome, new RegExp('with ' + input.stylist + '$'));
    seen.add(r.found);
  }
  assert.equal(seen.size, ALL.length, 'every combination says something different');
});

// ── the static example ──────────────────────────────────────────────────

test('the static example is the default result, word for word', () => {
  const r = L.result(L.DEFAULTS);
  const outs = [...staticHtml.matchAll(/data-dm-out="(\w+)">([^<]*)</g)];
  assert.deepEqual(outs.map((m) => m[1]).sort(), ['detail', 'found', 'need', 'outcome', 'text']);
  for (const [, k, v] of outs) assert.equal(unescape(v), r[k], k);
});

test('the static buttons are the logic choices, defaults checked', () => {
  const groups = Object.fromEntries([...staticHtml.matchAll(/data-dm-key="(\w+)">([\s\S]*?)<\/div>/g)].map((m) => [m[1], m[2]]));
  const want = { service: L.SERVICES, stylist: L.STYLISTS };
  assert.deepEqual(Object.keys(groups).sort(), Object.keys(want).sort());
  for (const [k, opts] of Object.entries(want)) {
    const btns = [...groups[k].matchAll(/aria-checked="(true|false)" tabindex="(0|-1)" data-dm-value="([^"]+)">([^<]+)</g)];
    assert.deepEqual(btns.map((b) => [b[3], b[4]]), opts.map((o) => [o, L.LABELS[o]]), k);
    assert.deepEqual(btns.filter((b) => b[1] == 'true').map((b) => b[3]), [L.DEFAULTS[k]], k);
    for (const b of btns) assert.equal(b[2], b[1] == 'true' ? '0' : '-1');
  }
});

test('static example keeps to the simple pattern', () => {
  const words = textOf(staticHtml).split(' ').length;
  assert.ok(words >= 90 && words <= 160, words + ' words');
  assert.match(staticHtml, /^<div class="dm-root dm-s" id="dm-salons" data-demo="salons" data-pattern="simple">/);
  assert.equal((staticHtml.match(/class="dm-s-step"/g) || []).length, 3);
  assert.ok(textOf(staticHtml).includes('Example with made-up details. Nothing is sent or saved.'));
  assert.ok(!/data-dm-run|<form|<input|<select|<table|\shidden|style=|[–—]/.test(staticHtml));
  for (const cl of staticHtml.matchAll(/class="([^"]+)"/g)) for (const c of cl[1].split(' ')) assert.match(c, /^dm/);
  for (const id of staticHtml.matchAll(/\sid="([^"]+)"/g)) assert.match(id[1], /^dm-salons/);
});
