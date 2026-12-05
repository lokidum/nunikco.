// Melbourne worked example, simple pattern: Ruby asks for a table for 4 on a busy Friday.
// Pick the time, whether she needs wheelchair space and what she picks if it is full; see what
// the booking page offers instead of a dead end. Staff have nothing to do on any path. Pure functions only.
// Follows rules R1 to R9 of content/melbourne.workflow.json. Every number is an example value.

export const NAME = 'Ruby';
export const PARTY = 4;
export const WINDOW = 60; // minutes either side, example value (R1, R4)
export const LIST_CAP = 5; // parties per waitlist, example value (R6)
export const HOLD = 10; // minutes a freed table is held, example value

// Example Friday evening board, word for word from venue_example_data.
export const SLOTS = [
  { time: '6:00 pm', minutes: 1080, seats: 4, wheelchair: 1, waiting: 0 },
  { time: '6:30 pm', minutes: 1110, seats: 2, wheelchair: 0, waiting: 0 },
  { time: '7:00 pm', minutes: 1140, seats: 0, wheelchair: 0, waiting: 3 },
  { time: '7:30 pm', minutes: 1170, seats: 0, wheelchair: 0, waiting: 5 },
  { time: '8:00 pm', minutes: 1200, seats: 0, wheelchair: 0, waiting: 2 },
  { time: '8:30 pm', minutes: 1230, seats: 6, wheelchair: 0, waiting: 0 },
  { time: '9:00 pm', minutes: 1260, seats: 8, wheelchair: 1, waiting: 0 },
];

// The three questions. Values are what the logic uses and what the buttons say.
export const TIMES = ['6:00 pm', '7:00 pm', '7:30 pm'];
export const TIME_LABELS = { '6:00 pm': '6:00', '7:00 pm': '7:00', '7:30 pm': '7:30' }; // the buttons
export const NEEDS = ['Any table', 'Wheelchair space'];
export const NEXT = ['Another time', 'The waitlist'];
export const DEFAULTS = { time: '7:00 pm', need: 'Wheelchair space', next: 'The waitlist' };

/** R2: the party fits when there are enough seats and, if needed, a table with wheelchair space. */
export const fits = (slot, party, wheelchair) => slot.seats >= party && (!wheelchair || slot.wheelchair >= 1);

/** R3 to R6: what the page can offer for one request. Times are strings, or null for none. */
export function offers(time, party = PARTY, wheelchair = false, radius = WINDOW) {
  const slot = SLOTS.find((s) => s.time == time);
  const ok = (s) => fits(s, party, wheelchair);
  const near = (s) => Math.abs(s.minutes - slot.minutes) <= radius;
  const before = SLOTS.filter((s) => s.minutes < slot.minutes && ok(s));
  const after = SLOTS.filter((s) => s.minutes > slot.minutes && ok(s));
  const earlier = before.filter(near).pop();
  const later = after.find(near);
  const open = slot.waiting < LIST_CAP;
  return {
    available: ok(slot),
    earlier: earlier ? earlier.time : null,
    later: later ? later.time : null,
    firstLaterAny: !later && Number.isFinite(radius) && after[0] ? after[0].time : null,
    ahead: slot.waiting,
    open,
    position: open ? slot.waiting + 1 : null,
  };
}

/**
 * The whole result for one choice of inputs (the DEFAULTS shape), as plain sentences.
 * Each key except `say` fills the element with the same data-dm-out name in the demo.
 */
export function result(input) {
  const time = TIMES.includes(input.time) ? input.time : DEFAULTS.time;
  const wc = (NEEDS.includes(input.need) ? input.need : DEFAULTS.need) == NEEDS[1];
  const next = NEXT.includes(input.next) ? input.next : DEFAULTS.next;
  const o = offers(time, PARTY, wc);
  const alt = o.earlier || o.later; // nearest time within the hour, earlier first
  const elsewhere = alt || o.firstLaterAny; // a time to point her to when nothing else works
  const table = wc ? 'a table for ' + PARTY + ' with wheelchair space' : 'a table for ' + PARTY;
  const r = {};

  if (o.available) {
    // R3: the time she asked for has room.
    r.page = time + ' has ' + table + ', so the page books it straight away.';
    r.outcome = 'Booked for ' + time;
    r.detail = NAME + ' gets a confirmation text' + (wc ? ' with the wheelchair space noted' : '') + '. Her time has room, so the waitlist and other times never come up.';
  } else {
    // R4 to R6: the time is full, so the page shows what it can offer instead.
    const list = o.open ? 'number ' + o.position + ' on the waitlist' : null;
    r.page = time + ' is full for a party of ' + PARTY + '. ' + (
      alt && list ? 'The page offers ' + alt + ' instead, or ' + list + '.'
      : alt ? 'Its waitlist is full too, so the page offers ' + alt + ' instead.'
      : list ? 'Nothing else fits within an hour, so the page offers ' + list + '.'
      : 'Its waitlist is full and nothing else fits within an hour. The page shows the first later opening, ' + elsewhere + '.'
    );
    if (next == NEXT[0]) {
      // R9: take the other time.
      if (alt) {
        r.outcome = 'Booked for ' + alt + ' instead';
        r.detail = NAME + ' gets a confirmation text straight away' + (wc ? ', with the wheelchair space noted.' : '.');
      } else {
        r.outcome = 'No other time within an hour';
        r.detail = 'Nothing is booked yet. ' + NAME + ' can ask for ' + elsewhere + ' or choose another day, so she never hits a dead end.';
      }
    } else if (o.open) {
      // R6 and R9: join the waitlist.
      r.outcome = 'Number ' + o.position + ' on the ' + time + ' waitlist';
      r.detail = wc
        ? NAME + ' gets a text confirming it. A freed table with wheelchair space goes first to the first waiting party that needs it.'
        : NAME + ' gets a text confirming it. If a table opens, she is texted and it is held for ' + HOLD + ' minutes.';
    } else {
      // R6: the list is full, so she is pointed to a time with room.
      r.outcome = 'The ' + time + ' waitlist is full';
      r.detail = 'The page tells ' + NAME + ' straight away and points her to ' + elsewhere + (wc ? ', when a table with wheelchair space is free.' : ' instead.');
    }
  }
  r.say = r.outcome + '. ' + r.detail;
  return r;
}
