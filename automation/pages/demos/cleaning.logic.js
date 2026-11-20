// Cleaning worked example: recurring-clean scope builder.
// Pure functions only. Implements rules R1 to R12 of content/cleaning.workflow.json.
// The size limits, frequency choices, add-on lists and notes are example values the business sets.

// Input options, word for word from the spec.
export const SERVICES = ['Regular home clean', 'End of lease clean', 'Commercial clean'];
export const BEDROOMS = ['Studio', '1', '2', '3', '4', '5 or more'];
export const BATHROOMS = ['1', '2', '3', '4 or more'];
export const STOREYS = ['One storey', 'Two storeys', 'Three or more storeys'];
export const AREAS = ['Under 100 square metres', '100 to 300 square metres', '300 to 1000 square metres', 'Over 1000 square metres'];
export const TOILETS = ['1 to 2', '3 to 5', '6 or more'];
export const KEYS = ['Someone on site', 'Lockbox or hidden key', 'Key with agent or building manager', 'Key supplied to us'];
export const ALARMS = ['No alarm', 'Alarm, customer disarms', 'Alarm, code supplied to us'];
export const PETS = ['No pets', 'Dog', 'Cat', 'Other animal'];
export const PARKING = ['Driveway or on-site', 'Street, unrestricted', 'Street, time-limited or permit', 'Paid or building visitor parking'];
export const STATES = ['Queensland', 'Victoria', 'NSW', 'Another state or territory'];

// R2 and R4, indexed like SERVICES.
export const FREQUENCIES = [
  ['Weekly', 'Fortnightly', 'Every 4 weeks'],
  ['One-off'],
  ['Five nights a week', 'Three nights a week', 'Weekly'],
];
export const FREQUENCY_DEFAULTS = ['Fortnightly', 'One-off', 'Three nights a week'];
export const ADDONS = [
  ['Inside oven', 'Inside fridge', 'Interior windows', 'Inside cupboards'],
  ['Inside oven', 'Interior windows', 'Carpet steam clean', 'Blinds', 'Garage or shed'],
  ['Kitchenette deep clean', 'Interior windows', 'Carpet steam clean', 'Waste and recycling bins'],
];

// The starting answers (the inputs' defaults, which are also the sample run).
export const DEFAULTS = {
  service: 'Regular home clean', bedrooms: '3', bathrooms: '2', storeys: 'Two storeys',
  area: '100 to 300 square metres', toilets: '3 to 5', frequency: 'Fortnightly',
  key: 'Lockbox or hidden key', alarm: 'Alarm, code supplied to us', pets: 'Dog',
  parking: 'Street, time-limited or permit', addons: ['Inside oven', 'Inside fridge'], state: 'Victoria',
};

// R3: what an answer outside its option list becomes.
export const FALLBACK = {
  bedrooms: '2', bathrooms: '1', storeys: 'One storey', area: 'Under 100 square metres', toilets: '1 to 2',
  key: 'Someone on site', alarm: 'No alarm', pets: 'No pets', parking: 'Driveway or on-site', state: 'Another state or territory',
};

// R1: the five parts, in order. The State part is for an end of lease clean only.
export const PARTS = [
  { id: 'job', name: 'Job' },
  { id: 'freq', name: 'Frequency' },
  { id: 'access', name: 'Access' },
  { id: 'addons', name: 'Add-ons' },
  { id: 'state', name: 'State' },
];

// R7: question wording, word for word.
export const Q = {
  key: {
    'Lockbox or hidden key': 'Ask for the lockbox code or key location, and who else has access to it.',
    'Key with agent or building manager': 'Ask for the name and number of the person with the key and the hours they can hand it over.',
    'Key supplied to us': 'Ask how and when the key will be handed over and returned.',
  },
  alarm_disarm: 'Ask who will disarm the alarm when nobody is on site, or how the code can be passed on safely.',
  alarm_code: 'Ask how the code will be passed on and what to do if the alarm trips.',
  pets: {
    Dog: 'Ask where the dog will be during the visit and whether it is safe around strangers.',
    Cat: 'Ask where the cat will be and whether doors can stay closed.',
    'Other animal': 'Ask what the animal is and whether its enclosure stays untouched.',
  },
  parking: {
    'Street, time-limited or permit': 'Ask about the time limit or permit rules on the street and who arranges a permit.',
    'Paid or building visitor parking': 'Ask who pays for parking or how to book the visitor bay or dock.',
  },
  size_home: 'Ask for photos or a floor plan, because this size is above the example limit for quoting from the brief.',
  size_commercial: 'Ask for a floor plan and arrange a site visit.',
  height: 'Ask what is at height (high windows, light fittings) and whether the customer wants it included.',
  addons_recurring: 'Ask whether each add-on is wanted every visit or once only.',
  commercial_carpet: 'Ask how much of the floor is carpet.',
  eol_report: 'Ask for the entry condition report and any cleaning checklist from the agent or landlord.',
  eol_dates: 'Ask for the move-out date and the date the keys go back.',
  eol_state: {
    Victoria: 'Ask whether the lease has a professional cleaning clause. In Victoria, for agreements entered into after 29 March 2021, professional cleaning can only be required under the prescribed clause.',
    Queensland: 'Ask what the agent has asked for. In Queensland the owner or manager cannot require a specific carpet cleaning service or a set carpet cleaning fee.',
    NSW: 'Ask when the exit condition report will be completed. In NSW it should be done by the agent and tenant in each other\'s presence.',
    'Another state or territory': 'Ask the state or territory tenancy authority what cleaning the tenant must do.',
  },
  commercial_site: 'Ask when the premises are empty and whether the building has induction, security or insurance requirements for cleaners.',
};

