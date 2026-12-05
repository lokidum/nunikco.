// Perth worked example, simple pattern: pick what the quote request has, where the buyer is
// and when they send it; see what the form does, when the Perth estimator picks it up, and
// what the office has to do. Pure functions only. Follows content/perth.workflow.json.
// Time zones come from the platform's Intl support (IANA rules), never from a fixed offset.
// Desk hours and hold timings are example values the business sets, not industry facts (R1).

import { addDays, parseISODate, weekday } from './kit.js';

export const NAME = 'Jordan';
export const ESTIMATOR = 'Sam';
export const PERTH = 'Australia/Perth';
export const CANBERRA = 'Australia/Canberra';
export const OPEN_MIN = 8 * 60; // 8:00 am Perth time, example value (R1)
export const SHUT_MIN = 16 * 60 + 30; // 4:30 pm Perth time, example value (R1)

// The three questions. Values are what the logic uses; labels are what the buttons say.
// The job is always "Made to a drawing or spec", so a missing drawing holds it (R2).
export const REQUESTS = [
  { value: 'Has everything', label: 'Has everything', missing: [] },
  { value: 'No size given', label: 'No size given', missing: ['the size or quantity'] },
  { value: 'No drawing', label: 'No drawing', missing: ['a drawing or specification'] },
];
export const ZONES = ['Canberra', 'Perth'];
export const TIMES = [
  { value: '2027-02-18 10:00', label: 'Thu 10:00 am' },
  { value: '2027-02-18 20:15', label: 'Thu 8:15 pm' },
  { value: '2027-02-20 11:00', label: 'Sat 11:00 am' },
];
export const DEFAULTS = { request: 'Has everything', zone: 'Canberra', time: '2027-02-18 20:15' };

// Messages, word for word from the spec.
export const HELD_TO_BUYER = 'Not sent yet. Example Perth Fabrication needs these before it can quote: {missing_list}. Everything you entered is kept. Add the missing items and send again.';
export const CONFIRMATION_EMAIL = 'Hi {first_name}, thanks for your request for {job_type_label}. It has everything we need to quote. {pickup_sentence} We will reply by email.';
export const JOB_LABEL = 'a job made to a drawing or spec';

export const fill = (text, values) => text.replace(/\{(\w+)\}/g, (m, k) => (k in values ? values[k] : m));

// ── time zones ──────────────────────────────────────────────────────────

const fmts = {};
function partsAt(zone, ms) {
  const f = fmts[zone] || (fmts[zone] = new Intl.DateTimeFormat('en-AU', {
    timeZone: zone, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric',
  }));
  const o = {};
  for (const p of f.formatToParts(new Date(ms))) o[p.type] = +p.value;
  return { y: o.year, m: o.month, d: o.day, hh: o.hour % 24, mm: o.minute };
}

/** Minutes the zone is ahead of UTC at instant ms. */
export function offsetMinutes(zone, ms) {
  const p = partsAt(zone, ms);
  return Math.round((Date.UTC(p.y, p.m - 1, p.d, p.hh, p.mm) - Math.floor(ms / 6e4) * 6e4) / 6e4);
}

/** "YYYY-MM-DD HH:MM" on the wall clock of a zone to one instant (ms). */
export function zonedToInstant(stampText, zone) {
  const [date, time] = stampText.split(' ');
  const p = parseISODate(date);
  const [hh, mm] = time.split(':').map(Number);
  const wall = Date.UTC(p.y, p.m - 1, p.d, hh, mm);
  const before = offsetMinutes(zone, wall - 864e5 / 2);
  const after = offsetMinutes(zone, wall + 864e5 / 2);
  for (const o of before >= after ? [before, after] : [after, before]) {
    const ms = wall - o * 6e4;
    if (offsetMinutes(zone, ms) == o) return ms;
  }
  return wall - Math.min(before, after) * 6e4;
}

/** Wall clock of instant ms in a zone: { date: 'YYYY-MM-DD', hh, mm }. */
export function wallClock(zone, ms) {
  const p = partsAt(zone, ms);
  const pad = (n) => String(n).padStart(2, '0');
  return { date: p.y + '-' + pad(p.m) + '-' + pad(p.d), hh: p.hh, mm: p.mm };
}

const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** R12: "5:15 pm". */
export const clock12 = (hh, mm) => ((hh + 11) % 12 + 1) + ':' + String(mm).padStart(2, '0') + (hh < 12 ? ' am' : ' pm');

/** R12: "Thu 18 Feb, 5:15 pm" for a wall clock. */
export function stamp(w) {
  const p = parseISODate(w.date);
  return DAYS[weekday(w.date)] + ' ' + p.d + ' ' + MONTHS[p.m - 1] + ', ' + clock12(w.hh, w.mm);
}

