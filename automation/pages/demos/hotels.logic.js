// Hotels worked example: room comparison and direct-booking handoff.
// Pure functions only. Implements rules R1 to R11 of content/hotels.workflow.json.
// Every rate, fee, rule and sold-out night here is an example value the hotel sets itself.

import { addDays, formatDate, parseISODate, weekday } from './kit.js';

export const MIN_DATE = '2027-03-01';
export const MAX_DATE = '2027-04-30';
export const FEE = 15;
export const FIRST_NAME = 'Jordan';

// Input options, word for word from the spec.
export const NIGHTS = ['1', '2', '3', '4', '5', '6', '7'];
export const GUESTS = ['1', '2', '3', '4'];
export const STEP_FREE = ['Not needed', 'Needed'];
export const PICKS = ['None yet', 'Queen Room', 'Twin Room', 'Accessible King Room'];
export const DEFAULTS = { check_in: '2027-03-05', nights: '2', guests: '2', step_free: 'Not needed', room_pick: 'Queen Room' };

// The three example rooms, in the spec's order (also the R8 preference order).
export const ROOMS = [
  {
    name: 'Queen Room', code: 'queen', beds: '1 queen bed', sleeps: 2, stepFree: false, rate: 189,
    access: 'Lift to the room. Shower over bath, so not step-free.',
    policy: 'Free cancellation until 3 days before check-in. Pay at the hotel.',
    soldOut: ['2027-03-12', '2027-03-13'],
  },
  {
    name: 'Twin Room', code: 'twin', beds: '2 single beds', sleeps: 2, stepFree: false, rate: 169,
    access: 'Lift to the room. Shower over bath, so not step-free.',
    policy: 'Non-refundable. Pay when booking.',
    soldOut: ['2027-03-13', '2027-03-14'],
  },
  {
    name: 'Accessible King Room', code: 'king-access', beds: '1 king bed plus a sofa bed', sleeps: 3, stepFree: true, rate: 219,
    access: 'Ground floor, step-free entry, step-free shower with a fold-down seat.',
    policy: 'Free cancellation until 3 days before check-in. Pay at the hotel.',
    soldOut: ['2027-03-11', '2027-03-12', '2027-03-13', '2027-03-14', '2027-03-15'],
  },
];

// Plain words for every status and state (never show the internal names).
export const STATUS_TEXT = { available: 'Available', sold_out: 'Sold out', too_small: 'Too small', not_step_free: 'Not step-free' };
export const STATUS_WHY = { sold_out: 'is sold out for these dates', too_small: 'does not sleep that many guests', not_step_free: 'is not step-free' };

// Messages, word for word from the spec's "messages".
export const T = {
  handoff: 'You are going to the booking engine to finish. We have passed on: {room}, {checkin} to {checkout}, {guests} guests. Total {total}, including the $15 fee. Nothing has been booked yet.',
  engine: 'Hi {first_name}, your stay at Example Hotel is confirmed. {room}, {checkin} to {checkout}, total {total}. {policy}',
  enquiry: 'Thanks {first_name}. We are full for {checkin} to {checkout} for {guests} guests{step_free_note}. {next_line} A person at Example Hotel will reply by 5 pm on the next business day.',
  staff: 'Enquiry: {first_name}, {checkin} to {checkout}, {guests} guests, step-free {step_free}. Next available found: {next_available}. Reply by 5 pm next business day.',
  arrival: 'Hi {first_name}, check-in at Example Hotel is from 2 pm on {checkin}. Your room: {room_access}. Reply with your arrival time and anything we should know about access.',
  next: 'The next date we have a room for you is {date}, the {room}.',
  none: 'We found no date in the next 14 days that fits.',
  min: 'Saturday arrivals need 2 nights or more. Choose 2 nights to see rooms.',
  invalid: 'Check the dates and numbers',
};

export const fill = (text, v) => text.replace(/\{(\w+)\}/g, (m, k) => (k in v ? v[k] : m));
// "1 guests" reads wrongly; the spec's templates assume more than one.
const guestWord = (text, n) => (n == 1 ? text.replace('1 guests', '1 guest') : text);

/** "Fri 5 Mar 2027" */
export const day = (iso) => formatDate(iso, { short: true });
export const money = (n) => '$' + n;

/** Whole number in [lo, hi] from a string or number, else null. */
function whole(v, lo, hi) {
  const n = typeof v == 'number' ? v : /^\d+$/.test(String(v).trim()) ? Number(v) : NaN;
  return Number.isInteger(n) && n >= lo && n <= hi ? n : null;
}

