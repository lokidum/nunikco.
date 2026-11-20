// Electrical worked example: job intake router with a service-hours rule.
// Pure functions only. Implements rules R1 to R15 of content/electrical.workflow.json.
// The hours, the on-call setting and every message are example values the business sets.

export const BUSINESS = 'Example Electrical';

// Input options, word for word from the spec.
export const BRANCHES = ['No power or a safety fault', 'Switchboard or EV charger work', 'Planned work'];
export const YES_NO = ['Yes', 'No'];
export const EXTENTS = ['Neighbours or the street also out', 'Only this property', 'Not sure'];
export const B_JOBS = ['Switchboard upgrade or repair', 'EV charger install'];
export const C_TYPES = ['Renovation or rewire', 'Extra lights or power points', 'Other planned work'];
export const C_WHENS = ['This week', 'Within 2 weeks', 'Flexible'];
export const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
export const DAY_NAMES = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
export const TIMES = ['6:30 am', '7:00 am', '7:59 am', '8:00 am', '10:00 am', '11:59 am', '12:00 pm', '4:59 pm', '5:00 pm', '7:30 pm', '11:30 pm'];

// Question labels, word for word from the spec.
export const Q = {
  branch: 'What do you need?',
  a_danger: 'Is anyone in danger, or is there fire or smoke?',
  a_extent: 'Who else has no power?',
  b_job: 'Which job is it?',
  b_photo: 'Do you have a photo of the switchboard ready to send?',
  c_type: 'What kind of planned work?',
  c_when: 'When do you need it done?',
  day: 'Day the request arrives (demo control)',
  time: 'Time the request arrives (demo control)',
  oncall: 'Example setting: an on-call electrician is available after hours',
};

export const DEFAULTS = {
  branch: 'No power or a safety fault', a_danger: 'No', a_extent: 'Only this property',
  b_job: 'EV charger install', b_photo: 'No', c_type: 'Extra lights or power points', c_when: 'Flexible',
  day: 'Thu', time: '7:30 pm', oncall: 'No',
};

// R1, R2: example service hours as [open, close) in minutes since midnight. Sunday closed.
export const HOURS = [[420, 1020], [420, 1020], [420, 1020], [420, 1020], [420, 1020], [480, 720], null];

// Plain labels for the routes; the visitor never sees the internal names.
export const ROUTES = ['safety_stop', 'distributor_redirect', 'call_now', 'callback', 'quote_visit'];
export const ROUTE_LABEL = {
  safety_stop: 'Safety stop', distributor_redirect: 'Distributor', call_now: 'Call now',
  callback: 'Callback', quote_visit: 'Quote visit',
};

export const DANGER_LINE = 'If anyone is in danger, call 000.';
// The spec's wording says "above", but the page puts the paperwork table below the example, so this says "on this page".
export const CERT_LINE = 'Which certificate you give after the job depends on your state: see the paperwork table on this page';
export const A_CARD_LINE = 'Customer was told to call the distributor if neighbours also have no power';
export const INCOMPLETE = 'Answer every question to see the route';
export const PHOTO_ATTACHED = 'Photo attached';
// Not defined by the spec: the job card line when no photo has arrived yet.
export const PHOTO_ASKED = 'No photo yet, asked for one in the text';

