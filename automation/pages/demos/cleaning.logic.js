// Cleaning worked example, simple pattern: pick the type of clean, the size and how the team
// gets in; see the brief your office gets, whether it can quote straight away, and what is left to ask.
// Pure functions only. Follows rules R2, R3, R5, R6 and R7 of content/cleaning.workflow.json,
// with pets, alarm, parking and add-ons held at "none" so the three choices carry the idea.
// The size limit for "Photos or visit first" and the frequencies are example values the business sets.

export const NAME = 'Sam';

// The three questions. Values are the spec's options; labels are what the buttons say.
export const SERVICES = [
  { value: 'Regular home clean', label: 'Regular home' },
  { value: 'End of lease clean', label: 'End of lease' },
  { value: 'Commercial clean', label: 'Commercial' },
];
export const SIZES = [
  { value: 'Typical', label: 'Typical size' },
  { value: 'Very large', label: 'Very large' },
];
// Each key value is short for the spec option in `spec` (the static page may not say "hidden").
export const KEYS = [
  { value: 'Someone on site', label: 'Someone is there', spec: 'Someone on site' },
  { value: 'Lockbox', label: 'Lockbox', spec: 'Lockbox or hidden key' },
  { value: 'Agent', label: 'Agent or manager', spec: 'Key with agent or building manager' },
];
export const DEFAULTS = { service: 'Regular home clean', size: 'Typical', key: 'Lockbox' };

// R2: each type's default frequency (example values).
export const FREQUENCY = { 'Regular home clean': 'Fortnightly', 'End of lease clean': 'One-off', 'Commercial clean': 'Three nights a week' };

// What each size button stands for, in the spec's own options (R3). "Very large" meets the R6 limit.
export const SIZE_INPUTS = {
  home: {
    Typical: { bedrooms: '3', bathrooms: '2', storeys: 'Two storeys' },
    'Very large': { bedrooms: '5 or more', bathrooms: '3', storeys: 'Three or more storeys' },
  },
  commercial: {
    Typical: { area: '100 to 300 square metres', toilets: '3 to 5' },
    'Very large': { area: 'Over 1000 square metres', toilets: '6 or more' },
  },
};

// R7 questions in their fixed order, each as the short thing the office still needs.
export const NEEDS = {
  Lockbox: 'the lockbox code',
  Agent: "the key holder's details",
  size_home: 'photos or a floor plan',
  height: 'what is at height',
  size_commercial: 'a floor plan and a site visit',
  eol_report: 'the entry condition report',
  eol_dates: 'the move-out and key return dates',
  commercial_site: "the building's hours and rules for cleaners",
};

const pick = (list, v) => (list.some((x) => x.value == v) ? v : null);
const WORDS = ['no', 'one', 'two', 'three', 'four', 'five', 'six'];
const join = (xs) => (xs.length < 2 ? xs.join('') : xs.slice(0, -1).join(', ') + ' and ' + xs[xs.length - 1]);

/** R5: the size line. */
export function sizeLine(service, size) {
  if (service == 'Commercial clean') {
    const c = SIZE_INPUTS.commercial[size];
    return c.area + ', ' + c.toilets + ' toilets';
  }
  const h = SIZE_INPUTS.home[size];
  const bed = h.bedrooms == '5 or more' ? '5 or more bedrooms' : h.bedrooms + ' bedrooms';
  const bath = h.bathrooms + (h.bathrooms == '1' ? ' bathroom' : ' bathrooms');
  return bed + ', ' + bath + ', ' + h.storeys.toLowerCase();
}

/** R7: the ids of the questions still to ask, in order. R6: the status. */
export function scope(input) {
  const service = pick(SERVICES, input.service) || DEFAULTS.service;
  const size = pick(SIZES, input.size) || DEFAULTS.size;
  const key = pick(KEYS, input.key) || DEFAULTS.key;
  const commercial = service == 'Commercial clean';
  const large = size == 'Very large';
  const qs = [];
  if (key != 'Someone on site') qs.push(key);
  if (large) qs.push(commercial ? 'size_commercial' : 'size_home');
  if (large && !commercial) qs.push('height');
  if (service == 'End of lease clean') qs.push('eol_report', 'eol_dates');
  if (commercial) qs.push('commercial_site');
  const status = large ? 'Photos or visit first' : qs.length ? 'Quote after answers' : 'Ready to quote';
  return { service, size, key, commercial, qs, status };
}

const KEY_LINE = {
  'Someone on site': 'Someone is there to let the team in.',
  Lockbox: 'Key in a lockbox.',
  Agent: 'Key with the agent or building manager.',
};

/**
 * The whole result for one choice of inputs (the DEFAULTS shape), as plain sentences.
 * Each key except `say` fills the element with the same data-dm-out name in the demo.
 */
export function result(input) {
  const s = scope(input);
  const r = {
    brief: s.service + ', ' + FREQUENCY[s.service].toLowerCase() + '. ' + sizeLine(s.service, s.size) + '. ' + KEY_LINE[s.key],
  };
  const n = s.qs.length;
  if (s.status == 'Photos or visit first') {
    const rest = n - 1;
    r.outcome = 'Photos or visit first';
    r.detail = s.commercial
      ? 'A site this size is above the example limit, so ' + NAME + ' is asked for a floor plan and a site visit before any quote.'
      : 'A place this size is above the example limit, so ' + NAME + ' is asked for photos or a floor plan, or a short visit.';
    r.office = (s.commercial ? 'Visit the site' : 'Check the photos or visit')
      + ', ask the ' + WORDS[rest] + ' other question' + (rest == 1 ? '' : 's') + ' on the brief, then quote.';
  } else if (n) {
    r.outcome = 'Quote after ' + WORDS[n] + ' answer' + (n == 1 ? '' : 's');
    r.detail = 'The brief lists the ' + (n == 1 ? 'one thing' : WORDS[n] + ' things') + ' still missing: ' + join(s.qs.map((q) => NEEDS[q])) + '.';
    r.office = 'Ask ' + NAME + ', then write the quote.';
  } else {
    r.outcome = 'Ready to quote';
    r.detail = 'Everything you need is in the brief, so there is nothing to chase.';
    r.office = 'Write the quote.';
  }
  r.say = r.outcome + '. Office: ' + r.office;
  return r;
}
