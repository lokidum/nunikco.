// node --test automation/pages/demos/pest-control.test.js
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import * as L from './pest-control.logic.js';
import { addDays, addMonths, daysBetween, formatDate, isValidISODate, parseISODate, todayISO } from './kit.js';

const spec = JSON.parse(readFileSync(fileURLToPath(new URL('../content/pest-control.workflow.json', import.meta.url)), 'utf8'));
const staticHtml = readFileSync(fileURLToPath(new URL('../content/pest-control.demo.html', import.meta.url)), 'utf8');
const D = L.DEFAULTS;
const short = (iso) => formatDate(iso, { short: true });
const textOf = (html) => html.replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ');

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

// ── R2: due date ────────────────────────────────────────────────────────

test('R2: due date from interval', () => {
  assert.equal(L.dueDate('2027-03-16', '6 months'), '2027-09-16');
  assert.equal(L.dueDate('2027-03-16', '6 weeks'), '2027-04-27');
  assert.equal(L.dueDate('2027-08-31', '6 months'), '2028-02-29'); // leap year, month end
  assert.equal(L.dueDate('2028-08-31', '6 months'), '2029-02-28'); // not a leap year
  assert.equal(L.dueDate('2027-01-31', '3 months'), '2027-04-30');
  assert.equal(L.dueDate('2027-11-30', '12 months'), '2028-11-30'); // crosses a year
  assert.equal(L.dueDate('2027-12-20', '6 weeks'), '2028-01-31'); // weeks across a year
  assert.equal(L.dueDate('2028-02-29', '12 months'), '2029-02-28');
  assert.throws(() => L.dueDate('2027-03-16', '2 years'), RangeError);
});

test('R3: the due date is never moved, even on a weekend', () => {
  const s = L.schedule('2027-05-28', '3 months');
  assert.equal(s.due, '2027-08-28');
  assert.equal(short(s.due), 'Sat 28 Aug 2027');
});

test('R4 and R8: weekend shift forward, day-before goes back to Friday', () => {
  assert.equal(L.shiftWeekend('2027-08-28'), '2027-08-30');
  assert.equal(L.shiftWeekend('2027-08-29'), '2027-08-30');
  assert.equal(L.shiftWeekend('2027-08-27'), '2027-08-27');
  assert.equal(L.weekdayBefore('2027-09-20'), '2027-09-17'); // Monday visit, Friday text
  assert.equal(L.weekdayBefore('2027-09-17'), '2027-09-16');
  assert.equal(L.weekdayBefore('2028-01-03'), '2027-12-31'); // across a year
});

// ── spec test vectors (R4, R5, R6) ──────────────────────────────────────

for (const v of spec.test_vectors) {
  test(`test vector ${v.last_treatment} + ${v.interval}`, () => {
    const s = L.schedule(v.last_treatment, v.interval);
    assert.equal(short(s.due), v.due_date);
    assert.equal(short(s.reminder1), v.reminder_1);
    assert.equal(short(s.reminder2), v.reminder_2);
    assert.equal(short(s.callTask), v.call_task);
    assert.equal(short(s.lapsed), v.lapsed_flag);
    assert.deepEqual(s.options.map(L.slotText), v.options);
    assert.deepEqual(L.anotherWeek(s.options).map(L.slotText), v.options_another_week);
  });
}

test('spec inputs match the logic option lists and defaults', () => {
  const byId = Object.fromEntries(spec.inputs.map((i) => [i.id, i]));
  assert.deepEqual(byId.pest.options, L.PESTS);
  assert.deepEqual(byId.property.options, L.PROPERTIES);
  assert.deepEqual(byId.interval.options, L.INTERVALS);
  assert.deepEqual(byId.consent.options, L.CONSENTS);
  assert.deepEqual(byId.reply.options, L.REPLIES);
  assert.deepEqual([byId.pest.default, byId.property.default, byId.last_treatment.default, byId.interval.default, byId.consent.default, byId.reply.default],
    [D.pest, D.property, D.last, D.interval, D.consent, D.reply]);
  assert.equal(byId.last_treatment.min, L.MIN_DATE);
  assert.equal(byId.last_treatment.max, L.MAX_DATE);
  assert.deepEqual(spec.service_labels, Object.fromEntries(L.PESTS.map((p) => [p, L.serviceFor(p)])));
  assert.deepEqual(Object.keys(spec.recipient_by_property), L.PROPERTIES);
  for (const [k, v] of Object.entries(spec.recipient_by_property)) {
    const r = L.recipientFor(k);
    assert.equal(r.name, v.first_name_example);
    assert.equal(r.who, v.recipient);
    assert.equal(r.task, v.extra_office_task);
    assert.equal('reminder_' + r.template, v.template);
  }
});

