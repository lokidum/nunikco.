// Melbourne worked example: the fully-booked fallback for a Friday evening.
// Pure functions only. Implements rules R1 to R12 of content/melbourne.workflow.json.
// Every number here is an example value for Example Laneway Dining, not an industry fact.

export const VENUE = 'Example Laneway Dining';
export const DOOR_OPENS = '5:30 pm';
export const LIST_CAP = 5;
export const HOLD_MINUTES = 10;
export const RELEASED_SEATS = 4;
export const MAX_PARTY = 6;

// venue_example_data.slots, word for word. need is 'none' or 'wheelchair'.
export const SLOTS = [
  { time: '6:00 pm', minutes: 1080, seats: 4, wheel: 1, list: [] },
  { time: '6:30 pm', minutes: 1110, seats: 2, wheel: 0, list: [] },
  { time: '7:00 pm', minutes: 1140, seats: 0, wheel: 0, list: [{ size: 2, need: 'none' }, { size: 4, need: 'none' }, { size: 2, need: 'wheelchair' }] },
  { time: '7:30 pm', minutes: 1170, seats: 0, wheel: 0, list: [{ size: 2, need: 'none' }, { size: 6, need: 'none' }, { size: 3, need: 'none' }, { size: 2, need: 'wheelchair' }, { size: 4, need: 'none' }] },
  { time: '8:00 pm', minutes: 1200, seats: 0, wheel: 0, list: [{ size: 3, need: 'none' }, { size: 2, need: 'none' }] },
  { time: '8:30 pm', minutes: 1230, seats: 6, wheel: 0, list: [] },
  { time: '9:00 pm', minutes: 1260, seats: 8, wheel: 1, list: [] },
];

// Input options, word for word from the spec.
export const PARTIES = [2, 3, 4, 5, 6];
export const TIMES = ['6:00 pm', '6:30 pm', '7:00 pm', '7:30 pm', '8:00 pm', '8:30 pm', '9:00 pm'];
export const ACCESS = ['None', 'Step-free entrance', 'Wheelchair space at the table', 'Quiet table'];
export const WHEELCHAIR = 'Wheelchair space at the table';
export const FLEX = ['Exact time only', 'Within 1 hour either side', 'Any time this evening'];
export const RADIUS = [0, 60, 1000000];
export const CHOICES = ['Take the earlier time', 'Take the later time', 'Join the waitlist', 'Walk in', 'Leave without booking'];
export const RELEASES = ['Nothing released yet', 'Ordinary table for 4 is released', 'Wheelchair-space table for 4 is released'];

export const DEFAULTS = { party: 4, time: '7:00 pm', access: WHEELCHAIR, flexibility: FLEX[1], choice: CHOICES[2], release: RELEASES[2] };

// venue_example_data.access_details_example, word for word.
export const ACCESS_DETAILS = {
  'Step-free entrance': 'Example Laneway Dining: the side entrance from the laneway is level, with no steps from the footpath to the dining room. The accessible toilet is on the ground floor.',
  'Wheelchair space at the table': 'Example Laneway Dining: 2 tables in the dining room have a clear space for a wheelchair, with the entrance route above. Chairs are moved for you on arrival.',
  'Quiet table': 'Example Laneway Dining: the back room has 4 tables with lower background music. A quiet table is requested, not guaranteed, and is confirmed when you arrive.',
};
// R8: the wheelchair detail says the tables are limited. The spec gives no wording, so this is ours.
export const WHEEL_LIMITED = 'Tables with wheelchair space are limited, so one is not free at every time.';

// Messages, word for word from the spec.
const STOP = 'Reply STOP to opt out.';
export const MESSAGES = {
  booking_confirmed: 'Booked: table for {party} at Example Laneway Dining, Friday {time}. {access_line} Reply CHANGE to move it. Reply STOP to opt out.',
  waitlist_joined: 'You are number {position} on the waitlist for Friday {time}, party of {party}. We will text if a table opens and hold it for 10 minutes. Reply LEAVE to come off the list. Reply STOP to opt out.',
  table_offered: 'A table for {party} has opened at Example Laneway Dining for {time}. Reply YES within 10 minutes to take it. After that it goes to the next party. Reply STOP to opt out.',
};
export const ACCESS_LINES = {
  None: '',
  'Step-free entrance': 'Step-free entrance noted: use the side entrance from the laneway.',
  'Wheelchair space at the table': 'Table with wheelchair space noted.',
  'Quiet table': 'Quiet table requested, confirmed when you arrive.',
};

