// Brisbane worked example: the disrupted-day rescheduler.
// Pure functions only. Implements rules R2 to R15 of content/brisbane.workflow.json.
// Every number here (6 bookable hours, the jobs, the booked hours, three working days)
// is an example value the business sets, not a fact about any industry (R1).

import { addDays, formatDate, weekday } from './kit.js';

export const BUSINESS = 'Example Roof and Gutter Co.';
export const HOURS_PER_DAY = 6;
export const TECHS = ['A', 'B', 'C'];

// Inputs, word for word from the spec (labels, options, defaults).
export const STATUSES = ['Normal', 'Disrupted'];
export const DAYS = ['2027-01-25', '2027-01-28', '2027-08-10'];
export const EXTENTS = ['Whole day', 'Morning only'];
export const TECH_B = ['Working', 'Cannot get to work'];
export const REASONS = ['Severe weather', 'Flooded roads'];
export const LOADS = ['Usual', 'Heavy'];
export const DEFAULTS = { day_status: 'Disrupted', day: '2027-01-25', extent: 'Whole day', technician_b: 'Working', reason: 'Severe weather', load: 'Usual' };
export const DAY_ERROR = 'Choose a day to mark as disrupted.';

// The example day's jobs (spec "jobs_on_the_day").
export const JOBS = [
  { id: 'J1', tech: 'A', start: '08:00', hours: 2, type: 'outdoor', name: 'Priya', service: 'gutter clean', suburb: 'Exampleton', consent: true },
  { id: 'J2', tech: 'A', start: '10:30', hours: 1, type: 'indoor', name: 'Marcus', service: 'ceiling leak inspection', suburb: 'Sampleby', consent: true },
  { id: 'J3', tech: 'A', start: '13:00', hours: 3, type: 'outdoor', name: 'Dana', service: 'gutter repair', suburb: 'Testville', consent: true },
  { id: 'J4', tech: 'B', start: '08:00', hours: 3, type: 'outdoor', name: 'Kerry', service: 'pressure wash', suburb: 'Demoford', consent: false },
  { id: 'J5', tech: 'B', start: '12:00', hours: 2, type: 'indoor', name: 'Wen', service: 'internal damp check', suburb: 'Exampleton', consent: true },
  { id: 'J6', tech: 'C', start: '08:30', hours: 2, type: 'outdoor', name: 'Tomas', service: 'gutter guard fit', suburb: 'Sampleby', consent: true },
  { id: 'J7', tech: 'C', start: '13:00', hours: 2, type: 'outdoor', name: 'Hana', service: 'pressure wash', suburb: 'Testville', consent: true },
];

// Hours already booked on working day 1, 2 and 3 (spec, example values).
export const BOOKED = {
  Usual: [{ A: 4, B: 2, C: 5 }, { A: 3, B: 3, C: 3 }, { A: 5, B: 4, C: 6 }],
  Heavy: [{ A: 6, B: 4, C: 6 }, { A: 5, B: 5, C: 5 }, { A: 6, B: 6, C: 6 }],
};

// Example public holidays (spec "example_public_holidays").
export const HOLIDAYS = { '2027-01-26': 'Australia Day (Queensland)', '2027-08-11': 'Royal Queensland Show, Brisbane area only' };

// Messages, word for word from the spec.
export const TEMPLATES = {
  moved: 'Hi {first_name}, Example Roof and Gutter Co. here. Because of {reason}, we have moved your {service} at {suburb} from {old_day} to {new_day}, {window}. Reply 1 to keep it or 2 for a different day. Reply STOP to opt out.',
  no_room: 'Hi {first_name}, Example Roof and Gutter Co. here. Because of {reason}, we cannot do your {service} at {suburb} on {old_day}. We will phone you to find a new day. Reply STOP to opt out.',
};
export const TASK_OFFER = 'Phone {first_name}: offer {new_day}, {window}';
export const TASK_FIND = 'Phone {first_name} to find a new day';

// Lines the spec requires on screen (R12, R13, R14).
export const DECISION_LINE = 'The decision to stop work is yours. Weather warnings come from the Bureau of Meteorology and flood information from Brisbane City Council.';
export const HOLIDAY_LINE = 'Check the Queensland public holidays page each year: some, like the Royal Queensland Show day, apply to the Brisbane area only.';

// Human labels for the spec's states (never show the raw state names).
export const STATE_LABELS = { normal: 'Normal', disrupted: 'Disrupted', moved: 'Moved', kept: 'Kept', needs_phone_call: 'Needs a phone call' };

export const fill = (text, values) => text.replace(/\{(\w+)\}/g, (m, k) => (k in values ? values[k] : m));

/** "Mon 25 Jan" */
export const dayLabel = (iso) => formatDate(iso, { short: true, year: false });

/** "8:00 am", "1:00 pm" */
export function clock(hhmm) {
  const [hr, min] = hhmm.split(':').map(Number);
  return (hr % 12 || 12) + ':' + String(min).padStart(2, '0') + (hr < 12 ? ' am' : ' pm');
}

/** The lane heading: B is shown as out only once the day is marked (R2: a normal day changes nothing). */
export const laneLabel = (t, r) => 'Technician ' + t + (t == 'B' && r.disrupted && r.s.technician_b == TECH_B[1] ? ', cannot get to work' : '');

/**
 * The pill and line under a job on the board, from its state: kept, moved,
 * or needs_phone_call (unplaced, or placed but no text consent: the office phones).
 */
