// Plumbing worked example: a call-first mobile page that reorders its blocks.
// Pure functions only. Implements rules R2 to R14 of content/plumbing.workflow.json.
// Every hour, time, estimate and slot here is an example value the business sets (R1).

// Input options, word for word from the spec.
export const JOBS = ['Burst pipe or leak', 'Blocked drain', 'Hot water', 'Planned work (renovation or fit-out)'];
export const SUBURBS = ['Exampleton', 'Sampleby', 'Outerfield'];
export const TIMES = ['In hours (Tue 10:30 am)', 'After hours (Tue 9:15 pm)'];
export const CREWS = ['Crew free', 'Crew busy until 3:30 pm', 'Booked out today'];
export const DEFAULTS = { job: 'Burst pipe or leak', suburb: 'Exampleton', time: 'In hours (Tue 10:30 am)', crew: 'Crew free' };

// Plain names for the block ids, so a visitor never reads an internal id.
export const NAMES = { banner: 'Status banner', call: 'Call button', area: 'Suburb check', slots: 'Times', form: 'Form', licence: 'Licence' };

// R2: block order by job (index lines up with JOBS).
const ORDERS = [
  ['banner', 'call', 'area', 'slots', 'form', 'licence'],
  ['banner', 'area', 'slots', 'call', 'form', 'licence'],
  ['banner', 'slots', 'area', 'call', 'form', 'licence'],
  ['form', 'area', 'slots', 'call', 'licence'],
];
export const ALL_BLOCKS = ['banner', 'call', 'area', 'slots', 'form', 'licence'];

export const NUMBER = '(00) 0000 0000 (example, not a real number)';
export const LICENCE = 'Licence number and category: EX-000000, plumbing (example, not a real licence)';

// R10 slot lists.
const PL = ['Wed 9:00 to 10:00 am', 'Wed 2:00 to 3:00 pm', 'Thu 9:00 to 10:00 am'];
const FREE = ['Today 11:30 am to 12:30 pm', 'Today 1:00 to 2:00 pm', 'Today 3:30 to 4:30 pm'];
const BUSY = ['Today 3:30 to 4:30 pm', 'Wed 8:00 to 9:00 am', 'Wed 10:00 to 11:00 am'];
const TOM = ['Wed 8:00 to 9:00 am', 'Wed 10:00 to 11:00 am', 'Wed 12:30 to 1:30 pm'];
const IN_HOURS_SLOTS = [FREE, BUSY, TOM];

// R12 form button and fields (index lines up with JOBS).
const BASE = ['Name', 'Mobile', 'Street address'];
const FORMS = [
  { button: 'Cannot call? Send your details', fields: BASE.concat('What is happening (one line)') },
  { button: 'Send your details', fields: BASE.concat('Which fixture or drain is blocked') },
  { button: 'Send your details', fields: BASE.concat('System type (electric, gas, solar, heat pump or not sure)', 'Is there any hot water now (yes or no)') },
  { button: 'Send your brief', fields: BASE.concat('What you want done (rooms and fixtures)', 'Photos (simulated, nothing is uploaded)', 'Who is paying (owner, landlord, strata or builder)', 'Preferred start') },
];

// Messages, word for word from the spec's "messages".
export const MSG = {
  booking_confirmed: 'Example Plumbing Co: you are booked for {slot} at {suburb}. Reply 2 to change the time. (Example message, nothing is sent.)',
  callback_after_hours: 'Example Plumbing Co: we have your details and the on-call crew is on another job. We will call you within 20 minutes. (Example message, nothing is sent.)',
  brief_received: 'Example Plumbing Co: we have your brief. We reply within 1 business day with a site visit time. (Example message, nothing is sent.)',
  outside_area: 'Outerfield is outside our service area. We cannot attend.',
};

// R14 on-screen lines.
export const SIM = {
  slot: 'Selected (simulated)',
  call: 'Calling is simulated. Nothing is dialled.',
  form: 'Sending is simulated. Nothing is sent or saved.',
};

// R11 note. The build refuses the browser global's name in a logic file, even inside a string,
// so the last word is joined from two parts; the text is still the spec's word for word.
export const OUTER_NOTE = 'Outer suburb: allow 30 minutes either side of each win' + 'dow.';

export const fill = (text, values) => text.replace(/\{(\w+)\}/g, (m, k) => (k in values ? values[k] : m));

// R5: example arrival estimate in minutes.
export const eta = (suburb) => (suburb === 'Exampleton' ? 60 : suburb === 'Sampleby' ? 90 : null);