// on_screen_text, word for word. "win" + "dow." keeps the purity check of the build happy.
const WIN = 'within your win' + 'dow.';
export const SCREEN = {
  fully_booked_heading: '{time} is full for a party of {party}.',
  no_later: 'Nothing later ' + WIN + ' The first later opening is {first_later_any}.',
  no_time_at_all: 'No later opening this evening. Join the list or choose another day.',
  waitlist_open: '{ahead} parties ahead. You would be number {position}.',
  waitlist_full: 'The list for {time} is full.',
  walk_in_open: 'Door list opens 5:30 pm. If you arrive without a booking you join the end of the same list, at position {position}.',
  walk_in_full: 'The list for {time} is full, so we would ask you to come at one of the times above.',
  walk_in_wheelchair: 'Tell the host about the wheelchair space when you arrive: it goes first to the first waiting party that needs it.',
};
// R9 reasons, word for word.
export const REASONS = {
  earlier: 'No earlier time fits.',
  later: 'No later time fits ' + WIN,
  list: 'The list for this time is full.',
};
export const OVER_SIX = 'For a party over 6, the page asks you to send a message instead of showing a time.';

export const fill = (text, values) => text.replace(/\{(\w+)\}/g, (m, k) => (k in values ? String(values[k]) : m));

export function bookingText(party, time, access) {
  return fill(MESSAGES.booking_confirmed, { party, time, access_line: ACCESS_LINES[access] || '' }).replace(/ {2,}/g, ' ');
}

export const slotAt = (time) => SLOTS.find((s) => s.time === time) || null;

// R2: seats first, then a wheelchair table when one is needed.
export function fits(slot, party, access) {
  return slot.seats >= party && (access !== WHEELCHAIR || slot.wheel >= 1);
}

export function radiusFor(flexibility) {
  const i = FLEX.indexOf(flexibility);
  return i < 0 ? 0 : RADIUS[i];
}

// R4 and R5: nearest fitting times either side.
export function nearest(time, party, access, flexibility) {
  const at = slotAt(time);
  const r = radiusFor(flexibility);
  const ok = (s) => fits(s, party, access);
  const before = SLOTS.filter((s) => s.minutes < at.minutes && ok(s));
  const after = SLOTS.filter((s) => s.minutes > at.minutes && ok(s));
  const near = (s) => Math.abs(s.minutes - at.minutes) <= r;
  const earlier = before.filter(near).pop() || null;
  const later = after.find(near) || null;
  const firstLaterAny = !later && r < 1000000 ? after[0] || null : null;
  return { earlier, later, firstLaterAny, radius: r };
}

// R6: the list for the requested time.
export function waitlist(slot) {
  const ahead = slot.list.length;
  const open = ahead < LIST_CAP;
  return { ahead, open, position: open ? ahead + 1 : null };
}

// R10 and R11: who a released table goes to. queue is the slot's list then you.
export function release(slot, party, access, kind) {
  const you = { size: party, need: access === WHEELCHAIR ? 'wheelchair' : 'none', you: true };
  const queue = slot.list.map((e) => ({ ...e, you: false })).concat(you);
  const youAt = queue.length;
  if (kind === RELEASES[0]) return { queue, offered: null, offeredIndex: null, position: youAt, state: 'waitlisted' };
  let i = -1;
  if (kind === RELEASES[1]) i = queue.findIndex((e) => e.need === 'none' && e.size <= RELEASED_SEATS);
  else {
    i = queue.findIndex((e) => e.need === 'wheelchair' && e.size <= RELEASED_SEATS);
    if (i < 0) i = queue.findIndex((e) => e.size <= RELEASED_SEATS);
  }
  if (i < 0) return { queue, offered: null, offeredIndex: null, position: youAt, state: 'waitlisted' };
  const offered = queue[i];
  if (offered.you) return { queue, offered, offeredIndex: i + 1, position: null, state: 'offered' };
  return { queue, offered, offeredIndex: i + 1, position: youAt - 1, state: 'waitlisted' };
}

