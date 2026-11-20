// Pest control worked example: treatment reminder and rebooking.
// Pure functions only. Implements rules R1 to R15 of content/pest-control.workflow.json.
// Every timing here is an example value the business sets, not an industry fact.

import { addDays, addMonths, formatDate, parseISODate, weekday } from './kit.js';

export const SUBURB = 'Exampleton';
export const MIN_DATE = '2020-01-01';
export const MAX_DATE = '2035-12-31';

// Input options, word for word from the spec. Lists that line up by index:
// PESTS with SERVICES, PROPERTIES with RECIPIENTS.
export const PESTS = ['Ants', 'Cockroaches', 'Spiders', 'Rodents', 'Termites'];
export const SERVICES = ['ant treatment', 'cockroach treatment', 'spider treatment', 'rodent check', 'termite inspection'];
export const PROPERTIES = ['House, owner lives there', 'Rental, tenant lives there', 'Unit in a strata complex', 'Shop or office'];
export const RECIPIENTS = [
  { who: 'the customer who booked', template: 'house', name: 'Priya' },
  { who: 'the person who booked and pays (owner or property manager), not the tenant', template: 'rental', name: 'Marcus', task: 'Confirm access with the tenant before the visit.' },
  { who: 'the building manager on the property record', template: 'strata', name: 'Dana', task: 'Confirm with the building manager how occupants are told.' },
  { who: 'the site contact on the property record', template: 'commercial', name: 'Sam' },
];
export const INTERVALS = ['6 weeks', '3 months', '6 months', '12 months'];
export const CONSENTS = ['Agreed', 'No consent recorded'];
export const REPLIES = ['Replies 1 (first time offered)', 'Replies 2 (second time offered)', 'Replies 3 (third time offered)',
  'Replies 4 (another week)', 'Does not reply', 'Replies STOP'];

export const DEFAULTS = { pest: PESTS[0], property: PROPERTIES[0], last: '2027-03-16', interval: INTERVALS[2], consent: CONSENTS[0], reply: REPLIES[1] };

export const serviceFor = (pest) => SERVICES[Math.max(0, PESTS.indexOf(pest))];
export const recipientFor = (property) => RECIPIENTS[Math.max(0, PROPERTIES.indexOf(property))];

// Message templates, word for word from the spec's "messages".
const B = 'Example Pest Control';
const HI = 'Hi {first_name}, ' + B + ' here. ';
const OPTS = '1 for {opt1}, 2 for {opt2}, 3 for {opt3}';
const WEEK = ', or 4 for a different week.';
const DUE = ' at {suburb} is due on {due_date}. Reply ' + OPTS + WEEK;
const PICK = OPTS + '. Reply with a number. ';
const STOP = 'Reply STOP to opt out.';
export const TEMPLATES = {
  house: HI + 'Your {service}' + DUE + ' ' + STOP,
  rental: HI + 'The {service} for the rental' + DUE + ' We will confirm access with the tenant. ' + STOP,
  strata: HI + 'The {service} for the complex' + DUE + ' Tell us how you want occupants notified. ' + STOP,
  commercial: HI + 'The {service} for the premises' + DUE + ' ' + STOP,
  reminder_2: 'Hi {first_name}, ' + B + ' again. We still have times for the {service} at {suburb}: ' + OPTS + WEEK + ' ' + STOP,
  confirmation: 'Booked: {service} at {suburb} on {chosen}. Reply CHANGE to move it. ' + STOP,
  another_week: 'No problem. Here are times for the following week: ' + PICK + STOP,
  day_before: 'Reminder from ' + B + ': {service} at {suburb} on {chosen}. Reply with any access notes, such as a locked gate or a dog in the yard. ' + STOP,
  stop_confirmation: 'You will not get more texts from ' + B + '.',
};
// R15 has no input in the demo; the static example shows this message.
// Plain literals (no +) so esbuild can drop them from a bundle that does not use them.
export const SLOT_TAKEN = 'Sorry, that time has just been taken. The next times are 1 for {opt1}, 2 for {opt2}, 3 for {opt3}. Reply with a number. Reply STOP to opt out.';
// Message post_treatment. Not in TEMPLATES so the live view can leave it out (the static example shows it).
export const POST_TREATMENT = 'Subject: Treatment notice for {suburb}. Example Pest Control contact details: [made-up business contact]. Technician licence number: [made-up number]. Product used (market name) and active constituent: [made-up product], [made-up constituent]. Where it was used: {areas}. When and for how long: {chosen}, [made-up duration]. Signed and dated: [made-up technician], {treatment_date}.';
export const AREAS = 'kitchen, laundry and outside the back door';
export const TERMITE_LINE = 'Certificate for this treatment: reference recorded. Check your state for what counts as the record.';

