// node --test automation/pages/demos/locations.test.js
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import * as L from './locations.logic.js';

const spec = JSON.parse(readFileSync(fileURLToPath(new URL('../content/locations.workflow.json', import.meta.url)), 'utf8'));
const staticHtml = readFileSync(fileURLToPath(new URL('../content/locations.demo.html', import.meta.url)), 'utf8');
const textOf = (html) => html.replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ');
const staticText = textOf(staticHtml);
const inputOf = (id) => spec.inputs.find((x) => x.id == id);

// A fixed offset table for edge tests that real zones cannot reach.
const fixed = (map) => (zone) => map[zone];

// ── inputs ──────────────────────────────────────────────────────────────

test('inputs: options and defaults match the spec word for word', () => {
  assert.deepEqual(L.STATES, inputOf('state').options);
  assert.deepEqual(L.HOURS, inputOf('hours').options);
  assert.equal(L.DEFAULTS.state, inputOf('state').default);
  assert.equal(L.DEFAULTS.hours, inputOf('hours').default);
  assert.equal(L.DEFAULTS.date, inputOf('date').default);
  assert.equal(L.MIN_DATE, inputOf('date').min);
  assert.equal(L.MAX_DATE, inputOf('date').max);
});

test('messages: templates equal the spec messages', () => {
  const r = L.run(spec.sample_run.inputs);
  assert.equal(r.message, spec.messages[0].text);
  assert.equal(L.NO_WINDOW_TEXT, spec.messages[1].text);
});

// ── R1 to R3: real zones ───────────────────────────────────────────────

test('R1: zones map as the spec says', () => {
  const want = { ACT: 'Australia/Sydney', NSW: 'Australia/Sydney', VIC: 'Australia/Melbourne', TAS: 'Australia/Hobart',
    SA: 'Australia/Adelaide', QLD: 'Australia/Brisbane', NT: 'Australia/Darwin', WA: 'Australia/Perth' };
  L.STATES.forEach((s, i) => assert.equal(L.ZONES[i], want[s]));
  assert.equal(L.CANBERRA_ZONE, 'Australia/Sydney');
});

test('R2: Intl offsets in summer and winter', () => {
  const jan = Date.UTC(2027, 0, 18, 12);
  const jun = Date.UTC(2027, 5, 15, 12);
  assert.equal(L.intlOffset('Australia/Sydney', jan), 660);
  assert.equal(L.intlOffset('Australia/Sydney', jun), 600);
  assert.equal(L.intlOffset('Australia/Perth', jan), 480);
  assert.equal(L.intlOffset('Australia/Adelaide', jan), 630);
  assert.equal(L.intlOffset('Australia/Adelaide', jun), 570);
  assert.equal(L.intlOffset('Australia/Darwin', jan), 570);
  assert.equal(L.intlOffset('Australia/Brisbane', jan), 600);
  assert.equal(L.intlOffset('Australia/Hobart', jan), 660);
});

test('R3: no state is ahead of Canberra on any sampled date', () => {
  for (const date of ['2020-01-01', '2026-04-05', '2026-10-04', '2027-07-01', '2035-12-31']) {
    for (const state of L.STATES) {
      assert.ok(L.run({ state, date, hours: L.HOURS[1] }).diff <= 0, state + ' ' + date);
    }
  }
});

// ── test vectors ────────────────────────────────────────────────────────

for (const v of spec.test_vectors) {
  test('vector: ' + JSON.stringify(v.inputs), () => {
    const r = L.run(v.inputs);
    if (v.error) {
      assert.equal(r.error, v.error);
      assert.equal(r.state, 'invalid_date');
      assert.equal(r.rows, undefined);
      return;
    }
    assert.equal(r.canberraOffset, v.canberra_offset_min);
    assert.equal(r.stateOffset, v.state_offset_min);
    assert.equal(r.diff, v.diff_min);
    assert.equal(r.rows[2].canberra, v.overlap_canberra);
    assert.equal(r.rows[2].local, v.overlap_state);
    assert.equal(r.len, v.length_min);
    assert.equal(r.label, v.label);
    assert.equal(r.gap, v.gap_sentence);
    assert.equal(!!r.weekend, v.weekend);
  });
}

// ── sample run and alternates ──────────────────────────────────────────

