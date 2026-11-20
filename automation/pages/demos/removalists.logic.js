// Removalist worked example: the move brief and the summary an estimator reads.
// Pure functions only. Implements rules R2 to R14 of content/removalists.workflow.json.
// The room categories, bulky items, access options and the verdict thresholds are
// example values the business sets, not industry facts (R1).

import { formatDate, parseISODate } from './kit.js';

export const FIRST_NAME = 'Tanvi';
export const MIN_DATE = '2020-01-01';
export const MAX_DATE = '2035-12-31';
export const MAX_ROOMS = 10;

// Inputs, word for word from the spec, in the spec's order.
export const ROOMS = [
  { id: 'bedrooms', label: 'Bedrooms' },
  { id: 'living', label: 'Living and dining areas' },
  { id: 'study', label: 'Study or home office' },
  { id: 'garage', label: 'Garage or shed' },
  { id: 'outdoor', label: 'Outdoor area' },
];
export const BULKY = ['Piano', 'Pool table', 'Safe', 'Large fridge or freezer', 'Gym equipment', 'Trampoline or play set'];
export const LEVELS = ['Ground level, no steps', 'A few outside steps', 'Stairs inside', 'Lift'];
export const PARKING = ['Truck at the door', 'Short carry from the truck', 'Long carry from the truck', 'Parking restricted'];
export const FLEX = ['Fixed date', 'Flexible by a few days', 'Flexible by a week or more'];
export const TIED = ['No', 'Yes'];
export const ENDS = [
  { key: 'pickup', label: 'Pick-up', lower: 'pick-up' },
  { key: 'delivery', label: 'Delivery', lower: 'delivery' },
];

export const DEFAULTS = {
  rooms: { bedrooms: 3, living: 2, study: 1, garage: 1, outdoor: 0 },
  bulky: ['Piano', 'Large fridge or freezer'],
  pickup_level: 'Stairs inside',
  pickup_parking: 'Parking restricted',
  delivery_level: 'A few outside steps',
  delivery_parking: 'Short carry from the truck',
  move_date: '2027-05-14',
  flex: 'Flexible by a few days',
  tied: 'No',
};

// Severity of each access option, by option index (R6): '' none, 'note', 'check'.
export const LEVEL_TONE = ['', 'note', 'check', 'check'];
export const PARKING_TONE = ['', 'note', 'check', 'check'];

// Flag texts and item notes, word for word from the spec.
const FLAG = {
  stairs: '{End}: stairs inside. Ask how many flights and whether large items fit the stairwell.',
  lift: '{End}: lift. Ask whether it must be booked and when it can be used.',
  steps: '{End}: a few outside steps. Note how many.',
  short_carry: '{End}: short carry from the truck to the door.',
  long_carry: '{End}: long carry from the truck. Ask how far and over what ground.',
  restricted: '{End}: truck parking is restricted. Ask the council or building manager what permit or booking is needed. Rules vary.',
  bulky: 'Bulky items listed: {n}. Notes below.',
  bulky_stairs: 'Bulky items and stairs on the same move. Ask for photos of the stairwell.',
  date_tied: 'Date is tied to a settlement or lease end. Confirm access times at both ends and ask whether storage may be needed if it slips.',
  date_fixed: 'Date is fixed. Check crew availability first.',
  date_weekend: 'Move date is a Saturday or Sunday. Check crew availability.',
};
const ITEM_NOTES = [
  'Piano: ask whether it is an upright or a grand, and which stairs it must use.',
  'Pool table: ask who dismantles and reassembles it.',
  'Safe: ask the make and model, and whether it is bolted down.',
  'Large fridge or freezer: ask the model, and whether it fits through the doors at both ends.',
  'Gym equipment: ask which pieces come apart.',
  'Trampoline or play set: ask whether it is already dismantled.',
];
// Level and parking option index to flag key (null: no flag) and topic stem (R10).
const LEVEL_FLAG = [null, 'steps', 'stairs', 'lift'];
const PARKING_FLAG = [null, 'short_carry', 'long_carry', 'restricted'];
const TOPIC = { stairs: 'the stairs at ', lift: 'the lift at ', long_carry: 'the carry from the truck at ', restricted: 'truck parking at ' };

export const TEMPLATES = {
  ready: 'Hi {first_name}, thanks for your move brief. We have what we need and will send a written quote for {move_date}.',
  confirm: 'Hi {first_name}, thanks for your move brief. Before we send a written quote we need to confirm: {topics}. We will contact you to go through them.',
  photos: 'Hi {first_name}, thanks for your move brief. To quote properly we would like photos or a short video of: {photo_topics}. Reply with them when you can. Nothing is booked yet.',
};

export const VERDICTS = {
  incomplete: 'Brief incomplete',
  ready: 'Ready to quote from this brief',
  confirm: 'Quote after confirming the flagged items',
  photos: 'Ask for photos or a video walk-through first',
};
// Plain labels for the workflow states the demo can reach on screen.
export const STATE_LABELS = {
  incomplete: 'Brief incomplete',
  ready: 'Ready to quote',
  confirming: 'Confirming details',
  photos_requested: 'Photos requested',
};
const STATE_OF = { incomplete: 'incomplete', ready: 'ready', confirm: 'confirming', photos: 'photos_requested' };

export const MISSING_ROOMS = 'Add at least one room.';
export const MISSING_DATE = 'Enter a valid move date.';

const fill = (t, vars) => t.replace(/\{(\w+)\}/g, (m, k) => (k in vars ? String(vars[k]) : m));

// R2: a counter is a whole number from 0 to 10. Anything else is brought into range
// (the spec does not define bad values; the simplest reading is to clamp them).
export function clampCount(v) {
  const n = Math.trunc(Number(v));
  if (!Number.isFinite(n) || n < 0) return 0;
  return n > MAX_ROOMS ? MAX_ROOMS : n;
}

