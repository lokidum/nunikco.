// Salon worked example: pure logic. No page objects, no clock, plain data out.
// Every value here is an example the salon would set (rule R1), taken from salons.workflow.json.

export const BUSINESS = 'Example Hair Studio';
export const CLIENT = 'Jess';
export const SERVICES = ['Cut and blow-dry', 'Colour consultation', 'Full head colour'];
export const HISTORIES = ['Colour with us before', 'New to colour here'];
export const PROCESSING = [
  { value: false, label: 'Blocked for the whole service' },
  { value: true, label: 'Free to take another client' },
];
export const STYLISTS = ['Any stylist', 'Ari', 'Bea', 'Cal'];
export const NAMES = ['Ari', 'Bea', 'Cal'];
export const DEFAULTS = { service: 'Full head colour', colour_history: 'Colour with us before', processing: false, stylist: 'Any stylist' };

export const SLOTS = 32;
export const STEP = 15;
export const CLOSE = 480;

// Existing stylist-busy time on the example Saturday, minutes after 09:00, [start, end).
export const BOOKINGS = {
  Ari: [[0, 90], [135, 165], [210, 300], [330, 390]],
  Bea: [[0, 45], [60, 180], [225, 330]],
  Cal: [[0, 120], [270, 360]],
};

export const MINUTES = { 'Cut and blow-dry': 45, 'Colour consultation': 30, 'Full head colour': 120 };

// The returning client in the one-tap example (R9).
export const LAST_VISIT = { service: 'Cut and blow-dry', stylist: 'Bea', start: '10:30' };

const pad = (n) => (n < 10 ? '0' : '') + n;

// R11: minute m after 09:00 as 24 hour HH:MM.
export const hhmm = (m) => pad(Math.floor((540 + m) / 60)) + ':' + pad((540 + m) % 60);

// 'HH:MM' back to minutes after 09:00, or null when it is not a time inside opening hours.
export function toMinutes(t) {
  const x = /^(\d\d):(\d\d)$/.exec(t || '');
  if (!x || +x[2] > 59) return null;
  const m = +x[1] * 60 + +x[2] - 540;
  return m >= 0 && m < CLOSE ? m : null;
}

// R3: [a,b) and [c,d) overlap when a < d and c < b.
export const overlaps = (a, b, c, d) => a < d && c < b;

const clash = (name, a, b) => BOOKINGS[name].some(([c, d]) => overlaps(a, b, c, d));

// R6: a client new to colour who asks for a full head colour gets a consultation first.
export const effectiveService = (service, history) =>
  service === 'Full head colour' && history === 'New to colour here' ? 'Colour consultation' : service;

// R4: the parts of the service that need the stylist, minutes from its start.
export function busySegments(service, processing) {
  if (service !== 'Full head colour') return [[0, MINUTES[service]]];
  return processing ? [[0, 30], [75, 120]] : [[0, 120]];
}

// R3 and R4: the state of one cell.
export function cellState(name, slot, service, processing) {
  const s = slot * STEP;
  if (clash(name, s, s + STEP)) return 'booked';
  if (s + MINUTES[service] > CLOSE) return 'too_short';
  return busySegments(service, processing).some(([x, y]) => clash(name, s + x, s + y)) ? 'too_short' : 'offered';
}

export const column = (name, service, processing) =>
  Array.from({ length: SLOTS }, (_, i) => cellState(name, i, service, processing));

function invalid(input) {
  const i = input || {};
  if (!SERVICES.includes(i.service)) return 'service must be one of the three listed services';
  if (!HISTORIES.includes(i.colour_history)) return 'colour_history must be Colour with us before or New to colour here';
  if (i.processing !== true && i.processing !== false) return 'processing must be true or false';
  if (!STYLISTS.includes(i.stylist)) return 'stylist must be Any stylist, Ari, Bea or Cal';
  return '';
}

// R8: offered cells in the given columns, by start time then stylist order.
function offeredIn(cols, names) {
  const list = [];
  for (let i = 0; i < SLOTS; i++) {
    for (const n of names) if (cols[n][i] === 'offered') list.push({ slot: i, name: n, label: hhmm(i * STEP) + ' ' + n });
  }
  return list;
}