test('message templates are word for word the spec', () => {
  for (const m of spec.messages) {
    const key = m.id.startsWith('reminder_') && m.id !== 'reminder_2' ? m.id.slice(9) : m.id;
    assert.equal({ slot_taken: L.SLOT_TAKEN, post_treatment: L.POST_TREATMENT }[m.id] || L.TEMPLATES[key], m.text, m.id);
  }
});

// ── the sample run, and that the static example shows it ────────────────

test('sample run: Priya replies 2 and is booked', () => {
  const r = L.run(D);
  const want = spec.sample_run.results;
  assert.equal(r.state, want.state);
  assert.equal(short(r.sched.due), want.due_date);
  assert.equal(short(r.sched.reminder1), want.reminder_1_sent);
  assert.ok(want.reminder_2.startsWith(short(r.sched.reminder2)));
  assert.deepEqual(r.sched.options.map(L.slotText), want.options_offered);
  assert.equal(L.slotText(r.chosen) + ' (option 2)', want.booked);
  assert.equal(short(r.nextDue), want.next_due_if_treated_on_booked_date);
  assert.equal(r.name, spec.sample_run.customer_first_name);
  assert.equal(r.messages[0].text, 'Hi Priya, Example Pest Control here. Your ant treatment at Exampleton is due on Thu 16 Sep 2027. Reply 1 for Thu 16 Sep, morning, 2 for Fri 17 Sep, afternoon, 3 for Mon 20 Sep, morning, or 4 for a different week. Reply STOP to opt out.');
  assert.equal(r.messages[1].text, '2');
  assert.match(r.messages[2].text, /^Booked: ant treatment at Exampleton on Fri 17 Sep, afternoon\./);
  assert.equal(r.messages[3].meta, 'SMS, Thu 16 Sep 2027, 9:00 am');
  assert.equal(r.tasks.length, 0);
});

test('the static example shows the sample run exactly', () => {
  const r = L.run(D);
  const t = textOf(staticHtml);
  const must = [
    'Example Pest Control', 'Priya', 'Exampleton', 'Tue 16 Mar 2027', 'Thu 16 Sep 2027', 'Thu 2 Sep 2027', 'Thu 9 Sep 2027',
    'Fri 17 Sep, afternoon', 'Fri 17 Mar 2028', 'Thu 30 Sep 2027', 'Thu 23 Sep, morning', 'Fri 24 Sep, afternoon', 'Mon 27 Sep, morning',
    'Check your state regulator for record rules', 'booked', 'rescheduled', 'lapsed', 'opted out',
    ...r.messages.filter((m) => m.side !== 'system').map((m) => m.text),
    L.treatmentNotice(r.chosen),
    L.TEMPLATES.stop_confirmation,
    L.fill(L.SLOT_TAKEN, { opt1: 'Mon 20 Sep, morning', opt2: 'Tue 21 Sep, afternoon', opt3: 'Wed 22 Sep, morning' }),
  ];
  assert.deepEqual(L.afterTaken(r.chosen.date).map(L.slotText), ['Mon 20 Sep, morning', 'Tue 21 Sep, afternoon', 'Wed 22 Sep, morning']);
  for (const s of must) assert.ok(t.includes(s), 'static example is missing: ' + s);
  const shown = { ...spec.sample_run.inputs, last_treatment: spec.sample_run.last_treatment_display };
  for (const opt of Object.values(shown)) assert.ok(t.includes(opt), 'static example is missing input: ' + opt);
  assert.equal(short(D.last), spec.sample_run.last_treatment_display);
});

// ── alternates and failure paths ────────────────────────────────────────

