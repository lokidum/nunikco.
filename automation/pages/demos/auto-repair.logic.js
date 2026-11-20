// Mechanic worked example: a workshop booking moving from request to confirmed to reminded.
// Pure functions only. Implements rules R1 to R14 of content/auto-repair.workflow.json.
// Every time and cut-off here is an example value the workshop sets, not an industry fact.

import { addDays, formatDate, parseISODate, weekday } from './kit.js';

export const BUSINESS = 'Example Auto Workshop';
export const NAME = 'Jordan';
export const REQUEST_DAY = '2027-03-08';
export const MIN_DAY = '2027-03-10';
export const MAX_DAY = '2027-12-31';

// Input options, word for word from the spec.
export const ISSUES = ['Routine service', 'New tyres fitted', 'Brakes', 'Warning light on', 'Noise or vibration'];
export const HANDOVERS = ['Drop off', 'Wait at the workshop'];
export const DIARY = ['Room', 'Full'];
export const REPLIES = ['Replies C', 'Replies R', 'No reply'];
export const DEFAULTS = { make: 'Example Make', model: 'Example Model', year: '2016', issue: 'Routine service', preferred_day: '2027-03-17', handover: 'Drop off', diary: 'Room', reply: 'Replies C' };

// issue_types, by the same index as ISSUES: [kind, booked hours, service label, booked as].
export const JOBS = [
  ['fixed', 2, 'routine service', 'Routine service, about 2 hours'],
  ['fixed', 1, 'tyre fitting', 'Tyre fitting, about 1 hour'],
  ['diagnose', 1, 'brake check', 'Brake inspection, about 1 hour, quote by phone before any work'],
  ['diagnose', 1, 'warning light check', 'Warning light check, about 1 hour, quote by phone before any work'],
  ['diagnose', 1, 'noise check', 'Noise or vibration check, about 1 hour, quote by phone before any work'],
];

// The spec's six states, in the order the track draws them.
export const STATES = ['requested', 'offered_alternative', 'confirmed', 'reminded', 'customer_confirmed', 'rebook_requested'];
export const STATE_NOTES = {
  requested: 'Request received, nothing in the diary',
  offered_alternative: 'Workshop could not take the preferred day and offered another, nothing held',
  confirmed: 'Day agreed and in the diary',
  reminded: 'Day-before text sent',
  customer_confirmed: 'Customer replied C',
  rebook_requested: 'Customer replied R, time held until the office calls',
};

// Message templates, word for word from the spec's "messages".
export const TEMPLATES = {
  request_received: 'Hi {first_name}, Example Auto Workshop here. We have your request for a {service} on {day} for your {vehicle}. This is a request, not a booking yet. We will reply by 4 pm the next working day. Reply STOP to opt out.',
  confirmed_fixed: 'Hi {first_name}, you are booked in. {service} for your {vehicle} on {day}. {handover_line} We will phone you before doing anything that is not on this booking. Reply STOP to opt out.',
  confirmed_diagnose: 'Hi {first_name}, you are booked in. {service} for your {vehicle} on {day}. {handover_line} This is an inspection first. We will phone you with the cost before any repair starts. Reply STOP to opt out.',
  offer_full: 'Hi {first_name}, Example Auto Workshop here. We cannot fit the {service} on {day}. We can take your {vehicle} on {alt}. Reply Y to take it or N to pick another day. Nothing is booked until you reply Y. Reply STOP to opt out.',
  offer_closed: 'Hi {first_name}, Example Auto Workshop here. We are not open on {day}. We can take your {vehicle} for the {service} on {alt}. Reply Y to take it or N to pick another day. Nothing is booked until you reply Y. Reply STOP to opt out.',
  day_before: 'Hi {first_name}, reminder: your {vehicle} is booked for the {service} on {day}. {handover_line} Reply C to confirm or R if you need a new time. Reply STOP to opt out.',
  ack_confirm: 'Thanks, {first_name}. See you on {day}.',
  ack_rebook: 'No problem, {first_name}. The office will phone you to find a new time. Your {day} time stays held until we speak.',
};
export const DROP_LINE = 'Drop it off between 7:30 am and 8:30 am.';
export const WAIT_LINE = 'Please arrive at 8:00 am and wait.';
export const NOT_SCHEDULED = 'Not scheduled yet';
export const NOT_YET = 'Day-before text and reminder state start once the customer accepts';
export const TASK_REBOOK = 'Phone the customer to find a new time';
export const TASK_OFFER = 'Phone the customer next working day if no answer';

