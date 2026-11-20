// Restaurant worked example: count the taps from a map listing to a confirmed table.
// Pure functions only. Every rule from content/restaurants.workflow.json lives here.

export const VENUE = 'Example Bistro';
export const LIMIT = 6;
export const START_PARTY = 2;

export const ENTRIES = ['Reserve button on the map listing', 'Menu link on the map listing', 'Website home page first'];
export const PARTIES = ['1', '2', '3', '4', '5', '6', '7', '8'];
export const CONTROLS = ['Row of size buttons', 'Plus and minus stepper'];
export const DAYS = ['Tonight', 'Another day'];
export const TIMES = ['6:00 pm', '7:30 pm', '8:30 pm'];
export const DETAILS = ['Phone autofill fills name and mobile', 'Diner types name and mobile'];
export const QUESTIONS = ['No allergen question', 'Diner has an allergen question'];
export const INFO = ['Link on the menu screen', 'Not on the website'];

export const LABELS = {
  entry: 'How the diner gets from the map listing to the booking',
  party: 'Party size',
  party_control: 'Party size control on the booking screen',
  day: 'Day',
  time: 'Time the diner picks',
  details: 'Contact details',
  allergen_question: 'Does the diner have an allergen question?',
  allergen_info: 'Where allergen information sits on the site',
};

export const OPTIONS = {
  entry: ENTRIES, party: PARTIES, party_control: CONTROLS, day: DAYS, time: TIMES,
  details: DETAILS, allergen_question: QUESTIONS, allergen_info: INFO,
};

export const DEFAULTS = {
  entry: 'Menu link on the map listing',
  party: '4',
  party_control: 'Row of size buttons',
  day: 'Tonight',
  time: '7:30 pm',
  details: 'Phone autofill fills name and mobile',
  allergen_question: 'No allergen question',
  allergen_info: 'Link on the menu screen',
};

// R2: route by entry. Each route lists the screens before the booking screen and the tap made on each.
export const ROUTES = {
  A: { entry: 'Reserve button on the map listing', taps: [['Map listing', 'Reserve']] },
  B: { entry: 'Menu link on the map listing', taps: [['Map listing', 'Menu'], ['Menu', 'Book a table']] },
  C: { entry: 'Website home page first', taps: [['Map listing', 'Website'], ['Website home page', 'Menu'], ['Menu', 'Book a table']] },
};

export const BOOKING = 'Time and party size';
export const UNRESOLVED = 'allergen question unresolved: the diner has to phone or ask when they arrive';
export const AUTHORITY = 'Check your state food authority for what applies to your menu.';
export const HOURS = 'Tuesday to Sunday 5 pm to 10 pm, closed Monday';

// The spec's templates read "for {party} on {day_label}", which gives "for 4 on Tonight".
// QA fix: the day label carries its own preposition and the templates drop "on".
export const DAY_LABELS = { Tonight: 'tonight', 'Another day': 'on another day' };
export const dayLabel = (day) => DAY_LABELS[day];

export const MESSAGES = {
  confirmation: { channel: 'SMS', when: 'Immediately after Confirm booking', text: 'Example Bistro: your table for {party} {day_label} at {time} is booked. To change or cancel, reply CHANGE. Reply STOP to opt out.' },
  reminder: { channel: 'SMS', when: 'Morning of the booking, example timing the venue sets', text: 'Example Bistro: see you tonight at {time} for {party}. Reply CHANGE to move or cancel your table. Reply STOP to opt out.' },
  group_enquiry_ack: { channel: 'Email', when: 'Immediately after Send group enquiry', text: 'Subject: We have your group enquiry. Thanks for asking about a table for {party} {day_label}. A person at Example Bistro will reply about your group. This is an example message; nothing was sent.' },
};

export const fill = (t, v) => t.replace(/\{(\w+)\}/g, (_, k) => v[k]);

export function routeOf(entry) {
  for (const k in ROUTES) if (ROUTES[k].entry === entry) return k;
  return null;
}

// Every input must be one of its spec options. Returns an error sentence or ''.
export function check(input) {
  if (!input || typeof input !== 'object') return 'No choices given.';
  for (const k in OPTIONS) {
    if (!OPTIONS[k].includes(input[k])) return 'Pick an option for "' + LABELS[k] + '".';
  }
  return '';
}

export const partyNum = (p) => Number(p);
export const isGroup = (input) => partyNum(input.party) > LIMIT; // R7, R8

// R3
export function partyTaps(party, control) {
  const n = partyNum(party);
  if (control === 'Plus and minus stepper') return Math.abs(n - START_PARTY);
  return n === START_PARTY ? 0 : 1;
}

// R6: allergen taps, and where they happen.
export function allergenTaps(input, route) {
  if (input.allergen_question !== 'Diner has an allergen question') return 0;
  if (input.allergen_info !== 'Link on the menu screen') return 0;
  return route === 'A' ? 3 : 1;
}

