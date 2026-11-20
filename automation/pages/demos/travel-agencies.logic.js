// Travel agency worked example: a multi-stop trip brief and the lead's status tracker.
// Pure functions only. Implements rules R1 to R12 of content/travel-agencies.workflow.json.
// Every limit and threshold here is an example value the business sets, not an industry fact.

import { addDays, formatDate, parseISODate } from './kit.js';

export const NAME = 'Sam';
export const MAX_STOPS = 8;
export const MIN_DATE = '2027-01-01';
export const MAX_DATE = '2035-12-31';
export const PER_NIGHT = 150;

// Input options, word for word from the spec.
export const PLACES = ['Tokyo', 'Kyoto', 'Osaka', 'Lisbon', 'Porto', 'Rome', 'Florence', 'Cairns', 'Hobart', 'Queenstown'];
export const FLEX = ['Exact dates', 'Plus or minus 3 days', 'Flexible within a month'];
export const BUDGETS = ['Under $3,000', '$3,000 to $6,000', '$6,000 to $10,000', 'Over $10,000', 'Not sure yet'];
export const UPPER = [3000, 6000, 10000, 0, 0];
export const STATUS_LABELS = ['Received', 'Researching', 'Options sent', 'Booked'];
export const STATUSES = ['received', 'researching', 'options_sent', 'booked'];
export const REPLIES = ['Replied', 'No reply after 5 working days'];

export const DEFAULTS = {
  stops: [{ place: 'Tokyo', nights: 5 }, { place: 'Kyoto', nights: 3 }, { place: 'Osaka', nights: 2 }],
  adults: 2,
  children: 1,
  departure: '2027-09-18',
  flexibility: 'Plus or minus 3 days',
  budget: '$6,000 to $10,000',
  status: 'researching',
  reply: 'Replied',
};

// Messages, word for word from the spec's "messages".
export const TEMPLATES = {
  ack_received: 'Hi {first_name}, Example Travel Co here. We have your trip brief: {total_nights} nights across {stop_count} stops, leaving around {departure}. A consultant will look at it and come back with options. This was a brief only. Nothing has been booked or held.',
  ask_missing: 'Hi {first_name}, thanks for your brief. One thing before we can start: {first_gap}. Reply to this email with it and we will carry on.',
  ask_ages: 'Hi {first_name}, could you tell us the ages of the children travelling? We need them before we can price options.',
  options_sent: 'Hi {first_name}, your options for {stop_list} are attached. Any price shown is one total for the group. Tell us which you prefer, or what to change.',
  chase: 'Hi {first_name}, just checking you received the options for {stop_list}. Happy to change the stops, nights or budget. Nothing is booked until you say so.',
  booked: 'Hi {first_name}, your trip is booked: {stop_list}. Your confirmation and documents are in the next email.',
};

export const NIGHTS_MSG = 'Nights must be a whole number from 1 to 30';
export const FULL_MSG = 'A brief holds up to 8 stops (example limit)';
export const WARNING = 'Options cannot be sent while the brief has gaps';
export const CHASE_TASK = 'Chase the traveller about the options sent';

export const fill = (text, values) => text.replace(/\{(\w+)\}/g, (m, k) => (k in values ? values[k] : m));

/** "1 night" or "n nights" (R5). */
export const nightsText = (n) => n + (n == 1 ? ' night' : ' nights');
/** "1 stop" or "n stops". */
export const stopsText = (n) => n + (n == 1 ? ' stop' : ' stops');

// The spec writes the counts as "{total_nights} nights" and "{stop_count} stops".
// Each count and its noun are filled together, so one night or one stop reads in the singular.
const COUNTED = [['{total_nights} nights', '{nights_text}'], ['{stop_count} stops', '{stops_text}']];
const counted = (text) => COUNTED.reduce((t, [from, to]) => t.split(from).join(to), text);

/** Places joined with ", " and "and" before the last. */
export function stopList(places) {
  if (places.length < 2) return places.join('');
  return places.slice(0, -1).join(', ') + ' and ' + places[places.length - 1];
}

/** "Sat 18 Sep 2027" */
export const day = (iso) => formatDate(iso, { short: true });
/** "Sat 18 Sep" */
export const dayNoYear = (iso) => formatDate(iso, { short: true, year: false });

/** R6 (d): a real calendar date inside the range. */
export const validDate = (iso) => !!parseISODate(iso) && iso >= MIN_DATE && iso <= MAX_DATE;

// ── list actions (R2 to R4). Each returns a new list and never changes the one passed in.

/** R2: { list, message }. message is null when the stop was added. */
export function addStop(list, stop) {
  const n = stop.nights;
  if (!Number.isInteger(n) || n < 1 || n > 30) return { list, message: NIGHTS_MSG };
  if (list.length >= MAX_STOPS) return { list, message: FULL_MSG };
  return { list: [...list, { place: stop.place, nights: n }], message: null };
}

/** R3: the remaining stops keep their order. */
export const removeStop = (list, i) => list.filter((_, j) => j != i);

/** R4: swap with the neighbour; the first up and the last down do nothing. */
export function moveStop(list, i, dir) {
  const j = dir == 'up' ? i - 1 : i + 1;
  if (i < 0 || i >= list.length || j < 0 || j >= list.length) return list;
  const out = [...list];
  [out[i], out[j]] = [out[j], out[i]];
  return out;
}

// ── the brief ───────────────────────────────────────────────────────────

