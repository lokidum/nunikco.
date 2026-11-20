// Locations worked example: call-window planner.
// Pure functions only. Implements rules R1 to R15 of content/locations.workflow.json.
// Studio call hours and the window labels are example values, not published facts.

import { formatDate, parseISODate, weekday } from './kit.js';

export const MIN_DATE = '2020-01-01';
export const MAX_DATE = '2035-12-31';
// Shown in the Australian date style, because the date field shows dd/mm/yyyy to Australian visitors.
export const DATE_ERROR = 'Enter a date between 1 Jan 2020 and 31 Dec 2035.';

// Input options, word for word from the spec.
export const STATES = ['ACT', 'NSW', 'VIC', 'TAS', 'SA', 'QLD', 'NT', 'WA'];
export const HOURS = ['8:00 to 16:00', '9:00 to 17:00', '10:00 to 18:00'];
export const DEFAULTS = { state: 'WA', date: '2027-01-18', hours: '9:00 to 17:00' };

// R1 zone, R8 city, R9 standard offset, R14 full name. Lined up by STATES index.
export const ZONES = ['Australia/Sydney', 'Australia/Sydney', 'Australia/Melbourne', 'Australia/Hobart',
  'Australia/Adelaide', 'Australia/Brisbane', 'Australia/Darwin', 'Australia/Perth'];
export const CITIES = ['Canberra', 'Sydney', 'Melbourne', 'Hobart', 'Adelaide', 'Brisbane', 'Darwin', 'Perth'];
export const STANDARD = [600, 600, 600, 600, 570, 600, 570, 480];
export const NAMES = ['Australian Capital Territory', 'New South Wales', 'Victoria', 'Tasmania',
  'South Australia', 'Queensland', 'Northern Territory', 'Western Australia'];
export const CANBERRA_ZONE = 'Australia/Sydney';

// R4 and R5: minutes after midnight.
export const STUDIO = [540, 1020];
export const HOUR_SPANS = [[480, 960], [540, 1020], [600, 1080]];

export const CALL_TEXT = 'Hi, your 15 minute call is set for {canberra} Canberra time, which is {local} in {where}, on {date}. Example only. Nothing is sent.';
// ACT: the visitor is on the Canberra clock, so the second clock is left out (R14).
export const CALL_TEXT_ACT = 'Hi, your 15 minute call is set for {canberra} Canberra time on {date}. Example only. Nothing is sent.';
// R12: calls are on weekdays, so a weekend date gets no confirmation email or call preview.
export const WEEKEND_TEXT = 'Calls are on weekdays, so no call is set on this date. Pick a weekday to see the example confirmation.';
export const NO_WINDOW_TEXT = 'There is no shared window on that day. Here are the nearest days that have one, or send your questions in writing and we will answer them in a single reply. Example only.';

export const fill = (text, values) => text.replace(/\{(\w+)\}/g, (m, k) => (k in values ? values[k] : m));

// R2: UTC offset in minutes of a time zone at an instant, from the Intl time zone database.
export function intlOffset(zone, utcMs) {
  const parts = {};
  for (const p of new Intl.DateTimeFormat('en-AU', {
    timeZone: zone, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric',
  }).formatToParts(new Date(utcMs))) parts[p.type] = +p.value;
  const local = Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour % 24, parts.minute);
  return Math.round((local - Math.floor(utcMs / 6e4) * 6e4) / 6e4);
}

// R11: 12 hour clock, minutes always two digits. Wraps past midnight.
export function clock(min) {
  const m = ((min % 1440) + 1440) % 1440;
  const h = Math.floor(m / 60);
  return (h % 12 || 12) + ':' + String(m % 60).padStart(2, '0') + (h < 12 ? ' am' : ' pm');
}
export const span = (a, b) => clock(a) + ' to ' + clock(b);

// '3 hours', '1 hour', '1 hour 30 minutes', '30 minutes'.
export function duration(min) {
  const h = Math.floor(Math.abs(min) / 60);
  const m = Math.abs(min) % 60;
  const hs = h ? h + (h == 1 ? ' hour' : ' hours') : '';
  const ms = m ? m + (m == 1 ? ' minute' : ' minutes') : '';
  return [hs, ms].filter(Boolean).join(' ') || '0 minutes';
}

// 'UTC+11:00', 'UTC+9:30'.
export function utcText(off) {
  const a = Math.abs(off);
  return 'UTC' + (off < 0 ? '-' : '+') + Math.floor(a / 60) + ':' + String(a % 60).padStart(2, '0');
}

// R10.
export function windowLabel(len) {
  if (len >= 360) return { state: 'wide', label: 'Wide window' };
  if (len >= 180) return { state: 'narrow', label: 'Narrow window' };
  if (len >= 1) return { state: 'very_narrow', label: 'Very narrow window' };
  return { state: 'no_overlap', label: 'No overlap' };
}

