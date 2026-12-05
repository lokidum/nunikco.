// Locations worked example, simple pattern: pick where you are, the time of year and your
// business hours; see how far ahead Canberra is, the call confirmation, and the shared hours.
// Pure functions only. Follows rules R1 to R11 and R14 of content/locations.workflow.json.
// The studio call hours (R4) are example values, not published hours.

import { formatDate, parseISODate } from './kit.js';

// The three questions. Values are what the logic uses; labels are what the buttons say.
export const PLACES = [
  { value: 'VIC', label: 'Melbourne' },
  { value: 'QLD', label: 'Brisbane' },
  { value: 'SA', label: 'Adelaide' },
  { value: 'WA', label: 'Perth' },
];
// Two weekdays in 2027: one with daylight saving in the south east, one without.
export const DATES = [
  { value: '2027-01-18', label: 'January' },
  { value: '2027-06-15', label: 'June' },
];
export const HOURS = [
  { value: '8:00 to 16:00', label: '8 to 4' },
  { value: '9:00 to 17:00', label: '9 to 5' },
  { value: '10:00 to 18:00', label: '10 to 6' },
];
export const DEFAULTS = { state: 'WA', date: '2027-01-18', hours: '9:00 to 17:00' };

// R1 zone, R8 city, R9 standard offset, R14 full name.
export const CANBERRA_ZONE = 'Australia/Sydney';
export const PLACE = {
  VIC: { zone: 'Australia/Melbourne', city: 'Melbourne', standard: 600, name: 'Victoria' },
  QLD: { zone: 'Australia/Brisbane', city: 'Brisbane', standard: 600, name: 'Queensland' },
  SA: { zone: 'Australia/Adelaide', city: 'Adelaide', standard: 570, name: 'South Australia' },
  WA: { zone: 'Australia/Perth', city: 'Perth', standard: 480, name: 'Western Australia' },
};

// R4 and R5: minutes after midnight.
export const STUDIO = [540, 1020];
export const SPANS = { '8:00 to 16:00': [480, 960], '9:00 to 17:00': [540, 1020], '10:00 to 18:00': [600, 1080] };

// The spec's call confirmation email, without its closing "Example only. Nothing is sent.",
// which the demo's own note line already says.
export const CALL_TEXT = 'Hi, your 15 minute call is set for {canberra} Canberra time, which is {local} in {where}, on {date}.';

export const fill = (text, values) => text.replace(/\{(\w+)\}/g, (m, k) => (k in values ? values[k] : m));

/** R2: UTC offset in minutes of a time zone at an instant, from the Intl time zone database. */
export function intlOffset(zone, utcMs) {
  const parts = {};
  for (const p of new Intl.DateTimeFormat('en-AU', {
    timeZone: zone, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric',
  }).formatToParts(new Date(utcMs))) parts[p.type] = +p.value;
  const local = Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour % 24, parts.minute);
  return Math.round((local - Math.floor(utcMs / 6e4) * 6e4) / 6e4);
}

/** R11: "9:00 am", "12:00 pm", "5:30 pm", with a no-break space so a time never splits across lines. */
export function clock(min) {
  const m = ((min % 1440) + 1440) % 1440;
  const h = Math.floor(m / 60);
  return (h % 12 || 12) + ':' + String(m % 60).padStart(2, '0') + (h < 12 ? '\u00a0am' : '\u00a0pm');
}

/** "3 hours", "1 hour", "1 hour 30 minutes", "30 minutes". */
export function duration(min) {
  const h = Math.floor(Math.abs(min) / 60);
  const m = Math.abs(min) % 60;
  const hs = h ? h + (h == 1 ? ' hour' : ' hours') : '';
  const ms = m ? m + (m == 1 ? ' minute' : ' minutes') : '';
  return [hs, ms].filter(Boolean).join(' ') || '0 minutes';
}

/** R2, R3, R6, R10: the two clocks and the shared hours on one date. */
export function overlap(state, date, hours, offsetFn = intlOffset) {
  const p = parseISODate(date);
  const at = Date.UTC(p.y, p.m - 1, p.d, 12, 0);
  const canOff = offsetFn(CANBERRA_ZONE, at);
  const stOff = offsetFn(PLACE[state].zone, at);
  const diff = stOff - canOff;
  const [vs, ve] = SPANS[hours];
  const start = Math.max(STUDIO[0], vs - diff);
  const end = Math.min(STUDIO[1], ve - diff);
  return { canOff, stOff, diff, start, end, len: Math.max(0, end - start) };
}

/**
 * The whole result for one choice of inputs (the DEFAULTS shape), as plain sentences.
 * Each key except `say` fills the element with the same data-dm-out name in the demo.
 */
export function result(input, offsetFn = intlOffset) {
  const state = PLACE[input.state] ? input.state : DEFAULTS.state;
  const date = DATES.some((x) => x.value == input.date) ? input.date : DEFAULTS.date;
  const hours = SPANS[input.hours] ? input.hours : DEFAULTS.hours;
  const P = PLACE[state];
  const o = overlap(state, date, hours, offsetFn);
  const day = formatDate(date, { short: true });

  // R8 and R9, in one sentence.
  const canDst = o.canOff == 660;
  const stDst = o.stOff > P.standard;
  const why = canDst == stDst
    ? (canDst ? ', and both are on daylight saving.' : ', and neither is on daylight saving.')
    : (canDst ? ', because Canberra is on daylight saving and ' + P.name + ' is not.'
      : ', because ' + P.name + ' is on daylight saving and Canberra is not.');
  const gap = (o.diff ? 'Canberra is ' + duration(o.diff) + ' ahead of ' + P.city : 'Canberra and ' + P.city + ' are on the same time') + ' on ' + day + why;

  // Every choice here shares at least 4 hours (the tests check), so a call always fits.
  // R14: the example call is at the start of the shared hours.
  const local = (m) => clock(m + o.diff);
  const r = { gap };
  r.email = fill(CALL_TEXT, { canberra: clock(o.start), local: local(o.start), where: P.name, date: day });
  r.outcome = duration(o.len) + ' a day to talk';
  r.detail = o.diff
    ? 'Calls fit from ' + local(o.start) + ' to ' + local(o.end) + ' your time, which is ' + clock(o.start) + ' to ' + clock(o.end) + ' in Canberra.'
    : 'Calls fit from ' + clock(o.start) + ' to ' + clock(o.end) + ', the same on both clocks.';
  // R10: under 360 minutes is a narrow window, so say when the studio finishes.
  r.office = o.len >= 360
    ? 'Pick any time in those hours.'
    : 'Book before ' + local(o.end) + ' your time, when Canberra finishes for the day.';
  r.say = r.gap + ' ' + r.outcome + '. ' + r.detail;
  return r;
}