// The whole grid for one set of inputs (R2 to R8, R12).
export function run(input) {
  const detail = invalid(input);
  if (detail) return { error: 'invalid_input', detail };
  const effective = effectiveService(input.service, input.colour_history);
  const cols = {};
  const cells = {};
  for (const n of NAMES) {
    cols[n] = column(n, effective, input.processing);
    cells[n] = { booked: 0, offered: 0, too_short: 0 };
    for (const c of cols[n]) cells[n][c]++;
  }
  const selectable = input.stylist === 'Any stylist' ? NAMES : [input.stylist];
  const list = offeredIn(cols, selectable);
  const all = offeredIn(cols, NAMES);
  return {
    effective,
    consultInstead: effective !== input.service,
    minutes: MINUTES[effective],
    developing: effective === 'Full head colour' && input.processing,
    selectable,
    cols,
    cells,
    list,
    offered: list.map((o) => o.label),
    offered_count: list.length,
    earliest: list.length ? list[0].label : null,
    earliest_other_stylist: list.length ? null : all.length ? all[0].label : null,
  };
}

// Messages, word for word from the spec.
export const CONSULT_INSTEAD = 'As you have not had colour with us before, we have booked a 30 minute colour consultation instead. Your stylist plans the colour with you and then books the colour appointment.';

export function noneText(stylist, service, other) {
  const first = stylist + ' has nothing long enough for ' + service.toLowerCase() + ' today.';
  return other ? first + ' The earliest time with someone else is ' + other + '.' : first;
}

export const confirmText = (service, stylist, start, end, first = CLIENT) =>
  'Hi ' + first + ', ' + BUSINESS + ' here. You are booked for ' + service.toLowerCase() + ' with ' + stylist
  + ' at ' + start + ', finishing about ' + end + '. Reply to this text if you need to change it.';

export const developingText = (from, to) => 'Stylist free between ' + from + ' and ' + to + ' while the colour develops.';

// R10: what the confirmation panel shows for a chosen cell.
export function confirm(r, name, slot) {
  const s = slot * STEP;
  const start = hhmm(s);
  const end = hhmm(s + r.minutes);
  return {
    name, slot, start, end, service: r.effective,
    freeFrom: r.developing ? hhmm(s + 30) : null,
    freeTo: r.developing ? hhmm(s + 75) : null,
    devText: r.developing ? developingText(hhmm(s + 30), hhmm(s + 75)) : null,
    text: confirmText(r.effective, name, start, end),
  };
}

// R9: rebook as last time. Ignores the service, colour history and processing inputs.
export function rebook(last = LAST_VISIT) {
  const from = toMinutes(last && last.start);
  if (!last || !NAMES.includes(last.stylist) || !SERVICES.includes(last.service) || from === null) {
    return { error: 'invalid_input' };
  }
  const col = column(last.stylist, last.service, false);
  for (let i = Math.ceil(from / STEP); i < SLOTS; i++) {
    if (col[i] !== 'offered') continue;
    const start = hhmm(i * STEP);
    const end = hhmm(i * STEP + MINUTES[last.service]);
    const exact = i * STEP === from;
    const svc = last.service.toLowerCase();
    return {
      status: 'booked_same_stylist', stylist: last.stylist, service: last.service, slot: i, start, end, exact,
      text: exact
        ? 'Booked: ' + svc + ' with ' + last.stylist + ', ' + start + ' to ' + end + ', the same as last time.'
        : 'Your usual ' + last.start + ' with ' + last.stylist + ' is taken. Booked the nearest time after it: ' + start + ' to ' + end + '.',
    };
  }
  return { status: 'show_grid', stylist: last.stylist };
}

// For drawing: what each cell shows once a booking is chosen. A free cell that the new booking
// covers is part of that booking, not a gap: 'new' where the stylist works, 'developing' while
// the colour develops. A booked cell inside the developing time stays 'booked' (the stylist is
// with another client then), and an offered cell stays a start time the client can switch to.
export function display(col, mark) {
  return col.map((k, i) => {
    const m = mark && mark[i];
    return m && k === 'too_short' ? (m === 'dev' ? 'developing' : 'new') : k;
  });
}

// Runs of cells in one column. Offered cells stay single (each is a button);
// other cells merge with neighbours of the same shown state and the same booking mark.
export function groups(col, mark) {
  const out = [];
  const shown = display(col, mark);
  for (let i = 0; i < col.length; i++) {
    const m = (mark && mark[i]) || '';
    const k = shown[i];
    const prev = out[out.length - 1];
    if (prev && k !== 'offered' && prev.kind === k && prev.mark === m) prev.len++;
    else out.push({ kind: k, from: i, len: 1, mark: m });
  }
  return out;
}

// The new booking drawn on its stylist's column: 'fp' where the stylist works, 'dev' while the colour develops.
export function marks(c, developing, minutes) {
  const m = Array(SLOTS).fill('');
  if (!c) return m;
  for (let k = 0; k < minutes / STEP; k++) {
    const off = k * STEP;
    m[c.slot + k] = developing && off >= 30 && off < 75 ? 'dev' : 'fp';
  }
  return m;
}