/** A state id as visitors read it: 'opted_out' shows as 'opted out'. */
export const stateLabel = (state) => state.replace('_', ' ');

export const fill = (text, values) => text.replace(/\{(\w+)\}/g, (m, k) => (k in values ? values[k] : m));

// ── dates ───────────────────────────────────────────────────────────────

/** "Thu 16 Sep 2027" */
export const day = (iso) => formatDate(iso, { short: true });

/** "Thu 16 Sep, morning" */
export const slotText = (s) => formatDate(s.date, { short: true, year: false }) + ', ' + s.part;

/** R4: a Saturday or Sunday moves forward to the next Monday. Also "first weekday on or after". */
export function shiftWeekend(iso) {
  const w = weekday(iso);
  return w == 6 ? addDays(iso, 2) : w == 0 ? addDays(iso, 1) : iso;
}

/** R8: the weekday before a visit (the Friday for a Monday visit). */
export function weekdayBefore(iso) {
  do iso = addDays(iso, -1); while (weekday(iso) % 6 == 0);
  return iso;
}

/** R2: last treatment + interval. Months keep the day, or use the month's last day. */
export function dueDate(last, interval) {
  const m = /^(\d+) (weeks|months)$/.exec(interval);
  if (!m) throw new RangeError('Unknown interval: ' + interval);
  return m[2] == 'weeks' ? addDays(last, 7 * m[1]) : addMonths(last, +m[1]);
}

/** R5: morning, afternoon, morning on three weekdays, from the first weekday on or after `from`. */
export function offerTimes(from) {
  const a = shiftWeekend(from);
  const b = shiftWeekend(addDays(a, 1));
  const c = shiftWeekend(addDays(b, 1));
  return [{ date: a, part: 'morning' }, { date: b, part: 'afternoon' }, { date: c, part: 'morning' }];
}

/** R6: another week, from option 1 plus 7 days. */
export const anotherWeek = (options) => offerTimes(addDays(options[0].date, 7));

/** R15: the next three times after a taken date. */
export const afterTaken = (taken) => offerTimes(addDays(taken, 1));

/** R2, R4, R5: every date in the loop. */
export function schedule(last, interval) {
  const due = dueDate(last, interval);
  return {
    last,
    due,
    reminder1: shiftWeekend(addDays(due, -14)),
    reminder2: shiftWeekend(addDays(due, -7)),
    callTask: shiftWeekend(due),
    lapsed: shiftWeekend(addDays(due, 14)),
    options: offerTimes(due),
  };
}

/** '' when the date can be used, otherwise the message to show. */
export function checkLastTreatment(iso) {
  if (!parseISODate(iso)) return 'Enter a real date, such as 16 March 2027.';
  return iso < MIN_DATE || iso > MAX_DATE ? 'Use a date from 1 January 2020 to 31 December 2035.' : '';
}

/** R9: where the loop would be on `today` with no reply. null before the last treatment. */
export function stateOn(sched, today) {
  if (today < sched.last) return null;
  return today < sched.reminder1 ? 'due' : today < sched.lapsed ? 'reminded' : 'lapsed';
}

// ── one run of the loop ─────────────────────────────────────────────────

const NOW = 'SMS, straight after the reply';

/**
 * Work the loop through for one set of inputs (the DEFAULTS shape).
 * `more`: further replies after a "4", each 1, 2, 3 or 4.
 * Returns { error } or:
 *   sched     schedule() for the inputs
 *   name, recipient, service
 *   state     'reminded' | 'rescheduled' | 'booked' | 'lapsed' | 'opted_out'
 *   options   the times on offer now (after any "4")
 *   chosen    the booked { date, part }, or null
 *   nextDue   ISO date counted from the visit (R14), or null
 *   events    [{ when, title, text, state }] for the kit's steps(); state 'done' | 'fail' | 'now' | ''
 *   messages  [{ side: 'in' | 'out' | 'system', meta, text }] on the recipient's phone
 *   tasks     [{ date (ISO or null), text }] for the office
 *   certificate  the termite certificate line for the property record (R13), or ''
 */