/** R8: hours Canberra is ahead of Perth at instant ms. */
export const gapHours = (ms) => (offsetMinutes(CANBERRA, ms) - offsetMinutes(PERTH, ms)) / 60;

/** R9: pickup instant. Desk open Monday to Friday, 8:00 am to before 4:30 pm, Perth time. */
export function pickup(ms) {
  const p = wallClock(PERTH, ms);
  const mins = p.hh * 60 + p.mm;
  const wd = weekday(p.date);
  const workday = wd >= 1 && wd <= 5;
  if (workday && mins >= OPEN_MIN && mins < SHUT_MIN) return { ms, atOnce: true, why: 'open' };
  let day = p.date;
  if (!(workday && mins < OPEN_MIN)) {
    do day = addDays(day, 1); while (weekday(day) % 6 == 0);
  }
  return { ms: zonedToInstant(day + ' 08:00', PERTH), atOnce: false, why: !workday ? 'weekend' : mins < OPEN_MIN ? 'early' : 'late' };
}

/** R10: the pickup sentence. */
export function pickupSentence(pk) {
  if (pk.atOnce) return ESTIMATOR + ', the estimator in Perth, picks this up now: the desk is open.';
  return ESTIMATOR + ', the estimator in Perth, picks this up on ' + stamp(wallClock(PERTH, pk.ms)) + ' Perth time, which is '
    + stamp(wallClock(CANBERRA, pk.ms)) + ' in Canberra.';
}

const HOURS = '(example hours)';
const WHY = {
  open: 'It lands while your desk is open, 8:00 am to 4:30 pm Perth time on weekdays ' + HOURS + '.',
  early: 'It lands before your desk opens at 8:00 am Perth time on weekdays ' + HOURS + '.',
  late: 'It lands after your desk shuts at 4:30 pm Perth time ' + HOURS + ', so it waits for morning.',
  weekend: 'It lands on a weekend, and your desk opens at 8:00 am Perth time on weekdays ' + HOURS + '.',
};

/** "the size or quantity" or "a, b and c". */
export function joinList(items) {
  return items.length < 2 ? items.join('') : items.slice(0, -1).join(', ') + ' and ' + items[items.length - 1];
}

/**
 * The whole result for one choice of inputs (the DEFAULTS shape), as plain sentences.
 * Each key except `say` fills the element with the same data-dm-out name in the demo.
 */
export function result(input) {
  const req = REQUESTS.find((x) => x.value == input.request) || REQUESTS[0];
  const zoneName = ZONES.includes(input.zone) ? input.zone : DEFAULTS.zone;
  const time = TIMES.some((x) => x.value == input.time) ? input.time : DEFAULTS.time;
  const home = zoneName == 'Perth' ? PERTH : CANBERRA;
  const away = zoneName == 'Perth' ? CANBERRA : PERTH;
  const awayName = zoneName == 'Perth' ? 'Canberra' : 'Perth';
  const sent = zonedToInstant(time, home);
  const h = wallClock(home, sent);
  const a = wallClock(away, sent);

  const r = {
    sent: stamp(h) + ' in ' + zoneName,
    other: 'which is ' + (a.date == h.date ? clock12(a.hh, a.mm) : stamp(a)) + ' in ' + awayName,
  };
  if (req.missing.length) {
    // R2, R3 and R5: held at the form; the estimator never sees it.
    const list = joinList(req.missing);
    r.check = 'The form finds ' + list + ' missing, so it holds the request. ' + NAME + ' sees:';
    r.msg = fill(HELD_TO_BUYER, { missing_list: list });
    r.outcome = 'Held until ' + NAME + ' adds ' + list.replace(/^(the|a) /, 'the ');
    r.detail = ESTIMATOR + ' never sees it half done: ' + NAME + ' gets one reminder the next weekday, and it closes after five weekdays (example timings).';
    r.office = 'Nothing until it is complete.';
  } else {
    // R4, R9 and R10: complete, picked up now or at the next opening.
    const pk = pickup(sent);
    r.check = 'Nothing is missing, so ' + NAME + ' sees:';
    r.msg = fill(CONFIRMATION_EMAIL, { first_name: NAME, job_type_label: JOB_LABEL, pickup_sentence: pickupSentence(pk) });
    r.outcome = pk.atOnce ? ESTIMATOR + ' picks it up straight away' : ESTIMATOR + ' picks it up ' + stamp(wallClock(PERTH, pk.ms)) + ' Perth time';
    r.detail = WHY[pk.why];
    r.office = 'Price the job.';
  }
  r.say = r.outcome + '. Office: ' + r.office;
  return r;
}
