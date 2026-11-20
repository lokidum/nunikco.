// Sydney worked example: multi-area enquiry routing. Pure functions only.
// Every rule here is from content/sydney.workflow.json (S1 to S12).

export const BUSINESS = 'Example Property Services';

// Example values the business sets (S1), word for word from the spec.
export const AREAS = [
  { area: 'West', team: 'West team', suburbs: ['Parramatta', 'Blacktown', 'Penrith', 'Castle Hill'] },
  { area: 'North', team: 'North team', suburbs: ['Chatswood', 'Manly', 'Mosman', 'Hornsby'] },
  { area: 'South', team: 'South team', suburbs: ['Cronulla', 'Sutherland', 'Miranda', 'Kogarah'] },
];

export const WINDOWS = ['24', '48', '72'];
export const DEFAULT_WINDOW = '48';
export const MAX_SUBURB = 40;

// The seven sample enquiries. minutes = minutes since Monday 00:00.
export const ENQUIRIES = [
  { n: 1, when: 'Mon 08:10', minutes: 490, name: 'Priya', contact_ref: 'C-101', suburb: 'Parramatta', job: 'Gutter clean' },
  { n: 2, when: 'Mon 09:45', minutes: 585, name: 'Tom', contact_ref: 'C-102', suburb: 'Chatswood', job: 'Pressure wash' },
  { n: 3, when: 'Mon 11:30', minutes: 690, name: 'Mei', contact_ref: 'C-103', suburb: 'Newcastle', job: 'Fence repair' },
  { n: 4, when: 'Tue 08:00', minutes: 1920, name: 'Priya', contact_ref: 'C-101', suburb: 'Parramatta', job: 'Gutter clean' },
  { n: 5, when: 'Tue 10:15', minutes: 2055, name: 'Sam', contact_ref: 'C-104', suburb: 'Cronulla', job: 'Gutter clean' },
  { n: 6, when: 'Wed 12:00', minutes: 3600, name: 'Dana', contact_ref: 'C-105', suburb: ' mosman ', job: 'Fence repair' },
  { n: 7, when: 'Thu 09:00', minutes: 4860, name: 'Tom', contact_ref: 'C-102', suburb: 'Chatswood', job: 'Pressure wash' },
];

// Message templates, word for word from the spec.
export const MSG = {
  routed_customer: 'Hi {first_name}, thanks for your enquiry about {job} in {suburb}. Our {team} will be in touch. This is an example message from Example Property Services.',
  routed_team: 'New enquiry for {team}: {job} in {suburb}. Customer: {first_name}, ref {contact_ref}. Received {when}.',
  out_of_area: 'Hi {first_name}, thanks for getting in touch. We do not cover {suburb} at the moment, so we cannot take this job. If you have another address in one of our areas, please send it through. This is an example message from Example Property Services.',
  duplicate: 'Enquiry {n} looks like a repeat of enquiry {original_n} (same contact, same job, {gap} later). Not routed again.',
  needs_review: 'Enquiry {n} from {first_name} has no suburb. Held for a person to check.',
};

export const CHANNEL = {
  routed_customer: 'Customer confirmation',
  routed_team: 'Team notification',
  out_of_area: 'Customer reply, out of area',
  duplicate: 'Office note, duplicate',
  needs_review: 'Office note, needs review',
};

// Plain words for each state: never show the internal name.
export const STATE_LABEL = {
  routed: 'Routed',
  out_of_area: 'Out of area',
  duplicate: 'Duplicate',
  needs_review: 'Needs review',
};

export const fill = (t, v) => t.replace(/\{(\w+)\}/g, (m, k) => (k in v ? String(v[k]) : m));

// S2: trim, collapse runs of spaces, compare without case.
export const tidy = (s) => String(s == null ? '' : s).trim().replace(/\s+/g, ' ');
export const same = (a, b) => tidy(a).toLowerCase() === tidy(b).toLowerCase();

const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const two = (x) => (x < 10 ? '0' : '') + x;

