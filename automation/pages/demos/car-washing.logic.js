// Car detailing worked example: pure logic. No DOM. Every number is an example value the business sets.

export const SIZES = ['Small hatch or coupe', 'Sedan or wagon', 'SUV or dual-cab ute', 'Van or seven-seater'];
export const CONDITIONS = [
  'Light: dusty outside, tidy inside',
  'Normal: a few weeks of use, inside and out',
  'Heavy: mud, sand, pet hair or food spills',
  'Neglected: stains, smells or months of build-up',
];
export const TIMES = ['Up to 1.5 hours', 'Up to 3 hours', 'Up to 5 hours', 'A full day, up to 8 hours'];
export const SERVICES = ['Mobile', 'Drop-off'];
export const SUBURBS = ['Exampleton', 'Sampleville', 'Demoburg', 'Testfield', 'Suburb not listed'];
export const SITES = ['Tap, power and shade', 'Tap and power, open sun', 'No tap or power'];

export const DEFAULTS = {
  size: 'SUV or dual-cab ute',
  condition: 'Heavy: mud, sand, pet hair or food spills',
  time: 'Up to 5 hours',
  service: 'Mobile',
  suburb: 'Exampleton',
  site: 'Tap, power and shade',
};

const ADDERS = [0, 15, 30, 45];
const SLOTS = [90, 180, 300, 480];

// scope: 'out' outside only, 'in' inside only, 'both' inside and outside.
export const PACKAGES = [
  { key: 'A', name: 'Exterior refresh', base: 60, level: 1, scope: 'out', covers: 'Hand wash, wheels, windows, dry.' },
  { key: 'B', name: 'Interior reset', base: 90, level: 1, scope: 'in', covers: 'Vacuum, wipe surfaces, inside windows, mats.' },
  { key: 'C', name: 'Inside and out', base: 150, level: 3, scope: 'both', covers: 'Everything in Exterior refresh and Interior reset.' },
  { key: 'D', name: 'Deep detail', base: 270, level: 4, scope: 'both', covers: 'Everything in Inside and out, plus pet hair, seat and carpet stain attention, and wheel arches. Needs shade when done mobile.' },
];

export const ADDONS = [
  { name: 'Quick interior vacuum', extra: 30 },
  { name: 'Wheel arches and door jambs', extra: 20 },
  { name: 'Pet hair and sand removal', extra: 45 },
];

export const WASH_WATER = 'Wash-water rules vary by state and council. Ask your state EPA and council what applies.';
export const REQUEST_TEXT = 'Your suburb is at the edge of the area. This is a request. The office confirms the time before it is booked.';
export const D_LINE = 'Deep detail already includes pet hair and stain work.';
export const B_LINE = 'Covers the inside only. Book the outside as a second visit.';
export const OVER_SLOT = 'Together these run past your slot. Choose one, or a longer slot.';
export const NO_FIT = 'does not fit your slot, choose a longer one';

const pick = (list, values, v) => {
  const i = list.indexOf(v);
  if (i < 0) throw new RangeError('Unknown option: ' + v);
  return values[i];
};

/** R2: minutes for a package on this vehicle. */
export const sizeAdder = (size) => pick(SIZES, ADDERS, size);
export const slotMinutes = (time) => pick(TIMES, SLOTS, time);
/** R3: needed level 1 to 4. */
export const neededLevel = (condition) => pick(CONDITIONS, [1, 2, 3, 4], condition);
export const neededScope = (condition) => (neededLevel(condition) === 1 ? 'out' : 'both');

/** R5 */
export function coverage(need, scope) {
  if (need === 'out') return scope === 'out' ? 40 : scope === 'in' ? 0 : 25;
  return scope === 'both' ? 40 : 10;
}
/** R6 */
export function depth(d) {
  if (d === 0) return 30;
  if (d === -1) return 15;
  if (d <= -2) return 0;
  if (d === 1) return 20;
  return 10;
}

/** R12 coverage line. */
export function coverageLine(need, scope) {
  if (scope === 'in') return 'Covers the inside only. The outside stays untouched.';
  if (need === 'out') return scope === 'out' ? 'Covers the outside, which is what you described.' : 'Covers the inside as well, which you did not ask for.';
  return scope === 'out' ? 'Covers the outside only. The inside stays untouched.' : 'Covers the inside and outside.';
}
/** R12 depth line. */
export function depthLine(d) {
  if (d === 0) return 'Built for this level of dirt.';
  if (d === -1) return 'Built for a lighter state than yours, so some marks may stay.';
  if (d <= -2) return 'Built for a much lighter state than yours.';
  if (d === 1) return 'More thorough than your car needs.';
  return 'Far more than your car needs.';
}

