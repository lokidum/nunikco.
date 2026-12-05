// Hotels worked example, simple pattern: pick an arrival date, whether a step-free room
// is needed and the room the guest picks; see what the guest sees, the one on-screen
// message, and what the front desk has to do. Pure functions only.
// Follows rules R2, R4, R5, R6, R7, R8 and R10 of content/hotels.workflow.json.
// Rooms, prices, the $15 fee, sold-out nights and the reply target are example values.

import { addDays, formatDate, weekday } from './kit.js';

export const NAME = 'Jordan';
export const NIGHTS = 2;
export const GUESTS = 2;
export const FEE = 15; // compulsory fee per stay, example value (R5)
export const SEARCH_DAYS = 14; // next-available search, example value (R8)

// The rooms, as in the spec (R1, R9). `short` is how the comparison sums each one up.
export const ROOMS = [
  { name: 'Queen Room', beds: '1 queen bed', sleeps: 2, stepFree: false, rate: 189,
    short: 'not step-free, free cancellation',
    sold: ['2027-03-12', '2027-03-13'] },
  { name: 'Twin Room', beds: '2 single beds', sleeps: 2, stepFree: false, rate: 169,
    short: 'not step-free, non-refundable',
    sold: ['2027-03-13', '2027-03-14'] },
  { name: 'Accessible King Room', beds: '1 king bed plus a sofa bed', sleeps: 3, stepFree: true, rate: 219,
    short: 'step-free shower, free cancellation',
    sold: ['2027-03-11', '2027-03-12', '2027-03-13', '2027-03-14', '2027-03-15'] },
];

// The three questions. Values are what the logic uses; labels are what the buttons say.
export const ARRIVALS = [
  { value: '2027-03-05', label: 'Fri 5 Mar' },
  { value: '2027-03-11', label: 'Thu 11 Mar' },
  { value: '2027-03-13', label: 'Sat 13 Mar' },
];
export const STEP_FREE = ['Not needed', 'Needed'];
export const PICKS = [
  { value: 'Queen Room', label: 'Queen Room' },
  { value: 'Twin Room', label: 'Twin Room' },
  { value: 'Accessible King Room', label: 'Accessible King' },
];
export const DEFAULTS = { arrive: '2027-03-05', access: 'Not needed', room: 'Queen Room' };

// Messages handoff_notice and enquiry_confirmation, word for word from the spec.
export const HANDOFF = 'You are going to the booking engine to finish. We have passed on: {room}, {checkin} to {checkout}, {guests} guests. Total {total}, including the $15 fee. Nothing has been booked yet.';
export const ENQUIRY = 'Thanks {first_name}. We are full for {checkin} to {checkout} for {guests} guests{step_free_note}. {next_line} A person at Example Hotel will reply by 5 pm on the next business day.';

export const fill = (text, values) => text.replace(/\{(\w+)\}/g, (m, k) => (k in values ? values[k] : m));

/** "Fri 5 Mar 2027" */
export const day = (iso) => formatDate(iso, { short: true });

/** R2: the nights slept. The checkout date is not one of them. */
export const nightsOf = (checkIn, n = NIGHTS) => Array.from({ length: n }, (_, i) => addDays(checkIn, i));

/** R4: first match wins. */
export function status(room, checkIn, stepFree, n = NIGHTS, guests = GUESTS) {
  if (guests > room.sleeps) return 'too_small';
  if (stepFree && !room.stepFree) return 'not_step_free';
  if (nightsOf(checkIn, n).some((d) => room.sold.includes(d))) return 'sold_out';
  return 'available';
}

/** R5: one total, fee included. */
export const total = (room, n = NIGHTS) => '$' + (n * room.rate + FEE);

/** R8: the first later arrival with a room that fits, Queen then Twin then King. */
export function nextAvailable(checkIn, stepFree, n = NIGHTS, guests = GUESTS) {
  for (let i = 1; i <= SEARCH_DAYS; i++) {
    const d = addDays(checkIn, i);
    if (n == 1 && weekday(d) == 6) continue; // R3: Saturday needs 2 nights
    const room = ROOMS.find((r) => status(r, d, stepFree, n, guests) == 'available');
    if (room) return { date: d, room };
  }
  return null;
}

/**
 * The whole result for one choice of inputs (the DEFAULTS shape), as plain sentences.
 * Each key except `say` fills the element with the same data-dm-out name in the demo.
 */
export function result(input) {
  const arrive = ARRIVALS.some((x) => x.value == input.arrive) ? input.arrive : DEFAULTS.arrive;
  const needed = (STEP_FREE.includes(input.access) ? input.access : DEFAULTS.access) == 'Needed';
  const picked = ROOMS.find((x) => x.name == input.room) || ROOMS.find((x) => x.name == DEFAULTS.room);
  const checkin = day(arrive);
  const checkout = day(addDays(arrive, NIGHTS));
  const open = ROOMS.filter((x) => status(x, arrive, needed) == 'available');
  const why = status(picked, arrive, needed);
  const r = { stay: formatDate(arrive, { short: true, year: false }) + ' to ' + formatDate(addDays(arrive, NIGHTS), { short: true, year: false }) };

  if (!open.length) {
    // R6 enquiry, R8 and R10.
    const next = nextAvailable(arrive, needed);
    r.seen = needed
      ? 'The one step-free room, the Accessible King, shows sold out for these nights.'
      : 'Every room shows sold out for these nights.';
    r.lead = 'Instead of an empty page, ' + NAME + ' sees the next free date and sends an enquiry:';
    r.msg = fill(ENQUIRY, {
      first_name: NAME, checkin, checkout, guests: GUESTS,
      step_free_note: needed ? ' (step-free needed)' : '',
      next_line: next
        ? 'The next date we have a room for you is ' + day(next.date) + ', the ' + next.room.name + '.'
        : 'We found no date in the next 14 days that fits.',
    });
    r.outcome = 'An enquiry, not a lost guest';
    r.detail = NAME + ' asks you directly, with ' + (next ? day(next.date) + ' as the next free date' : 'flexible dates') + ', instead of searching a booking site.';
    r.office = 'Reply to ' + NAME + ' by 5 pm the next business day (an example target).';
  } else {
    // R6 handoff, or pick_unavailable where the guest takes the first room still open.
    const room = why == 'available' ? picked : open[0];
    const price = total(room);
    if (why == 'available') {
      r.seen = 'The ' + room.name + ': ' + room.beds + ', ' + room.short + '. ' + price + ' for both nights.';
      r.lead = NAME + ' presses Book this room and sees:';
      r.outcome = room.name + ' booked direct, ' + price;
      r.detail = 'Your booking engine opens with the room, dates and guests filled in, so ' + NAME + ' just confirms.';
    } else {
      const sold = nightsOf(arrive).find((d) => picked.sold.includes(d));
      r.seen = why == 'not_step_free'
        ? 'The ' + picked.name + ' says plainly it is not step-free. The ' + room.name + ' is step-free: ' + price + ' for both nights.'
        : 'The ' + picked.name + ' shows sold out on ' + day(sold) + '. The ' + room.name + ' is free: ' + price + ' for both nights.';
      r.lead = NAME + ' books the ' + room.name + ' instead and sees:';
      r.outcome = room.name + ' booked direct instead, ' + price;
      r.detail = 'The page answered ' + NAME + ', so there was no need to phone you or check a booking site.';
    }
    r.msg = fill(HANDOFF, { room: room.name, checkin, checkout, guests: GUESTS, total: price });
    r.office = 'Nothing.';
  }
  r.say = r.seen + ' ' + r.outcome + '. Front desk: ' + r.office;
  return r;
}
