// Perth worked example: quote-request completeness gate and the two-clock pickup time.
// Pure functions only. Implements rules R1 to R14 of content/perth.workflow.json.
// Desk hours, the checklist, the job types and the hold period are example values the business sets.
// Time zones come from the platform's Intl support (IANA rules), never from a fixed offset.

import { addDays, parseISODate, weekday } from './kit.js';

export const BUSINESS = 'Example Perth Fabrication';
export const BUYER_COMPANY = 'Example Buyer Pty Ltd';
export const FIRST_NAME = 'Jordan';
export const ESTIMATOR = 'Sam';
export const MIN_DATE = '2026-01-01';
export const MAX_DATE = '2030-12-31';
export const PERTH = 'Australia/Perth';
export const CANBERRA = 'Australia/Canberra';

// Input options, word for word from the spec.
export const FILLED = ['Filled in', 'Left blank'];
export const METHODS = ['Email', 'Phone', 'Neither'];
export const JOBS = ['Not chosen', 'Supply only', 'Supply and install', 'Made to a drawing or spec', 'Repair or maintenance'];
export const SITES = ['Not given', 'Perth metro', 'Elsewhere in WA', 'Outside WA'];
export const DRAWINGS = ['Attached', 'Not attached'];
export const ZONES = ['Canberra', 'Perth'];

// The checklist, in checklist_order, with the spec's labels, options and missing_labels.
export const CHECKLIST = [
  { id: 'company_name', label: 'Company name', options: FILLED, missing: 'company name' },
  { id: 'contact_name', label: 'Contact name', options: FILLED, missing: 'contact name' },
  { id: 'contact_method', label: 'How to reach the buyer', options: METHODS, missing: 'a phone number or an email address' },
  { id: 'job_type', label: 'Type of job', options: JOBS, missing: 'the type of job' },
  { id: 'size_or_quantity', label: 'Size or quantity', options: FILLED, missing: 'the size or quantity' },
  { id: 'site_location', label: 'Delivery or site location', options: SITES, missing: 'the delivery or site location' },
  { id: 'needed_by', label: 'Date the buyer needs it by', options: FILLED, missing: 'the date it is needed by' },
  { id: 'drawing', label: 'Drawing or specification', options: DRAWINGS, missing: 'a drawing or specification' },
];

export const DEFAULTS = {
  company_name: 'Filled in', contact_name: 'Filled in', contact_method: 'Email', job_type: 'Made to a drawing or spec',
  size_or_quantity: 'Filled in', site_location: 'Perth metro', needed_by: 'Filled in', drawing: 'Attached',
  requester_zone: 'Canberra', submitted_date: '2027-02-18', submitted_time: '20:15',
};

const DRAWING_JOB = 'Made to a drawing or spec';

// Messages, word for word from the spec.
export const HELD_TO_BUYER = 'Not sent yet. Example Perth Fabrication needs these before it can quote: {missing_list}. Everything you entered is kept. Add the missing items and send again.';
export const CONFIRMATION = 'Hi {first_name}, thanks for your request for {job_type_label}. It has everything we need to quote. {pickup_sentence} ';
export const BY_EMAIL = 'We will reply by email.';
export const BY_PHONE = 'We will call you on the number you gave.';
export const ESTIMATOR_TASK = 'Quote request from {company}: {job_type_label}, {size_note}, site {site_location}, needed by date given. {location_note}';
export const HELD_REMINDER = 'Hi {first_name}, your quote request is still on hold at Example Perth Fabrication. We still need: {missing_list}. Reply with these and we will pick it up.';
export const CLOCK_HELD = 'Held at the gate. The clock starts when the request is complete.';
export const CLOCK_NO_TIME = 'Enter a date and time';
export const NO_HOLIDAYS = 'Public holidays are not modelled in this example.';
export const NOTE_WA = 'Check travel or freight to the site before pricing.';
export const NOTE_OUTSIDE = 'Check interstate freight before pricing.';

export const fill = (text, values) => text.replace(/\{(\w+)\}/g, (m, k) => (k in values ? values[k] : m));

/** "a, b and c": commas, with "and" before the last. */
export function joinList(items) {
  if (items.length < 2) return items.join('');
  return items.slice(0, -1).join(', ') + ' and ' + items[items.length - 1];
}

/** The spec gives "a job made to a drawing or spec" as its example; the other job types are lower-cased. */
export const jobLabel = (job) => (job == DRAWING_JOB ? 'a job made to a drawing or spec' : String(job).toLowerCase());

/** R6: estimator note by location, or ''. Never blocks. */
export const locationNote = (site) => (site == 'Elsewhere in WA' ? NOTE_WA : site == 'Outside WA' ? NOTE_OUTSIDE : '');