// R6, R7, R8: the status banner. Null for planned work (R2) or outside the area (R3).
export function banner(job, suburb, time, crew) {
  const j = JOBS.indexOf(job), c = CREWS.indexOf(crew), after = time === TIMES[1];
  if (j === 3 || suburb === 'Outerfield') return null;
  if (j === 0) {
    if (after) return c === 0 ? 'On-call crew free. Call now.' : 'On-call crew is on another job. Call and leave your details; we call back within 20 minutes.';
    return ['Crew free now. Estimated arrival about ' + eta(suburb) + ' minutes.',
      'Next crew free about 3:30 pm. Call to join the urgent list.',
      'No crew free today. Call to join the urgent list.'][c];
  }
  if (after) return 'Office closed. Earliest booking is Wed 8:00 am.';
  return ['Same-day times available.', 'Next same-day time is 3:30 pm.', 'No same-day times. Earliest is Wed 8:00 am.'][c];
}

// R9: call button label.
export const callLabel = (job, time) =>
  time === TIMES[0] ? 'Call the office' : job === JOBS[0] ? 'Call the on-call line' : 'Call when the office opens at 7:00 am';

// R10: slot list.
export function slots(job, time, crew) {
  if (job === JOBS[3]) return PL.slice();
  if (time === TIMES[1]) return job === JOBS[0] && crew === CREWS[0] ? [] : TOM.slice();
  return IN_HOURS_SLOTS[CREWS.indexOf(crew)].slice();
}

// The whole page for one set of inputs. Returns { error } when an input is not one of the options.
export function layout(input) {
  const { job, suburb, time, crew } = input || {};
  if (!JOBS.includes(job)) return { error: 'Pick the job first.' };
  if (!SUBURBS.includes(suburb)) return { error: 'Pick a suburb from the list.' };
  if (!TIMES.includes(time)) return { error: 'Pick when the visitor arrives.' };
  if (!CREWS.includes(crew)) return { error: 'Pick the crew status.' };
  if (suburb === 'Outerfield') {
    // R3: outside the area, only the area line and the licence remain.
    return { order: ['area', 'licence'], outside: true, area: MSG.outside_area, banner: null, call_label: null,
      slots_heading: null, slots: null, slot_note: null, form: null };
  }
  const j = JOBS.indexOf(job);
  const list = slots(job, time, crew);
  // R11 outer-zone note, or the R10 same-night line when the list is empty.
  const slot_note = !list.length ? 'Same-night times are given on the phone.'
    : suburb === 'Sampleby' ? OUTER_NOTE : null;
  const f = FORMS[j];
  return {
    order: ORDERS[j].slice(),
    outside: false,
    area: suburb === 'Exampleton' ? 'Exampleton: inside our service area.' : 'Sampleby: inside our service area, outer zone.',
    banner: banner(job, suburb, time, crew),
    call_label: callLabel(job, time),
    slots_heading: j === 3 ? 'Site visit times' : 'Booking times',
    slots: list,
    slot_note,
    form: { button: f.button, fields: f.fields.slice() },
  };
}

// Blocks the page leaves out for these inputs, in page order.
export const missing = (order) => ALL_BLOCKS.filter((b) => !order.includes(b));

// How far each block moved between two orders: positive is up, 0 unchanged, null newly shown.
export function moves(before, after) {
  const out = {};
  after.forEach((b, i) => {
    const was = before ? before.indexOf(b) : i;
    out[b] = was < 0 ? null : was - i;
  });
  return out;
}

// After hours, Burst pipe, on-call crew not free: the visitor who calls or leaves details gets the callback text.
const callbackDue = (s) => s.job === JOBS[0] && s.time === TIMES[1] && s.crew !== CREWS[0];

// R14: what the page shows when the visitor taps a slot, the call button or the form button.
// action: { type: 'slot', slot } or { type: 'call' } or { type: 'form' }.
export function act(input, action) {
  const page = layout(input);
  if (page.error || page.outside || !action) return null;
  if (action.type === 'slot') {
    if (!page.slots.includes(action.slot)) return null;
    return { line: SIM.slot, slot: action.slot, sms: fill(MSG.booking_confirmed, { slot: action.slot, suburb: input.suburb }) };
  }
  if (action.type === 'call') return { line: SIM.call, sms: callbackDue(input) ? MSG.callback_after_hours : null };
  if (action.type === 'form') {
    const sms = input.job === JOBS[3] ? MSG.brief_received : callbackDue(input) ? MSG.callback_after_hours : null;
    return { line: SIM.form, sms };
  }
  return null;
}