// "Mon 08:10" from minutes since Monday 00:00 (weeks wrap).
export function whenText(minutes) {
  const d = Math.floor(minutes / 1440);
  const m = minutes - d * 1440;
  return DAYS[((d % 7) + 7) % 7] + ' ' + two(Math.floor(m / 60)) + ':' + two(m % 60);
}

// "23 h 50 min", "48 h", "5 min".
export function gapText(minutes) {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (!h) return m + ' min';
  return m ? h + ' h ' + m + ' min' : h + ' h';
}

const list = (xs) => (xs.length < 2 ? xs.join('') : xs.slice(0, -1).join(', ') + ' and ' + xs[xs.length - 1]);

// S5 and S6: warnings about the table, in table order.
export function warnings(areas) {
  const out = [];
  const seen = [];
  areas.forEach((row) => {
    row.suburbs.forEach((s) => {
      const k = tidy(s).toLowerCase();
      if (!k || seen.includes(k)) return;
      seen.push(k);
      const rows = areas.filter((r) => r.suburbs.some((x) => same(x, k))).map((r) => r.area);
      if (rows.length > 1) out.push(tidy(s) + ' is in ' + list(rows) + '. The first row in the table wins.');
    });
  });
  areas.forEach((r) => {
    if (!r.suburbs.some((s) => tidy(s))) out.push(r.area + ' has no suburbs, so nothing will reach ' + r.team + '.');
  });
  return out;
}

// S4: first row (table order) that lists the tidied suburb exactly.
export function route(areas, suburb) {
  const k = tidy(suburb).toLowerCase();
  if (!k) return null;
  for (let i = 0; i < areas.length; i++) {
    const hit = areas[i].suburbs.find((s) => same(s, k));
    if (hit) return { row: i, suburb: tidy(hit) };
  }
  return null;
}

function check(areas, windowHours) {
  if (!Array.isArray(areas) || areas.length !== 3) throw new RangeError('The table has three rows.');
  const w = Number(windowHours);
  if (!WINDOWS.includes(String(windowHours)) && !(Number.isFinite(w) && w > 0)) throw new RangeError('Unknown window: ' + windowHours);
  return w;
}

// The whole run (S2 to S9). Returns plain data; the DOM file formats it.
export function run({ areas = AREAS, windowHours = DEFAULT_WINDOW, enquiries = ENQUIRIES } = {}) {
  const w = check(areas, windowHours) * 60;
  const ordered = enquiries.map((e, i) => ({ e, i })).sort((a, b) => a.e.minutes - b.e.minutes || a.i - b.i).map((x) => x.e);
  const results = [];
  for (const e of ordered) {
    const suburb = tidy(e.suburb);
    const when = e.when || whenText(e.minutes);
    const r = { n: e.n, when, minutes: e.minutes, name: e.name || '', contact_ref: e.contact_ref, job: e.job, suburbRaw: e.suburb, suburb, tidied: suburb !== e.suburb, messages: [] };
    const v = { n: e.n, first_name: r.name, job: e.job, suburb, contact_ref: e.contact_ref, when };
    if (!suburb) {
      r.state = 'needs_review';
      r.messages.push({ key: 'needs_review', side: 'system', text: fill(MSG.needs_review, v) });
    } else {
      // S3: most recent earlier original, same contact and job, inside the window.
      let orig = null;
      for (const p of results) {
        if (p.state === 'duplicate' || p.state === 'needs_review') continue;
        if (p.contact_ref !== e.contact_ref || p.job !== e.job) continue;
        const gap = e.minutes - p.minutes;
        if (gap >= 0 && gap <= w) orig = p;
      }
      if (orig) {
        r.state = 'duplicate';
        r.original = orig.n;
        r.gap = e.minutes - orig.minutes;
        r.messages.push({ key: 'duplicate', side: 'system', text: fill(MSG.duplicate, { ...v, original_n: orig.n, gap: gapText(r.gap) }) });
      } else {
        const hit = route(areas, suburb);
        if (hit) {
          const row = areas[hit.row];
          r.state = 'routed';
          r.row = hit.row;
          r.area = row.area;
          r.team = row.team;
          r.suburb = hit.suburb;
          const t = { ...v, suburb: hit.suburb, team: row.team };
          r.messages.push({ key: 'routed_customer', side: 'in', meta: 'Customer confirmation to ' + r.name + ', would be sent', text: fill(MSG.routed_customer, t) });
          r.messages.push({ key: 'routed_team', side: 'out', meta: 'Team notification to ' + row.team + ', would be sent', text: fill(MSG.routed_team, t) });
        } else {
          r.state = 'out_of_area';
          r.messages.push({ key: 'out_of_area', side: 'in', meta: 'Customer reply, out of area, to ' + r.name + ', would be sent', text: fill(MSG.out_of_area, v) });
        }
      }
    }
    results.push(r);
  }
  const teams = areas.map((a, i) => ({ area: a.area, team: a.team, count: results.filter((r) => r.state === 'routed' && r.row === i).length }));
  const counts = { out_of_area: 0, duplicate: 0, needs_review: 0 };
  results.forEach((r) => { if (r.state in counts) counts[r.state]++; });
  const summary = teams.map((t) => t.team + ' ' + t.count).join(', ')
    + ', out of area ' + counts.out_of_area + ', duplicate ' + counts.duplicate + ', needs review ' + counts.needs_review
    + ' (total ' + results.length + ')';
  return { results, teams, counts, summary, warnings: warnings(areas) };
}