test('sample run: every result', () => {
  const s = spec.sample_run;
  const r = L.run(s.inputs);
  assert.equal(r.day, s.date_display);
  assert.equal(r.canberraOffsetText, s.results.canberra_offset);
  assert.equal(r.stateOffsetText, s.results.state_offset);
  assert.equal(r.gap, s.results.gap_sentence);
  assert.equal(r.rows[0].canberra + ' Canberra time', s.results.studio_hours);
  assert.equal(r.rows[1].canberra, s.results.your_hours_in_canberra_time);
  assert.equal(r.rows[2].canberra, s.results.overlap_canberra);
  assert.equal(r.rows[2].local, s.results.overlap_state);
  assert.equal(r.lengthText, s.results.length);
  assert.equal(r.label, s.results.label);
  assert.equal(r.preview, s.results.call_preview);
});

test('sample run: alternates', () => {
  const a = spec.sample_run.alternates;
  const w = L.run(a.WA_winter.inputs);
  assert.equal(w.rows[2].canberra, a.WA_winter.overlap_canberra);
  assert.equal(w.rows[2].local, a.WA_winter.overlap_state);
  assert.equal(w.label, a.WA_winter.label);
  const q = L.run(a.QLD_summer.inputs);
  assert.equal(q.rows[2].canberra, a.QLD_summer.overlap_canberra);
  assert.equal(q.label, a.QLD_summer.label);
  assert.equal(L.run(a.VIC.inputs).gap, a.VIC.gap_sentence);
});

test('static example contains every value of the sample run', () => {
  const s = spec.sample_run;
  const r = L.run(s.inputs);
  const want = [s.date_display, ...Object.values(s.results), spec.messages[0].text, spec.messages[1].text,
    L.DATE_ERROR, r.dst, r.rows[1].local, r.rows[0].local,
    L.run({ state: 'ACT', date: s.inputs.date, hours: s.inputs.hours }).gap,
    L.run(spec.test_vectors[5].inputs).weekend, L.WEEKEND_TEXT,
    a('WA_winter').overlap_canberra, a('WA_winter').overlap_state, a('QLD_summer').overlap_canberra, a('VIC').gap_sentence,
    ...r.ticks.flatMap((t) => [t.canberra, t.local])];
  for (const w of want) assert.ok(staticText.includes(w), 'missing in static: ' + w);
  function a(k) { return s.alternates[k]; }
});