/** R9 */
export function mobileStatus(s) {
  if (s.service !== 'Mobile') return 'ok';
  if (s.suburb === 'Testfield') return 'blocked_area';
  if (s.site === 'No tap or power') return 'blocked_site';
  if (s.suburb === 'Demoburg' || s.suburb === 'Suburb not listed') return 'request';
  return 'ok';
}

export const STATUS_TEXT = {
  ok: 'In the example area',
  request: 'Edge of the area: a request',
  blocked_area: 'Outside the example area',
  blocked_site: 'Site is missing a tap or power',
};

const UNAVAILABLE = {
  blocked_area: (s) => 'Mobile service is not offered in ' + s.suburb + ' in this example.',
  blocked_site: () => 'The crew needs a tap and power on site in this example.',
  sun: () => 'Deep detail needs shade for mobile jobs in this example.',
};

/** R2 to R13 and R16: the four cards, ranked. */
export function rank(s) {
  const adder = sizeAdder(s.size);
  const slot = slotMinutes(s.time);
  const need = neededLevel(s.condition);
  const scope = neededScope(s.condition);
  const status = mobileStatus(s);
  const mobile = s.service === 'Mobile';
  const blocked = status === 'blocked_area' || status === 'blocked_site';
  const cards = PACKAGES.map((p, order) => {
    const minutes = p.base + adder;
    const d = p.level - need;
    const score = coverage(scope, p.scope) + depth(d);
    let why = null;
    if (blocked) why = status;
    else if (mobile && p.key === 'D' && s.site === 'Tap and power, open sun') why = 'sun';
    const tier = why ? 2 : minutes <= slot ? 0 : 1;
    const lines = [coverageLine(scope, p.scope), depthLine(d)];
    return { ...p, order, minutes, d, score, tier, why, lines, reasons: lines.concat(timeLine(tier, minutes, slot, why, s)) };
  });
  cards.sort((a, b) => a.tier - b.tier || b.score - a.score || a.minutes - b.minutes || a.order - b.order);
  const topOk = cards[0].tier === 0;
  cards.forEach((c, i) => {
    c.rank = i + 1;
    c.tag = c.tier === 2 ? 'Not available' : c.tier === 1 ? 'Needs a longer slot' : status === 'request' && topOk ? 'Request, office confirms' : 'Can be booked';
  });
  return { cards, slot, status, need, scope, mobile };
}

function timeLine(tier, m, slot, why, s) {
  if (tier === 2) return UNAVAILABLE[why](s);
  return 'Takes about ' + m + ' minutes, ' + (tier === 0 ? 'within' : 'longer than') + ' your ' + slot + ' minute slot.';
}

/** R15: add-ons for the rank 1 card, or a single line instead. */
export function addons(r) {
  const top = r.cards[0];
  if (top.tier !== 0) return { list: [], line: null };
  if (top.key === 'D') return { list: [], line: D_LINE };
  if (top.key === 'B') return { list: [], line: B_LINE };
  const names = top.key === 'A' ? ['Quick interior vacuum']
    : top.key === 'C' && r.need === 3 ? ['Wheel arches and door jambs', 'Pet hair and sand removal']
    : top.key === 'C' && r.need === 2 ? ['Wheel arches and door jambs'] : [];
  const list = ADDONS.filter((a) => names.includes(a.name)).map((a) => ({ ...a, fits: top.minutes + a.extra <= r.slot }));
  const fitting = list.filter((a) => a.fits);
  let together = null;
  if (fitting.length >= 2) {
    const n = fitting.reduce((t, a) => t + a.extra, top.minutes);
    together = { minutes: n, over: n > r.slot };
  }
  return { list, line: null, together };
}

/**
 * Best match: the highest scoring package that is not unavailable (score, then minutes, then A to D).
 * R11 ranks fit first, so this can sit below rank 1 when the slot is too short for it.
 */
export function bestMatch(r) {
  return r.cards.filter((c) => c.tier < 2).reduce((a, c) => (!a || c.score > a.score || (c.score === a.score && (c.minutes < a.minutes || (c.minutes === a.minutes && c.order < a.order))) ? c : a), null);
}

/** S1: the package built for this car needs a longer slot, while a weaker match fits. Null otherwise. */
export function mismatch(r) {
  const b = bestMatch(r);
  return b && b.tier === 1 && r.cards[0].tier === 0 ? b : null;
}

export const mismatchText = (c) => 'The package built for this car, ' + c.name + ', needs about ' + c.minutes + ' minutes. Choose a longer slot.';