export function validDate(s) {
  return typeof s == 'string' && !!parseISODate(s) && s >= MIN_DATE && s <= MAX_DATE;
}

// R8.
export function gapSentence(i, diff) {
  if (STATES[i] == 'ACT') return 'You are in Canberra, so there is no gap.';
  if (!diff) return 'Canberra and ' + CITIES[i] + ' are on the same time on this date.';
  return 'Canberra is ' + duration(diff) + (diff < 0 ? ' ahead of ' : ' behind ') + CITIES[i] + ' on this date.';
}

// R9. The spec gives no exact wording; this is the plainest sentence.
export function dstSentence(i, canOff, stOff) {
  const can = canOff == 660 ? 'Canberra is on daylight saving on this date.' : 'Canberra is not on daylight saving on this date.';
  if (STATES[i] == 'ACT') return can;
  return can + ' ' + (STATES[i] == 'NT' ? 'The ' : '') + NAMES[i] + (stOff > STANDARD[i] ? ' is too.' : ' is not.');
}

// "in Western Australia", "in the Northern Territory".
export const inWhere = (i) => (STATES[i] == 'NT' || STATES[i] == 'ACT' ? 'the ' : '') + NAMES[i];

// One full run. offsetFn(zone, utcMs) is injectable for tests; the page uses intlOffset.
export function run(input, offsetFn = intlOffset) {
  const i = STATES.indexOf(input.state);
  const hi = HOURS.indexOf(input.hours);
  if (i < 0 || hi < 0) throw new RangeError('Unknown option');
  if (!validDate(input.date)) return { state: 'invalid_date', error: DATE_ERROR };

  const p = parseISODate(input.date);
  const at = Date.UTC(p.y, p.m - 1, p.d, 12, 0); // R2: 12:00 UTC on the chosen date
  const canOff = offsetFn(CANBERRA_ZONE, at);
  const stOff = offsetFn(ZONES[i], at);
  const diff = stOff - canOff; // R3
  const [vs, ve] = HOUR_SPANS[hi];
  const yours = [vs - diff, ve - diff]; // R6, on the Canberra clock
  const start = Math.max(STUDIO[0], yours[0]);
  const end = Math.min(STUDIO[1], yours[1]);
  const len = Math.max(0, end - start);
  const lab = windowLabel(len);
  const wd = weekday(input.date);
  const day = formatDate(input.date, { short: true });
  const overlap = len ? [start, end] : null;

  const r = {
    i, diff, len, day,
    state: lab.state,
    label: lab.label,
    name: NAMES[i],
    city: CITIES[i],
    canberraOffset: canOff,
    stateOffset: stOff,
    canberraOffsetText: utcText(canOff) + (canOff == 660 ? ' (daylight saving)' : ' (no daylight saving)'),
    stateOffsetText: utcText(stOff) + (stOff > STANDARD[i] ? ' (daylight saving)' : ' (no daylight saving)'),
    gap: gapSentence(i, diff),
    dst: dstSentence(i, canOff, stOff),
    studio: STUDIO,
    yours,
    overlap,
    lengthText: len ? duration(len) : 'None',
    // Text equivalents (R7), on both clocks.
    rows: [
      { key: 'studio', label: 'Studio call hours (example)', canberra: span(STUDIO[0], STUDIO[1]), local: span(STUDIO[0] + diff, STUDIO[1] + diff) },
      { key: 'yours', label: 'Your business hours', canberra: span(yours[0], yours[1]), local: span(vs, ve) },
      { key: 'overlap', label: 'Overlap, the call window', canberra: overlap ? span(start, end) : 'None', local: overlap ? span(start + diff, end + diff) : 'None' },
    ],
    // Ruler labels for the two clocks, every 6 hours of the Canberra day.
    ticks: [0, 360, 720, 1080, 1440].map((m) => ({ canberra: clock(m), local: clock(m + diff) })),
    weekend: wd == 0 || wd == 6
      ? 'This date is a ' + (wd == 6 ? 'Saturday' : 'Sunday') + '. Calls are on weekdays, the chart shows how the two clocks line up on this date.'
      : '',
  };
  const act = STATES[i] == 'ACT';
  if (r.weekend) {
    // R12: the bands and the window stay; no call is confirmed on a Saturday or Sunday.
    r.message = WEEKEND_TEXT;
  } else if (overlap) {
    r.preview = 'Example call at ' + clock(start) + ' Canberra time' + (act ? '' : ', ' + clock(start + diff) + ' ' + NAMES[i] + ' time');
    r.message = fill(act ? CALL_TEXT_ACT : CALL_TEXT, { canberra: clock(start), local: clock(start + diff), where: inWhere(i), date: day });
  } else {
    r.message = NO_WINDOW_TEXT;
  }
  return r;
}
