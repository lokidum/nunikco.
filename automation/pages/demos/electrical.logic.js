// Electrical worked example, simple pattern: pick what the customer asks for and when it
// arrives; see where the request goes, what the customer is told, and what the office does.
// Pure functions only. Follows rules R2 to R8 of content/electrical.workflow.json.
// The hours, the on-call setting and every message are example values the business sets.

export const BUSINESS = 'Example Electrical';
// Non-breaking spaces keep '5 pm' together when the line wraps.
export const HOURS = 'Example hours: weekdays 7\u00a0am to 5\u00a0pm, Saturday 8\u00a0am to 12\u00a0pm.';

// ── the full routing rules, on the spec's own inputs ──────────────────────

export const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

/** "7:30 pm" to minutes since midnight. */
export function minutes(t) {
  const m = /^(\d{1,2}):(\d{2}) (am|pm)$/.exec(t || '');
  if (!m) return null;
  return ((+m[1] % 12) + (m[3] == 'pm' ? 12 : 0)) * 60 + +m[2];
}

/** R2: Mon to Fri 7:00 am to before 5:00 pm, Sat 8:00 am to before 12:00 pm. */
export function inHours(day, t) {
  const d = DAYS.indexOf(day), m = minutes(t);
  if (d < 5) return m >= 420 && m < 1020;
  if (d == 5) return m >= 480 && m < 720;
  return false;
}

/** R3: the next opening after an after-hours request, e.g. "Fri 7:00 am". */
export function nextOpening(day, t) {
  const d = DAYS.indexOf(day), m = minutes(t);
  if (d < 5 && m < 420) return day + ' 7:00 am';
  if (d < 4) return DAYS[d + 1] + ' 7:00 am';
  if (d == 4 || (d == 5 && m < 480)) return 'Sat 8:00 am';
  return 'Mon 7:00 am';
}

/** R4 to R8: the route and contact line for one set of spec inputs. */
export function route(i) {
  if (i.branch == 'No power or a safety fault') {
    if (i.a_danger == 'Yes') return { route: 'safety_stop' };
    if (i.a_extent == 'Neighbours or the street also out') return { route: 'distributor_redirect' };
  }
  const open = inHours(i.day, i.time);
  const next = open ? null : nextOpening(i.day, i.time);
  if (i.branch == 'No power or a safety fault') {
    if (open) return { route: 'call_now', contact_line: 'Now' };
    return { route: 'callback', next_opening: next,
      contact_line: i.oncall == 'Yes' ? 'On-call electrician rings within 30 minutes' : 'Office rings at ' + next };
  }
  if (i.branch == 'Planned work' && i.c_when == 'This week') {
    return { route: 'callback', next_opening: next, contact_line: open ? 'Office rings today' : 'Office rings at ' + next };
  }
  return { route: 'quote_visit', next_opening: next,
    contact_line: open ? 'Office confirms a visit time today' : 'Office confirms a visit time at ' + next };
}

// ── the two questions on the page ─────────────────────────────────────────

// Each request button stands for one set of answers to the spec's questions.
export const REQUESTS = {
  'No power': { branch: 'No power or a safety fault', a_danger: 'No', a_extent: 'Only this property' },
  'Whole street out': { branch: 'No power or a safety fault', a_danger: 'No', a_extent: 'Neighbours or the street also out' },
  'EV charger': { branch: 'Switchboard or EV charger work', b_job: 'EV charger install', b_photo: 'No', work: 'EV charger install' },
  'New power points': { branch: 'Planned work', c_type: 'Extra lights or power points', c_when: 'Flexible', work: 'extra lights or power points' },
};
export const ARRIVES = ['Thu 10:00 am', 'Thu 7:30 pm', 'Sun 10:00 am'];
export const DEFAULTS = { request: 'No power', arrives: 'Thu 7:30 pm' };

// Messages, word for word from the spec.
export const MSG = {
  distributor_redirect: 'A street or area outage is fixed by your electricity distributor, not by an electrician. Call your distributor to report it. We have not created a job. If only your own property loses power later, come back and tell us.',
  call_now: 'Call the office now on [example number]. Your answers are on the job card. If neighbours also have no power, call your electricity distributor instead.',
  callback_open: 'Example Electrical: we have your request. We are closed now. The office will ring you at {next_opening}. If anyone is in danger, call 000.',
  quote_visit_today: 'Example Electrical: thanks for your {work} request. The office will confirm a time for a quote visit today.',
  quote_visit_after: 'Example Electrical: thanks for your {work} request. We are closed now. The office will confirm a time for a quote visit at {next_opening}.',
  photo_request: 'Please reply with a photo of your switchboard so we can plan the visit.',
  ev_questions: 'Please reply with the make and model of the charger, if you have one, and where you want it mounted.',
};

export const fill = (text, values) => text.replace(/\{(\w+)\}/g, (m, k) => (k in values ? values[k] : m));

const ON_SCREEN = 'The customer sees this on screen:';
const BY_TEXT = 'The customer gets this text:';

/**
 * The whole result for one choice of inputs (the DEFAULTS shape), as plain sentences.
 * Each key except `say` fills the element with the same data-dm-out name in the demo.
 */
export function result(input) {
  const request = input.request in REQUESTS ? input.request : DEFAULTS.request;
  const arrives = ARRIVES.includes(input.arrives) ? input.arrives : DEFAULTS.arrives;
  const [day, ...rest] = arrives.split(' ');
  const answers = { ...REQUESTS[request], day, time: rest.join(' '), oncall: 'No' };
  const ro = route(answers);
  const next = ro.next_opening;
  const r = {};
  if (ro.route == 'distributor_redirect') {
    r.happens = 'Only the electricity distributor can fix a street outage, so the customer is sent to them at any hour.';
    r.lead = ON_SCREEN;
    r.text = MSG.distributor_redirect;
    r.outcome = 'No job is created';
    r.detail = 'Your office is not buried in outages it cannot fix.';
    r.office = 'Nothing.';
  } else if (ro.route == 'call_now') {
    r.happens = 'It is a fault and you are open, so it goes straight to the office phone.';
    r.lead = ON_SCREEN;
    r.text = MSG.call_now;
    r.outcome = 'The office phone rings now';
    r.detail = 'The customer calls straight away, and their answers are already on the job card.';
    r.office = 'Answer the phone.';
  } else if (answers.branch == 'No power or a safety fault') {
    r.happens = 'It is a fault, but you are closed, so no phone rings before ' + next + '.';
    r.lead = BY_TEXT;
    r.text = fill(MSG.callback_open, { next_opening: next });
    r.outcome = ro.contact_line;
    r.detail = 'The job card waits at the top of the list, above any quote visits.';
    r.office = 'Ring the customer at ' + next + '.';
  } else {
    const ev = answers.branch == 'Switchboard or EV charger work';
    r.happens = 'It is planned work, so it skips the phone and goes on the quote visit list, below any faults.';
    r.lead = BY_TEXT;
    r.text = fill(next ? MSG.quote_visit_after : MSG.quote_visit_today, { work: answers.work, next_opening: next })
      + (ev ? ' ' + MSG.photo_request + ' ' + MSG.ev_questions : '');
    r.outcome = ro.contact_line;
    r.detail = ev
      ? 'The text asks for a switchboard photo and the charger details, so you can plan the visit before you go.'
      : 'Planned work never holds up an urgent fault, and the customer knows when you will be in touch.';
    r.office = 'Pick a visit time and confirm it ' + (next ? 'at ' + next : 'today') + '.';
  }
  r.say = r.outcome + '. Office: ' + r.office;
  return r;
}