/** R14: the banner above the cards, or null. The mismatch line (S1) comes before the request line. */
export function banner(s, r) {
  if (r.status === 'blocked_area' || r.status === 'blocked_site') {
    const dr = rank({ ...s, service: 'Drop-off' });
    const t = dr.cards[0];
    const m = mismatch(dr);
    const tail = ' Drop-off would put ' + t.name + ' first, at about ' + t.minutes + ' minutes.' + (m ? ' ' + mismatchText(m) : '');
    return r.status === 'blocked_area'
      ? s.suburb + ' is outside the example mobile area.' + tail
      : 'Mobile needs a tap and power on site in this example.' + tail;
  }
  if (r.cards.every((c) => c.tier === 1)) {
    const short = r.cards.reduce((a, c) => (c.minutes < a.minutes || (c.minutes === a.minutes && c.order < a.order) ? c : a));
    return 'Nothing fits a ' + r.slot + ' minute slot for this vehicle. The shortest package is ' + short.name + ' at about ' + short.minutes + ' minutes. Choose a longer slot.';
  }
  const m = mismatch(r);
  const lines = [m && mismatchText(m), r.status === 'request' && r.cards[0].tier === 0 && REQUEST_TEXT].filter(Boolean);
  return lines.length ? lines.join(' ') : null;
}

/** One line for narrow screens, shown right under the size, condition and time answers. */
export function headline(s, r) {
  if (r.status === 'blocked_area' || r.status === 'blocked_site') {
    const t = rank({ ...s, service: 'Drop-off' }).cards[0];
    return 'Mobile is not offered for this job. Drop-off pick: ' + t.name + ', ' + t.minutes + ' minutes.';
  }
  const m = mismatch(r) || (r.cards[0].tier === 1 ? r.cards[0] : null);
  if (m) return 'Built for this car: ' + m.name + ', ' + m.minutes + ' minutes. It needs a longer slot.';
  return 'Recommended: ' + r.cards[0].name + ', ' + r.cards[0].minutes + ' minutes.';
}

/**
 * R17, simplest reading of the tester's fix: only what the pick really leaves out (an untouched side, a lighter build).
 * A more thorough pick says how much longer it takes than rank 1 instead. Rank 1 shows a line only when it leaves
 * something out, so a weak match that ranks first because it fits is never passed off as complete.
 */
export function leavesOut(card, first) {
  const missing = card.lines.filter((t, i) => (i === 0 ? / untouched\.$/.test(t) : card.d < 0));
  if (missing.length) return 'This leaves out: ' + missing.join(' ') + ' Confirm to continue.';
  if (card.rank === 1 || !first || card.d <= 0 || card.minutes <= first.minutes) return null;
  return 'This takes ' + (card.minutes - first.minutes) + ' minutes more than the recommended package, ' + first.name + '. Confirm to continue.';
}

const SCOPE_WORDS = { out: 'the outside only', in: 'the inside only', both: 'the inside and outside' };

/** Screen message after confirming. */
export function bookingText(card, minutes, service) {
  return 'Example booking: ' + card.name + ', ' + minutes + ' minutes, ' + service.toLowerCase() + '. This covers ' + SCOPE_WORDS[card.scope] + '. It is an example, nothing has been booked or sent.';
}

export function prepText(card) {
  return 'Hi Sam, Example Detailing Co. will arrive between the times booked for your ' + card.name + '. Please clear personal items from the car, park where the crew can reach a tap and power, and keep pets inside.';
}

/** S3: an edge of area request is not booked yet, so the customer gets an acknowledgement, not the prep text. */
export function requestAckText(card) {
  return 'Hi Sam, Example Detailing Co. has your request for ' + card.name + '. The office will confirm a time before anything is booked. Nothing to do until then.';
}

export function worseText(pkg, addon, minutes) {
  return 'Hi Sam, the car needs more than the booked ' + pkg + '. Reply 1 to add ' + addon + ' for ' + minutes + ' extra minutes, or 2 to go ahead as booked. If we hear nothing we will do the booked package.';
}

/** Step 4: total minutes of a pick, and whether it can be confirmed. */
export function total(card, chosen, slot) {
  const extra = ADDONS.filter((a) => chosen.includes(a.name)).reduce((t, a) => t + a.extra, 0);
  const minutes = card.minutes + extra;
  return { minutes, fits: minutes <= slot };
}

/** The next longer slot label, or null at a full day. */
export function longerSlot(time) {
  const i = TIMES.indexOf(time);
  return i >= 0 && i < TIMES.length - 1 ? TIMES[i + 1] : null;
}

/** The shortest slot that holds the given minutes, or null. */
export function slotFor(minutes) {
  return TIMES.find((t, i) => SLOTS[i] >= minutes) || null;
}