// Message texts, word for word from the spec's "messages".
const B = BUSINESS + ': ';
export const MESSAGES = {
  safety_stop: 'If lives are in danger, call 000. For fallen powerlines, call your electricity distributor. We have not created a job.',
  distributor_redirect: 'A street or area outage is fixed by your electricity distributor, not by an electrician. Call your distributor to report it. We have not created a job. If only your own property loses power later, come back and tell us.',
  call_now: 'Call the office now on [example number]. Your answers are on the job card. If neighbours also have no power, call your electricity distributor instead.',
  callback_oncall: B + 'we have your fault request. The on-call electrician will ring you within 30 minutes. If anyone is in danger, call 000.',
  callback_open: B + 'we have your request. We are closed now. The office will ring you at {next_opening}. If anyone is in danger, call 000.',
  callback_today: B + 'thanks for your {work} request. The office will ring you today to see when we can fit it in.',
  quote_visit_today: B + 'thanks for your {work} request. The office will confirm a time for a quote visit today.',
  quote_visit_after: B + 'thanks for your {work} request. We are closed now. The office will confirm a time for a quote visit at {next_opening}.',
  photo_request: 'Please reply with a photo of your switchboard so we can plan the visit.',
  ev_questions: 'Please reply with the make and model of the charger, if you have one, and where you want it mounted.',
  missed_call: B + 'we tried to ring you about your request and missed you. Reply with a good time, or ring [example number].',
};
export const ON_SCREEN = ['safety_stop', 'distributor_redirect', 'call_now'];

// {work} placeholder: Branch B and C wording from the spec.
const WORK = {
  'Switchboard upgrade or repair': 'switchboard upgrade or repair',
  'EV charger install': 'EV charger install',
  'Renovation or rewire': 'renovation or rewire',
  'Extra lights or power points': 'extra lights or power points',
  'Other planned work': 'planned electrical work',
};

export const fill = (text, v) => text.replace(/\{(\w+)\}/g, (m, k) => (k in v ? v[k] : m));

// "7:30 pm" to 1170. Null for anything that is not a real 12-hour time.
export function parseTime(s) {
  const m = /^(\d{1,2}):(\d{2}) (am|pm)$/.exec(typeof s == 'string' ? s.trim() : '');
  if (!m) return null;
  const hr = +m[1], min = +m[2];
  if (hr < 1 || hr > 12 || min > 59) return null;
  return (hr % 12 + (m[3] == 'pm' ? 12 : 0)) * 60 + min;
}

// 1170 to "7:30 pm".
export function formatTime(t) {
  const hr = Math.floor(t / 60) % 24, min = t % 60;
  return (hr % 12 || 12) + ':' + (min < 10 ? '0' : '') + min + (hr < 12 ? ' am' : ' pm');
}

const dayIndex = (d) => DAYS.indexOf(d);

// R2.
export function inHours(day, t) {
  const h = HOURS[dayIndex(day)];
  return !!h && t >= h[0] && t < h[1];
}

// R3: the next opening after an after-hours arrival, as "Fri 7:00 am". Null in hours.
export function nextOpening(day, t) {
  let i = dayIndex(day);
  if (i < 0 || inHours(day, t)) return null;
  const today = HOURS[i];
  if (today && t < today[0]) return DAYS[i] + ' ' + formatTime(today[0]);
  for (let n = 1; n <= 7; n++) {
    const j = (i + n) % 7;
    if (HOURS[j]) return DAYS[j] + ' ' + formatTime(HOURS[j][0]);
  }
  return null;
}

// Why the arrival is in or out of hours, in plain words ("Thursday after 5:00 pm").
export function hoursReason(day, t) {
  const i = dayIndex(day), h = HOURS[i], name = DAY_NAMES[i];
  if (!h) return name + ', closed all day';
  const open = formatTime(h[0]), close = formatTime(h[1]);
  if (t < h[0]) return name + ' before ' + open;
  if (t >= h[1]) return name + (t == h[1] ? ' at ' + close + ', closing time' : ' after ' + close);
  return name + ' between ' + open + ' and ' + close;
}

export const hoursFor = (day) => {
  const h = HOURS[dayIndex(day)];
  return h ? formatTime(h[0]) + ' to ' + formatTime(h[1]) : 'closed';
};

// R6 and R8: contact line for a route.
export function contactLine(route, branchKey, inH, oncall, next) {
  if (route == 'call_now') return 'Now';
  if (route == 'callback') {
    if (inH) return 'Office rings today';
    if (branchKey == 'A' && oncall == 'Yes') return 'On-call electrician rings within 30 minutes';
    return 'Office rings at ' + next;
  }
  if (route == 'quote_visit') return inH ? 'Office confirms a visit time today' : 'Office confirms a visit time at ' + next;
  return null;
}