test('no reply: reminder 2, call task, then lapsed (R9)', () => {
  const r = L.run({ ...D, reply: 'Does not reply' });
  const want = spec.sample_run.alternates.does_not_reply;
  assert.equal(r.state, want.final_state);
  assert.equal(short(r.sched.reminder2), want.reminder_2);
  assert.equal(short(r.sched.callTask), want.call_task);
  assert.equal(short(r.sched.lapsed), want.lapsed_flag);
  assert.deepEqual(r.tasks, [{ date: '2027-09-16', text: 'Phone the customer' }]);
  assert.match(r.messages[1].text, /^Hi Priya, Example Pest Control again\./);
  assert.equal(r.chosen, null);
  assert.equal(r.nextDue, null);
});

test('reply 4 offers the following week and repeats with another 7 days (R6)', () => {
  const r = L.run({ ...D, reply: 'Replies 4 (another week)' });
  assert.equal(r.state, 'rescheduled');
  assert.deepEqual(r.options.map(L.slotText), spec.sample_run.alternates.replies_4.options_offered);
  assert.match(r.messages[2].text, /^No problem\. Here are times for the following week: 1 for Thu 23 Sep, morning,/);
  const again = L.run({ ...D, reply: 'Replies 4 (another week)' }, [4]);
  assert.deepEqual(again.options.map(L.slotText), ['Thu 30 Sep, morning', 'Fri 1 Oct, afternoon', 'Mon 4 Oct, morning']);
  const booked = L.run({ ...D, reply: 'Replies 4 (another week)' }, [3]);
  assert.equal(booked.state, 'booked');
  assert.equal(L.slotText(booked.chosen), 'Mon 27 Sep, morning');
  assert.equal(booked.messages.at(-1).meta, 'SMS, Fri 24 Sep 2027, 9:00 am'); // Monday visit, Friday text
  assert.equal(booked.nextDue, '2028-03-27');
});

test('reply STOP: opted out, one confirmation, call task still made (R11)', () => {
  const r = L.run({ ...D, reply: 'Replies STOP' });
  assert.equal(r.state, spec.sample_run.alternates.replies_stop.state);
  assert.deepEqual(r.messages.map((m) => m.side), ['in', 'out', 'in']);
  assert.equal(r.messages[2].text, 'You will not get more texts from Example Pest Control.');
  assert.deepEqual(r.tasks, [{ date: '2027-09-16', text: 'Phone the customer (do not text)' }]);
  assert.equal(short(r.tasks[0].date), spec.sample_run.alternates.replies_stop.call_task);
  assert.ok(r.events.some((e) => /do not text/.test(e.text)));
});

test('no consent: no text at all, office task on reminder 1 date, reply ignored (R10)', () => {
  for (const reply of L.REPLIES) {
    const r = L.run({ ...D, consent: 'No consent recorded', reply });
    assert.deepEqual(r.messages, [{ side: 'system', meta: '', text: 'No text sent. No consent to text is recorded.' }]);
    assert.deepEqual(r.tasks, [{ date: '2027-09-02', text: 'Phone the customer to rebook' }]);
    assert.equal(r.state, 'reminded');
  }
});

test('property type picks recipient, template and extra task (R12)', () => {
  const rental = L.run({ ...D, property: 'Rental, tenant lives there' });
  assert.equal(rental.name, 'Marcus');
  assert.match(rental.messages[0].text, /for the rental at Exampleton .* We will confirm access with the tenant\. Reply STOP to opt out\.$/);
  assert.deepEqual(rental.tasks, [{ date: null, text: 'Confirm access with the tenant before the visit.' }]);
  const strata = L.run({ ...D, property: 'Unit in a strata complex' });
  assert.equal(strata.name, 'Dana');
  assert.match(strata.messages[0].text, /Tell us how you want occupants notified\./);
  const shop = L.run({ ...D, property: 'Shop or office' });
  assert.equal(shop.name, 'Sam');
  assert.match(shop.messages[0].text, /for the premises at Exampleton/);
  assert.equal(shop.tasks.length, 0);
  assert.equal(L.run({ ...D, property: 'Rental, tenant lives there', reply: 'Does not reply' }).tasks.length, 1);
});

