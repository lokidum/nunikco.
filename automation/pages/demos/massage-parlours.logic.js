// Massage studio worked example: treatment matcher.
// Pure functions only. Implements rules R1 to R16 of content/massage-parlours.workflow.json.
// The menu below is an example for a made-up business, not an industry fact (R1).

export const BUSINESS = 'Example Massage Studio';

// Inputs, word for word from the spec. Labels line up with ids by index.
export const GOALS = ['No preference', 'Unwind (light to medium pressure)', 'Firm pressure', 'One area only'];
export const GOAL_IDS = ['any', 'relax', 'firm', 'area'];
export const DURATIONS = ['Any length', '20 minutes', '30 minutes', '45 minutes', '60 minutes', '90 minutes'];
export const DURATION_IDS = ['any', '20', '30', '45', '60', '90'];
export const TOGGLES = [
  ['step_free', 'Step-free room'],
  ['fully_clothed', 'Stay fully clothed'],
  ['low_sensory', 'Low-sensory room (quiet, soft light)'],
];
export const LABELS = {
  goal: 'What do you want from the session?',
  duration: 'How long do you have?',
};

export const DEFAULTS = { goal: 'firm', duration: '45', step_free: false, fully_clothed: false, low_sensory: false };

// Filter order from R2.
export const ORDER = ['goal', 'duration', 'step_free', 'fully_clothed', 'low_sensory'];
export const FILTER_NAMES = { goal: 'Pressure or focus', duration: 'Length', step_free: 'Step-free', fully_clothed: 'Clothed', low_sensory: 'Low-sensory' };

// The example menu (R1), in menu order (R7).
export const MENU = [
  { id: 'seated', name: 'Seated chair massage', lengths: [20, 30], tags: ['firm', 'area'], step_free: true, fully_clothed: true, low_sensory: false,
    summary: 'Upper back, neck and shoulders on a massage chair. Over clothing.' },
  { id: 'relax', name: 'Relaxation massage', lengths: [30, 60, 90], tags: ['relax'], step_free: true, fully_clothed: false, low_sensory: true,
    summary: 'Whole body, light to medium pressure. Undressed to your comfort, covered by a towel.' },
  { id: 'deep', name: 'Deep tissue massage', lengths: [45, 60, 90], tags: ['firm'], step_free: true, fully_clothed: false, low_sensory: true,
    summary: 'Whole body or the areas you choose, firm pressure.' },
  { id: 'neck', name: 'Neck and shoulder focus', lengths: [30, 45], tags: ['firm', 'area'], step_free: true, fully_clothed: true, low_sensory: true,
    summary: 'Neck, shoulders and upper back only, firm pressure, over clothing.' },
  { id: 'remedial', name: 'Remedial massage', lengths: [60, 90], tags: ['firm', 'area'], step_free: false, fully_clothed: false, low_sensory: true,
    summary: 'Time is spent where you ask for it. The therapist talks it through at the start. Treatment room is up one step.' },
  { id: 'stone', name: 'Hot stone massage', lengths: [60, 90], tags: ['relax'], step_free: false, fully_clothed: false, low_sensory: true,
    summary: 'Whole body with warm stones, light to medium pressure. Treatment room is up one step.' },
  { id: 'foot', name: 'Foot massage', lengths: [30, 45], tags: ['relax', 'area'], step_free: true, fully_clothed: true, low_sensory: true,
    summary: 'Feet and lower legs only, light to medium pressure. Shoes off, everything else stays on.' },
];

// Reason lines (R8, R9), word for word.
export const STAYS = {
  relax: 'Listed as light to medium pressure.',
  firm: 'Listed as firm pressure.',
  area: 'Works on one area.',
  duration: 'Offered at {n} minutes.',
  step_free: 'Step-free room.',
  fully_clothed: 'Done fully clothed.',
  low_sensory: 'Low-sensory room available.',
  none: 'No filters set, so every treatment stays.',
};
export const REMOVED = {
  relax: 'Not listed as light to medium pressure.',
  firm: 'Not listed as firm pressure.',
  area: 'Not listed as one-area work.',
  duration: 'Not offered at {n} minutes (offered at {lengths} minutes).',
  step_free: 'Room has a step.',
  fully_clothed: 'Not done fully clothed.',
  low_sensory: 'No low-sensory room for this one.',
};
export const LOOSEN = {
  goal: 'the pressure or focus choice',
  duration: 'the length',
  step_free: 'step-free room',
  fully_clothed: 'fully clothed',
  low_sensory: 'low-sensory room',
};