test('static markup follows the contract', () => {
  assert.ok(!/<(form|script|template|noscript)\b/i.test(staticHtml));
  assert.ok(!/\sstyle=/.test(staticHtml));
  assert.ok(!/\shidden\b/.test(staticHtml));
  assert.ok(!/[\u2013\u2014]/.test(staticHtml));
  assert.ok(!/href="#/.test(staticHtml));
  for (const m of staticHtml.matchAll(/class="([^"]+)"/g)) for (const c of m[1].split(/\s+/)) assert.ok(c.startsWith('dm-'), c);
  for (const m of staticHtml.matchAll(/\sid="([^"]+)"/g)) assert.ok(m[1].startsWith('dm-locations'), m[1]);
  assert.ok(!/(customer_confirmed|no_overlap|very_narrow|invalid_date|\bR\d+\b)/.test(staticText));
});

// ── rules one by one ────────────────────────────────────────────────────

test('R5 and R6: hours spans and overlap on both clocks', () => {
  const r = L.run({ state: 'WA', date: '2027-01-18', hours: '8:00 to 16:00' });
  assert.deepEqual(r.yours, [660, 1140]);
  assert.deepEqual(r.overlap, [660, 1020]);
  assert.equal(r.rows[2].local, '8:00 am to 2:00 pm');
  assert.equal(r.len, 360);
  assert.equal(r.label, 'Wide window'); // boundary: 360 is wide
});

test('R8: gap sentence for ACT, same time, hours and minutes', () => {
  assert.equal(L.run({ state: 'ACT', date: '2027-01-18', hours: L.HOURS[1] }).gap, 'You are in Canberra, so there is no gap.');
  assert.equal(L.run({ state: 'NSW', date: '2027-01-18', hours: L.HOURS[1] }).gap, 'Canberra and Sydney are on the same time on this date.');
  assert.equal(L.run({ state: 'TAS', date: '2027-06-15', hours: L.HOURS[1] }).gap, 'Canberra and Hobart are on the same time on this date.');
  assert.equal(L.run({ state: 'NT', date: '2027-06-15', hours: L.HOURS[1] }).gap, 'Canberra is 30 minutes ahead of Darwin on this date.');
  assert.equal(L.duration(60), '1 hour');
  assert.equal(L.duration(180), '3 hours');
  assert.equal(L.duration(90), '1 hour 30 minutes');
  assert.equal(L.duration(30), '30 minutes');
  assert.equal(L.duration(-150), '2 hours 30 minutes');
});

test('R9: daylight saving sentences', () => {
  const s = spec.sample_run.inputs;
  assert.equal(L.run(s).dst, 'Canberra is on daylight saving on this date. Western Australia is not.');
  assert.equal(L.run({ ...s, state: 'SA' }).dst, 'Canberra is on daylight saving on this date. South Australia is too.');
  assert.equal(L.run({ ...s, state: 'SA', date: '2027-06-15' }).dst, 'Canberra is not on daylight saving on this date. South Australia is not.');
  assert.equal(L.run({ ...s, state: 'NT' }).dst, 'Canberra is on daylight saving on this date. The Northern Territory is not.');
  assert.equal(L.run({ ...s, state: 'ACT' }).dst, 'Canberra is on daylight saving on this date.');
  assert.equal(L.run({ ...s, state: 'NT' }).stateOffsetText, 'UTC+9:30 (no daylight saving)');
  assert.equal(L.run({ ...s, state: 'SA' }).stateOffsetText, 'UTC+10:30 (daylight saving)');
});

test('R9: changeover dates use 12:00 UTC', () => {
  // First Sunday in October 2027 is 3 Oct: 12:00 UTC is after 2 am local, so daylight saving is on.
  assert.equal(L.run({ state: 'QLD', date: '2027-10-03', hours: L.HOURS[1] }).canberraOffset, 660);
  assert.equal(L.run({ state: 'QLD', date: '2027-10-02', hours: L.HOURS[1] }).canberraOffset, 600);
  // First Sunday in April 2027 is 4 Apr: off by 12:00 UTC.
  assert.equal(L.run({ state: 'QLD', date: '2027-04-04', hours: L.HOURS[1] }).canberraOffset, 600);
});

test('R10: label thresholds at every boundary', () => {
  assert.equal(L.windowLabel(0).label, 'No overlap');
  assert.equal(L.windowLabel(1).label, 'Very narrow window');
  assert.equal(L.windowLabel(179).label, 'Very narrow window');
  assert.equal(L.windowLabel(180).label, 'Narrow window');
  assert.equal(L.windowLabel(359).label, 'Narrow window');
  assert.equal(L.windowLabel(360).label, 'Wide window');
  assert.equal(L.windowLabel(1440).label, 'Wide window');
});

test('R10: no overlap and very narrow through an injected offset', () => {
  const far = L.run({ state: 'WA', date: '2027-01-18', hours: '10:00 to 18:00' },
    fixed({ 'Australia/Sydney': 660, 'Australia/Perth': 60 }));
  assert.equal(far.diff, -600);
  assert.equal(far.len, 0);
  assert.equal(far.state, 'no_overlap');
  assert.equal(far.overlap, null);
  assert.equal(far.rows[2].canberra, 'None');
  assert.equal(far.lengthText, 'None');
  assert.equal(far.preview, undefined);
  assert.equal(far.message, L.NO_WINDOW_TEXT);
  const near = L.run({ state: 'WA', date: '2027-01-18', hours: '10:00 to 18:00' },
    fixed({ 'Australia/Sydney': 660, 'Australia/Perth': 300 }));
  assert.equal(near.len, 60);
  assert.equal(near.state, 'very_narrow');
  assert.equal(near.label, 'Very narrow window');
});

test('R11: clock display', () => {
  assert.equal(L.clock(0), '12:00 am');
  assert.equal(L.clock(540), '9:00 am');
  assert.equal(L.clock(720), '12:00 pm');
  assert.equal(L.clock(1020), '5:00 pm');
  assert.equal(L.clock(570), '9:30 am');
  assert.equal(L.clock(1439), '11:59 pm');
  assert.equal(L.clock(1440), '12:00 am');
  assert.equal(L.clock(-90), '10:30 pm');
  assert.equal(L.utcText(660), 'UTC+11:00');
  assert.equal(L.utcText(570), 'UTC+9:30');
  assert.equal(L.utcText(-300), 'UTC-5:00');
});

test('R12: weekend line, results unchanged', () => {
  const sat = L.run({ state: 'WA', date: '2027-01-16', hours: L.HOURS[1] });
  const sun = L.run({ state: 'WA', date: '2027-01-17', hours: L.HOURS[1] });
  const mon = L.run({ state: 'WA', date: '2027-01-18', hours: L.HOURS[1] });
  assert.equal(sat.weekend, 'This date is a Saturday. Calls are on weekdays, the chart shows how the two clocks line up on this date.');
  assert.ok(sun.weekend.startsWith('This date is a Sunday.'));
  assert.equal(mon.weekend, '');
  assert.deepEqual(sat.rows, mon.rows);
  assert.equal(sat.label, mon.label);
});

test('R12: a weekend date confirms no call, so the view never contradicts itself', () => {
  // Sat 21 Nov 2026 is the kind of "today" a visitor lands on.
  for (const state of L.STATES) {
    for (const date of ['2026-11-21', '2026-11-22', '2027-04-03']) {
      const r = L.run({ state, date, hours: L.HOURS[1] });
      assert.ok(r.weekend, state + ' ' + date);
      assert.equal(r.preview, undefined, state + ' ' + date);
      assert.equal(r.message, L.WEEKEND_TEXT, state + ' ' + date);
      assert.ok(!/call is set for/.test(r.message));
    }
  }
  assert.ok(/R12[^"]*Calls are on weekdays, so no call is set on this date/.test(JSON.stringify(spec.rules)));
  assert.ok(spec.rules.join(' ').includes(L.WEEKEND_TEXT));
  assert.equal(L.run({ state: 'WA', date: '2026-11-23', hours: L.HOURS[1] }).message,
    'Hi, your 15 minute call is set for 12:00 pm Canberra time, which is 9:00 am in Western Australia, on Mon 23 Nov 2026. Example only. Nothing is sent.');
});

test('R13: empty, invalid and out-of-range dates', () => {
  for (const date of ['', '2027-13-45', '2027-02-29', '2019-12-31', '2036-01-01', '18/01/2027', undefined, null, 20270118]) {
    const r = L.run({ state: 'WA', date, hours: L.HOURS[1] });
    assert.equal(r.error, L.DATE_ERROR, String(date));
    assert.equal(r.rows, undefined);
  }
  assert.equal(L.run({ state: 'WA', date: '2020-01-01', hours: L.HOURS[1] }).error, undefined);
  assert.equal(L.run({ state: 'WA', date: '2035-12-31', hours: L.HOURS[1] }).error, undefined);
  assert.equal(L.run({ state: 'WA', date: '2028-02-29', hours: L.HOURS[1] }).error, undefined);
});

test('R13: the error is in the Australian date style and ends with a full stop', () => {
  assert.equal(L.DATE_ERROR, 'Enter a date between 1 Jan 2020 and 31 Dec 2035.');
  assert.ok(spec.rules.join(' ').includes(L.DATE_ERROR));
  assert.ok(!/\d{4}-\d{2}-\d{2}/.test(L.DATE_ERROR));
});

test('R14: ACT shows Canberra time once, with no second clock', () => {
  const r = L.run({ state: 'ACT', date: '2027-01-18', hours: '9:00 to 17:00' });
  assert.equal(r.preview, 'Example call at 9:00 am Canberra time');
  assert.equal(r.message, 'Hi, your 15 minute call is set for 9:00 am Canberra time on Mon 18 Jan 2027. Example only. Nothing is sent.');
  assert.ok(!/Australian Capital Territory/.test(r.preview + r.message));
  // NSW shares the zone but is another place, so it keeps both clocks.
  assert.equal(L.run({ state: 'NSW', date: '2027-01-18', hours: '9:00 to 17:00' }).preview,
    'Example call at 9:00 am Canberra time, 9:00 am New South Wales time');
});

test('R14: call preview and message for a territory', () => {
  const r = L.run({ state: 'NT', date: '2027-01-18', hours: '8:00 to 16:00' });
  assert.equal(r.preview, 'Example call at 9:30 am Canberra time, 8:00 am Northern Territory time');
  assert.equal(r.message, 'Hi, your 15 minute call is set for 9:30 am Canberra time, which is 8:00 am in the Northern Territory, on Mon 18 Jan 2027. Example only. Nothing is sent.');
});

test('unknown options throw, so a bad control cannot show a wrong answer', () => {
  assert.throws(() => L.run({ state: 'XX', date: '2027-01-18', hours: L.HOURS[1] }), RangeError);
  assert.throws(() => L.run({ state: 'WA', date: '2027-01-18', hours: '7:00 to 15:00' }), RangeError);
});

test('every state and hours option gives a result in range on extreme dates', () => {
  for (const date of ['2020-01-01', '2035-12-31']) {
    for (const state of L.STATES) {
      for (const hours of L.HOURS) {
        const r = L.run({ state, date, hours });
        assert.ok(r.len > 0 && r.len <= 480);
        assert.equal(r.ticks.length, 5);
      }
    }
  }
});

test('no dashes or internal identifiers in strings shown to visitors', () => {
  const r = L.run(spec.sample_run.inputs);
  const shown = [r.gap, r.dst, r.message, r.preview, r.label, L.NO_WINDOW_TEXT, L.DATE_ERROR, L.WEEKEND_TEXT, L.CALL_TEXT_ACT, ...r.rows.flatMap((x) => [x.label, x.canberra, x.local])].join(' ');
  assert.ok(!/[\u2013\u2014]/.test(shown));
  assert.ok(!/_/.test(shown));
});