export function fateOf(j) {
  if (!j.affected) return { label: 'Kept', tone: '', text: '' };
  if (!j.newTech) return { label: 'Needs a phone call', tone: 'fail', text: '' };
  const to = ' to ' + j.newDay + ', technician ' + j.newTech;
  return j.state == 'moved' ? { label: 'Moved', tone: 'ok', text: to } : { label: 'Moved, office phones', tone: 'wait', text: to + '. No text consent recorded' };
}

/** R8: before 12:00 is morning, otherwise afternoon. */
export const windowOf = (start) => (start < '12:00' ? 'morning' : 'afternoon');

/** R15: '' when the day can be used, otherwise the error. */
export const checkDay = (day) => (DAYS.includes(day) ? '' : DAY_ERROR);

/** R15: unknown values for every other input fall back to the defaults. */
export function normalise(input) {
  const s = { ...DEFAULTS, ...input };
  const keep = (k, list) => { if (!list.includes(s[k])) s[k] = DEFAULTS[k]; };
  keep('day_status', STATUSES);
  keep('extent', EXTENTS);
  keep('technician_b', TECH_B);
  keep('reason', REASONS);
  keep('load', LOADS);
  return s;
}

/** R4: the next three weekdays after `day` that are not example public holidays, and what was skipped. */
export function nextWorkingDays(day) {
  const days = [];
  const skipped = [];
  let d = day;
  while (days.length < 3) {
    d = addDays(d, 1);
    const w = weekday(d);
    if (HOLIDAYS[d]) skipped.push({ date: d, why: HOLIDAYS[d] });
    else if (w > 0 && w < 6) days.push(d);
  }
  return { days, skipped };
}

/** R5: spare hours per working day before anything is placed. */
export const spareBefore = (load) => BOOKED[load].map((b) => ({ A: HOURS_PER_DAY - b.A, B: HOURS_PER_DAY - b.B, C: HOURS_PER_DAY - b.C }));

/** R3 and R6: the affected jobs, in placement order. */
export function affectedJobs(s) {
  const bOut = s.technician_b == TECH_B[1];
  return JOBS.filter((j) => (bOut && j.tech == 'B') || (j.type == 'outdoor' && (s.extent == EXTENTS[0] || j.start < '12:00')))
    .sort((a, b) => (a.start < b.start ? -1 : a.start > b.start ? 1 : a.tech < b.tech ? -1 : 1));
}

/** R7: the order technicians are tried on one day. */
export function tryOrder(own, spare) {
  return [own, ...TECHS.filter((t) => t != own).sort((a, b) => spare[b] - spare[a] || (a < b ? -1 : 1))];
}

/**
 * Work one disrupted day through. Returns { error } or:
 *   s          the normalised inputs
 *   disrupted  boolean (R2)
 *   oldDay     "Mon 25 Jan"
 *   days       [ISO x3] working days 1 to 3; dayLabels the same as "Wed 27 Jan"
 *   skipped    [{ date, why }] public holidays skipped on the way
 *   before     spare hours per day before placing; after: spare hours after placing
 *   jobs       every job with { state: 'kept' | 'moved' | 'needs_phone_call', affected, order, dayIndex, newTech, window, newDay }
 *   placed     affected jobs in placement order (same objects)
 *   messages   [{ job, name, template, text }]
 *   tasks      [{ job, task }]
 *   tray       affected jobs that could not be placed
 */
export function run(input) {
  const s = normalise(input);
  const error = checkDay(s.day);
  if (error) return { error };
  const { days, skipped } = nextWorkingDays(s.day);
  const before = spareBefore(s.load);
  const after = before.map((x) => ({ ...x }));
  const r = {
    s, disrupted: s.day_status == 'Disrupted', oldDay: dayLabel(s.day), days, dayLabels: days.map(dayLabel), skipped,
    before, after, placed: [], messages: [], tasks: [], tray: [],
    jobs: JOBS.map((j) => ({ ...j, state: 'kept', affected: false, order: -1, dayIndex: -1, newTech: null, newDay: null, window: windowOf(j.start) })),
  };
  if (!r.disrupted) return r; // R2: nothing moves.

  const reason = s.reason.toLowerCase();
  affectedJobs(s).forEach((a, order) => {
    const j = r.jobs.find((x) => x.id == a.id);
    j.affected = true;
    j.order = order;
    for (let n = 0; n < 3 && !j.newTech; n++) {
      const t = tryOrder(j.tech, after[n]).find((t) => after[n][t] >= j.hours);
      if (t) {
        after[n][t] -= j.hours;
        j.dayIndex = n;
        j.newTech = t;
        j.newDay = r.dayLabels[n];
      }
    }
    const v = { first_name: j.name, reason, service: j.service, suburb: j.suburb, old_day: r.oldDay, new_day: j.newDay, window: j.window };
    // R9, R10, R11: one message or task per job, never a promised day it could not place.
    if (j.consent) r.messages.push({ job: j.id, name: j.name, template: j.newTech ? 'moved' : 'no_room', text: fill(TEMPLATES[j.newTech ? 'moved' : 'no_room'], v) });
    if (!j.newTech) r.tasks.push({ job: j.id, task: fill(TASK_FIND, v) });
    else if (!j.consent) r.tasks.push({ job: j.id, task: fill(TASK_OFFER, v) });
    j.state = j.newTech && j.consent ? 'moved' : 'needs_phone_call';
    if (!j.newTech) r.tray.push(j);
    r.placed.push(j);
  });
  return r;
}
