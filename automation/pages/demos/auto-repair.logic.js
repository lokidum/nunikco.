// Mechanic worked example, simple pattern: pick the job, whether the diary has room on the
// day asked for, and what the customer does; see the one text they get and what the office has to do.
// Pure functions only. Follows rules R5 to R12 of content/auto-repair.workflow.json.
// Every time here is an example value the workshop sets, not an industry fact (R1).

import { addDays, formatDate, weekday } from './kit.js';

export const NAME = 'Jordan';
export const VEHICLE = '2016 Example Make Example Model'; // R4, from the spec's default inputs
export const DAY = '2027-03-17'; // the day Jordan asks for, the spec default (a Wednesday)

// The three questions. Values are what the logic uses; labels are what the buttons say.
export const ISSUES = [
  { value: 'Routine service', label: 'Routine service' },
  { value: 'Brakes', label: 'Brakes' },
  { value: 'Warning light on', label: 'Warning light' },
];
// issue_types: service label and whether it is booked as an inspection first.
export const JOBS = {
  'Routine service': { service: 'routine service', diagnose: false },
  Brakes: { service: 'brake check', diagnose: true },
  'Warning light on': { service: 'warning light check', diagnose: true },
};
export const DIARY = [
  { value: 'Room', label: 'Has room' },
  { value: 'Full', label: 'Is full' },
];
export const ACTIONS = ['Says yes', 'Asks to change', 'Does not reply'];
export const DEFAULTS = { issue: 'Routine service', diary: 'Room', action: 'Says yes' };

// Message texts, word for word from the spec's "messages".
export const CONFIRMED_FIXED = 'Hi {first_name}, you are booked in. {service} for your {vehicle} on {day}. {handover_line} We will phone you before doing anything that is not on this booking. Reply STOP to opt out.';
export const CONFIRMED_DIAGNOSE = 'Hi {first_name}, you are booked in. {service} for your {vehicle} on {day}. {handover_line} This is an inspection first. We will phone you with the cost before any repair starts. Reply STOP to opt out.';
export const OFFER_FULL = 'Hi {first_name}, Example Auto Workshop here. We cannot fit the {service} on {day}. We can take your {vehicle} on {alt}. Reply Y to take it or N to pick another day. Nothing is booked until you reply Y. Reply STOP to opt out.';
export const DROP_LINE = 'Drop it off between 7:30 am and 8:30 am.';

export const fill = (text, values) => text.replace(/\{(\w+)\}/g, (m, k) => (k in values ? values[k] : m));
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);

/** "Wed 17 Mar" (R14, messages and steps). */
export const dayShort = (iso) => formatDate(iso, { short: true, year: false });
/** The same date held together on one line, for the result lines (not the texts). */
export const dayNb = (iso) => dayShort(iso).replace(/ /g, '\u00a0');

const isWeekend = (iso) => weekday(iso) % 6 == 0;

/** R7: the first weekday strictly after a day. */
export function nextWeekday(iso) {
  do iso = addDays(iso, 1); while (isWeekend(iso));
  return iso;
}

/** R10: the weekday before a booked day (the Friday for a Monday). */
export function weekdayBefore(iso) {
  do iso = addDays(iso, -1); while (isWeekend(iso));
  return iso;
}

/**
 * The whole result for one choice of inputs (the DEFAULTS shape), as plain sentences.
 * Each key except `say` fills the element with the same data-dm-out name in the demo.
 */
export function result(input) {
  const issue = input.issue in JOBS ? input.issue : DEFAULTS.issue;
  const full = DIARY.some((d) => d.value == input.diary) ? input.diary == 'Full' : DEFAULTS.diary == 'Full';
  const action = ACTIONS.includes(input.action) ? input.action : DEFAULTS.action;
  const job = JOBS[issue];
  const asked = dayShort(DAY);
  const askedNb = dayNb(DAY);
  const r = { service: job.service };
  const costCall = 'Phone ' + NAME + ' with the cost after the inspection.';

  if (full) {
    // R7 and R9: the next weekday is offered and nothing is held until Jordan replies Y.
    const alt = nextWeekday(DAY);
    r.then = 'Your diary is full that day, so he gets this:';
    r.text = fill(OFFER_FULL, { first_name: NAME, service: job.service, day: asked, vehicle: VEHICLE, alt: dayShort(alt) });
    if (action == ACTIONS[0]) {
      r.outcome = 'Booked for ' + dayNb(alt);
      r.detail = NAME + ' replies Y. Nothing was held until then, and the day-before reminder goes on ' + dayNb(weekdayBefore(alt)) + '.';
      r.office = job.diagnose ? costCall : 'Nothing.';
    } else if (action == ACTIONS[1]) {
      r.outcome = 'Not booked yet';
      r.detail = NAME + ' replies N to pick another day. Nothing is held in your diary.';
      r.office = 'Phone ' + NAME + ' to find a day that suits.';
    } else {
      r.outcome = 'Not booked yet';
      r.detail = NAME + ' does not answer the offer, so ' + dayNb(alt) + ' is not held.';
      r.office = 'Phone ' + NAME + ' the next working day.';
    }
  } else {
    // R8 and R12: confirmed on the day asked for. R10 and R11: the reminder the weekday before.
    const before = dayNb(weekdayBefore(DAY));
    r.then = 'Once you have checked your diary, he gets this (the times are examples you set):';
    r.text = fill(job.diagnose ? CONFIRMED_DIAGNOSE : CONFIRMED_FIXED, {
      first_name: NAME, service: cap(job.service), vehicle: VEHICLE, day: asked, handover_line: DROP_LINE,
    });
    if (action == ACTIONS[0]) {
      r.outcome = 'Booked and confirmed for ' + askedNb;
      r.detail = NAME + ' gets a reminder at 9\u00a0am on ' + before + ' and replies C to confirm.';
      r.office = job.diagnose ? costCall : 'Nothing.';
    } else if (action == ACTIONS[1]) {
      r.outcome = NAME + ' asks for a new time';
      r.detail = NAME + ' replies R to the reminder on ' + before + '. His ' + askedNb + ' time stays held until you speak.';
      r.office = 'Phone ' + NAME + ' to find a new time.';
    } else {
      r.outcome = 'Booked for ' + askedNb + ', not confirmed';
      r.detail = NAME + ' does not answer the reminder on ' + before + ', so the technician\'s sheet shows Unconfirmed.';
      r.office = 'Phone ' + NAME + ' at 3\u00a0pm on ' + before + '.';
    }
  }
  r.say = r.outcome + '. Office: ' + r.office;
  return r;
}
