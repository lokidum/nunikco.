// Salon worked example, simple pattern: pick a service and a stylist; see how many start times
// fit, the one text Jess gets, and what the front desk has to do.
// Pure functions only. Follows rules R1 to R8 and R10 to R11 of content/salons.workflow.json,
// with the stylist blocked for the whole service. Durations, opening hours and the diary are
// example values the salon sets, not industry facts.

export const BUSINESS = 'Example Hair Studio';
export const CLIENT = 'Jess';
export const SERVICES = ['Full head colour', 'Cut and blow-dry'];
export const STYLISTS = ['Any stylist', 'Ari', 'Bea', 'Cal'];
export const NAMES = ['Ari', 'Bea', 'Cal'];
// What the buttons say, kept short so each row fits on one line on a phone.
export const LABELS = { 'Full head colour': 'Colour', 'Cut and blow-dry': 'Cut and blow-dry', 'Any stylist': 'Anyone', Ari: 'Ari', Bea: 'Bea', Cal: 'Cal' };
export const DEFAULTS = { service: 'Full head colour', stylist: 'Any stylist' };

export const MINUTES = { 'Cut and blow-dry': 45, 'Colour consultation': 30, 'Full head colour': 120 };
export const STEP = 15;
export const CLOSE = 480; // 17:00, minutes after 09:00

// Existing stylist-busy time on the example Saturday, minutes after 09:00, [start, end).
export const BOOKINGS = {
  Ari: [[0, 90], [135, 165], [210, 300], [330, 390]],
  Bea: [[0, 45], [60, 180], [225, 330]],
  Cal: [[0, 120], [270, 360]],
};

// Message confirm_booking and none_with_stylist, word for word from the spec.
export const CONFIRM = 'Hi {first_name}, Example Hair Studio here. You are booked for {service} with {stylist} at {start}, finishing about {end}. Reply to this text if you need to change it.';
export const NONE = '{stylist} has nothing long enough for {service} today. The earliest time with someone else is {earliest_other}.';

export const fill = (text, values) => text.replace(/\{(\w+)\}/g, (m, k) => (k in values ? values[k] : m));

const pad = (n) => (n < 10 ? '0' : '') + n;

/** R11: minute m after 09:00 as 24 hour HH:MM. */
export const hhmm = (m) => pad(Math.floor((540 + m) / 60)) + ':' + pad((540 + m) % 60);

/** R3: [a,b) and [c,d) overlap when a < d and c < b. */
export const overlaps = (a, b, c, d) => a < d && c < b;

const clash = (name, a, b) => BOOKINGS[name].some(([c, d]) => overlaps(a, b, c, d));

/** R3 and R4: can `name` start `service` at minute s? The whole service must be free and end by closing. */
export const fits = (name, s, service) => s + MINUTES[service] <= CLOSE && !clash(name, s, s + MINUTES[service]);

/** R8: every start that fits, by time then stylist order, as { start, name }. */
export function starts(service, names = NAMES) {
  const list = [];
  for (let s = 0; s < CLOSE; s += STEP) for (const n of names) if (fits(n, s, service)) list.push({ start: s, name: n });
  return list;
}

/** The longest free gap in one stylist's day, in minutes. */
export function longestGap(name) {
  let best = 0;
  let from = 0;
  for (const [c, d] of [...BOOKINGS[name], [CLOSE, CLOSE]]) {
    best = Math.max(best, c - from);
    from = Math.max(from, d);
  }
  return best;
}

/** The free gap that minute s sits in, for one stylist, in minutes (0 when s is booked). */
export function gapAt(name, s) {
  if (clash(name, s, s + 1)) return 0;
  const before = BOOKINGS[name].filter(([, d]) => d <= s).map(([, d]) => d);
  const after = BOOKINGS[name].filter(([c]) => c > s).map(([c]) => c);
  return Math.min(CLOSE, ...after) - Math.max(0, ...before);
}

const times = (n) => n + (n == 1 ? ' start time fits' : ' start times fit');

/**
 * The whole result for one choice of inputs (the DEFAULTS shape), as plain sentences.
 * Each key except `say` fills the element with the same data-dm-out name in the demo.
 */
export function result(input) {
  const service = SERVICES.includes(input.service) ? input.service : DEFAULTS.service;
  const stylist = STYLISTS.includes(input.stylist) ? input.stylist : DEFAULTS.stylist;
  const svc = service.toLowerCase();
  const mins = MINUTES[service];
  const pick = stylist == 'Any stylist' ? NAMES : [stylist];
  const list = starts(service, pick);
  const r = { need: CLIENT + ' wants a ' + svc + ', ' + mins + ' minutes in the chair (an example length, you set your own).' };

  let booked;
  if (list.length) {
    booked = list[0];
    const without = pick.filter((n) => !list.some((o) => o.name == n));
    r.found = stylist == 'Any stylist'
      ? times(list.length) + ' on Saturday.' + (without.length ? ' None are with ' + without.join(' or ') + ', whose longest gap is ' + longestGap(without[0]) + ' minutes.' : '')
      : times(list.length) + ' with ' + stylist + ' on Saturday.';
  } else {
    // R8: the chosen stylist has nothing long enough; offer the earliest with someone else.
    booked = starts(service)[0];
    r.found = fill(NONE, { stylist, service: svc, earliest_other: hhmm(booked.start) + ' ' + booked.name });
  }
  const start = hhmm(booked.start);
  const end = hhmm(booked.start + mins);
  r.text = fill(CONFIRM, { first_name: CLIENT, service: svc, stylist: booked.name, start, end });
  r.outcome = 'Booked ' + start + ' to ' + end + ' with ' + booked.name;
  r.detail = !list.length
    ? stylist + "'s short gaps stay free for quicker services, and " + CLIENT + ' still gets a time today.'
    : service == 'Full head colour'
      ? 'No two-hour colour lands in a 45 minute gap, so the day runs to time.'
      : gapAt(booked.name, booked.start) == mins
        ? 'It fills ' + booked.name + "'s " + mins + ' minute gap exactly, a gap a colour could never use.'
        : 'Short gaps that a colour could never use stay open for cuts like this.';
  r.say = r.found + ' ' + r.outcome + '.';
  return r;
}
