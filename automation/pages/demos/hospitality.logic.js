// Hospitality worked example, simple pattern: pick what the customer books, how they
// find you and whether their first pick is free; see the route they take, the
// confirmation they get, and what you set up once.
// Pure functions only. Follows content/hospitality.workflow.json: the cells (R1, R3),
// step counts and the shortest route in each row (R4, R5), the failure paths, and
// confirmations that carry only the facts of the booking (R9).
// Every path and step count is an example drawn for this page, not a measurement.

// What they book. The two appointment buttons are the spec's appointment row split by
// its appointment_type (R2): a timed service, or a treatment chosen by need.
export const KINDS = [
  { value: 'table', label: 'A table', row: 'diner' },
  { value: 'room', label: 'A room', row: 'overnight' },
  { value: 'hair', label: 'Hair or beauty', row: 'appointment' },
  { value: 'massage', label: 'A massage', row: 'appointment' },
];
// How they find you: the spec's columns map, social and repeat.
export const ARRIVALS = [
  { value: 'map', label: 'Google listing' },
  { value: 'social', label: 'Link in bio' },
  { value: 'repeat', label: 'Booked before' },
];
export const FIRSTS = [
  { value: 'free', label: 'Is free' },
  { value: 'taken', label: 'Is taken' },
];
export const DEFAULTS = { kind: 'table', arrival: 'map', first: 'free' };

// Step counts per cell, from the spec's cells (R4).
export const STEPS = {
  'diner|map': 5, 'diner|social': 6, 'diner|repeat': 4,
  'overnight|map': 6, 'overnight|social': 7, 'overnight|repeat': 6,
  'appointment|map': 5, 'appointment|social': 5, 'appointment|repeat': 3,
};

/** R5: steps beyond the lowest count in the same row. */
export function extraSteps(row, arrival) {
  const min = Math.min(...ARRIVALS.map((a) => STEPS[row + '|' + a.value]));
  return STEPS[row + '|' + arrival] - min;
}

// The made-up customer for each kind.
const NAMES = { table: 'Mia', room: 'Theo', hair: 'Ana', massage: 'Ana' };

// Confirmation messages, word for word from the spec's messages.
export const MESSAGES = {
  table: 'Example Hospitality Group: table for {party} on {date} at {time} is confirmed under {first_name}. Reply to this message to change it.',
  room: 'Subject: Booking confirmed, {check_in} to {check_out}. Hi {first_name}, your {room_type} is booked from {check_in} to {check_out} for {guests}. The booking number is {booking_ref}.',
  appointment: 'Example Hospitality Group: {service} on {date} at {time}, about {length}, is confirmed for {first_name}. Reply to this message to change it.',
};

export const fill = (text, values) => text.replace(/\{(\w+)\}/g, (m, k) => (k in values ? values[k] : m));

// Where they start, in words (from the spec's entry points).
const ENTRY = {
  table: { map: 'taps Reserve on your Google listing', social: 'opens your menu page from your Instagram bio', repeat: 'taps Book again in her last confirmation text' },
  room: { map: 'taps your booking link in Google hotel search', social: 'opens your rooms page from your Instagram bio', repeat: 'taps Book again in his last stay email' },
  hair: { map: 'taps Book on your Google listing', social: 'opens your services page from your Instagram bio', repeat: 'taps Rebook in her last appointment text' },
};
ENTRY.massage = ENTRY.hair;

const WHAT = { table: 'a table', room: 'a room', hair: 'an appointment', massage: 'an appointment' };

// What your team sees when the booking arrives (from the spec's staff_see).
const SEE = {
  map: 'a new booking with every detail, marked as arriving from Google.',
  social: 'a new booking marked as arriving from your social profile, so you know which profile earns bookings.',
  repeat: 'the booking on the customer\'s record, with the last visit and any notes shown.',
};

// What the owner sets up once (from the spec's owner_sets_up).
const SETUP = {
  'diner|map': 'Point the booking link on your Google profile at the table booking page, not the home page.',
  'diner|social': 'Point your bio link at one menu page with a Book a table button at the top and bottom.',
  'diner|repeat': 'Put a link in your confirmation that opens booking with details filled in. Ask your provider whether it can.',
  'overnight|map': 'Connect your booking site to Google hotel search through your reservation system, with matching rates.',
  'overnight|social': 'Point your bio link at a rooms page that compares room types before it asks for dates.',
  'overnight|repeat': 'Put a link in your stay email that opens booking with guest details filled in.',
  'appointment|map': 'Point the booking link on your Google profile straight at the appointment page.',
  'appointment|social': 'Point your bio link at your services page, and save a message reply that carries the booking link.',
  'appointment|repeat': 'Put a link in your appointment text that opens booking with the service and details filled in.',
};