/** R2: is this checklist item missing? */
export function isMissing(id, s) {
  const v = s[id];
  if (id == 'contact_method') return v == 'Neither' || !METHODS.includes(v);
  if (id == 'job_type') return v == 'Not chosen' || !JOBS.includes(v);
  if (id == 'site_location') return v == 'Not given' || !SITES.includes(v);
  if (id == 'drawing') return s.job_type == DRAWING_JOB && v != 'Attached';
  return v != 'Filled in';
}

/** R2: is the drawing item asked for at all? Only for jobs made to a drawing or spec. */
export const drawingNeeded = (s) => s.job_type == DRAWING_JOB;

/** R2 and R3: missing labels in checklist order. */
export const missingItems = (s) => CHECKLIST.filter((c) => isMissing(c.id, s)).map((c) => c.missing);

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

/** Valid "HH:MM" (seconds, if a browser adds them, are ignored) to [h, m], else null. */
export function parseTime(t) {
  const m = /^([01]\d|2[0-3]):([0-5]\d)(:[0-5]\d(\.\d+)?)?$/.exec(String(t || ''));
  return m ? [+m[1], +m[2]] : null;
}

/** R11: the submitted date must be a real date inside the input's range. */
export const validDate = (d) => !!parseISODate(d) && d >= MIN_DATE && d <= MAX_DATE;

/**
 * A wall-clock date and time in a zone to one instant (ms). A time that does not exist
 * (the hour skipped when daylight saving starts) comes out one hour later, and a time
 * that happens twice (when it ends) is read as the first one.
 */
export function zonedToInstant(date, time, zone) {
  const p = parseISODate(date);
  const t = parseTime(time);
  if (!p || !t) return null;
  const wall = Date.UTC(p.y, p.m - 1, p.d, t[0], t[1]);
  const before = offsetMinutes(zone, wall - 864e5 / 2);
  const after = offsetMinutes(zone, wall + 864e5 / 2);
  for (const o of before >= after ? [before, after] : [after, before]) {
    const ms = wall - o * 6e4;
    if (offsetMinutes(zone, ms) == o) return ms;
  }
  return wall - Math.min(before, after) * 6e4;
}

/** Wall clock of instant ms in a zone: { date: 'YYYY-MM-DD', hh, mm, offset }. */
export function wallClock(zone, ms) {
  const p = partsAt(zone, ms);
  const pad = (n) => String(n).padStart(2, '0');
  return { date: p.y + '-' + pad(p.m) + '-' + pad(p.d), hh: p.hh, mm: p.mm, offset: offsetMinutes(zone, ms) };
}

