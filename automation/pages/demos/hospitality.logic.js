// Hospitality worked example: the booking-path matrix.
// Pure functions only. Implements rules R1 to R10 of content/hospitality.workflow.json.
// Every path and step count here is an example drawn for this page, not a measurement.

// Rows and columns (R1): visible labels word for word from the spec, with the cell key ids.
export const ROWS = [
  { id: 'diner', label: 'Diner' },
  { id: 'overnight', label: 'Overnight guest' },
  { id: 'appointment', label: 'Appointment client' },
];
export const COLS = [
  { id: 'map', label: 'Map listing', how: 'from a map listing' },
  { id: 'social', label: 'Social profile', how: 'from a social profile' },
  { id: 'repeat', label: 'Repeat customer', how: 'booking again' },
];
export const TIMED = 'Timed service, length varies (hair, colour, beauty)';
export const BY_NEED = 'Treatment chosen by need (massage, bodywork)';
export const APPT_TYPES = [TIMED, BY_NEED];

export const LABELS = {
  customer: 'Who is booking',
  arrival: 'How they arrive',
  appointment_type: 'What the appointment client is booking',
};
export const DEFAULTS = { customer: 'Diner', arrival: 'Map listing', appointment_type: TIMED };

export const NOTHING = 'Pick who is booking and how they arrive.';
export const FIXED_LINE = 'If the customer needs a quote before any booking, a travel brief is the path: read the travel agencies page.';
export const TRAVEL = { label: 'Multi-stop trip brief', name: 'Travel agencies', href: '/industries/hospitality/travel-agencies/' };

// R2: the page to read, by row (and by appointment type for the appointment row).
export const PAGES = {
  diner: { label: 'Menu-to-table walkthrough', name: 'Restaurants', href: '/industries/hospitality/restaurants/' },
  overnight: { label: 'Room comparison and direct-booking handoff', name: 'Hotels', href: '/industries/hospitality/hotels/' },
  timed: { label: 'Duration-aware booking calendar', name: 'Salons', href: '/industries/hospitality/salons/' },
  need: { label: 'Treatment matcher', name: 'Massage therapy', href: '/industries/hospitality/massage-parlours/' },
};

