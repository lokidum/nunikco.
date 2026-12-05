// node --test automation/pages/demos/auto-repair.test.js
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import * as L from './auto-repair.logic.js';
import { formatDate } from './kit.js';

const spec = JSON.parse(readFileSync(fileURLToPath(new URL('../content/auto-repair.workflow.json', import.meta.url)), 'utf8'));
const staticHtml = readFileSync(fileURLToPath(new URL('../content/auto-repair.demo.html', import.meta.url)), 'utf8');
const short = (iso) => formatDate(iso, { short: true });
const unescape = (s) => s.replace(/&amp;/g, '&').replace(/&#39;/g, "'").replace(/&quot;/g, '"');
const textOf = (html) => unescape(html.replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();
const fill = L.fill;
const msg = (id) => spec.messages.find((m) => m.id == id).text;
const ALL = L.ISSUES.flatMap((i) => L.DIARY.flatMap((d) => L.ACTIONS.map((action) => ({ issue: i.value, diary: d.value, action }))));

// ── dates (R7, R10) ─────────────────────────────────────────────────────

test('R7: the alternative is the first weekday after the day asked for', () => {
  assert.equal(L.nextWeekday('2027-03-17'), '2027-03-18');
  assert.equal(L.nextWeekday('2027-03-19'), '2027-03-22');
  assert.equal(L.nextWeekday('2027-03-20'), '2027-03-22');
  assert.equal(L.nextWeekday('2027-03-21'), '2027-03-22');
  assert.equal(L.nextWeekday('2027-12-31'), '2028-01-03');
});

test('R10: the day-before text goes on the weekday before, Friday for a Monday', () => {
  assert.equal(L.weekdayBefore('2027-03-17'), '2027-03-16');
  assert.equal(L.weekdayBefore('2027-03-15'), '2027-03-12');
  assert.equal(L.weekdayBefore('2027-03-10'), '2027-03-09');
});

for (const v of spec.test_vectors.filter((x) => x.expect.valid)) {
  test(`spec test vector dates: ${v.name}`, () => {
    const d = v.inputs.preferred_day;
    const weekend = [0, 6].includes(new Date(d + 'T00:00:00Z').getUTCDay());
    if (v.expect.alternative) assert.equal(short(L.nextWeekday(d)), v.expect.alternative);
    if (v.expect.day_before) assert.equal(short(L.weekdayBefore(d)), v.expect.day_before);
    assert.equal(weekend || v.inputs.diary == 'Full', v.expect.state == 'offered_alternative');
  });
}

// ── spec agreement ──────────────────────────────────────────────────────

test('choices are a subset of the spec, with its defaults', () => {
  const byId = Object.fromEntries(spec.inputs.map((i) => [i.id, i]));
  for (const i of L.ISSUES) {
    assert.ok(byId.issue.options.includes(i.value));
    const t = spec.issue_types[i.value];
    assert.equal(L.JOBS[i.value].service, t.service_label);
    assert.equal(L.JOBS[i.value].diagnose, t.kind == 'diagnose');
  }
  for (const d of L.DIARY) assert.ok(byId.diary.options.includes(d.value));
  assert.equal(L.DEFAULTS.issue, byId.issue.default);
  assert.equal(L.DEFAULTS.diary, byId.diary.default);
  assert.equal(L.DAY, byId.preferred_day.default);
  assert.equal(L.VEHICLE, [byId.year.default, byId.make.default, byId.model.default].join(' '));
  assert.equal(L.NAME, spec.sample_run.customer_first_name);
});

test('the texts are word for word the spec messages', () => {
  assert.equal(L.CONFIRMED_FIXED, msg('confirmed_fixed'));
  assert.equal(L.CONFIRMED_DIAGNOSE, msg('confirmed_diagnose'));
  assert.equal(L.OFFER_FULL, msg('offer_full'));
  assert.ok(spec.message_placeholders.handover_line.includes(L.DROP_LINE));
});

// ── the result ──────────────────────────────────────────────────────────

test('default: confirmed on Wed 17 Mar, Jordan replies C, the office does nothing', () => {
  const r = L.result(L.DEFAULTS);
  assert.equal(r.outcome, 'Booked and confirmed for Wed\u00a017\u00a0Mar');
  assert.equal(r.detail, 'Jordan gets a reminder at 9\u00a0am on Tue\u00a016\u00a0Mar and replies C to confirm.');
  assert.equal(r.office, 'Nothing.');
  assert.equal(r.text, 'Hi Jordan, you are booked in. Routine service for your 2016 Example Make Example Model on Wed 17 Mar. Drop it off between 7:30 am and 8:30 am. We will phone you before doing anything that is not on this booking. Reply STOP to opt out.');
});

test('inspection-first jobs: the inspection text, and a cost call once booked (R12)', () => {
  const r = L.result({ ...L.DEFAULTS, issue: 'Brakes' });
  assert.match(r.text, /^Hi Jordan, you are booked in\. Brake check for your .* This is an inspection first\. We will phone you with the cost before any repair starts\./);
  assert.equal(r.office, 'Phone Jordan with the cost after the inspection.');
  assert.equal(L.result({ ...L.DEFAULTS, issue: 'Warning light on', diary: 'Full' }).office, 'Phone Jordan with the cost after the inspection.');
  assert.match(L.result({ ...L.DEFAULTS, issue: 'Warning light on' }).text, /Warning light check for your/);
});

test('reply R holds the time and gives the office a call (R11)', () => {
  const r = L.result({ ...L.DEFAULTS, action: 'Asks to change' });
  assert.equal(r.outcome, 'Jordan asks for a new time');
  assert.match(r.detail, /replies R .* Tue\s16\sMar\. His Wed\s17\sMar time stays held/);
  assert.equal(r.office, 'Phone Jordan to find a new time.');
});

test('no reply leaves it unconfirmed and the office phones at 3 pm the day before (R11)', () => {
  const r = L.result({ ...L.DEFAULTS, action: 'Does not reply' });
  const want = spec.sample_run.alternates.no_reply.office_task;
  assert.equal(want, 'Phone the customer to confirm, Tue 16 Mar 2027, 3 pm');
  assert.equal(r.outcome, 'Booked for Wed\u00a017\u00a0Mar, not confirmed');
  assert.match(r.detail, /Unconfirmed/);
  assert.equal(r.office, 'Phone Jordan at 3\u00a0pm on Tue\u00a016\u00a0Mar.');
});

test('diary full: Thu 18 Mar offered, nothing held until Jordan replies (R7, R9)', () => {
  const alt = spec.sample_run.alternates.diary_full;
  assert.equal(alt.alternative, 'Thu 18 Mar 2027');
  const base = { ...L.DEFAULTS, diary: 'Full' };
  const yes = L.result(base);
  assert.equal(yes.text, fill(msg('offer_full'), { first_name: 'Jordan', service: 'routine service', day: 'Wed 17 Mar', vehicle: L.VEHICLE, alt: 'Thu 18 Mar' }));
  assert.equal(yes.outcome, 'Booked for Thu\u00a018\u00a0Mar');
  assert.match(yes.detail, /replies Y\. .* day-before reminder goes on Wed\s17\sMar\./);
  assert.equal(yes.office, 'Nothing.');
  const no = L.result({ ...base, action: 'Asks to change' });
  assert.equal(no.outcome, 'Not booked yet');
  assert.equal(no.office, 'Phone Jordan to find a day that suits.');
  const none = L.result({ ...base, action: 'Does not reply' });
  assert.equal(none.outcome, 'Not booked yet');
  assert.match(none.detail, /Thu\s18\sMar is not held/);
  assert.equal(none.office, 'Phone Jordan the next working day.');
  for (const r of [yes, no, none]) assert.equal(r.text, yes.text, 'the offer does not depend on the reply');
});

test('unknown input falls back to the defaults', () => {
  assert.deepEqual(L.result({}), L.result(L.DEFAULTS));
  assert.deepEqual(L.result({ issue: 'Tyres', diary: 'Maybe', action: 'Shrugs' }), L.result(L.DEFAULTS));
});

test('every combination gives short, complete, specific sentences with no dashes', () => {
  const seen = new Set();
  for (const input of ALL) {
    const r = L.result(input);
    for (const k of ['service', 'then', 'text', 'outcome', 'detail', 'office', 'say']) {
      assert.ok(r[k] && !/[{}]/.test(r[k]), `${k} for ${JSON.stringify(input)}`);
      assert.ok(!/[–—]/.test(r[k]));
      assert.ok(!/undefined|null|NaN/.test(r[k]));
    }
    assert.ok(r.detail.split(/\s+/).length <= 25);
    assert.ok(r.office.endsWith('.'));
    seen.add(r.outcome + r.detail + r.office + r.text);
  }
  assert.equal(seen.size, ALL.length, 'every combination gives its own result');
});

// ── the static example ──────────────────────────────────────────────────

test('the static example is the default result, word for word', () => {
  const r = L.result(L.DEFAULTS);
  const outs = [...staticHtml.matchAll(/data-dm-out="(\w+)">([^<]*)</g)];
  assert.deepEqual(outs.map((m) => m[1]).sort(), ['detail', 'office', 'outcome', 'service', 'text', 'then']);
  for (const [, k, v] of outs) assert.equal(unescape(v), r[k], k);
});

test('the static buttons are the logic choices, defaults checked', () => {
  const groups = Object.fromEntries([...staticHtml.matchAll(/data-dm-key="(\w+)">([\s\S]*?)<\/div>/g)].map((m) => [m[1], m[2]]));
  const want = { issue: L.ISSUES.map((i) => [i.value, i.label]), diary: L.DIARY.map((d) => [d.value, d.label]), action: L.ACTIONS.map((a) => [a, a]) };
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
  assert.match(staticHtml, /^<div class="dm-root dm-s" id="dm-auto-repair" data-demo="auto-repair" data-pattern="simple">/);
  assert.equal((staticHtml.match(/class="dm-s-step"/g) || []).length, 3);
  assert.ok(textOf(staticHtml).includes('Example with made-up details. Nothing is sent or saved.'));
  assert.ok(!/data-dm-run|<form|<input|<select|\shidden|style=|[–—]/.test(staticHtml));
  for (const cl of staticHtml.matchAll(/class="([^"]+)"/g)) for (const c of cl[1].split(' ')) assert.match(c, /^dm/);
  for (const id of staticHtml.matchAll(/\sid="([^"]+)"/g)) assert.match(id[1], /^dm-auto-repair/);
});