// On-screen messages, word for word.
export const MSG = {
  summary: '{n} of 7 example treatments stay.',
  no_match: 'No example treatment fits all of these. Changing one thing would bring some back:',
  loosen_line: 'Change {label}: {n} would stay.',
  no_single_fix: 'No single change brings a treatment back. Try loosening two things, or contact the studio.',
  handoff: 'Hand-off (simulated): the booking page opens with {name}, {n} minutes, already chosen. Nothing was sent or saved.',
  handoff_no_length: 'Hand-off (simulated): the booking page opens with {name} chosen. You pick a length there: {lengths} minutes. Nothing was sent or saved.',
  health_notice: 'This example asks no health questions and stores nothing. Your therapist will ask what they need to know when you arrive.',
};

export const fill = (t, v) => t.replace(/\{(\w+)\}/g, (m, k) => (k in v ? String(v[k]) : m));
export const lengthsText = (t) => t.lengths.slice().sort((a, b) => a - b).join(', ');

// R6: unrecognised goal or duration is 'any'; toggles are on only when exactly true.
export function normalise(input) {
  const i = input || {};
  return {
    goal: GOAL_IDS.includes(i.goal) ? i.goal : 'any',
    duration: DURATION_IDS.includes(i.duration) ? i.duration : 'any',
    step_free: i.step_free === true,
    fully_clothed: i.fully_clothed === true,
    low_sensory: i.low_sensory === true,
  };
}

export function activeFilters(s) {
  return ORDER.filter((k) => (k === 'goal' || k === 'duration' ? s[k] !== 'any' : s[k]));
}

// One filter on one treatment (R3, R4, R5). Inactive filters pass.
export function passes(t, key, s) {
  if (key === 'goal') return s.goal === 'any' || t.tags.includes(s.goal);
  if (key === 'duration') return s.duration === 'any' || t.lengths.includes(Number(s.duration));
  return !s[key] || t[key] === true;
}

const stayLine = (key, s) => (key === 'goal' ? STAYS[s.goal] : key === 'duration' ? fill(STAYS.duration, { n: s.duration }) : STAYS[key]);
const removedLine = (key, s, t) => (key === 'goal' ? REMOVED[s.goal]
  : key === 'duration' ? fill(REMOVED.duration, { n: s.duration, lengths: lengthsText(t) }) : REMOVED[key]);

// Which treatments stay (ids, menu order) for already-normalised inputs.
export const stayIds = (s) => MENU.filter((t) => ORDER.every((k) => passes(t, k, s))).map((t) => t.id);

// R12: for each active filter, how many would stay with only that one switched off.
export function loosen(s) {
  return activeFilters(s)
    .map((key, i) => ({ key, i, n: stayIds({ ...s, [key]: key === 'goal' || key === 'duration' ? 'any' : false }).length }))
    .filter((x) => x.n > 0)
    .sort((a, b) => b.n - a.n || a.i - b.i)
    .map(({ key, n }) => ({ key, n, text: fill(MSG.loosen_line, { label: LOOSEN[key], n }) }));
}

// R13: the simulated hand-off line for one treatment.
export function handoff(t, s) {
  return s.duration !== 'any'
    ? fill(MSG.handoff, { name: t.name, n: s.duration })
    : fill(MSG.handoff_no_length, { name: t.name, lengths: lengthsText(t) });
}

// The whole match. Returns plain data only.
export function match(input) {
  const s = normalise(input);
  const active = activeFilters(s);
  const rows = MENU.map((t) => {
    // Each filter in R2 order: 'off' (not set), 'pass', 'fail' (the first failure)
    // or 'skip' (set, but the treatment already dropped out at an earlier check).
    let failAt = -1;
    const gates = ORDER.map((k, i) => {
      if (!active.includes(k)) return 'off';
      if (failAt >= 0) return 'skip';
      if (passes(t, k, s)) return 'pass';
      failAt = i;
      return 'fail';
    });
    const stays = failAt < 0;
    const row = { id: t.id, name: t.name, summary: t.summary, stays, gates };
    if (stays) {
      row.reasons = active.length ? active.map((k) => stayLine(k, s)) : [STAYS.none];
      row.lengthsLine = s.duration !== 'any' ? 'Length: ' + s.duration + ' minutes' : 'Lengths: ' + lengthsText(t) + ' minutes';
      row.handoff = handoff(t, s);
    } else {
      row.failed = ORDER[failAt];
      row.reason = removedLine(row.failed, s, t);
    }
    return row;
  });
  const n = rows.filter((r) => r.stays).length;
  const out = { inputs: s, active, rows, n, summary: fill(MSG.summary, { n }) };
  out.state = n === 0 ? 'no_match' : active.length ? 'narrowed' : 'browsing';
  if (n === 0) {
    out.suggestions = loosen(s);
    out.message = out.suggestions.length ? MSG.no_match : MSG.no_single_fix;
  }
  return out;
}
