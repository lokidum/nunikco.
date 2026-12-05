// node --test automation/pages/demos/pest-control.test.js
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import * as L from './pest-control.logic.js';
import { addDays, addMonths, daysBetween, formatDate, isValidISODate, parseISODate, todayISO } from './kit.js';

const spec = JSON.parse(readFileSync(fileURLToPath(new URL('../content/pest-control.workflow.json', import.meta.url)), 'utf8'));
const staticHtml = readFileSync(fileURLToPath(new URL('../content/pest-control.demo.html', import.meta.url)), 'utf8');
const short = (iso) => formatDate(iso, { short: true });
const unescape = (s) => s.replace(/&amp;/g, '&').replace(/&#39;/g, "'").replace(/&quot;/g, '"');
const textOf = (html) => unescape(html.replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();
const ALL = L.PESTS.flatMap((pest) => L.LAST.flatMap((l) => L.ACTIONS.map((action) => ({ pest, last: l.value, action }))));

// ── kit dates ───────────────────────────────────────────────────────────

test('kit: parse rejects dates that do not exist', () => {
  assert.equal(parseISODate('2027-02-29'), null);
  assert.deepEqual(parseISODate('2028-02-29'), { y: 2028, m: 2, d: 29 });
  assert.equal(parseISODate('2027-04-31'), null);
  assert.equal(parseISODate('2027-13-01'), null);
  assert.equal(parseISODate('2027-00-10'), null);
  assert.equal(parseISODate('16/03/2027'), null);
  assert.equal(parseISODate(''), null);
  assert.equal(parseISODate(undefined), null);
  assert.equal(isValidISODate('1900-02-29'), false);
  assert.equal(isValidISODate('2000-02-29'), true);
});

test('kit: month arithmetic clamps to the last day of the month', () => {
  assert.equal(addMonths('2027-01-31', 1), '2027-02-28');
  assert.equal(addMonths('2028-01-31', 1), '2028-02-29');
  assert.equal(addMonths('2027-03-31', 6), '2027-09-30');
  assert.equal(addMonths('2027-12-15', 1), '2028-01-15');
  assert.equal(addMonths('2027-03-31', -1), '2027-02-28');
  assert.equal(addMonths('2028-02-29', 12), '2029-02-28');
  assert.throws(() => addMonths('2027-02-30', 1), RangeError);
});

test('kit: day arithmetic and formatting', () => {
  assert.equal(addDays('2027-12-25', 14), '2028-01-08');
  assert.equal(addDays('2028-03-01', -1), '2028-02-29');
  assert.equal(daysBetween('2027-12-30', '2028-01-02'), 3);
  assert.equal(daysBetween('2028-01-02', '2027-12-30'), -3);
  assert.equal(formatDate('2027-09-16'), 'Thursday 16 September 2027');
  assert.equal(formatDate('2027-09-16', { short: true }), 'Thu 16 Sep 2027');
  assert.equal(formatDate('2027-09-16', { short: true, year: false }), 'Thu 16 Sep');
  assert.equal(formatDate('nope'), '');
  assert.equal(todayISO(new Date(2027, 2, 5)), '2027-03-05');
});

// ── dates (R2 to R5) ────────────────────────────────────────────────────

test('R2: six months on keeps the day, or uses the last day of the month', () => {
  assert.equal(L.schedule('2027-03-16').due, '2027-09-16');
  assert.equal(L.schedule('2027-08-31').due, '2028-02-29');
  assert.equal(L.schedule('2028-08-31').due, '2029-02-28');
  assert.equal(L.schedule('2027-01-29', 3).due, '2027-04-29');
});

test('R3 and R4: the due date never moves, reminder and task dates skip the weekend', () => {
  const s = L.schedule('2027-05-28', 3);
  assert.equal(short(s.due), 'Sat 28 Aug 2027');
  assert.equal(short(s.callTask), 'Mon 30 Aug 2027');
  assert.equal(L.shiftWeekend('2027-08-29'), '2027-08-30');
  assert.equal(L.shiftWeekend('2027-08-27'), '2027-08-27');
});

for (const v of spec.test_vectors.filter((x) => / months$/.test(x.interval))) {
  test(`spec test vector ${v.last_treatment} + ${v.interval}`, () => {
    const s = L.schedule(v.last_treatment, parseInt(v.interval, 10));
    assert.equal(short(s.due), v.due_date);
    assert.equal(short(s.reminder1), v.reminder_1);
    assert.equal(short(s.reminder2), v.reminder_2);
    assert.equal(short(s.callTask), v.call_task);
    assert.equal(short(s.lapsed), v.lapsed_flag);
    assert.deepEqual(s.options.map(L.slotText), v.options);
  });
}

// ── spec agreement ──────────────────────────────────────────────────────

test('choices are a subset of the spec, with its defaults', () => {
  const byId = Object.fromEntries(spec.inputs.map((i) => [i.id, i]));
  for (const p of L.PESTS) {
    assert.ok(byId.pest.options.includes(p));
    assert.equal(L.SERVICES[p], spec.service_labels[p]);
  }
  assert.equal(L.DEFAULTS.pest, byId.pest.default);
  assert.equal(L.DEFAULTS.last, byId.last_treatment.default);
  assert.equal(L.INTERVAL + ' months', byId.interval.default);
  for (const l of L.LAST) assert.ok(l.value >= byId.last_treatment.min && l.value <= byId.last_treatment.max);
  assert.equal(L.NAME, spec.sample_run.customer_first_name);
  assert.equal(L.SUBURB, spec.sample_run.suburb);
});

test('the reminder is word for word the spec message reminder_house', () => {
  assert.equal(L.REMINDER, spec.messages.find((m) => m.id == 'reminder_house').text);
});

// ── the result ──────────────────────────────────────────────────────────

test('sample run: Priya books, the office does nothing', () => {
  const r = L.result(L.DEFAULTS);
  const res = spec.sample_run.results;
  assert.equal(r.due, res.due_date);
  assert.equal(r.sent, res.reminder_1_sent);
  assert.equal(r.outcome, 'Booked for ' + res.options_offered[1]);
  assert.equal(r.office, 'Nothing.');
  assert.equal(r.text, 'Hi Priya, Example Pest Control here. Your ant treatment at Exampleton is due on Thu 16 Sep 2027. Reply 1 for Thu 16 Sep, morning, 2 for Fri 17 Sep, afternoon, 3 for Mon 20 Sep, morning, or 4 for a different week. Reply STOP to opt out.');
});

test('does not reply: second text, phone call on the due date, lapsed after (R9)', () => {
  const r = L.result({ ...L.DEFAULTS, action: 'Does not reply' });
  const alt = spec.sample_run.alternates.does_not_reply;
  assert.equal(r.outcome, 'A second text on ' + alt.reminder_2);
  assert.equal(r.office, 'Phone Priya on ' + alt.call_task + '.');
  assert.match(r.detail, new RegExp(alt.lapsed_flag));
  assert.equal(r.text, L.result(L.DEFAULTS).text, 'the first text does not depend on the reply');
});

test('the pest changes the service name in the text', () => {
  assert.match(L.result({ ...L.DEFAULTS, pest: 'Cockroaches' }).text, /Your cockroach treatment at/);
  assert.match(L.result({ ...L.DEFAULTS, pest: 'Spiders' }).text, /Your spider treatment at/);
});

test('the last treatment date moves every date', () => {
  const r = L.result({ ...L.DEFAULTS, last: '2027-06-02' });
  assert.equal(r.due, 'Thu 2 Dec 2027');
  assert.equal(r.sent, 'Thu 18 Nov 2027');
  assert.equal(r.outcome, 'Booked for Fri 3 Dec, afternoon');
  const s = L.result({ ...L.DEFAULTS, last: '2027-09-01', action: 'Does not reply' });
  assert.equal(s.due, 'Wed 1 Mar 2028');
  assert.equal(s.office, 'Phone Priya on Wed 1 Mar 2028.');
});

test('unknown input falls back to the defaults', () => {
  assert.deepEqual(L.result({}), L.result(L.DEFAULTS));
  assert.deepEqual(L.result({ pest: 'Termites', last: '1999-01-01' }), L.result(L.DEFAULTS));
});

test('every combination gives short, complete sentences with no dashes', () => {
  for (const input of ALL) {
    const r = L.result(input);
    for (const k of ['due', 'sent', 'text', 'outcome', 'detail', 'office', 'say']) {
      assert.ok(r[k] && !/[{}]/.test(r[k]), `${k} for ${JSON.stringify(input)}`);
      assert.ok(!/[–—]/.test(r[k]));
    }
    assert.ok(r.detail.split(/\s+/).length <= 25);
  }
});

// ── the static example ──────────────────────────────────────────────────

test('the static example is the default result, word for word', () => {
  const r = L.result(L.DEFAULTS);
  const outs = [...staticHtml.matchAll(/data-dm-out="(\w+)">([^<]*)</g)];
  assert.deepEqual(outs.map((m) => m[1]).sort(), ['detail', 'due', 'office', 'outcome', 'sent', 'text']);
  for (const [, k, v] of outs) assert.equal(unescape(v), r[k], k);
});

test('the static buttons are the logic choices, defaults checked', () => {
  const groups = Object.fromEntries([...staticHtml.matchAll(/data-dm-key="(\w+)">([\s\S]*?)<\/div>/g)].map((m) => [m[1], m[2]]));
  const want = { pest: L.PESTS.map((p) => [p, p]), last: L.LAST.map((l) => [l.value, l.label]), action: L.ACTIONS.map((a) => [a, a]) };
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
  assert.match(staticHtml, /^<div class="dm-root dm-s" id="dm-pest-control" data-demo="pest-control" data-pattern="simple">/);
  assert.equal((staticHtml.match(/class="dm-s-step"/g) || []).length, 3);
  assert.ok(textOf(staticHtml).includes('Example with made-up details. Nothing is sent or saved.'));
  assert.ok(!/data-dm-run|<form|<input|<select|\shidden|style=|[–—]/.test(staticHtml));
  for (const cl of staticHtml.matchAll(/class="([^"]+)"/g)) for (const c of cl[1].split(' ')) assert.match(c, /^dm/);
  for (const id of staticHtml.matchAll(/\sid="([^"]+)"/g)) assert.match(id[1], /^dm-pest-control/);
});