export function run(input, more = []) {
  const error = checkLastTreatment(input.last);
  if (error) return { error };
  const sched = schedule(input.last, input.interval);
  const rec = recipientFor(input.property);
  const name = rec.name;
  const service = serviceFor(input.pest);
  const base = { first_name: name, service, suburb: SUBURB, due_date: day(sched.due) };
  const offer = (o) => ({ opt1: slotText(o[0]), opt2: slotText(o[1]), opt3: slotText(o[2]) });
  const r = { sched, name, recipient: rec.who, service, state: 'reminded', options: sched.options, chosen: null, nextDue: null, events: [], messages: [], tasks: [] };
  const ev = (when, title, text, state) => r.events.push({ when, title, text, state });
  const msg = (side, meta, text) => r.messages.push({ side, meta, text });
  const sms = (date, id, values) => msg('in', 'SMS, ' + day(date) + ', 9:00 am', fill(TEMPLATES[id], { ...base, ...values }));
  const task = (date, text) => r.tasks.push({ date, text });
  const first = 'After reminder 1';
  const reply = REPLIES.indexOf(input.reply);

  ev(day(sched.last), 'Treatment done, job closed', 'Next due date set: ' + day(sched.due) + ' (' + input.interval + ' after the treatment).', 'done');

  if (input.consent != CONSENTS[0]) {
    // R10: no text at all, the office phones instead. The reply input is ignored.
    msg('system', '', 'No text sent. No consent to text is recorded.');
    task(sched.reminder1, 'Phone the customer to rebook');
    ev(day(sched.reminder1), 'No text sent', 'No consent recorded: the office phones to rebook.', 'fail');
  } else {
    sms(sched.reminder1, rec.template, offer(sched.options));
    ev(day(sched.reminder1), 'Reminder 1 sent to ' + name, 'Three times offered: ' + sched.options.map(slotText).join('; ') + '.', 'done');

    if (reply == 4 || reply < 0) {
      // R9: no reply.
      sms(sched.reminder2, 'reminder_2', offer(sched.options));
      ev(day(sched.reminder2), 'No reply: reminder 2 sent', '', 'fail');
      msg('system', '', 'No reply. ' + day(sched.lapsed) + ': lapsed, no more texts.');
      task(sched.callTask, 'Phone the customer');
      ev(day(sched.callTask), 'Still no reply: call task', '', 'fail');
      ev(day(sched.lapsed), 'Lapsed', 'Texts stop. The property goes on the lapsed list for the owner to review.', 'fail');
      r.state = 'lapsed';
    } else if (reply == 5) {
      // R11: STOP.
      msg('out', name + ' replies', 'STOP');
      msg('in', NOW, TEMPLATES.stop_confirmation);
      ev(first, name + ' replies STOP', 'Pending texts cancelled, record marked do not text.', 'fail');
      task(sched.callTask, 'Phone the customer (do not text)');
      ev(day(sched.callTask), 'Call task still created', '', '');
      r.state = 'opted_out';
    } else {
      // R6, R7: 1, 2 or 3 books; 4 offers another week, then the next reply.
      for (const n of [reply + 1, ...more]) {
        msg('out', name + ' replies', '' + n);
        if (n == 4) {
          r.options = anotherWeek(r.options);
          msg('in', NOW, fill(TEMPLATES.another_week, offer(r.options)));
          ev(r.events.length > 2 ? 'Then' : first, name + ' replies 4', 'Three new times: ' + r.options.map(slotText).join('; ') + '.', '');
          r.state = 'rescheduled';
          continue;
        }
        const chosen = r.options[n - 1];
        const when = slotText(chosen);
        const before = weekdayBefore(chosen.date);
        r.chosen = chosen;
        r.state = 'booked';
        r.nextDue = dueDate(chosen.date, input.interval);
        msg('in', NOW, fill(TEMPLATES.confirmation, { ...base, chosen: when }));
        ev(r.events.length > 2 ? 'Then' : first, name + ' replies ' + n + ': booked', when + ' (option ' + n + '). Reminder 2, the call task and the lapsed flag are cancelled.', 'done');
        if (rec.task) task(null, rec.task);
        sms(before, 'day_before', { chosen: when });
        ev(day(before), 'Day-before text', '', 'done');
        ev(day(chosen.date), 'Visit and treatment notice', 'Next due date counts from this visit: ' + day(r.nextDue) + '.', 'done');
        break;
      }
      if (r.state == 'rescheduled') ev('Waiting', 'No time picked yet', '', 'now');
    }
  }

  // R13: only termites add the certificate line to the property record.
  r.certificate = input.pest == 'Termites' ? TERMITE_LINE : '';
  return r;
}

/** Message post_treatment, the email after the visit. */
export const treatmentNotice = (chosen) => fill(POST_TREATMENT, { suburb: SUBURB, areas: AREAS, chosen: slotText(chosen), treatment_date: day(chosen.date) });