// The booking itself: what they asked for, and what they get when that is taken (failure paths).
const BOOKINGS = {
  table: {
    free: { party: '2', date: 'Fri 17 Sep', time: '7:00 pm', outcome: 'Table for 2 booked at 7:00 pm',
      why: '7:00 pm is free, so she books it straight away.' },
    taken: { party: '2', date: 'Fri 17 Sep', time: '7:30 pm', outcome: 'Booked at 7:30 pm instead',
      why: '7:00 pm is full, so the page shows the nearest times either side and a waiting list.' },
  },
  room: {
    free: { check_in: 'Fri 17 Sep', check_out: 'Sun 19 Sep', outcome: 'Room booked for Fri 17 to Sun 19 Sep',
      why: 'The room he wants is free from Fri 17 Sep, so he books it straight away.' },
    taken: { check_in: 'Sat 18 Sep', check_out: 'Mon 20 Sep', outcome: 'Booked for Sat 18 to Mon 20 Sep instead',
      why: 'That room is sold out on Fri 17 Sep, so the page shows the nearest dates that have it.' },
  },
  hair: {
    free: { service: 'Example cut and colour', length: '90 minutes', date: 'Fri 17 Sep', time: '10:00 am', outcome: 'Cut and colour booked for 90 minutes',
      why: 'Fri 17 Sep has a 90 minute gap at 10:00 am, so she books it straight away.' },
    taken: { service: 'Example cut and colour', length: '90 minutes', date: 'Sat 18 Sep', time: '10:00 am', outcome: 'Booked for Sat 18 Sep instead',
      why: 'Fri 17 Sep has no 90 minute gap, so the page shows the next day that has one, not a shorter slot.' },
  },
  massage: {
    free: { service: 'Example back and shoulder massage', length: '60 minutes', date: 'Fri 17 Sep', time: '10:00 am', outcome: 'Massage booked for 60 minutes',
      why: 'Fri 17 Sep has a 60 minute gap at 10:00 am, so she books it straight away.' },
    taken: { service: 'Example back and shoulder massage', length: '60 minutes', date: 'Sat 18 Sep', time: '10:00 am', outcome: 'Booked for Sat 18 Sep instead',
      why: 'Fri 17 Sep has no 60 minute gap, so the page shows the next day that has one, not a shorter slot.' },
  },
};

const pick = (list, v) => (list.some((x) => x.value == v) ? v : null);

/**
 * The whole result for one choice of inputs (the DEFAULTS shape), as plain sentences.
 * Each key except `say` fills the element with the same data-dm-out name in the demo.
 */
export function result(input) {
  const kind = pick(KINDS, input.kind) || DEFAULTS.kind;
  const arrival = pick(ARRIVALS, input.arrival) || DEFAULTS.arrival;
  const first = pick(FIRSTS, input.first) || DEFAULTS.first;
  const row = KINDS.find((k) => k.value == kind).row;
  const cell = row + '|' + arrival;
  const name = NAMES[kind];
  const b = BOOKINGS[kind][first];
  const n = STEPS[cell];
  const extra = extraSteps(row, arrival);
  const cmp = extra == 0
    ? 'the shortest route for ' + WHAT[kind]
    : extra + ' more than the shortest route for ' + WHAT[kind];

  const r = {};
  r.path = name + ' ' + ENTRY[kind][arrival] + '. That is ' + n + ' steps in this example, ' + cmp + '.';
  r.pick = b.why;
  r.gets = name + (kind == 'room' ? ' gets this email:' : ' gets this text:');
  const values = { ...b, first_name: name, room_type: 'Example Garden Room', guests: '2 adults', booking_ref: 'EXAMPLE-0042' };
  r.text = fill(MESSAGES[row == 'appointment' ? 'appointment' : kind], values);
  r.outcome = b.outcome;
  r.detail = 'Your team sees ' + SEE[arrival];
  r.office = SETUP[cell];
  r.say = r.outcome + ', ' + n + ' steps. Set up once: ' + r.office;
  return r;
}
