// node --test automation/pages/demos/locations.test.js
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import * as L from './locations.logic.js';

const spec = JSON.parse(readFileSync(fileURLToPath(new URL('../content/locations.workflow.json', import.meta.url)), 'utf8'));
const staticHtml = readFileSync(fileURLToPath(new URL('../content/locations.demo.html', import.meta.url)), 'utf8');
const sp = (s) => s.replace(/\u00a0/g, ' ');
const unescape = (s) => s.replace(/&amp;/g, '&').replace(/&#39;/g, "'").replace(/&quot;/g, '"');
const textOf = (html) => sp(unescape(html.replace(/<[^>]+>/g, ' '))).replace(/\s+/g, ' ').trim();
// Results and times with plain spaces, to compare with the spec's wording.
const R = (input, fn) => Object.fromEntries(Object.entries(L.result(input, fn)).map(([k, v]) => [k, sp(v)]));
const clock = (m) => sp(L.clock(m));
const ALL = L.PLACES.flatMap((p) => L.DATES.flatMap((d) => L.HOURS.map((h) => ({ state: p.value, date: d.value, hours: h.value }))));

// A fixed offset table, so the rules are tested without relying on the Intl database.
const FIXED = {
  '2027-01-18': { 'Australia/Sydney': 660, 'Australia/Melbourne': 660, 'Australia/Brisbane': 600, 'Australia/Adelaide': 630, 'Australia/Perth': 480 },
  '2027-06-15': { 'Australia/Sydney': 600, 'Australia/Melbourne': 600, 'Australia/Brisbane': 600, 'Australia/Adelaide': 570, 'Australia/Perth': 480 },
};
const fixedOffset = (zone, ms) => FIXED[new Date(ms).toISOString().slice(0, 10)][zone];

// ── time helpers ────────────────────────────────────────────────────────

test('R11: 12 hour clock with two digit minutes, never split across lines', () => {
  assert.equal(L.clock(540), '9:00\u00a0am');
  assert.equal(clock(540), '9:00 am');
  assert.equal(clock(720), '12:00 pm');
  assert.equal(clock(0), '12:00 am');
  assert.equal(clock(1020), '5:00 pm');
  assert.equal(clock(570), '9:30 am');
  assert.equal(clock(-60), '11:00 pm');
});

test('durations read the way the spec writes them', () => {
  assert.equal(L.duration(180), '3 hours');
  assert.equal(L.duration(60), '1 hour');
  assert.equal(L.duration(90), '1 hour 30 minutes');
  assert.equal(L.duration(-30), '30 minutes');
});

test('R2: the Intl database gives the offsets the spec expects', () => {
  for (const [date, zones] of Object.entries(FIXED)) {
    const [y, m, d] = date.split('-').map(Number);
    for (const [zone, off] of Object.entries(zones)) assert.equal(L.intlOffset(zone, Date.UTC(y, m - 1, d, 12)), off, zone + ' ' + date);
  }
});

// ── spec agreement ──────────────────────────────────────────────────────

test('choices are a subset of the spec, with its defaults', () => {
  const byId = Object.fromEntries(spec.inputs.map((i) => [i.id, i]));
  for (const p of L.PLACES) {
    assert.ok(byId.state.options.includes(p.value));
    assert.equal(p.label, L.PLACE[p.value].city, 'button shows the R8 city');
    assert.match(spec.rules[0], new RegExp(p.value + '[^,.]*' + L.PLACE[p.value].zone));
  }
  for (const h of L.HOURS) assert.ok(byId.hours.options.includes(h.value));
  for (const d of L.DATES) assert.ok(d.value >= byId.date.min && d.value <= byId.date.max);
  assert.equal(L.DEFAULTS.state, byId.state.default);
  assert.equal(L.DEFAULTS.date, byId.date.default);
  assert.equal(L.DEFAULTS.hours, byId.hours.default);
  assert.equal(L.DATES.find((d) => d.label == 'June').value, spec.sample_run.alternates.WA_winter.inputs.date);
});

test('the email is the spec message, less the closing line the note already says', () => {
  const r = R(L.DEFAULTS);
  assert.equal(r.email + ' Example only. Nothing is sent.', spec.messages[0].text);
});

for (const v of spec.test_vectors.filter((x) => !x.error && x.inputs.date in FIXED && x.inputs.state in L.PLACE)) {
  test(`spec test vector ${v.inputs.state} ${v.inputs.date} ${v.inputs.hours}`, () => {
    for (const fn of [L.intlOffset, fixedOffset]) {
      const o = L.overlap(v.inputs.state, v.inputs.date, v.inputs.hours, fn);
      assert.equal(o.canOff, v.canberra_offset_min);
      assert.equal(o.stOff, v.state_offset_min);
      assert.equal(o.diff, v.diff_min);
      assert.equal(o.len, v.length_min);
      assert.equal(clock(o.start) + ' to ' + clock(o.end), v.overlap_canberra);
      assert.equal(clock(o.start + o.diff) + ' to ' + clock(o.end + o.diff), v.overlap_state);
    }
    const r = R(v.inputs);
    assert.ok(r.gap.startsWith(v.gap_sentence.replace(/ on this date\.$/, '')), r.gap);
  });
}

// ── the result ──────────────────────────────────────────────────────────

test('sample run: Perth in January, 9 to 5, a 5 hour window', () => {
  const r = R(L.DEFAULTS);
  const res = spec.sample_run.results;
  assert.equal(r.gap, 'Canberra is 3 hours ahead of Perth on Mon 18 Jan 2027, because Canberra is on daylight saving and Western Australia is not.');
  assert.equal(r.outcome, res.length + ' a day to talk');
  assert.equal(r.detail, 'Calls fit from ' + res.overlap_state + ' your time, which is ' + res.overlap_canberra + ' in Canberra.');
  assert.equal(r.office, 'Book before 2:00 pm your time, when Canberra finishes for the day.');
});

test('winter in Perth widens the window (spec WA_winter)', () => {
  const r = R({ ...L.DEFAULTS, date: '2027-06-15' });
  const alt = spec.sample_run.alternates.WA_winter;
  assert.equal(r.detail, 'Calls fit from ' + alt.overlap_state + ' your time, which is ' + alt.overlap_canberra + ' in Canberra.');
  assert.equal(r.outcome, '6 hours a day to talk');
  assert.equal(r.office, 'Pick any time in those hours.');
  assert.match(r.gap, /2 hours ahead of Perth.*neither is on daylight saving/);
});

test('same clock as Canberra says so once (spec VIC)', () => {
  const r = R({ ...L.DEFAULTS, state: 'VIC' });
  assert.match(r.gap, /^Canberra and Melbourne are on the same time on Mon 18 Jan 2027, and both are on daylight saving\.$/);
  assert.equal(r.detail, 'Calls fit from 9:00 am to 5:00 pm, the same on both clocks.');
  assert.match(R({ ...L.DEFAULTS, state: 'QLD', date: '2027-06-15' }).gap, /^Canberra and Brisbane are on the same time/);
});

test('the narrowest choice: Perth, January, 10 to 6 (R10)', () => {
  const r = R({ ...L.DEFAULTS, hours: '10:00 to 18:00' });
  assert.equal(r.outcome, '4 hours a day to talk');
  assert.equal(r.detail, 'Calls fit from 10:00 am to 2:00 pm your time, which is 1:00 pm to 5:00 pm in Canberra.');
  assert.match(r.email, /set for 1:00 pm Canberra time, which is 10:00 am in Western Australia/);
});

test('half hour gap: Adelaide', () => {
  const r = R({ ...L.DEFAULTS, state: 'SA', hours: '8:00 to 16:00' });
  assert.match(r.gap, /^Canberra is 30 minutes ahead of Adelaide on Mon 18 Jan 2027, and both are on daylight saving\.$/);
  assert.equal(r.outcome, '7 hours 30 minutes a day to talk');
  assert.equal(r.detail, 'Calls fit from 8:30 am to 4:00 pm your time, which is 9:00 am to 4:30 pm in Canberra.');
});

test('the office line depends only on the window width', () => {
  for (const input of ALL) {
    const o = L.overlap(input.state, input.date, input.hours);
    const r = R(input);
    if (o.len >= 360) assert.equal(r.office, 'Pick any time in those hours.');
    else assert.equal(r.office, 'Book before ' + clock(o.end + o.diff) + ' your time, when Canberra finishes for the day.');
  }
});

test('unknown input falls back to the defaults', () => {
  assert.deepEqual(R({}), R(L.DEFAULTS));
  assert.deepEqual(R({ state: 'NZ', date: '2027-13-45', hours: 'all day' }), R(L.DEFAULTS));
});

test('every combination has a shared window and short, complete sentences', () => {
  for (const input of ALL) {
    const o = L.overlap(input.state, input.date, input.hours);
    assert.ok(o.len >= 240, JSON.stringify(input));
    assert.deepEqual(R(input), R(input, fixedOffset), 'Intl and the fixed table agree');
    const r = R(input);
    for (const k of ['gap', 'email', 'outcome', 'detail', 'office', 'say']) {
      assert.ok(r[k] && !/[{}]|undefined|NaN/.test(r[k]), `${k} for ${JSON.stringify(input)}`);
      assert.ok(!/[–—]/.test(r[k]));
    }
    assert.ok(r.gap.split(/\s+/).length <= 25);
  }
});

// ── the static example ──────────────────────────────────────────────────

test('the static example is the default result, word for word', () => {
  const r = L.result(L.DEFAULTS);
  const outs = [...staticHtml.matchAll(/data-dm-out="(\w+)">([^<]*)</g)];
  assert.deepEqual(outs.map((m) => m[1]).sort(), ['detail', 'email', 'gap', 'office', 'outcome']);
  for (const [, k, v] of outs) assert.equal(unescape(v), r[k], k);
});

test('the static buttons are the logic choices, defaults checked', () => {
  const groups = Object.fromEntries([...staticHtml.matchAll(/data-dm-key="(\w+)">([\s\S]*?)<\/div>/g)].map((m) => [m[1], m[2]]));
  const want = { state: L.PLACES, date: L.DATES, hours: L.HOURS };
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
  assert.match(staticHtml, /^<div class="dm-root dm-s" id="dm-locations" data-demo="locations" data-pattern="simple">/);
  assert.equal((staticHtml.match(/class="dm-s-step"/g) || []).length, 3);
  assert.ok(textOf(staticHtml).includes('Example with made-up details. Nothing is sent or saved.'));
  assert.ok(textOf(staticHtml).includes('9:00 am to 5:00 pm Canberra time (example hours)'), 'R4 hours called example values');
  assert.ok(!/data-dm-run|<form|<input|<select|\shidden|style=|[–—]/.test(staticHtml));
  for (const cl of staticHtml.matchAll(/class="([^"]+)"/g)) for (const c of cl[1].split(' ')) assert.match(c, /^dm/);
  for (const id of staticHtml.matchAll(/\sid="([^"]+)"/g)) assert.match(id[1], /^dm-locations/);
});
