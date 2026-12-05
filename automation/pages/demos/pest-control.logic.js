// Pest control worked example, simple pattern: pick a pest, a last treatment date and
// what the customer does; see the due date, the one text, and what the office has to do.
// Pure functions only. Follows rules R1 to R9 of content/pest-control.workflow.json.
// Every timing here is an example value the business sets, not an industry fact.

import { addDays, addMonths, formatDate, weekday } from './kit.js';

export const NAME = 'Priya';
export const SUBURB = 'Exampleton';
export const INTERVAL = 6; // months, example value (R1)

// The three questions. Values are what the logic uses; labels are what the buttons say.
export const PESTS = ['Ants', 'Cockroaches', 'Spiders'];
export const SERVICES = { Ants: 'ant treatment', Cockroaches: 'cockroach treatment', Spiders: 'spider treatment' };
export const LAST = [
  { value: '2027-03-16', label: '16 Mar' },
  { value: '2027-06-02', label: '2 Jun' },
  { value: '2027-09-01', label: '1 Sep' },
];
export const ACTIONS = ['Books a time', 'Does not reply'];
export const DEFAULTS = { pest: 'Ants', last: '2027-03-16', action: 'Books a time' };

// Message reminder_house, word for word from the spec.
export const REMINDER = 'Hi {first_name}, Example Pest Control here. Your {service} at {suburb} is due on {due_date}. Reply 1 for {opt1}, 2 for {opt2}, 3 for {opt3}, or 4 for a different week. Reply STOP to opt out.';

export const fill = (text, values) => text.replace(/\{(\w+)\}/g, (m, k) => (k in values ? values[k] : m));

/** "Thu 16 Sep 2027" */
export const day = (iso) => formatDate(iso, { short: true });

/** "Thu 16 Sep, morning" */
export const slotText = (s) => formatDate(s.date, { short: true, year: false }) + ', ' + s.part;

/** R4: a Saturday or Sunday moves forward to the next Monday. */
export function shiftWeekend(iso) {
  const w = weekday(iso);
  return w == 6 ? addDays(iso, 2) : w == 0 ? addDays(iso, 1) : iso;
}

/** R5: morning, afternoon, morning on three weekdays, from the first weekday on or after `from`. */
export function offerTimes(from) {
  const a = shiftWeekend(from);
  const b = shiftWeekend(addDays(a, 1));
  const c = shiftWeekend(addDays(b, 1));
  return [{ date: a, part: 'morning' }, { date: b, part: 'afternoon' }, { date: c, part: 'morning' }];
}

/** R2 and R4: every date in the loop. The due date itself never moves (R3). */
export function schedule(last, months = INTERVAL) {
  const due = addMonths(last, months);
  return {
    due,
    reminder1: shiftWeekend(addDays(due, -14)),
    reminder2: shiftWeekend(addDays(due, -7)),
    callTask: shiftWeekend(due),
    lapsed: shiftWeekend(addDays(due, 14)),
    options: offerTimes(due),
  };
}

/**
 * The whole result for one choice of inputs (the DEFAULTS shape), as plain sentences.
 * Each key except `say` fills the element with the same data-dm-out name in the demo.
 */
export function result(input) {
  const pest = PESTS.includes(input.pest) ? input.pest : DEFAULTS.pest;
  const last = LAST.some((x) => x.value == input.last) ? input.last : DEFAULTS.last;
  const s = schedule(last);
  const o = s.options;
  const text = fill(REMINDER, {
    first_name: NAME, service: SERVICES[pest], suburb: SUBURB, due_date: day(s.due),
    opt1: slotText(o[0]), opt2: slotText(o[1]), opt3: slotText(o[2]),
  });
  const r = { due: day(s.due), sent: day(s.reminder1), text };
  if (input.action == ACTIONS[1]) {
    // R9: no reply.
    r.outcome = 'A second text on ' + day(s.reminder2);
    r.detail = 'If ' + NAME + ' still has not booked by ' + day(s.lapsed) + ', the texts stop and she goes on your lapsed list.';
    r.office = 'Phone ' + NAME + ' on ' + day(s.callTask) + '.';
  } else {
    // R7: she replies 2 and is booked.
    r.outcome = 'Booked for ' + slotText(o[1]);
    r.detail = NAME + ' replies 2. She gets a confirmation straight away and a reminder the day before.';
    r.office = 'Nothing.';
  }
  r.say = 'Due ' + r.due + '. ' + r.outcome + '. Office: ' + r.office;
  return r;
}