// R2: plus and minus step by 1 and stop at 0 and 10.
export const stepCount = (v, delta) => clampCount(clampCount(v) + (delta > 0 ? 1 : delta < 0 ? -1 : 0));

// R3: a real calendar date from 2020-01-01 to 2035-12-31 inclusive.
export const validDate = (s) => typeof s == 'string' && !!parseISODate(s) && s >= MIN_DATE && s <= MAX_DATE;

// R11: "Fri 14 May 2027".
export const showDate = (s) => formatDate(s, { short: true });

export const totalRooms = (rooms) => ROOMS.reduce((t, r) => t + clampCount(rooms && rooms[r.id]), 0);

// R5: "Label: n" for each category above 0, in category order, joined by "; ".
export const roomsLine = (rooms) => ROOMS.filter((r) => clampCount(rooms && rooms[r.id]) > 0)
  .map((r) => r.label + ': ' + clampCount(rooms[r.id])).join('; ');

// Ticked bulky items in option order; unknown values and repeats drop out.
export const bulkyList = (ticked) => BULKY.filter((b) => (ticked || []).includes(b));

// The flag an access option raises at one end, or null. Used by the end cards too.
export function accessFlag(end, kind, option) {
  const i = (kind == 'level' ? LEVELS : PARKING).indexOf(option);
  const key = i < 0 ? null : (kind == 'level' ? LEVEL_FLAG : PARKING_FLAG)[i];
  if (!key) return null;
  const e = ENDS.find((x) => x.key == end) || ENDS[0];
  return {
    severity: (kind == 'level' ? LEVEL_TONE : PARKING_TONE)[i],
    text: fill(FLAG[key], { End: e.label }),
    end: e.label,
    topic: TOPIC[key] ? TOPIC[key] + e.lower : null,
  };
}

// R6 to R8: every flag, in order.
export function flagsFor(input) {
  const out = [];
  for (const e of ENDS) {
    for (const kind of ['level', 'parking']) {
      const f = accessFlag(e.key, kind, input[e.key + '_' + kind]);
      if (f) out.push(f);
    }
  }
  const bulky = bulkyList(input.bulky);
  if (bulky.length) {
    out.push({ severity: 'check', text: fill(FLAG.bulky, { n: bulky.length }), topic: 'your bulky items (' + bulky.join(', ') + ')' });
    for (const b of bulky) out.push({ severity: 'note', text: ITEM_NOTES[BULKY.indexOf(b)] });
    if (input.pickup_level == LEVELS[2] || input.delivery_level == LEVELS[2]) {
      out.push({ severity: 'check', text: FLAG.bulky_stairs });
    }
  }
  if (input.tied == 'Yes') out.push({ severity: 'check', text: FLAG.date_tied, topic: 'your settlement or lease date', date: true });
  if (input.flex == FLEX[0]) out.push({ severity: 'note', text: FLAG.date_fixed });
  if (validDate(input.move_date)) {
    const d = new Date(input.move_date + 'T00:00:00Z').getUTCDay();
    if (d == 0 || d == 6) out.push({ severity: 'note', text: FLAG.date_weekend });
  }
  return out;
}

// R4: what is missing, rooms first.
export function missingFor(input) {
  const m = [];
  if (totalRooms(input.rooms) == 0) m.push(MISSING_ROOMS);
  if (!validDate(input.move_date)) m.push(MISSING_DATE);
  return m;
}

// R9: the tier from the number of checks (example thresholds).
export const tierFor = (checks) => (checks == 0 ? 'ready' : checks <= 2 ? 'confirm' : 'photos');

// The whole brief: R4 to R11.
export function run(input, firstName = FIRST_NAME) {
  const missing = missingFor(input);
  if (missing.length) {
    return { tier: 'incomplete', state: 'incomplete', verdict: VERDICTS.incomplete, missing };
  }
  const flags = flagsFor(input);
  const checks = flags.filter((f) => f.severity == 'check');
  const tier = tierFor(checks.length);
  const topics = checks.filter((f) => f.topic);
  const vars = {
    first_name: firstName,
    move_date: showDate(input.move_date),
    topics: topics.map((f) => f.topic).join('; '),
    photo_topics: topics.filter((f) => !f.date).map((f) => f.topic).join('; '),
  };
  return {
    tier,
    state: STATE_OF[tier],
    verdict: VERDICTS[tier],
    missing: [],
    total_rooms: totalRooms(input.rooms),
    rooms_line: roomsLine(input.rooms),
    bulky: bulkyList(input.bulky),
    move_date_display: vars.move_date,
    flags,
    check_count: checks.length,
    note_count: flags.length - checks.length,
    message: fill(TEMPLATES[tier], vars),
  };
}

// "1 check, 2 notes": the count line, with singular forms for 1.
export const countLine = (checks, notes) =>
  checks + (checks == 1 ? ' check, ' : ' checks, ') + notes + (notes == 1 ? ' note' : ' notes');

// R12: the summary as plain text, for the "Copy the summary" button.
export function summaryText(r) {
  if (r.tier == 'incomplete') return r.verdict + '\n' + r.missing.join('\n');
  return [
    'Verdict: ' + r.verdict,
    'Rooms: ' + r.rooms_line + ' (total ' + r.total_rooms + ')',
    'Bulky items: ' + (r.bulky.length ? r.bulky.join(', ') : 'None listed'),
    'Move date: ' + r.move_date_display,
    'Flags:',
    ...r.flags.map((f) => (f.severity == 'check' ? '[Check] ' : '[Note] ') + f.text),
    'Message to the customer (would be sent by email):',
    r.message,
  ].join('\n');
}