/** R2: the nights slept. The checkout date is not one of them. */
export function stayNights(checkIn, n) {
  const out = [];
  for (let i = 0; i < n; i++) out.push(addDays(checkIn, i));
  return out;
}

/** R4: one room's status, first match wins. */
export function roomStatus(room, checkIn, n, guests, stepFree) {
  if (guests > room.sleeps) return 'too_small';
  if (stepFree == 'Needed' && !room.stepFree) return 'not_step_free';
  if (stayNights(checkIn, n).some((d) => room.soldOut.includes(d))) return 'sold_out';
  return 'available';
}

/** R5: one total for the stay. */
export const total = (room, n) => room.rate * n + FEE;
export const breakdown = (room, n) => n + (n == 1 ? ' night' : ' nights') + ' x ' + money(room.rate) + ' = ' + money(room.rate * n) + ', plus $15 compulsory fee';

/** R3: a Saturday arrival needs 2 nights or more. */
export const breaksMinStay = (checkIn, n) => weekday(checkIn) == 6 && n < 2;

/** R8: first day from check_in + 1 to + 14 with a room, in the order Queen, Twin, Accessible King. */
export function nextAvailable(checkIn, n, guests, stepFree) {
  for (let i = 1; i <= 14; i++) {
    const d = addDays(checkIn, i);
    if (breaksMinStay(d, n)) continue;
    const room = ROOMS.find((r) => roomStatus(r, d, n, guests, stepFree) == 'available');
    if (room) return { date: d, room: room.name };
  }
  return null;
}

/** R11: check the inputs. Returns numbers, or null when anything is out of range. */
export function check(input) {
  const ok = parseISODate(input.check_in) && input.check_in >= MIN_DATE && input.check_in <= MAX_DATE;
  const n = whole(input.nights, 1, 7);
  const g = whole(input.guests, 1, 4);
  return ok && n && g ? { n, g } : null;
}

/** R7: the address the booking engine would receive. Shown as text, never opened. */
export const handoffUrl = (checkIn, checkout, guests, code) =>
  'https:/' + '/book.example.invalid/example-hotel?checkin=' + checkIn + '&checkout=' + checkout + '&adults=' + guests + '&room=' + code;

/**
 * The whole workflow for one set of inputs (R2 to R11).
 * Returns plain data: state, rooms with status and totals, and the messages for that state.
 */
export function run(input) {
  const c = check(input);
  if (!c) return { state: 'invalid', error: T.invalid };
  const { n, g } = c;
  const sf = input.step_free == 'Needed' ? 'Needed' : 'Not needed';
  const checkIn = input.check_in;
  const checkout = addDays(checkIn, n);
  const base = { first_name: FIRST_NAME, checkin: day(checkIn), checkout: day(checkout), guests: g };
  const minStay = breaksMinStay(checkIn, n);
  const rooms = ROOMS.map((r) => ({
    room: r,
    status: minStay ? null : roomStatus(r, checkIn, n, g, sf),
    total: money(total(r, n)),
    breakdown: breakdown(r, n),
  }));
  const r = { nights: n, guests: g, stepFree: sf, checkIn, checkout, rooms, base, available: rooms.filter((x) => x.status == 'available').map((x) => x.room.name) };
  if (minStay) return { ...r, state: 'min_stay', minNights: 2, message: T.min };
  if (!r.available.length) {
    const next = nextAvailable(checkIn, n, g, sf);
    const nextText = next ? day(next.date) + ', ' + next.room : 'none';
    const v = {
      ...base,
      step_free: sf,
      step_free_note: sf == 'Needed' ? ' (step-free needed)' : '',
      next_line: next ? fill(T.next, { date: day(next.date), room: next.room }) : T.none,
      next_available: nextText,
    };
    return {
      ...r, state: 'enquiry', next, nextText, nextLine: v.next_line,
      confirmation: guestWord(fill(T.enquiry, v), g),
      staffTask: guestWord(fill(T.staff, v), g),
    };
  }
  const picked = rooms.find((x) => x.room.name == input.room_pick);
  if (!picked) return { ...r, state: 'choose' };
  if (picked.status != 'available') return { ...r, state: 'pick_unavailable', picked, reason: picked.status };
  const p = picked.room;
  const v = { ...base, room: p.name, total: picked.total, policy: p.policy, room_access: p.access.replace(/\.$/, '') };
  return {
    ...r, state: 'handoff', picked,
    url: handoffUrl(checkIn, checkout, g, p.code),
    notice: guestWord(fill(T.handoff, v), g),
    engine: fill(T.engine, v),
    arrivalDate: addDays(checkIn, -3),
    arrival: fill(T.arrival, v),
  };
}