/** AWST for Perth; AEST or AEDT for Canberra, read from the offset the zone rules give. */
export function abbr(zone, offset) {
  if (zone == PERTH) return 'AWST';
  return offset == 660 ? 'AEDT' : offset == 600 ? 'AEST' : 'UTC' + (offset < 0 ? '-' : '+') + Math.abs(offset) / 60;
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

/** "Thu 18 Feb, 5:15 pm AWST" for an instant in a zone. */
export function at(zone, ms) {
  const w = wallClock(zone, ms);
  return stamp(w) + ' ' + abbr(zone, w.offset);
}

export const OPEN_MIN = 8 * 60;
export const SHUT_MIN = 16 * 60 + 30;

/** R9: pickup instant for a Perth wall clock. Desk open Monday to Friday, 8:00 am to before 4:30 pm. */
export function pickup(ms) {
  const p = wallClock(PERTH, ms);
  const mins = p.hh * 60 + p.mm;
  const wd = weekday(p.date);
  const weekdayNow = wd >= 1 && wd <= 5;
  if (weekdayNow && mins >= OPEN_MIN && mins < SHUT_MIN) return { ms, atOnce: true, why: 'open' };
  let day = p.date;
  if (!(weekdayNow && mins < OPEN_MIN)) {
    do day = addDays(day, 1); while (weekday(day) % 6 == 0);
  }
  const why = !weekdayNow ? 'weekend' : mins < OPEN_MIN ? 'early' : 'late';
  return { ms: zonedToInstant(day, '08:00', PERTH), atOnce: false, why };
}

/** R5: the next weekday after the day it was held, at 8:00 am Perth time. */
export function reminderAt(ms) {
  let day = wallClock(PERTH, ms).date;
  do day = addDays(day, 1); while (weekday(day) % 6 == 0);
  return zonedToInstant(day, '08:00', PERTH);
}

export const DESK_STATE = {
  open: 'open (Perth time is between 8:00 am and 4:30 pm on a weekday)',
  early: 'closed (Perth time is before 8:00 am)',
  late: 'closed (Perth time is after 4:30 pm)',
  weekend: 'closed (it is the weekend in Perth)',
};

/** R10: the pickup sentence. Perth and Canberra stamps without abbreviations. */
export function pickupSentence(pk) {
  if (pk.atOnce) return ESTIMATOR + ', the estimator in Perth, picks this up now: the desk is open.';
  return ESTIMATOR + ', the estimator in Perth, picks this up on ' + stamp(wallClock(PERTH, pk.ms)) + ' Perth time, which is '
    + stamp(wallClock(CANBERRA, pk.ms)) + ' in Canberra.';
}

/**
 * Runs the whole example for one set of inputs.
 * Returns plain data: gate, missing, messages, and clock (null when held or no valid time).
 */
export function run(input) {
  const s = { ...DEFAULTS, ...input };
  const missing = missingItems(s);
  const gate = missing.length ? 'held' : 'complete';
  const zone = s.requester_zone == 'Perth' ? PERTH : CANBERRA;
  const ok = validDate(s.submitted_date) && !!parseTime(s.submitted_time);
  const sent = ok ? zonedToInstant(s.submitted_date, s.submitted_time, zone) : null;
  const r = { gate, missing, valid: ok, sent, clock: null, clockText: '', messages: [], task: '', note: locationNote(s.site_location) };
  const list = joinList(missing);

  if (gate == 'held') {
    r.clockText = CLOCK_HELD;
    r.messages.push({ id: 'held_to_buyer', text: fill(HELD_TO_BUYER, { missing_list: list }) });
    r.reminder = { text: fill(HELD_REMINDER, { first_name: FIRST_NAME, missing_list: list }), ms: ok ? reminderAt(sent) : null };
    return r;
  }

  const job = jobLabel(s.job_type);
  let sentence = '';
  if (ok) {
    const pk = pickup(sent);
    const cSent = wallClock(CANBERRA, sent);
    const pSent = wallClock(PERTH, sent);
    sentence = pickupSentence(pk);
    r.clock = {
      sentPerth: at(PERTH, sent),
      sentCanberra: at(CANBERRA, sent),
      gapHours: (cSent.offset - pSent.offset) / 60,
      deskState: DESK_STATE[pk.why],
      atOnce: pk.atOnce,
      pickupMs: pk.ms,
      pickupPerth: at(PERTH, pk.ms),
      pickupCanberra: at(CANBERRA, pk.ms),
      sentence,
      perthMinutes: pSent.hh * 60 + pSent.mm,
      pickupMinutes: wallClock(PERTH, pk.ms).hh * 60 + wallClock(PERTH, pk.ms).mm,
    };
    r.clock.gap = 'Canberra is ' + r.clock.gapHours + ' hours ahead of Perth at this time of year.';
  } else {
    r.clockText = CLOCK_NO_TIME;
  }
  const base = fill(CONFIRMATION, { first_name: FIRST_NAME, job_type_label: job, pickup_sentence: sentence });
  r.messages.push({
    id: s.contact_method == 'Phone' ? 'confirmation_phone' : 'confirmation_email',
    text: base.replace(/ {2,}/g, ' ') + (s.contact_method == 'Phone' ? BY_PHONE : BY_EMAIL),
  });
  r.task = fill(ESTIMATOR_TASK, {
    company: BUYER_COMPANY, job_type_label: job, size_note: 'size or quantity as given',
    site_location: s.site_location, location_note: r.note,
  }).trim();
  return r;
}

// The 24 hour dial, midnight at the top, centre 110, 110 in the drawing's units. Returns [x, y] as strings to one decimal.
// Only four hours are labelled on each ring so the labels stay large enough to read on a phone.
export const DIAL_HOURS = [0, 6, 12, 18];
export const DIAL_OUTER_R = 78;
export const DIAL_INNER_R = 46;
export function dialPoint(hours, r) {
  const a = hours * Math.PI / 12;
  const f = (v) => (Math.round(v * 10) / 10 + 0).toFixed(1);
  return [f(110 + r * Math.sin(a)), f(110 - r * Math.cos(a))];
}
// Inner ring is Canberra time: Canberra hour h sits where Perth shows h minus the gap.
export const innerLabelPoints = (gapHours) => DIAL_HOURS.map((hr) => dialPoint(hr - gapHours, DIAL_INNER_R));

// One line under the checklist, so a change shows next to the controls on a narrow screen.
export function gateLine(missing) {
  const n = missing.length;
  return n ? n + (n == 1 ? ' item is' : ' items are') + ' missing, so the gate holds the request.' : 'Nothing is missing, so the request passes the gate.';
}
