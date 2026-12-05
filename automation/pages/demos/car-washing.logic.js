// Car detailing worked example, simple pattern: pick how dirty Sam's SUV is, how long Sam has
// and whether Sam is in the mobile area; see the package that goes first and what gets booked.
// Pure functions only. Follows rules R2 to R11 and R14 of content/car-washing.workflow.json.
// Every minute figure is an example value the business sets, not an industry fact (R1).

export const NAME = 'Sam';

// R2: package base minutes and size adders.
export const PACKAGES = [
  { key: 'A', name: 'Exterior refresh', base: 60, level: 1, scope: 'out' },
  { key: 'B', name: 'Interior reset', base: 90, level: 1, scope: 'in' },
  { key: 'C', name: 'Inside and out', base: 150, level: 3, scope: 'both' },
  { key: 'D', name: 'Deep detail', base: 270, level: 4, scope: 'both' },
];
export const SIZES = { 'Small hatch or coupe': 0, 'Sedan or wagon': 15, 'SUV or dual-cab ute': 30, 'Van or seven-seater': 45 };
export const SIZE = 'SUV or dual-cab ute'; // Sam's car, as in the spec's sample run

// The three questions. Values are what the logic uses; labels are what the buttons say.
export const CONDITIONS = [
  { value: 'Light: dusty outside, tidy inside', label: 'Just dusty', why: 'It washes the outside, which is all a dusty car needs.' },
  { value: 'Normal: a few weeks of use, inside and out', label: 'A few weeks', why: 'It does the inside and outside, and nothing shorter does both.' },
  { value: 'Heavy: mud, sand, pet hair or food spills', label: 'Mud or pet hair', why: 'It does the inside and outside and is built for mud and pet hair.' },
  { value: 'Neglected: stains, smells or months of build-up', label: 'Stained', why: 'It is the only package built for stains and months of build-up.' },
];
export const TIMES = [
  { value: 'Up to 1.5 hours', label: '1.5 hours', minutes: 90 },
  { value: 'Up to 3 hours', label: '3 hours', minutes: 180 },
  { value: 'Up to 5 hours', label: '5 hours', minutes: 300 },
];
export const PLACES = [
  { value: 'Exampleton', label: 'In your area' },
  { value: 'Testfield', label: 'Outside your area' },
];
export const DEFAULTS = { condition: CONDITIONS[2].value, time: 'Up to 5 hours', place: 'Exampleton' };

const LEVELS = { 'Light: dusty outside, tidy inside': 1, 'Normal: a few weeks of use, inside and out': 2, 'Heavy: mud, sand, pet hair or food spills': 3, 'Neglected: stains, smells or months of build-up': 4 };
const SLOTS = { 'Up to 1.5 hours': 90, 'Up to 3 hours': 180, 'Up to 5 hours': 300, 'A full day, up to 8 hours': 480 };

/** R5 */
export function coverage(need, scope) {
  if (need == 'out') return scope == 'out' ? 40 : scope == 'in' ? 0 : 25;
  return scope == 'both' ? 40 : 10;
}
/** R6 */
export function depth(d) {
  return d == 0 ? 30 : d == -1 ? 15 : d <= -2 ? 0 : d == 1 ? 20 : 10;
}

/** R9: mobile status. */
export function mobileStatus(s) {
  if (s.service != 'Mobile') return 'ok';
  if (s.suburb == 'Testfield') return 'blocked_area';
  if (s.site == 'No tap or power') return 'blocked_site';
  if (s.suburb == 'Demoburg' || s.suburb == 'Suburb not listed') return 'request';
  return 'ok';
}

/** R2 to R11: the four packages, ranked, for the spec's full inputs. */
export function rank(s) {
  const need = LEVELS[s.condition];
  const scope = need == 1 ? 'out' : 'both';
  const slot = SLOTS[s.time];
  const status = mobileStatus(s);
  const blocked = status == 'blocked_area' || status == 'blocked_site';
  const cards = PACKAGES.map((p, order) => {
    const minutes = p.base + SIZES[s.size];
    const score = coverage(scope, p.scope) + depth(p.level - need);
    const off = blocked || (s.service == 'Mobile' && p.key == 'D' && s.site == 'Tap and power, open sun');
    return { ...p, order, minutes, score, tier: off ? 2 : minutes <= slot ? 0 : 1 };
  });
  cards.sort((a, b) => a.tier - b.tier || b.score - a.score || a.minutes - b.minutes || a.order - b.order);
  return { cards, status, slot, need };
}

/** The package built for this car: the best score that is not unavailable, then shorter, then A to D. */
export function bestMatch(cards) {
  return cards.filter((c) => c.tier < 2).sort((a, b) => b.score - a.score || a.minutes - b.minutes || a.order - b.order)[0];
}

/** The shortest of the three slots that holds these minutes. */
export const slotFor = (minutes) => TIMES.find((t) => t.minutes >= minutes);

/** What the package that would fit leaves out, against the one built for this car. */
function leavesOut(card) {
  return card.scope == 'out' ? 'leaves the inside untouched' : card.scope == 'in' ? 'leaves the outside untouched' : 'is built for a lighter clean';
}

/**
 * The whole result for one choice of inputs (the DEFAULTS shape), as plain sentences.
 * Each key except `say` fills the element with the same data-dm-out name in the demo.
 */
export function result(input) {
  const cond = CONDITIONS.find((c) => c.value == input.condition) || CONDITIONS.find((c) => c.value == DEFAULTS.condition);
  const time = TIMES.find((t) => t.value == input.time) || TIMES.find((t) => t.value == DEFAULTS.time);
  const place = PLACES.some((p) => p.value == input.place) ? input.place : DEFAULTS.place;
  const s = { size: SIZE, condition: cond.value, time: time.value, site: 'Tap, power and shade' };
  const mobile = rank({ ...s, service: 'Mobile', suburb: place });
  // Out of area, every mobile card is unavailable, so the pick comes from drop-off (R14).
  const r = mobile.status == 'blocked_area' ? rank({ ...s, service: 'Drop-off' }) : mobile;
  const best = bestMatch(r.cards);
  const first = r.cards[0];
  const fits = best.tier == 0;
  const longer = fits ? null : slotFor(best.minutes);
  const out = {
    pick: best.name + ', about ' + best.minutes + ' minutes',
    why: cond.why,
  };
  if (mobile.status == 'blocked_area') {
    out.outcome = NAME + ' is offered drop-off instead';
    out.detail = 'Your mobile area does not reach ' + NAME + ', so ' + best.name + ' is offered at your workshop' + (fits ? '.' : ', with ' + longer.label + ' set aside.');
    out.office = 'Nothing. No mobile job is booked.';
  } else if (fits) {
    out.outcome = NAME + ' books ' + best.name;
    out.detail = 'It fits in ' + NAME + "'s " + time.label + ', so it is booked straight away as a mobile job.';
    out.office = 'Nothing. ' + best.minutes + ' minutes are held in your calendar.';
  } else {
    out.outcome = NAME + ' is asked to book ' + longer.label;
    out.detail = first.name + ' would fit in ' + time.label + ' but ' + leavesOut(first) + ', so ' + NAME + ' books more time instead.';
    out.office = 'Nothing. The wrong package is never booked.';
  }
  out.say = 'Top package: ' + out.pick + '. ' + out.outcome + '.';
  return out;
}