export const fill = (text, v) => text.replace(/\{(\w+)\}/g, (m, k) => (k in v ? v[k] : m));
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);

/** R14: "Wed 17 Mar 2027" for results. */
export const day = (iso) => formatDate(iso, { short: true });
/** R14: "Wed 17 Mar" for messages and the timeline. */
export const dayShort = (iso) => formatDate(iso, { short: true, year: false });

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

export const jobFor = (issue) => {
  const j = JOBS[ISSUES.indexOf(issue)];
  return j && { kind: j[0], hours: j[1], service: j[2], bookedAs: j[3] };
};

/** R3: the first failure as its message, or ''. */
export function validate(input) {
  const make = String(input.make ?? '').trim();
  const model = String(input.model ?? '').trim();
  if (!make) return 'Enter the make.';
  if (!model) return 'Enter the model.';
  if (make.length > 24 || model.length > 24) return 'Keep the make and model to 24 characters each.';
  const y = String(input.year ?? '').trim();
  if (!/^\d+$/.test(y) || +y < 1980 || +y > 2027) return 'Enter a year from 1980 to 2027.';
  const d = String(input.preferred_day ?? '');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(d) || !parseISODate(d)) return 'Enter the day as YYYY-MM-DD.';
  if (d < MIN_DAY || d > MAX_DAY) return 'Choose a day from 10 Mar 2027 to 31 Dec 2027.';
  return '';
}

/** Which input fields an error belongs to, for the live view. The length error names only the field or fields over 24. */
export function errorFields(error, input) {
  if (!error) return [];
  if (/24 characters/.test(error)) return ['make', 'model'].filter((k) => String(input[k] ?? '').trim().length > 24);
  return [/make/.test(error) ? 'make' : /model/.test(error) ? 'model' : /year/.test(error) ? 'year' : 'preferred_day'];
}

/**
 * Work one booking through. Returns { valid: false, error } or:
 *   valid, vehicle, kind, service, bookedAs, handover, waitConverted, handoverText,
 *   state       the final state
 *   path        states passed through, in order
 *   preferred   'Wed 17 Mar 2027', the day asked for
 *   booked      'Wed 17 Mar 2027' or null;  dayBefore likewise;  alternative likewise
 *   message     'offer_full' | 'offer_closed' | null
 *   replyApplies  whether the reply input changed anything
 *   messagesSent  message ids in order
 *   officeTask  the office task text, or null
 *   events      [{ when, state, title, text, staff, msgs: [{ side, meta, text }], task }]
 *               one per step of the track, each with what the customer gets at that moment
 */