// R3: the cells, word for word from the spec's "cells".
export const CELLS = {
  'diner|map': {
    entry: 'The Book or Reserve button on the Google listing',
    steps: ['Tap the Reserve button on the listing', 'Choose party size and date', 'Choose a time from the times left', 'Enter name and mobile number', 'Tap Confirm'],
    staff_see: 'A new booking with party size, time and a mobile number, marked as arriving from the listing.',
    failure_path: 'No table at that time: show the nearest times either side and offer to join a waiting list. The listing link opens the home page instead of the booking page: fix the link, not the customer.',
    owner_sets_up: 'The booking link on the Business Profile points straight at the table booking page, not the home page.',
  },
  'diner|social': {
    entry: 'The link in the profile bio',
    steps: ['Tap the bio link, which opens the menu page', 'Tap Book a table', 'Choose party size and date', 'Choose a time from the times left', 'Enter name and mobile number', 'Tap Confirm'],
    staff_see: 'A new booking marked as arriving from the social profile, so you can see which profile earns tables.',
    failure_path: 'A bio link that opens a list of other links adds a step and loses people: point it at one page. No table at that time: nearest times and a waiting list.',
    owner_sets_up: 'One bio link to a menu page that carries a Book a table button at the top and bottom.',
  },
  'diner|repeat': {
    entry: 'The Book again link in the last confirmation message',
    steps: ['Tap Book again in the last confirmation message', 'Choose party size and date', 'Choose a time from the times left', 'Tap Confirm, with name and mobile already filled in'],
    staff_see: 'A booking linked to the existing customer record, with the previous visit and any notes shown.',
    failure_path: 'The saved details are out of date: the customer edits them in the same step. The booking system does not keep details: the step count goes back to five.',
    owner_sets_up: 'The confirmation message carries a link that opens the booking page with details filled in. Ask your provider whether it can.',
  },
  'overnight|map': {
    entry: 'The booking link shown with rates in Google hotel search',
    steps: ['Tap your booking link in the Google result, with dates and guests carried over', 'Choose a room type', 'Choose a rate', 'Enter guest details', 'Pay or guarantee the stay', 'See the confirmation'],
    staff_see: 'A reservation with dates, room type, rate and guest details, marked as arriving from Google.',
    failure_path: 'The dates do not carry over: the customer must enter them, one more step. The room is sold out for the dates: show the nearest dates that have that room, and the next room type up.',
    owner_sets_up: 'Your booking site is connected to Google hotel search through your reservation system provider, with rates that match the booking page.',
  },
  'overnight|social': {
    entry: 'The link in the profile bio',
    steps: ['Tap the bio link, which opens the rooms page', 'Choose dates and guests', 'Choose a room type from the comparison', 'Choose a rate', 'Enter guest details', 'Pay or guarantee the stay', 'See the confirmation'],
    staff_see: 'A reservation marked as arriving from the social profile.',
    failure_path: 'The visitor wants photos and room details before dates: keep them on the rooms page, above the date picker. Sold out: nearest dates and the next room type.',
    owner_sets_up: 'One bio link to a rooms page that compares room types before it asks for dates.',
  },
  'overnight|repeat': {
    entry: 'The Book again link in the last stay email',
    steps: ['Tap Book again in the last stay email', 'Choose dates and guests', 'Choose a room type, with the last room type shown first', 'Confirm saved guest details', 'Pay or guarantee the stay', 'See the confirmation'],
    staff_see: "A reservation linked to the guest's earlier stay, with notes such as room preference.",
    failure_path: 'Saved details are out of date: edit in place. The guest wants a rate you do not offer online: show a Contact us option that goes to a person, not a dead end.',
    owner_sets_up: 'The stay email carries a link that opens the booking page with guest details filled in.',
  },
  'appointment|map': {
    entry: 'The Book button on the Google listing',
    steps: ['Tap Book on the listing', 'Choose the service', 'Choose a time that fits the service', 'Enter name and mobile number', 'Tap Confirm'],
    staff_see: 'A new appointment with service, length, time and a mobile number, marked as arriving from the listing.',
    failure_path: 'No gap long enough for the service: show the next day with a long enough gap, not a shorter slot. The listing link opens the home page: fix the link.',
    owner_sets_up: 'The booking link on the Business Profile points straight at the appointment page.',
  },
  'appointment|social': {
    entry: 'The link in the profile bio',
    steps: ['Tap the bio link, which opens the services page', 'Choose the service', 'Choose a time that fits the service', 'Enter name and mobile number', 'Tap Confirm'],
    staff_see: 'A new appointment marked as arriving from the social profile. A first message in the inbox gets a reply that carries the same link.',
    failure_path: 'The client asks a question by direct message first: the reply carries the booking link and a time, not a price list. No gap long enough: the next day that has one.',
    owner_sets_up: 'One bio link to the services page, and a saved reply for direct messages that carries the booking link.',
  },
  'appointment|repeat': {
    entry: 'The Rebook link in the last appointment message',
    steps: ['Tap Rebook in the last appointment message, with the same service already chosen', 'Choose a time that fits the service', 'Tap Confirm, with name and mobile already filled in'],
    staff_see: 'A booking linked to the client record, with the last service and any notes shown.',
    failure_path: 'The client wants a different service or length: they change it in the same step and the times shown update. No gap long enough: the next day that has one.',
    owner_sets_up: 'The appointment message carries a link that opens the booking page with the service and details filled in.',
  },
};

// Messages, word for word from the spec's "messages" (R9: booking facts only).
export const MESSAGES = {
  diner: {
    meta: 'SMS, straight after a table booking is confirmed',
    text: 'Example Hospitality Group: table for {party} on {date} at {time} is confirmed under {first_name}. Reply to this message to change it.',
  },
  overnight: {
    meta: 'Email, straight after a room booking is confirmed',
    text: 'Subject: Booking confirmed, {check_in} to {check_out}. Hi {first_name}, your {room_type} is booked from {check_in} to {check_out} for {guests}. The booking number is {booking_ref}.',
  },
  appointment: {
    meta: 'SMS, straight after an appointment is confirmed',
    text: 'Example Hospitality Group: {service} on {date} at {time}, about {length}, is confirmed for {first_name}. Reply to this message to change it.',
  },
};

// Made-up values for the placeholders. Not facts about any real booking.
export const EXAMPLE_VALUES = {
  diner: { party: '2', date: 'Fri 17 Sep', time: '7:00 pm', first_name: 'Mia' },
  overnight: { check_in: 'Fri 17 Sep', check_out: 'Sun 19 Sep', first_name: 'Theo', room_type: 'Example Garden Room', guests: '2 adults', booking_ref: 'EXAMPLE-0042' },
  timed: { service: 'Example colour and cut', date: 'Fri 17 Sep', time: '10:00 am', length: '90 minutes', first_name: 'Ana' },
  need: { service: 'Example back and shoulder massage', date: 'Fri 17 Sep', time: '10:00 am', length: '60 minutes', first_name: 'Ana' },
};