/**
 * Work the brief out for one set of inputs (the DEFAULTS shape).
 * Returns the spec's result keys plus:
 *   arrivals  ISO arrival date per stop, or [] when the date is invalid
 *   dateOk    whether the departure date is valid
 *   status    the effective status id
 */
export function evaluate(s) {
  const stops = s.stops;
  const total = stops.reduce((t, x) => t + x.nights, 0);
  const travellers = s.adults + s.children;
  const dateOk = validDate(s.departure);

  // R6: blocking gaps, in order.
  const gaps = [];
  if (!stops.length) gaps.push('Add at least one stop');
  for (let i = 1; i < stops.length; i++) {
    if (stops[i].place == stops[i - 1].place) gaps.push('Stops ' + i + ' and ' + (i + 1) + ' are the same place: combine them');
  }
  if (s.adults < 1) gaps.push('At least one adult is needed');
  if (!dateOk) gaps.push('Departure date is missing or outside 2027-01-01 to 2035-12-31');
  const ready = !gaps.length;

  // R7 and R8: open items that do not block.
  const notes = [];
  if (s.children > 0) notes.push("Children's ages are needed before options can be priced");
  if (s.budget == 'Not sure yet') notes.push('Budget to discuss with the traveller');
  const upper = UPPER[BUDGETS.indexOf(s.budget)] || 0;
  if (upper && total >= 1 && travellers >= 1 && upper / (travellers * total) < PER_NIGHT) {
    notes.push('Budget looks tight for ' + total + ' nights: confirm with the traveller');
  }

  // R5 and R9: dates, only with a valid departure date.
  const arrivals = [];
  let at = s.departure;
  if (dateOk) for (const x of stops) { arrivals.push(at); at = addDays(at, x.nights); }
  let leave = null;
  if (dateOk) {
    const f = FLEX.indexOf(s.flexibility);
    leave = f == 0 ? 'Leave on ' + day(s.departure)
      : 'Leave between ' + day(f == 1 ? addDays(s.departure, -3) : s.departure) + ' and ' + day(addDays(s.departure, f == 1 ? 3 : 30));
  }

  // R10: effective status, tracker and office task.
  let status = STATUSES.includes(s.status) ? s.status : 'received';
  let warning = null;
  if (!ready && (status == 'options_sent' || status == 'booked')) { status = 'researching'; warning = WARNING; }
  const k = STATUSES.indexOf(status);
  const tracker = STATUSES.map((_, i) => (i < k ? 'done' : i == k ? 'current' : 'pending'));
  const task = status == 'options_sent' && s.reply == REPLIES[1] ? CHASE_TASK : null;

  return {
    gaps,
    notes,
    ready,
    total_nights: total,
    travellers,
    effective_status: status,
    status_warning: warning,
    office_task: task,
    itinerary: stops.map((x, i) => x.place + ', ' + nightsText(x.nights) + (dateOk ? ', arrive ' + dayNoYear(arrivals[i]) : '')),
    return_if_leaving_on_given_date: dateOk && stops.length ? day(addDays(s.departure, total)) : null,
    leave,
    tracker,
    arrivals,
    dateOk,
  };
}

/** R11: the brief text, built from the current state (brief_text_format). */
export function briefText(s, r = evaluate(s)) {
  const who = 'Travellers: ' + s.adults + (s.adults == 1 ? ' adult' : ' adults')
    + (s.children ? ', ' + s.children + (s.children == 1 ? ' child' : ' children') : '');
  const open = [...r.gaps, ...r.notes];
  return [
    'Trip brief (example)',
    who,
    r.leave || 'Leave: date to be confirmed',
    'Stops:',
    ...(r.itinerary.length ? r.itinerary.map((x, i) => (i + 1) + '. ' + x) : ['None yet']),
    'Total: ' + r.total_nights + ' nights' + (r.return_if_leaving_on_given_date ? ', back ' + r.return_if_leaving_on_given_date + ' if leaving on the given date' : ''),
    'Budget: ' + s.budget + ' for the group',
    'Status: ' + STATUS_LABELS[STATUSES.indexOf(r.effective_status)],
    'Open items:',
    ...(open.length ? open.map((x) => '- ' + x) : ['- None']),
  ].join('\n');
}

/**
 * The emails the traveller would get at this point, as previews (R12, R14).
 * Not ready: ask_missing for the first gap. Otherwise by effective status:
 * received or researching gives ack_received, plus ask_ages when children are travelling;
 * options sent gives options_sent, plus chase with no reply; booked gives booked.
 * Returns [{ id, text }].
 */
export function emails(s, r = evaluate(s)) {
  const v = {
    first_name: NAME,
    total_nights: r.total_nights,
    stop_count: s.stops.length,
    nights_text: nightsText(r.total_nights),
    stops_text: stopsText(s.stops.length),
    departure: day(s.departure),
    first_gap: r.gaps[0],
    stop_list: stopList(s.stops.map((x) => x.place)),
  };
  const ids = !r.ready ? ['ask_missing']
    : r.effective_status == 'booked' ? ['booked']
    : r.effective_status == 'options_sent' ? (r.office_task ? ['options_sent', 'chase'] : ['options_sent'])
    : s.children > 0 ? ['ack_received', 'ask_ages'] : ['ack_received'];
  return ids.map((id) => ({ id, text: fill(counted(TEMPLATES[id]), v) }));
}