export function run(input) {
  const error = validate(input);
  if (error) return { valid: false, error };
  const job = jobFor(input.issue) || jobFor(ISSUES[0]);
  const vehicle = String(input.year).trim() + ' ' + input.make.trim() + ' ' + input.model.trim();
  const pref = input.preferred_day;
  // R6: only jobs of 1 hour or less can be waited for.
  const waitConverted = input.handover == HANDOVERS[1] && job.hours > 1;
  const handover = waitConverted ? HANDOVERS[0] : input.handover == HANDOVERS[1] ? HANDOVERS[1] : HANDOVERS[0];
  const why = 'A ' + job.service + ' takes about ' + job.hours + ' hours, so it is a drop-off, not a wait. ';
  const handoverLine = (waitConverted ? why : '') + (handover == HANDOVERS[0] ? DROP_LINE : WAIT_LINE);
  const v = { first_name: NAME, service: job.service, vehicle, day: dayShort(pref), handover_line: handoverLine };
  const r = {
    valid: true, vehicle, kind: job.kind, service: job.service, bookedAs: job.bookedAs, handover, waitConverted,
    handoverText: waitConverted ? 'Drop off (a wait was asked for, but the job is over an hour)' : handover,
    preferred: day(pref), state: 'requested', path: ['requested'], booked: null, dayBefore: null, alternative: null, message: null,
    replyApplies: false, messagesSent: [], officeTask: null, events: [],
  };
  const sms = (id, when, vals) => {
    r.messagesSent.push(id);
    return { side: 'in', meta: 'SMS to ' + NAME + ', ' + when, text: fill(TEMPLATES[id], { ...v, ...vals }) };
  };
  const go = (state, e) => {
    if (r.path[r.path.length - 1] != state) r.path.push(state);
    r.state = state;
    r.events.push({ state, task: null, ...e });
  };
  const req = dayShort(REQUEST_DAY);

  // R5: every submission starts as a request.
  go('requested', {
    when: req, title: 'Request received',
    text: 'Request for ' + dayShort(pref) + '. Nothing is in the diary yet.',
    staff: 'Request card: ' + vehicle + ', ' + job.bookedAs + ', preferred ' + day(pref) + '. Reply due by 4 pm ' + day(nextWeekday(REQUEST_DAY)) + '.',
    msgs: [sms('request_received', req)],
  });

  const closed = isWeekend(pref);
  if (closed || input.diary == DIARY[1]) {
    // R7, R9: offer the next weekday; nothing is held and no reminder yet.
    const alt = nextWeekday(pref);
    r.alternative = day(alt);
    r.message = closed ? 'offer_closed' : 'offer_full';
    r.officeTask = TASK_OFFER;
    go('offered_alternative', {
      when: req, title: 'Offered ' + dayShort(alt) + ' instead',
      text: (closed ? 'The workshop is closed on ' : 'The diary is full on ') + dayShort(pref) + '. Nothing is held.',
      staff: 'Offer sent for ' + day(alt) + '. Nothing is in the diary. ' + NOT_YET + '.',
      msgs: [sms(r.message, req, { alt: dayShort(alt) })],
    });
    go('offered_alternative', {
      when: 'Next working day', title: 'If no one answers the offer',
      text: 'The office phones the customer. The day is not held.',
      staff: NOT_YET + '.', task: TASK_OFFER, msgs: [],
    });
    return r;
  }

  // R8, R12: confirmed on the preferred day.
  const before = weekdayBefore(pref);
  r.booked = day(pref);
  r.dayBefore = day(before);
  r.replyApplies = true;
  const capVals = { service: cap(job.service) };
  go('confirmed', {
    when: req, title: 'Confirmed for ' + day(pref),
    text: handover == HANDOVERS[0] ? 'Drop-off 7:30 am to 8:30 am.' : 'Customer waits, arriving 8:00 am.',
    staff: 'In the diary: ' + job.bookedAs + '. ' + r.handoverText + '.',
    msgs: [sms(job.kind == 'fixed' ? 'confirmed_fixed' : 'confirmed_diagnose', req, capVals)],
  });
  // R10, R11: the day-before text at 9 am.
  const bd = dayShort(before);
  go('reminded', {
    when: bd + ', 9 am', title: 'Day-before text sent',
    text: 'Asks for C to confirm or R for a new time.',
    staff: 'Waiting for the reply.', msgs: [sms('day_before', bd + ', 9:00 am')],
  });
  const replyMeta = NAME + ' replies';
  if (input.reply == REPLIES[1]) {
    r.officeTask = TASK_REBOOK;
    go('rebook_requested', {
      when: bd, title: 'Customer replied R',
      text: 'The ' + dayShort(pref) + ' time stays held until the office has spoken to the customer.',
      staff: 'Time held until the office has spoken to the customer.', task: TASK_REBOOK,
      msgs: [{ side: 'out', meta: replyMeta, text: 'R' }, sms('ack_rebook', 'straight after the reply')],
    });
  } else if (input.reply == REPLIES[2]) {
    r.officeTask = 'Phone the customer to confirm, ' + day(before) + ', 3 pm';
    go('reminded', {
      when: bd + ', 3 pm', title: 'No reply',
      text: 'The state stays reminded. The office phones to confirm.',
      staff: 'Technician sheet: Unconfirmed.', task: r.officeTask,
      msgs: [{ side: 'system', meta: '', text: 'No reply by 3 pm' }],
    });
  } else {
    go('customer_confirmed', {
      when: bd, title: 'Customer replied C',
      text: 'Booking confirmed by the customer for ' + day(pref) + '.',
      staff: 'State customer_confirmed. Nothing for the office to do.',
      msgs: [{ side: 'out', meta: replyMeta, text: 'C' }, sms('ack_confirm', 'straight after the reply')],
    });
  }
  return r;
}
