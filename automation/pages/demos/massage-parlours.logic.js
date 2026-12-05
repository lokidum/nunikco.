// Massage studio worked example, simple pattern: pick the pressure or focus, how long the client has
// and whether they need a step-free room; see which example treatments fit, why, and how the booking goes.
// Pure functions only. Follows rules R1 to R16 of content/massage-parlours.workflow.json.
// The menu is an example for a made-up business, not an industry fact (R1).

// The example menu (R1), in menu order (R7). Copied from the spec's `treatments`.
export const MENU = [
  { id: 'seated', name: 'Seated chair massage', lengths: [20, 30], tags: ['firm', 'area'], step_free: true, fully_clothed: true, low_sensory: false },
  { id: 'relax', name: 'Relaxation massage', lengths: [30, 60, 90], tags: ['relax'], step_free: true, fully_clothed: false, low_sensory: true },
  { id: 'deep', name: 'Deep tissue massage', lengths: [45, 60, 90], tags: ['firm'], step_free: true, fully_clothed: false, low_sensory: true },
  { id: 'neck', name: 'Neck and shoulder focus', lengths: [30, 45], tags: ['firm', 'area'], step_free: true, fully_clothed: true, low_sensory: true },
  { id: 'remedial', name: 'Remedial massage', lengths: [60, 90], tags: ['firm', 'area'], step_free: false, fully_clothed: false, low_sensory: true },
  { id: 'stone', name: 'Hot stone massage', lengths: [60, 90], tags: ['relax'], step_free: false, fully_clothed: false, low_sensory: true },
  { id: 'foot', name: 'Foot massage', lengths: [30, 45], tags: ['relax', 'area'], step_free: true, fully_clothed: true, low_sensory: true },
];

// The three questions. Values are what the logic uses (spec option ids); labels are what the buttons say.
export const GOALS = [
  { value: 'relax', label: 'Gentle' },
  { value: 'firm', label: 'Firm' },
  { value: 'area', label: 'One area' },
];
export const LENGTHS = [
  { value: '30', label: '30 min' },
  { value: '45', label: '45 min' },
  { value: '60', label: '60 min' },
];
export const NEEDS = [
  { value: 'none', label: 'Not needed' },
  { value: 'step_free', label: 'Needed' },
];
export const DEFAULTS = { goal: 'firm', length: '45', need: 'none' };

// Why a treatment stays, one clause per filter (spec reason_stays, as clauses after "It").
const CLAUSE = {
  relax: 'is listed as light to medium pressure',
  firm: 'is listed as firm pressure',
  area: 'works on one area',
  step_free: 'has a step-free room',
};
// What to change when nothing fits (spec loosen_labels, in plain words).
const CHANGE = { goal: 'the pressure or focus', length: 'the length', step_free: 'the step-free room' };
const WORDS = ['none', 'one', 'two', 'three', 'four', 'five', 'six', 'seven'];

const pick = (list, v, d) => (list.some((x) => x.value == v) ? v : d);

/** R6: unknown values fall back to the defaults. */
export function normalise(input) {
  const i = input || {};
  return {
    goal: pick(GOALS, i.goal, DEFAULTS.goal),
    length: pick(LENGTHS, i.length, DEFAULTS.length),
    need: pick(NEEDS, i.need, DEFAULTS.need),
  };
}

/** R2 to R5: the treatments that pass every filter, in menu order. `null` switches a filter off. */
export function fits(s) {
  return MENU.filter((t) =>
    (s.goal == null || t.tags.includes(s.goal))
    && (s.length == null || t.lengths.includes(Number(s.length)))
    && (s.need == null || s.need == 'none' || t[s.need] === true));
}

/** R12: with nothing left, the single change that brings back the most (ties in filter order). */
export function bestChange(s) {
  const keys = ['goal', 'length', 'need'].filter((k) => !(k == 'need' && s.need == 'none'));
  let best = null;
  for (const k of keys) {
    const n = fits({ ...s, [k]: null }).length;
    if (n > 0 && (!best || n > best.n)) best = { key: k, n };
  }
  return best;
}

const list = (names) => (names.length < 3 ? names.join(', and ') : names.slice(0, -1).join(', ') + ', and ' + names.at(-1));
const clauses = (s) => {
  const c = [CLAUSE[s.goal], 'is offered at ' + s.length + ' minutes'];
  if (s.need != 'none') c.push(CLAUSE[s.need]);
  return c.slice(0, -1).join(', ') + ' and ' + c.at(-1);
};

/**
 * The whole result for one choice of inputs (the DEFAULTS shape), as plain sentences.
 * Each key except `say` fills the element with the same data-dm-out name in the demo.
 */
export function result(input) {
  const s = normalise(input);
  const kept = fits(s);
  const n = kept.length;
  const r = {};
  if (n) {
    const first = kept[0];
    r.kept = WORDS[n] + ': ' + list(kept.map((t) => t.name));
    r.why = (n == 1 ? 'It ' : 'Each one ') + clauses(s) + '. The other ' + WORDS[7 - n] + ' drop out, each with a one-line reason.';
    r.outcome = 'Booked online: ' + first.name + ', ' + s.length + ' minutes';
    r.detail = (n == 1 ? 'The client presses Book this and' : 'The client picks ' + first.name + ', presses Book this, and')
      + ' the booking page opens with it already chosen. No phone call needed.';
    r.office = 'Nothing. Your therapist asks what they need to know when the client arrives.';
  } else {
    const b = bestChange(s);
    const label = b && CHANGE[b.key == 'need' ? s.need : b.key];
    r.kept = 'none of them';
    r.why = b
      ? 'No example treatment fits all of these. Changing ' + label + ' would bring back ' + WORDS[b.n] + '.'
      : 'No single change brings a treatment back. Try loosening two things, or contact the studio.';
    r.outcome = b ? 'No dead end: they change ' + label : 'No dead end: they get in touch';
    r.detail = 'The page never leaves the client with a blank list. They book once something fits, or contact the studio instead.';
    r.office = 'Reply if they get in touch. Nothing else.';
  }
  r.say = 'Keeps ' + r.kept + '. ' + r.outcome + '.';
  return r;
}