// "newcastle" or "bondi junction" becomes "Newcastle", "Bondi Junction": a place name in a message never starts lower case.
// Only a lower-case first letter of each word changes; the rest is kept as typed ("McMahons Point" stays).
export const titleCase = (s) => s.replace(/(^|[\s-])(\p{Ll})/gu, (m, a, b) => a + b.toUpperCase());

// Table edits (S10). Each returns a new table and never changes the old one.
const copy = (areas) => areas.map((a) => ({ ...a, suburbs: a.suburbs.slice() }));

export function addSuburb(areas, row, text) {
  const s = tidy(text);
  if (!s) return { areas, error: 'Type a suburb first.' };
  if (s.length > MAX_SUBURB) return { areas, error: 'Keep the suburb under ' + MAX_SUBURB + ' letters.' };
  const hit = areas[row].suburbs.find((x) => same(x, s));
  if (hit) return { areas, error: tidy(hit) + ' is already in ' + areas[row].area + '.' };
  // Reuse the spelling another row already has, so one place has one name.
  let known = null;
  areas.forEach((a) => { known = known || a.suburbs.find((x) => same(x, s)); });
  const out = copy(areas);
  out[row].suburbs.push(known ? tidy(known) : titleCase(s));
  return { areas: out, error: '' };
}

export function removeSuburb(areas, row, i) {
  const out = copy(areas);
  out[row].suburbs.splice(i, 1);
  return out;
}

// Move a suburb to the end of another row. If that row already lists it, it is just taken out of this one.
export function moveSuburb(areas, from, i, to) {
  const out = copy(areas);
  const [s] = out[from].suburbs.splice(i, 1);
  if (s != null && !out[to].suburbs.some((x) => same(x, s))) out[to].suburbs.push(s);
  return out;
}

// Swap a row with the one above it (row order decides overlaps, S4).
export function moveRowUp(areas, row) {
  if (row < 1 || row >= areas.length) return areas;
  const out = copy(areas);
  [out[row - 1], out[row]] = [out[row], out[row - 1]];
  return out;
}

// One plain sentence saying why an enquiry went where it did.
export function why(r, windowHours = DEFAULT_WINDOW) {
  if (r.state === 'routed') return r.suburb + ' is in row ' + (r.row + 1) + ', so it goes to the ' + r.team + '.';
  if (r.state === 'out_of_area') return 'No row lists ' + r.suburb + '. No team is told, the reply would go to ' + r.name + ' and the enquiry goes on the out-of-area list for the office.';
  if (r.state === 'duplicate') return 'Same contact and same job as enquiry ' + r.original + ', ' + gapText(r.gap) + ' later, inside the ' + windowHours + ' hour window, so it is not routed and gets no customer reply. Enquiry ' + r.original + ' keeps its route.';
  return 'No suburb, so it is held for a person to check.';
}
