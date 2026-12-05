// Removalist worked example, simple pattern: pick the access at pick-up, a bulky item and
// whether the date is tied to a settlement; see how many things need checking, the one email
// the customer gets, and what the estimator and office do next.
// Pure functions only. Follows rules R6 to R11 of content/removalists.workflow.json, with the
// rest of the brief held at the spec's sample values (three bedrooms, ground level and truck at
// the door at delivery, flexible by a few days, Fri 14 May 2027).
// The verdict thresholds are example values the business sets, not industry facts (R1, R9).

import { formatDate } from './kit.js';

export const NAME = 'Tanvi';
export const MOVE_DATE = '2027-05-14';

// The three questions. Values are what the buttons say and what the logic reads.
export const ACCESS = ['Easy access', 'Stairs inside', 'Lift', 'Restricted parking'];
export const BULKY = ['None', 'Piano', 'Pool table'];
export const DATES = ['Flexible', 'Settlement day'];
export const DEFAULTS = { access: 'Stairs inside', bulky: 'Piano', date: 'Flexible' };

// Each access button as the spec's two pick-up choices (level, parking).
export const ACCESS_SPEC = {
  'Easy access': { level: 'Ground level, no steps', parking: 'Truck at the door' },
  'Stairs inside': { level: 'Stairs inside', parking: 'Truck at the door' },
  Lift: { level: 'Lift', parking: 'Truck at the door' },
  'Restricted parking': { level: 'Ground level, no steps', parking: 'Parking restricted' },
};
export const DATE_SPEC = { Flexible: 'No', 'Settlement day': 'Yes' };

// Messages ready_message, confirm_message and photo_message, word for word from the spec.
export const MESSAGES = {
  ready: 'Hi {first_name}, thanks for your move brief. We have what we need and will send a written quote for {move_date}.',
  confirm: 'Hi {first_name}, thanks for your move brief. Before we send a written quote we need to confirm: {topics}. We will contact you to go through them.',
  photos: 'Hi {first_name}, thanks for your move brief. To quote properly we would like photos or a short video of: {photo_topics}. Reply with them when you can. Nothing is booked yet.',
};
export const VERDICTS = {
  ready: 'Ready to quote from this brief',
  confirm: 'Quote after confirming the flagged items',
  photos: 'Ask for photos or a video walk-through first',
};

export const fill = (text, values) => text.replace(/\{(\w+)\}/g, (m, k) => (k in values ? values[k] : m));

/** "Fri 14 May 2027" */
export const day = (iso) => formatDate(iso, { short: true });

/**
 * R6 to R8 and R10: the checks for one choice of inputs, in flag order. Each has a topic for
 * the email, or null (the "bulky items and stairs" check has none). Notes never change the
 * verdict, so they are left out here.
 */
export function checks(input) {
  const a = ACCESS_SPEC[input.access];
  const out = [];
  if (a.level == 'Stairs inside') out.push({ key: 'stairs', topic: 'the stairs at pick-up' });
  if (a.level == 'Lift') out.push({ key: 'lift', topic: 'the lift at pick-up' });
  if (a.parking == 'Parking restricted') out.push({ key: 'restricted', topic: 'truck parking at pick-up' });
  if (input.bulky != 'None') {
    out.push({ key: 'bulky', topic: 'your bulky items (' + input.bulky + ')' });
    if (a.level == 'Stairs inside') out.push({ key: 'bulky_stairs', topic: null });
  }
  if (DATE_SPEC[input.date] == 'Yes') out.push({ key: 'date_tied', topic: 'your settlement or lease date', date: true });
  // R8: a Saturday or Sunday move adds only a note; the example date is a Friday.
  return out;
}

/** R9: the tier from the number of checks (example thresholds: 0, 1 or 2, 3 or more). */
export const tierFor = (n) => (n == 0 ? 'ready' : n <= 2 ? 'confirm' : 'photos');

const COUNT_WORDS = ['nothing', 'one thing', 'two things', 'three things', 'four things'];

/** Each check in everyday words, for the count line. */
export function plainName(check, bulky) {
  const item = 'the ' + bulky.toLowerCase();
  return { stairs: 'the stairs', lift: 'the lift', restricted: 'truck parking', bulky: item,
    bulky_stairs: item + ' on the stairs', date_tied: 'the settlement date' }[check.key];
}

/** "three things to check: the stairs, the piano and the piano on the stairs" */
export function countLine(list, bulky) {
  if (!list.length) return 'nothing to check';
  const names = list.map((x) => plainName(x, bulky));
  const joined = names.length == 1 ? names[0] : names.slice(0, -1).join(', ') + ' and ' + names[names.length - 1];
  return COUNT_WORDS[list.length] + ' to check: ' + joined;
}

/**
 * The whole result for one choice of inputs (the DEFAULTS shape), as plain sentences.
 * Each key except `say` and `tier` fills the element with the same data-dm-out name in the demo.
 */
export function result(input) {
  const i = {
    access: ACCESS.includes(input.access) ? input.access : DEFAULTS.access,
    bulky: BULKY.includes(input.bulky) ? input.bulky : DEFAULTS.bulky,
    date: DATES.includes(input.date) ? input.date : DEFAULTS.date,
  };
  const c = checks(i);
  const tier = tierFor(c.length);
  const topics = c.filter((x) => x.topic);
  const text = fill(MESSAGES[tier], {
    first_name: NAME,
    move_date: day(MOVE_DATE),
    topics: topics.map((x) => x.topic).join('; '),
    photo_topics: topics.filter((x) => !x.date).map((x) => x.topic).join('; '),
  });
  const r = { tier, count: countLine(c, i.bulky), text, outcome: VERDICTS[tier] };
  if (tier == 'ready') {
    r.detail = 'The estimator writes the quote straight from the brief, with no call or photos needed.';
    r.office = 'Send the written quote.';
  } else if (tier == 'confirm') {
    r.detail = 'The estimator settles ' + (c.length == 1 ? 'the flagged item' : 'both flagged items') + ' with ' + NAME + ', then the written quote goes out.';
    r.office = 'Call ' + NAME + ' to go through ' + (c.length == 1 ? 'it.' : 'them.');
  } else {
    r.detail = 'The estimator quotes once the photos are in, so nothing is quoted blind.';
    r.office = 'Phone ' + NAME + ' if no photos come after one follow-up.';
  }
  r.say = 'The brief flags ' + r.count + '. ' + r.outcome + '. Office: ' + r.office;
  return r;
}