export const fill = (text, values) => text.replace(/\{(\w+)\}/g, (m, k) => (k in values ? values[k] : m));

const find = (list, v) => list.find((x) => x.label === v || x.id === v) || null;
export const rowOf = (v) => find(ROWS, v);
export const colOf = (v) => find(COLS, v);

// R1: the cell key, or null when either axis is missing or not one of the options.
export function cellKey(customer, arrival) {
  const r = rowOf(customer);
  const c = colOf(arrival);
  return r && c ? r.id + '|' + c.id : null;
}

// R2: appointment_type only counts for the appointment row; anything else is the timed service.
export const apptKind = (t) => (t === BY_NEED ? 'need' : 'timed');
export function pageFor(rowId, appointmentType) {
  if (rowId === 'appointment') return PAGES[apptKind(appointmentType)];
  return PAGES[rowId] || null;
}

// R4: a step is one thing the customer does.
export const stepCount = (key) => (CELLS[key] ? CELLS[key].steps.length : 0);

// R5: lowest step count in the row.
export function rowMin(rowId) {
  return Math.min(...COLS.map((c) => stepCount(rowId + '|' + c.id)));
}

export function comparisonText(extra) {
  if (extra <= 0) return 'This is the shortest route in this row.';
  return extra + ' more ' + (extra === 1 ? 'step' : 'steps') + ' than the shortest route in this row.';
}

// The confirmation the customer gets at the end of the path (spec messages, filled with example values).
export function confirmation(rowId, appointmentType) {
  const m = MESSAGES[rowId];
  if (!m) return null;
  const v = EXAMPLE_VALUES[rowId === 'appointment' ? apptKind(appointmentType) : rowId];
  return { meta: m.meta, text: fill(m.text, v) };
}

// Words a screen reader hears after a cell's count, standing in for the hollow dots (which are visual only).
// Starts with a separator so it never runs into the count; empty for the shortest cell in the row.
export function extraName(extra) {
  if (!(extra > 0)) return '';
  return ', ' + extra + ' more than the shortest';
}

// One run of the matrix. Returns plain data, never markup.
export function run(input) {
  const s = input || {};
  const key = cellKey(s.customer, s.arrival);
  if (!key) return { cell: null, message: NOTHING, page: null, fixed_line: FIXED_LINE };
  const [rowId, colId] = key.split('|');
  const c = CELLS[key];
  const step_count = c.steps.length;
  const extra = step_count - rowMin(rowId);
  const usesType = rowId === 'appointment';
  return {
    cell: key,
    row: rowOf(rowId),
    col: colOf(colId),
    appointment_type: usesType ? APPT_TYPES[apptKind(s.appointment_type) === 'need' ? 1 : 0] : null,
    entry: c.entry,
    steps: c.steps.slice(),
    step_count,
    extra,
    comparison: comparisonText(extra),
    staff_see: c.staff_see,
    failure_path: c.failure_path,
    owner_sets_up: c.owner_sets_up,
    page: pageFor(rowId, s.appointment_type),
    confirmation: confirmation(rowId, s.appointment_type),
    first_name: EXAMPLE_VALUES[usesType ? apptKind(s.appointment_type) : rowId].first_name,
    fixed_line: FIXED_LINE,
  };
}

// The whole matrix for drawing: per cell, its count, how many more than the row minimum, and shortest or not.
export function grid() {
  return ROWS.map((r) => {
    const min = rowMin(r.id);
    return COLS.map((c) => {
      const key = r.id + '|' + c.id;
      const n = stepCount(key);
      return { key, row: r, col: c, count: n, extra: n - min, shortest: n === min };
    });
  });
}

// Moving through the matrix by keyboard: wraps at the edges.
export function move(key, dir) {
  const [r, c] = key.split('|');
  let ri = ROWS.findIndex((x) => x.id === r);
  let ci = COLS.findIndex((x) => x.id === c);
  if (ri < 0 || ci < 0) return ROWS[0].id + '|' + COLS[0].id;
  const n = ROWS.length;
  const m = COLS.length;
  if (dir === 'up') ri = (ri + n - 1) % n;
  else if (dir === 'down') ri = (ri + 1) % n;
  else if (dir === 'left') ci = (ci + m - 1) % m;
  else if (dir === 'right') ci = (ci + 1) % m;
  else if (dir === 'home') ci = 0;
  else if (dir === 'end') ci = m - 1;
  return ROWS[ri].id + '|' + COLS[ci].id;
}

export const describeCell = (key) => {
  const [r, c] = key.split('|');
  return rowOf(r).label + ' ' + colOf(c).how;
};