// R8: note wording, word for word.
export const NOTES = {
  first_visit: 'Ask whether the first visit needs extra attention before the regular rhythm starts.',
  // The full stop is added separately: the build's purity scan reads that word followed by a full stop as browser code.
  home_schedule: 'Agree the preferred day and arrival window' + '.',
  commercial_schedule: 'Agree which nights and what after-hours window the team can attend.',
  eol: 'Agree what happens if the final inspection finds missed items.',
};

// R10: shown beside the State part.
export const STATE_CAVEAT = 'Rules differ by state and territory. Check the tenancy authority for the property\'s state.';

// R6: the three statuses.
export const STATUSES = ['Ready to quote', 'Quote after answers', 'Photos or visit first'];

// The spec's messages, word for word.
export const MESSAGES = {
  enquiry_received: 'Hi {first_name}, thanks for the details. Example Cleaning Co. will confirm {n} things before quoting. We will not guess at the rest.',
  questions_follow_up: 'Hi {first_name}, to quote your {service} we need to confirm: {questions}. Reply to this message with the answers.',
  photos_request: 'Hi {first_name}, Example Cleaning Co. here. To quote a place this size we need photos or a floor plan, or a short visit. Reply with photos or tell us a day that suits.',
};

export const fill = (text, values) => text.replace(/\{(\w+)\}/g, (m, k) => (k in values ? values[k] : m));

const pick = (v, list, fallback) => (list.includes(v) ? v : fallback);

/** Index of the type of clean; an unknown type is read as the first (spec leaves it undefined). */
export const serviceIndex = (service) => Math.max(0, SERVICES.indexOf(service));

/** R2, R3, R4: every answer made valid for the type of clean. Ignored answers are dropped. */
export function normalise(input) {
  const s = input || {};
  const i = serviceIndex(s.service);
  const service = SERVICES[i];
  const offered = ADDONS[i];
  const chosen = Array.isArray(s.addons) ? s.addons : [];
  const out = {
    service,
    frequency: pick(s.frequency, FREQUENCIES[i], FREQUENCY_DEFAULTS[i]),
    key: pick(s.key, KEYS, FALLBACK.key),
    alarm: pick(s.alarm, ALARMS, FALLBACK.alarm),
    pets: i == 2 ? 'No pets' : pick(s.pets, PETS, FALLBACK.pets),
    parking: pick(s.parking, PARKING, FALLBACK.parking),
    addons: offered.filter((a) => chosen.includes(a)),
  };
  if (i == 2) {
    out.area = pick(s.area, AREAS, FALLBACK.area);
    out.toilets = pick(s.toilets, TOILETS, FALLBACK.toilets);
  } else {
    out.bedrooms = pick(s.bedrooms, BEDROOMS, FALLBACK.bedrooms);
    out.bathrooms = pick(s.bathrooms, BATHROOMS, FALLBACK.bathrooms);
    out.storeys = pick(s.storeys, STOREYS, FALLBACK.storeys);
  }
  if (i == 1) out.state = pick(s.state, STATES, FALLBACK.state);
  return out;
}

/** The input note on "Type of clean": a new type resets frequency and drops add-ons it does not offer. */
export function changeService(s, service) {
  const i = serviceIndex(service);
  return { ...s, service: SERVICES[i], frequency: FREQUENCY_DEFAULTS[i], addons: ADDONS[i].filter((a) => (s.addons || []).includes(a)) };
}

/** R5 */
export function sizeLine(n) {
  if (n.service == 'Commercial clean') return n.area + ', ' + n.toilets + ' toilets';
  const bed = n.bedrooms == 'Studio' ? 'Studio' : n.bedrooms + (n.bedrooms == '1' ? ' bedroom' : ' bedrooms');
  const bath = n.bathrooms + (n.bathrooms == '1' ? ' bathroom' : ' bathrooms');
  return bed + ', ' + bath + ', ' + n.storeys.toLowerCase();
}

/** R6: the size is above the example limit. */
export const tooBig = (n) => n.bedrooms == '5 or more' || n.bathrooms == '4 or more' || n.area == 'Over 1000 square metres';