test('pest picks the service name, and only termites add the certificate line (R13)', () => {
  const t = L.run({ ...D, pest: 'Termites' });
  assert.match(t.messages[0].text, /Your termite inspection at Exampleton/);
  assert.equal(t.certificate, L.TERMITE_LINE);
  assert.equal(t.certificate, spec.rules.find((x) => x.startsWith('R13')).match(/adds the line '([^']+)'/)[1]);
  for (const pest of L.PESTS.filter((p) => p !== 'Termites')) assert.equal(L.run({ ...D, pest }).certificate, '', pest);
  assert.match(L.run({ ...D, pest: 'Rodents' }).messages[0].text, /rodent check/);
});

test('R14: next due counts from the visit, not the earlier due date', () => {
  const r = L.run({ ...D, reply: 'Replies 3 (third time offered)' });
  assert.equal(r.chosen.date, '2027-09-20');
  assert.equal(r.nextDue, '2028-03-20');
  assert.notEqual(r.nextDue, L.dueDate(r.sched.due, D.interval));
});

test('R15: times after a taken slot', () => {
  assert.deepEqual(L.afterTaken('2027-09-17').map(L.slotText), ['Mon 20 Sep, morning', 'Tue 21 Sep, afternoon', 'Wed 22 Sep, morning']);
});

// ── invalid input, dates out of range, a due date already past ──────────

test('invalid or out of range last treatment dates are refused', () => {
  for (const bad of ['', '2027-02-29', '2027-13-01', 'yesterday', '2019-12-31', '2036-01-01', '2099-06-01']) {
    const r = L.run({ ...D, last: bad });
    assert.ok(r.error, bad);
    assert.equal(r.events, undefined);
  }
  assert.equal(L.checkLastTreatment(L.MIN_DATE), '');
  assert.equal(L.checkLastTreatment(L.MAX_DATE), '');
  assert.equal(L.run({ ...D, last: L.MAX_DATE, interval: '12 months' }).sched.due, '2036-12-31');
});

test('a due date already in the past: where the loop would be today', () => {
  const s = L.schedule('2027-03-16', '6 months');
  assert.equal(L.stateOn(s, '2027-03-15'), null); // before the treatment
  assert.equal(L.stateOn(s, '2027-03-16'), 'due');
  assert.equal(L.stateOn(s, '2027-09-01'), 'due');
  assert.equal(L.stateOn(s, '2027-09-02'), 'reminded');
  assert.equal(L.stateOn(s, '2027-09-29'), 'reminded');
  assert.equal(L.stateOn(s, '2027-09-30'), 'lapsed');
  assert.equal(L.stateOn(L.schedule('2020-01-01', '6 weeks'), '2026-11-21'), 'lapsed');
  assert.equal(L.run({ ...D, last: '2020-01-01', interval: '6 weeks' }).sched.due, '2020-02-12'); // still worked through
});

test('the booking confirmation makes no promise about a notice before the visit', () => {
  // The only treatment notice in the loop is the post-treatment one, after the visit (step 7).
  const r = L.run(D);
  assert.equal(r.messages[2].text, 'Booked: ant treatment at Exampleton on Fri 17 Sep, afternoon. Reply CHANGE to move it. Reply STOP to opt out.');
  assert.equal(spec.messages.find((m) => m.id === 'confirmation').text, L.TEMPLATES.confirmation);
  for (const t of Object.values(L.TEMPLATES)) assert.ok(!/notice/i.test(t), t);
  assert.ok(!/notice before the visit/.test(textOf(staticHtml)));
});

test('state ids are shown to visitors without underscores', () => {
  assert.equal(L.stateLabel('opted_out'), 'opted out');
  for (const id of spec.states) assert.ok(!L.stateLabel(id).includes('_'), id);
  assert.equal(L.stateLabel(L.run({ ...D, reply: 'Replies STOP' }).state), 'opted out');
  assert.equal(L.stateLabel('booked'), 'booked');
  assert.ok(!/opted_out/.test(textOf(staticHtml)), 'static example shows a raw state id');
});

test('no output contains an em or en dash', () => {
  const all = JSON.stringify([L.TEMPLATES, L.run(D), L.run({ ...D, reply: 'Does not reply' }), L.run({ ...D, pest: 'Termites', reply: 'Replies STOP' })]);
  assert.ok(!/[\u2013\u2014]/.test(all));
});