export const unresolved = (input) => input.allergen_question === 'Diner has an allergen question' && input.allergen_info === 'Not on the website';

// R2 to R9: the taps as parts.
export function parts(input) {
  const route = routeOf(input.entry);
  const group = isGroup(input);
  return {
    entry: route === 'A' ? 1 : route === 'B' ? 2 : 3,
    allergen: allergenTaps(input, route),
    party: partyTaps(input.party, input.party_control),
    day: input.day === 'Another day' ? 1 : 0,
    time: group ? 0 : 1,
    details: input.details === 'Diner types name and mobile' ? 2 : 0,
    final: 1,
  };
}

export const sum = (p) => p.entry + p.allergen + p.party + p.day + p.time + p.details + p.final;

export const total = (input) => sum(parts(input));

// The taps on the booking screen in the order the counter adds them (R9, R11).
export function bookingActions(input) {
  const route = routeOf(input.entry);
  const p = parts(input);
  const a = [];
  if (route === 'A' && p.allergen) a.push(['menu', 1], ['allergen information', 1], ['back', 1]);
  if (p.party) a.push(['party of ' + input.party, p.party]);
  if (p.day) a.push(['Another day', 1]);
  if (p.time) a.push([input.time, 1]);
  if (p.details) a.push(['name field', 1], ['mobile field', 1]);
  a.push([isGroup(input) ? 'Send group enquiry' : 'Confirm booking', 1]);
  return a;
}

export const tapWord = (n) => n + (n === 1 ? ' tap' : ' taps');

// R10, R11: the whole walk for one set of choices.
export function run(input) {
  const error = check(input);
  if (error) return { error };
  const route = routeOf(input.entry);
  const group = isGroup(input);
  const p = parts(input);
  const screens = [];
  let count = 0;
  for (const [name, tap] of ROUTES[route].taps) {
    const before = count;
    const actions = [];
    if (name === 'Menu' && p.allergen) actions.push(['allergen information', 1]);
    actions.push([tap, 1]);
    screens.push({ name, before, actions: actions.map(([label, n]) => ({ label, n, after: (count += n) })) });
  }
  const before = count;
  screens.push({ name: BOOKING, before, actions: bookingActions(input).map(([label, n]) => ({ label, n, after: (count += n) })) });
  const last = group ? 'Group enquiry received' : 'Confirmation';
  screens.push({ name: last, before: count, actions: [] });
  const totals = {};
  for (const k in ROUTES) totals[k] = total({ ...input, entry: ROUTES[k].entry });
  const fewest = Math.min(totals.A, totals.B, totals.C);
  const best = totals[route] === fewest ? route : ['A', 'B', 'C'].find((k) => totals[k] === fewest);
  const v = { party: input.party, day_label: dayLabel(input.day), time: input.time };
  const ids = group ? ['group_enquiry_ack'] : ['confirmation', 'reminder'];
  return {
    route,
    outcome: group ? 'enquiry' : 'booked',
    state: group ? 'enquiry_sent' : 'confirmed',
    screens,
    parts: p,
    total: count,
    totals,
    fewest,
    best,
    bestEntry: ROUTES[best].entry,
    saved: count - fewest,
    unresolved: unresolved(input),
    messages: ids.map((id) => ({ id, ...MESSAGES[id], text: fill(MESSAGES[id].text, v) })),
  };
}

// The running counter written out, one line per screen, as in the spec's sample run.
export function countLines(r) {
  return r.screens.map((s) => s.actions.length
    ? s.name + ': ' + s.actions.map((a) => tapWord(a.after) + ' (' + a.label + ')').join(', ')
    : s.name + ': total ' + tapWord(r.total));
}

export const savedLine = (r) => 'Taps saved by the best route: ' + r.saved;

// Live counter (R11): taps spent so far while the visitor is on screen `at`.
// prog: { allergen: taps spent on the allergen link so far, time: picked a time, fields: fields tapped, final: tapped the last button }
export function soFar(input, r, at, prog) {
  const s = r.screens[at];
  if (!s) return r.total;
  if (at === r.screens.length - 1) return r.total;
  let n = s.before + (prog.allergen || 0);
  if (s.name === BOOKING) {
    const p = r.parts;
    n += p.party + p.day + (prog.time && p.time ? 1 : 0) + Math.min(prog.fields || 0, p.details) + (prog.final ? 1 : 0);
  }
  return n;
}

// What is still missing before the last button on the booking screen can be tapped.
export function missing(input, r, prog) {
  const out = [];
  if (r.route === 'A' && r.parts.allergen && (prog.allergen || 0) < 3) out.push('check the allergen information');
  if (r.parts.time && !prog.time) out.push('pick a time');
  if (r.parts.details && (prog.fields || 0) < 2) out.push('tap the name and mobile fields');
  return out;
}