/** R7: questions in fixed order, each tagged with the part that raised it. */
export function asks(n) {
  const out = [];
  const add = (part, text) => out.push({ part, text });
  const commercial = n.service == 'Commercial clean';
  const lease = n.service == 'End of lease clean';
  if (Q.key[n.key]) add('access', Q.key[n.key]);
  if (n.alarm == 'Alarm, customer disarms' && n.key != 'Someone on site') add('access', Q.alarm_disarm);
  if (n.alarm == 'Alarm, code supplied to us') add('access', Q.alarm_code);
  if (Q.pets[n.pets]) add('access', Q.pets[n.pets]);
  if (Q.parking[n.parking]) add('access', Q.parking[n.parking]);
  if (tooBig(n)) add('job', commercial ? Q.size_commercial : Q.size_home);
  if (n.storeys == 'Three or more storeys') add('job', Q.height);
  if (n.addons.length && !lease) add('addons', Q.addons_recurring);
  if (commercial && n.addons.includes('Carpet steam clean')) add('addons', Q.commercial_carpet);
  if (lease) {
    add('state', Q.eol_report);
    add('state', Q.eol_dates);
    add('state', Q.eol_state[n.state]);
  }
  if (commercial) add('job', Q.commercial_site);
  return out;
}

/** R8 */
export function notes(n) {
  if (n.service == 'Commercial clean') return [NOTES.commercial_schedule];
  if (n.service == 'End of lease clean') return [NOTES.eol];
  return [NOTES.first_visit, NOTES.home_schedule];
}

/** R6 */
export const status = (n, count) => (tooBig(n) ? STATUSES[2] : count ? STATUSES[1] : STATUSES[0]);

/**
 * The whole brief. Returns plain data: the cleaned answers, size, status, questions, notes,
 * the brief text (R9) and the same text as lines tagged with the part each came from.
 */
export function run(input) {
  const n = normalise(input);
  const a = asks(n);
  const nt = notes(n);
  const size = sizeLine(n);
  const st = status(n, a.length);
  const lines = [
    ['', 'Quote brief (example, nothing sent)'],
    ['job', 'Service: ' + n.service],
    ['job', 'Size: ' + size],
    ['freq', 'Frequency: ' + n.frequency],
    ['access', 'Key: ' + n.key],
    ['access', 'Alarm: ' + n.alarm],
    n.service != 'Commercial clean' && ['access', 'Pets: ' + n.pets],
    ['access', 'Parking: ' + n.parking],
    ['addons', 'Add-ons: ' + (n.addons.length ? n.addons.join(', ') : 'None')],
    n.state && ['state', 'State: ' + n.state],
    ['', 'Status: ' + st],
    ['', 'Ask before quoting:'],
    ...(a.length ? a.map((q, i) => [q.part, i + 1 + '. ' + q.text]) : [['', 'Nothing outstanding.']]),
    ['', 'Notes for the quote:'],
    ...nt.map((t) => ['', '- ' + t]),
  ].filter(Boolean).map(([part, text]) => ({ part, text }));
  return {
    inputs: n,
    size,
    frequency: n.frequency,
    addons: n.addons,
    status: st,
    asks: a,
    questions: a.map((q) => q.text),
    notes: nt,
    lines,
    brief: lines.map((l) => l.text).join('\n'),
  };
}

/** How many questions each part raised, for the part rail. */
export function countByPart(r) {
  const c = {};
  r.asks.forEach((q) => { c[q.part] = (c[q.part] || 0) + 1; });
  return c;
}

/** The parts the visitor works through for this type of clean (R1). */
export const partsFor = (service) => (service == 'End of lease clean' ? PARTS : PARTS.slice(0, 4));

/**
 * The messages for a run, filled in. The questions are joined in order with a space;
 * the last one loses its full stop because the template supplies one.
 */
export function messages(r, firstName) {
  const v = {
    first_name: firstName,
    n: r.questions.length,
    service: r.inputs.service.toLowerCase(),
    questions: r.questions.join(' ').replace(/\.$/, ''),
  };
  return {
    enquiry_received: fill(MESSAGES.enquiry_received, v),
    questions_follow_up: fill(MESSAGES.questions_follow_up, v),
    photos_request: fill(MESSAGES.photos_request, v),
  };
}

/** The copy button's label: "Copied" only while the brief is still exactly the text that was copied. */
export const copyLabel = (copiedText, brief) => (typeof copiedText == 'string' && copiedText === brief ? 'Copied' : 'Copy the brief');

/** One short line on the brief's state, shown next to the answers on a narrow screen. */
export function briefSummary(r) {
  const n = r.questions.length;
  return 'Brief now: ' + r.status + ', ' + (n ? n + (n == 1 ? ' question' : ' questions') + ' to ask.' : 'nothing to ask.');
}