const KEYS = { A: ['a_danger', 'a_extent'], B: ['b_job', 'b_photo'], C: ['c_type', 'c_when'] };
const OPTIONS = { a_danger: YES_NO, a_extent: EXTENTS, b_job: B_JOBS, b_photo: YES_NO, c_type: C_TYPES, c_when: C_WHENS };

// R11: the questions that apply to these answers. Branch A asks a_extent only when a_danger is No.
export function asked(input) {
  const k = 'ABC'[BRANCHES.indexOf(input.branch)];
  if (!k) return [];
  return k == 'A' && input.a_danger == 'Yes' ? ['a_danger'] : KEYS[k];
}

// The whole router. Returns plain data: no markup.
export function run(input) {
  const branchKey = 'ABC'[BRANCHES.indexOf(input.branch)];
  const t = parseTime(input.time);
  const keys = asked(input);
  // R11: anything required missing or not one of the options.
  const missing = !branchKey || dayIndex(input.day) < 0 || t == null ||
    keys.some((k) => !OPTIONS[k].includes(input[k]));
  if (missing) return { error: INCOMPLETE, route: null, card: null, messages: [] };

  const day = input.day, inH = inHours(day, t), next = nextOpening(day, t);
  const answers = keys.map((k) => [Q[k], input[k]]);
  const base = { branchKey, branch: input.branch, answers, inHours: inH, next, received: day + ' ' + formatTime(t), reason: hoursReason(day, t) };

  // R4, R5: the two gates create no job, at any time.
  if (branchKey == 'A' && input.a_danger == 'Yes') return gate(base, 'safety_stop');
  if (branchKey == 'A' && input.a_extent == EXTENTS[0]) return gate(base, 'distributor_redirect');

  // R6, R7.
  let route;
  if (branchKey == 'A') route = inH ? 'call_now' : 'callback';
  else if (branchKey == 'B') route = 'quote_visit';
  else route = input.c_when == 'This week' ? 'callback' : 'quote_visit';
  const oncall = branchKey == 'A' && !inH && input.oncall == 'Yes';
  const contact = contactLine(route, branchKey, inH, oncall ? 'Yes' : 'No', next);

  const work = WORK[branchKey == 'B' ? input.b_job : input.c_type];
  const v = { next_opening: next, work };
  const ids = [];
  if (route == 'call_now') ids.push('call_now');
  else if (route == 'callback') ids.push(oncall ? 'callback_oncall' : inH ? 'callback_today' : 'callback_open');
  else ids.push(inH ? 'quote_visit_today' : 'quote_visit_after');
  // R9: Branch B extra questions go with the confirmation text.
  if (branchKey == 'B') {
    if (input.b_photo == 'No') ids.push('photo_request');
    if (input.b_job == 'EV charger install') ids.push('ev_questions');
  }

  // R10: the job card staff see.
  const card = [['Branch', input.branch]].concat(answers,
    [['Route', ROUTE_LABEL[route]], ['Received', base.received], ['Contact line', contact]]);
  if (branchKey == 'B') card.push(['Photo', input.b_photo == 'Yes' ? PHOTO_ATTACHED : PHOTO_ASKED]);
  if (branchKey == 'A') card.push(['Note', A_CARD_LINE]);

  return {
    ...base, route, contact, oncall, card,
    texts: ids,
    messages: ids.map((id) => ({ id, channel: ON_SCREEN.includes(id) ? 'On screen' : 'SMS', text: fill(MESSAGES[id], v) })),
    // R12: a callback can go unanswered.
    canMiss: route == 'callback',
  };
}

function gate(base, route) {
  return { ...base, route, contact: null, oncall: false, card: null, texts: [route], canMiss: false,
    messages: [{ id: route, channel: 'On screen', text: MESSAGES[route] }] };
}

// R12: after two unanswered tries the job waits and the customer gets a text.
export const missed = () => ({ state: 'Waiting', message: { id: 'missed_call', channel: 'SMS', text: MESSAGES.missed_call } });
