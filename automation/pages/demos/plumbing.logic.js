// Plumbing worked example, simple pattern: pick the job, the time of day and the crew status;
// see what the visitor's phone page puts first and what lands with the business.
// Pure functions only. Follows rules R2 and R5 to R10 of content/plumbing.workflow.json,
// for the in-area suburb Exampleton. Every hour, time and estimate here is an example value
// the business sets (R1), not an industry fact.

// The three questions. Values are the spec's options word for word; labels are what the buttons say.
export const JOBS = [
  { value: 'Burst pipe or leak', label: 'Burst pipe' },
  { value: 'Blocked drain', label: 'Blocked drain' },
  { value: 'Hot water', label: 'Hot water' },
  { value: 'Planned work (renovation or fit-out)', label: 'Renovation' },
];
export const TIMES = [
  { value: 'In hours (Tue 10:30 am)', label: 'Office hours' },
  { value: 'After hours (Tue 9:15 pm)', label: 'After hours' },
];
export const CREWS = [
  { value: 'Crew free', label: 'Free' },
  { value: 'Crew busy until 3:30 pm', label: 'Busy till 3:30 pm' },
  { value: 'Booked out today', label: 'Booked out' },
];
export const DEFAULTS = { job: 'Burst pipe or leak', time: 'In hours (Tue 10:30 am)', crew: 'Crew free' };
export const SUBURB = 'Exampleton';
export const ETA = 60; // minutes, example value for Exampleton (R5)

// Short tags the office sees on the enquiry (spec step 1), by job.
export const TAGS = ['Burst pipe', 'Blocked drain', 'Hot water', 'Planned work'];

// R2: block order by job (index lines up with JOBS).
export const ORDERS = [
  ['banner', 'call', 'area', 'slots', 'form', 'licence'],
  ['banner', 'area', 'slots', 'call', 'form', 'licence'],
  ['banner', 'slots', 'area', 'call', 'form', 'licence'],
  ['form', 'area', 'slots', 'call', 'licence'],
];

// Plain names for the blocks, so a visitor never reads an internal id.
const NAMES = {
  call: 'the call button', area: 'the suburb check', slots: 'booking times',
  form: 'a short form', licence: 'your licence number',
};
const PLANNED_NAMES = { ...NAMES, slots: 'site visit times', form: 'a brief form' };

// R10 slot lists.
export const PL = ['Wed 9:00 to 10:00 am', 'Wed 2:00 to 3:00 pm', 'Thu 9:00 to 10:00 am'];
export const FREE = ['Today 11:30 am to 12:30 pm', 'Today 1:00 to 2:00 pm', 'Today 3:30 to 4:30 pm'];
export const BUSY = ['Today 3:30 to 4:30 pm', 'Wed 8:00 to 9:00 am', 'Wed 10:00 to 11:00 am'];
export const TOM = ['Wed 8:00 to 9:00 am', 'Wed 10:00 to 11:00 am', 'Wed 12:30 to 1:30 pm'];

const pick = (list, v) => Math.max(0, list.findIndex((x) => x.value == v));

/** R6, R7, R8: the status line at the top of the page. Null for planned work (R2). */
export function banner(j, after, c) {
  if (j == 3) return null;
  if (j == 0) {
    if (after) return c == 0 ? 'On-call crew free. Call now.' : 'On-call crew is on another job. Call and leave your details; we call back within 20 minutes.';
    return ['Crew free now. Estimated arrival about ' + ETA + ' minutes.',
      'Next crew free about 3:30 pm. Call to join the urgent list.',
      'No crew free today. Call to join the urgent list.'][c];
  }
  if (after) return 'Office closed. Earliest booking is Wed 8:00 am.';
  return ['Same-day times available.', 'Next same-day time is 3:30 pm.', 'No same-day times. Earliest is Wed 8:00 am.'][c];
}

/** R10: the times offered. */
export function slots(j, after, c) {
  if (j == 3) return PL.slice();
  if (after) return j == 0 && c == 0 ? [] : TOM.slice();
  return [FREE, BUSY, TOM][c].slice();
}

/** "a, b, c and d" */
const list = (xs) => (xs.length < 2 ? xs.join('') : xs.slice(0, -1).join(', ') + ' and ' + xs[xs.length - 1]);

/**
 * The whole result for one choice of inputs (the DEFAULTS shape), as plain sentences.
 * Each key except `say` fills the element with the same data-dm-out name in the demo.
 */
export function result(input) {
  const j = pick(JOBS, input.job);
  const after = pick(TIMES, input.time) == 1;
  const c = pick(CREWS, input.crew);
  const b = banner(j, after, c);
  const times = slots(j, after, c);
  const names = j == 3 ? PLANNED_NAMES : NAMES;
  const blocks = ORDERS[j].filter((x) => x != 'banner' && (x != 'slots' || times.length));
  const r = {
    banner: b ? 'At the top it says: "' + b + '"' : 'No crew status at the top. Planned work is not urgent.',
    first: names[blocks[0]],
    then: ', then ' + list(blocks.slice(1).map((x) => names[x])) + '.' + (times.length ? '' : ' Same-night times are given on the phone.'),
  };
  const tag = TAGS[j];
  if (j == 3) {
    r.outcome = 'A brief in your inbox';
    r.detail = 'It comes with photos and who is paying. They get a text saying you reply within 1 business day.';
    r.office = 'Reply with a site visit time.';
  } else if (j == 0 && after && c > 0) {
    r.outcome = 'A callback request';
    r.detail = 'They leave their details and get a text saying you will call within 20 minutes.';
    r.office = 'Call them back within 20 minutes.';
  } else if (j == 0) {
    r.outcome = after ? 'Your on-call phone rings' : 'Your phone rings';
    r.detail = [
      'The enquiry is tagged ' + tag + ', so you know the job before you answer.',
      'Your next crew is free about 3:30 pm, so they call to join your urgent list.',
      'No crew is free today, so they call to join your urgent list.',
    ][c];
    r.office = c == 0 ? 'Answer and send the crew.' : 'Answer and add them to the urgent list.';
  } else {
    r.outcome = 'Booked for ' + times[0];
    r.detail = 'They tap the first time and get a text confirming it. Your diary shows it as ' + tag + '.' + (after ? ' Nobody waits for you to open.' : '');
    r.office = 'Nothing.';
  }
  r.say = JOBS[j].label + ': ' + r.first + ' first. ' + r.outcome + '. You: ' + r.office;
  return r;
}