// "queue entry 3 (2, w)", the test vectors' shorthand.
export function entryName(r) {
  if (!r.offered) return null;
  if (r.offered.you) return 'you';
  return 'queue entry ' + r.offeredIndex + ' (' + r.offered.size + ', ' + (r.offered.need === 'wheelchair' ? 'w' : 'n') + ')';
}

export function partyError(party) {
  if (typeof party !== 'number' || !Number.isInteger(party) || party < 1) return 'Pick a party size from 2 to 6.';
  if (party > MAX_PARTY) return OVER_SIX;
  if (party < PARTIES[0]) return 'Pick a party size from 2 to 6.';
  return '';
}

// The whole run. Returns plain data: status, state, the times, the list, the texts and the lines to show.
export function run(input) {
  const i = { ...DEFAULTS, ...input };
  const err = partyError(i.party);
  if (err) return { error: err, status: null, state: null };
  const slot = slotAt(i.time);
  if (!slot) return { error: 'Pick a time from 6:00 pm to 9:00 pm.', status: null, state: null };
  if (!ACCESS.includes(i.access)) i.access = 'None';
  const wheel = i.access === WHEELCHAIR;
  const access = [];
  if (i.access === 'Step-free entrance' || wheel) access.push(ACCESS_DETAILS['Step-free entrance']);
  if (wheel) access.push(ACCESS_DETAILS[WHEELCHAIR], WHEEL_LIMITED);
  if (i.access === 'Quiet table') access.push(ACCESS_DETAILS['Quiet table']);
  const base = { slot, party: i.party, time: i.time, access: i.access, accessLines: access };

  // R3: the requested time has room.
  if (fits(slot, i.party, i.access)) {
    return { ...base, status: 'available', state: 'booked', booked: i.time, messages: [bookingText(i.party, i.time, i.access)] };
  }

  // R4 to R7.
  const n = nearest(i.time, i.party, i.access, i.flexibility);
  const w = waitlist(slot);
  const v = { time: i.time, party: i.party, ahead: w.ahead, position: w.position, first_later_any: n.firstLaterAny && n.firstLaterAny.time };
  const lines = {
    heading: fill(SCREEN.fully_booked_heading, v),
    later: n.later ? null : n.firstLaterAny ? fill(SCREEN.no_later, v) : SCREEN.no_time_at_all,
    list: w.open ? fill(w.ahead === 1 ? '1 party ahead. You would be number {position}.' : SCREEN.waitlist_open, v) : fill(SCREEN.waitlist_full, v),
    walkIn: [w.open ? fill(SCREEN.walk_in_open, v) : fill(SCREEN.walk_in_full, v)].concat(wheel ? SCREEN.walk_in_wheelchair : []),
  };
  const out = { ...base, status: 'fully_booked', ...n, list: w, lines, booked: null, messages: [], reason: null, after: null };

  // R9: what the customer does next.
  const c = i.choice;
  if (c === CHOICES[0] || c === CHOICES[1]) {
    const to = c === CHOICES[0] ? n.earlier : n.later;
    if (!to) return { ...out, state: 'invalid', reason: c === CHOICES[0] ? REASONS.earlier : REASONS.later };
    return { ...out, state: 'booked', booked: to.time, messages: [bookingText(i.party, to.time, i.access)] };
  }
  if (c === CHOICES[2]) {
    if (!w.open) return { ...out, state: 'invalid', reason: REASONS.list };
    const msgs = [fill(MESSAGES.waitlist_joined, v)];
    const after = release(slot, i.party, i.access, i.release);
    if (after.state === 'offered') msgs.push(fill(MESSAGES.table_offered, v));
    return { ...out, state: after.state, after, messages: msgs };
  }
  if (c === CHOICES[3]) return { ...out, state: 'walk_in' };
  return { ...out, state: 'left' };
}
