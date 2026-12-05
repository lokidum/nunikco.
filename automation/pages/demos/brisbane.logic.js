// Brisbane worked example, simple pattern: pick the bad weather day, how long work stops
// and how busy the next days are; see where the jobs go, one customer's text, and what
// is left for the office. Pure functions only. Follows rules R3 to R11 of
// content/brisbane.workflow.json with technician B working and the reason "severe weather".
// Every number here (6 bookable hours, the jobs, the booked hours, three working days)
// is an example value the business sets, not a fact about any industry (R1).

import { addDays, formatDate, weekday } from './kit.js';

export const HOURS_PER_DAY = 6;
export const TECHS = ['A', 'B', 'C'];
export const REASON = 'severe weather';

// The three questions. Values are what the logic uses; labels are what the buttons say.
export const DAYS = [
  { value: '2027-01-25', label: '25 Jan' },
  { value: '2027-01-28', label: '28 Jan' },
  { value: '2027-08-10', label: '10 Aug' },
];
export const EXTENTS = ['Whole day', 'Morning only'];
export const LOADS = [
  { value: 'Usual', label: 'Usual' },
  { value: 'Heavy', label: 'Busy' },
];
export const DEFAULTS = { day: '2027-01-25', extent: 'Whole day', load: 'Usual' };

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

// Example public holidays (spec), with the words the page uses for them.
export const HOLIDAYS = {
  '2027-01-26': 'Australia Day',
  '2027-08-11': 'the Royal Queensland Show holiday in Brisbane',
};

// Messages, word for word from the spec.
export const TEMPLATES = {
  moved: 'Hi {first_name}, Example Roof and Gutter Co. here. Because of {reason}, we have moved your {service} at {suburb} from {old_day} to {new_day}, {window}. Reply 1 to keep it or 2 for a different day. Reply STOP to opt out.',
  no_room: 'Hi {first_name}, Example Roof and Gutter Co. here. Because of {reason}, we cannot do your {service} at {suburb} on {old_day}. We will phone you to find a new day. Reply STOP to opt out.',
};

export const fill = (text, values) => text.replace(/\{(\w+)\}/g, (m, k) => (k in values ? values[k] : m));

/** "Mon 25 Jan" */
export const dayLabel = (iso) => formatDate(iso, { short: true, year: false });

/** R8: before 12:00 is morning, otherwise afternoon. */
export const windowOf = (start) => (start < '12:00' ? 'morning' : 'afternoon');

/** R4: the next three weekdays after `day` that are not example public holidays, and the holidays skipped. */
export function nextWorkingDays(day) {
  const days = [];
  const holidays = [];
  let d = day;
  while (days.length < 3) {
    d = addDays(d, 1);
    const w = weekday(d);
    if (HOLIDAYS[d]) holidays.push(d);
    else if (w > 0 && w < 6) days.push(d);
  }
  return { days, holidays };
}

/** R3 and R6: the affected jobs, in placement order (technician B is working in this example). */
export function affectedJobs(extent) {
  return JOBS.filter((j) => j.type == 'outdoor' && (extent == EXTENTS[0] || j.start < '12:00'))
    .sort((a, b) => (a.start < b.start ? -1 : a.start > b.start ? 1 : a.tech < b.tech ? -1 : 1));
}

/** R7: the order technicians are tried on one day. */
export const tryOrder = (own, spare) => [own, ...TECHS.filter((t) => t != own).sort((a, b) => spare[b] - spare[a] || (a < b ? -1 : 1))];

/** R5 to R11: place every affected job; returns the jobs with newDay, newTech, window, message and task. */
export function place(day, extent, load) {
  const { days } = nextWorkingDays(day);
  const spare = BOOKED[load].map((b) => ({ A: HOURS_PER_DAY - b.A, B: HOURS_PER_DAY - b.B, C: HOURS_PER_DAY - b.C }));
  return affectedJobs(extent).map((j) => {
    const out = { ...j, newDay: null, newTech: null, window: windowOf(j.start) };
    for (let n = 0; n < 3 && !out.newTech; n++) {
      const t = tryOrder(j.tech, spare[n]).find((x) => spare[n][x] >= j.hours);
      if (t) {
        spare[n][t] -= j.hours;
        out.newTech = t;
        out.newDay = dayLabel(days[n]);
      }
    }
    const v = { first_name: j.name, reason: REASON, service: j.service, suburb: j.suburb, old_day: dayLabel(day), new_day: out.newDay, window: out.window };
    out.message = j.consent ? fill(TEMPLATES[out.newTech ? 'moved' : 'no_room'], v) : null;
    out.task = !out.newTech ? 'find' : !j.consent ? 'offer' : null;
    return out;
  });
}

const NUM = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven'];
const list = (xs) => (xs.length < 2 ? xs.join('') : xs.slice(0, -1).join(', ') + ' and ' + xs[xs.length - 1]);
const cap = (s) => s[0].toUpperCase() + s.slice(1);

/**
 * The whole result for one choice of inputs (the DEFAULTS shape), as plain sentences.
 * Each key except `say` fills the element with the same data-dm-out name in the demo.
 */
export function result(input) {
  const day = DAYS.some((x) => x.value == input.day) ? input.day : DEFAULTS.day;
  const extent = EXTENTS.includes(input.extent) ? input.extent : DEFAULTS.extent;
  const load = LOADS.some((x) => x.value == input.load) ? input.load : DEFAULTS.load;
  const jobs = place(day, extent, load);
  const { holidays } = nextWorkingDays(day);
  const n = jobs.length;
  const placed = jobs.filter((j) => j.newTech);
  const first = jobs.find((j) => j.message);

  const skip = holidays.length
    ? dayLabel(holidays[0]) + ', ' + HOLIDAYS[holidays[0]] + ', is skipped.'
    : 'The weekend is skipped.';
  const r = {
    day: dayLabel(day),
    moves: 'The ' + NUM[n] + (extent == EXTENTS[1] ? ' morning' : '') + ' outdoor jobs move to whoever has spare hours (an example 6 a day) within three working days. ' + skip,
    text: first.message,
  };
  if (placed.length == n) {
    r.outcome = 'All ' + NUM[n] + ' jobs have a new day';
    const others = jobs.filter((j) => j.message).length - 1;
    r.detail = cap(NUM[others]) + ' other customer' + (others == 1 ? ' gets' : 's get') + ' a text like it. ' + (extent == EXTENTS[1] ? 'Afternoon and indoor jobs' : 'Indoor jobs') + ' stay as booked.';
  } else {
    r.outcome = cap(NUM[placed.length]) + ' of ' + NUM[n] + ' jobs ' + (placed.length == 1 ? 'has' : 'have') + ' a new day';
    r.detail = 'The rest do not fit within three working days, so they are told you will phone instead.';
  }
  const offer = jobs.filter((j) => j.task == 'offer').map((j) => 'Phone ' + j.name + ', who gets no texts, about ' + j.newDay + ', ' + j.window + '.');
  const find = jobs.filter((j) => j.task == 'find').map((j) => j.name);
  r.office = [...offer, ...(find.length ? ['Phone ' + list(find) + ' to find a new day.'] : [])].join(' ') || 'Nothing.';
  r.say = r.outcome + '. Office: ' + r.office;
  return r;
}
