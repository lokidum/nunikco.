// Services worked example, simple pattern: pick your biggest problem and one more thing
// that sounds like you; see the example points and which service to start with.
// Pure functions only. Follows rules R1 to R5 and R9 of content/services.workflow.json.
// The points are the spec's example scoring, not an industry fact.

// R1: the spec statements this example uses, with their example points.
export const STATEMENTS = {
  S1: { web: 3, automation: 0, brand: 1 },
  S2: { web: 3, automation: 0, brand: 0 },
  S3: { web: 0, automation: 3, brand: 0 },
  S4: { web: 0, automation: 3, brand: 0 },
  S6: { web: 0, automation: 0, brand: 3 },
  S7: { web: 1, automation: 0, brand: 3 },
  S10: { web: 1, automation: 2, brand: 0 },
};

// The two questions. Values are spec statement ids (or "none"); labels are what the buttons say.
export const MAIN = [
  { value: 'S1', label: 'Few enquiries' },
  { value: 'S4', label: 'Slow replies' },
  { value: 'S10', label: 'Lost bookings' },
  { value: 'S7', label: 'Looking basic' },
];
export const ALSO = [
  { value: 'S2', label: 'Old website' },
  { value: 'S3', label: 'Retyping enquiries' },
  { value: 'S6', label: 'Mismatched logo' },
  { value: 'none', label: 'Nothing else' },
];
// The spec's default ticks, S1 and S3.
export const DEFAULTS = { main: 'S1', also: 'S3' };

export const NAMES = { web: 'web design', automation: 'automation', brand: 'brand identity' };

// R4: the fixed order that breaks ties.
export const ORDER = ['web', 'automation', 'brand'];

/** R2: the sum of the points of the chosen statements, each counted once. */
export function scores(ids) {
  const out = { web: 0, automation: 0, brand: 0 };
  for (const id of new Set(ids)) {
    const w = STATEMENTS[id];
    if (w) for (const k of ORDER) out[k] += w[k];
  }
  return out;
}

/** R3 and R4: highest first, ties in the fixed order. */
export function order(sc) {
  return ORDER.slice().sort((a, b) => sc[b] - sc[a] || ORDER.indexOf(a) - ORDER.indexOf(b));
}

const cap = (s) => s[0].toUpperCase() + s.slice(1);

/**
 * The whole result for one choice of inputs (the DEFAULTS shape), as plain sentences.
 * Each key except `say` fills the element with the same data-dm-out name in the demo.
 */
export function result(input) {
  const main = MAIN.some((x) => x.value == input.main) ? input.main : DEFAULTS.main;
  const also = ALSO.some((x) => x.value == input.also) ? input.also : DEFAULTS.also;
  const sc = scores([main, also]);
  const [a, b, c] = order(sc);
  const r = {};
  r.points = cap(ORDER.map((k) => NAMES[k] + ' ' + sc[k]).join(', ')) + '.';
  r.outcome = 'Start with ' + NAMES[a];
  if (sc[a] == sc[b]) {
    // R4: a tie at the top, and the page says why the usual order decides.
    const why = a == 'web'
      ? ', and the website comes first because that is where enquiries arrive.'
      : ', and the usual order puts ' + NAMES[a] + ' first.';
    r.detail = 'It ties with ' + NAMES[b] + ' on ' + sc[a] + why + ' Then ' + NAMES[b] + ', then ' + NAMES[c] + '.';
  } else {
    r.detail = 'It scores ' + sc[a] + ', the most of the three. Then ' + NAMES[b] + ', then ' + NAMES[c] + '.';
  }
  // R5: a service that scores nothing is still listed, and the reason says so.
  if (sc[b] == 0) r.detail += ' The other two score nothing.';
  else if (sc[c] == 0) r.detail += ' ' + cap(NAMES[c]) + ' scores nothing.';
  r.office = 'read the ' + cap(NAMES[a]) + ' page.';
  r.say = r.outcome + '. ' + r.points;
  return r;
}
