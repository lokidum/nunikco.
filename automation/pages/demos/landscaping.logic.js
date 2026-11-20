/* Landscaping worked example: the project-fit worksheet. Pure functions only.
   Every weight, band, cut-off and the 5 day wait are example values the business sets (rule R1). */

export const BUSINESS = 'Example Landscapes';
export const FIRST_NAME = 'Jordan';
export const SUBURB = 'Exampleton';

export const TYPES = ['Planting and garden beds', 'Turf and lawn', 'Paving or patio', 'Retaining wall', 'Deck or pergola', 'Full garden redesign'];
export const ACCESS = ['Open, a vehicle reaches the work area', 'Side access, wheelbarrow only', 'Steps or a narrow gate, no machine', 'Not sure'];
export const SLOPES = ['Flat', 'Gentle fall', 'Steep or terraced', 'Not sure'];
export const TIMINGS = ['Within 4 weeks', '1 to 3 months', '3 to 6 months', 'No date, just exploring'];
/* Bands 1 to 5 in order, then 'Not sure' (band 0) shown last. */
export const BUDGETS = ['Under $2,000', '$2,000 to $5,000', '$5,000 to $15,000', '$15,000 to $40,000', 'Over $40,000', 'Not sure'];

export const DEFAULTS = {
  project_type: 'Retaining wall',
  access: 'Side access, wheelbarrow only',
  slope: 'Steep or terraced',
  timing: '1 to 3 months',
  budget: '$5,000 to $15,000',
};

/* The five factors in worksheet order (R2, R8), with the example maximum points. */
export const FACTORS = [
  { key: 'budget', input: 'budget', label: 'Budget', max: 35 },
  { key: 'timing', input: 'timing', label: 'Timing', max: 25 },
  { key: 'type', input: 'project_type', label: 'Project type', max: 15 },
  { key: 'access', input: 'access', label: 'Access', max: 15 },
  { key: 'slope', input: 'slope', label: 'Slope', max: 10 },
];

export const MIN_BAND = {
  'Planting and garden beds': 1,
  'Turf and lawn': 1,
  'Paving or patio': 2,
  'Retaining wall': 3,
  'Deck or pergola': 3,
  'Full garden redesign': 4,
};
export const TIMING_PTS = { 'Within 4 weeks': 18, '1 to 3 months': 25, '3 to 6 months': 15, 'No date, just exploring': 0 };
export const TYPE_PTS = {
  'Planting and garden beds': 12,
  'Turf and lawn': 12,
  'Paving or patio': 15,
  'Retaining wall': 15,
  'Deck or pergola': 15,
  'Full garden redesign': 10,
};
export const ACCESS_PTS = {
  'Open, a vehicle reaches the work area': 15,
  'Side access, wheelbarrow only': 9,
  'Steps or a narrow gate, no machine': 4,
  'Not sure': 6,
};
export const SLOPE_PTS = { Flat: 10, 'Gentle fall': 7, 'Steep or terraced': 3, 'Not sure': 4 };

export const TYPE_PHRASE = {
  'Planting and garden beds': 'planting and garden beds',
  'Turf and lawn': 'turf and lawn',
  'Paving or patio': 'paving or patio',
  'Retaining wall': 'retaining wall',
  'Deck or pergola': 'deck or pergola',
  'Full garden redesign': 'full garden redesign',
};

/* The one project-type question (R9). The spec's vectors word four of them; R9 promises one for every type, so
   Turf and lawn and Full garden redesign get a plain scope question here (no facts or figures in either). */
export const TYPE_Q = {
  'Planting and garden beds': 'Is there an irrigation system, and who looks after the garden afterwards?',
  'Turf and lawn': 'Roughly how big is the lawn area, and does the old grass or soil need to come out first?',
  'Paving or patio': 'Where does water run in that area when it rains?',
  'Retaining wall': 'How tall do you expect it to be, and does it sit near a boundary, a building or a driveway? Height rules differ by state and council.',
  'Deck or pergola': 'Will it attach to the house or stand alone?',
  'Full garden redesign': 'Which parts do you want included (paving, walls, planting, lighting), and is it one job or done in stages?',
};

export const COMMON_Q = [
  'Do you own the property, and who else needs to agree (partner, landlord, body corporate)?',
  'Do you have a survey or site plan?',
  'Do you know of any underground pipes, cables or irrigation in the work area?',
];
export const PHOTO_Q = [
  'Send a wide photo of the area from two sides.',
  'Send a photo of the route from the street to the work area.',
  'Send a close-up of any slope, wall or drain at the lowest point.',
];
export const STATE_Q = 'Which state is the property in? Deposit limits and contract rules differ by state, so we check yours before sending a quote.';
export const OWNER_Q = 'Is the person accepting the quote the owner of the property?';
export const COUNCIL_Q = "If the work needs council approval or an engineer's certificate, who arranges it and when is the deposit due?";
export const NOT_YET_Q = ['Roughly what budget range are you working with?', 'When would you like the work finished?'];

export const TEMPLATES = {
  visit: 'Hi {first_name}, Example Landscapes here. Thanks for your {type_lower} enquiry at {suburb}. A site visit is the right next step. Before we visit, please reply with: {questions}. We check for underground services before any digging starts.',
  photo: 'Hi {first_name}, Example Landscapes here. Thanks for your {type_lower} enquiry at {suburb}. We can give you a first range from photos. Please reply with: {questions}. A range is not a fixed price. We confirm it if we need to see the site.',
  not_yet: 'Hi {first_name}, Example Landscapes here. Thanks for your {type_lower} enquiry at {suburb}. Before we can say what is possible, please reply with: {questions}. We will pick it up as soon as we hear back.',
};

export const OUTCOME_LINES = {
  visit: 'Site visit: the score is 55 or more and at least one reason needs eyes on site.',
  photo: 'Photo quote: the score is 40 or more and nothing needs eyes on site.',
  photo_first: 'Photo quote first: a visit is needed, but the score is 40 to 54, so confirm budget and timing from photos before driving out.',
  not_yet: 'Not yet: the score is under 40. Ask for budget and timing before spending time.',
};

/* Plain-word labels for card states. */
export const STATE_LABEL = {
  new: 'New',
  scored: 'Scored',
  not_yet: 'Not yet',
  photo_asked: 'Photos asked for',
  visit_offered: 'Visit offered',
  parked: 'Parked',
  quoted: 'Quoted',
  accepted: 'Accepted',
};

export const PARK_DAYS = 5;

const LISTS = { project_type: TYPES, access: ACCESS, slope: SLOPES, timing: TIMINGS, budget: BUDGETS };

/* Band number for a budget answer: 1 to 5, 'Not sure' is 0, anything else -1. */
export function bandOf(budget) {
  if (budget === 'Not sure') return 0;
  const i = BUDGETS.indexOf(budget);
  return i < 0 ? -1 : i + 1;
}

export const bandName = (n) => BUDGETS[n - 1];

/* Returns an error sentence when an answer is missing or not one of the options, else ''. */
export function check(input) {
  if (!input || typeof input != 'object') return 'All five answers are needed before the enquiry can be scored.';
  for (const f of FACTORS) {
    const v = input[f.input];
    if (v == null || v === '') return f.label + ' is missing. Ask the customer before scoring.';
    if (!LISTS[f.input].includes(v)) return f.label + ' is not one of the listed answers.';
  }
  return '';
}

/* R4: budget points against the example minimum band for the project type. */
export function budgetPoints(budget, type) {
  const b = bandOf(budget);
  if (b === 0) return 10;
  const gap = MIN_BAND[type] - b;
  if (gap <= 0) return 35;
  return gap === 1 ? 14 : 0;
}

export function points(input) {
  return {
    budget: budgetPoints(input.budget, input.project_type),
    timing: TIMING_PTS[input.timing],
    type: TYPE_PTS[input.project_type],
    access: ACCESS_PTS[input.access],
    slope: SLOPE_PTS[input.slope],
  };
}

export const total = (p) => p.budget + p.timing + p.type + p.access + p.slope;

/* R6: reasons the job needs eyes on site, in order type, slope, access. */
export function visitReasons(input) {
  const out = [];
  if (['Retaining wall', 'Deck or pergola', 'Full garden redesign'].includes(input.project_type)) {
    out.push('A ' + TYPE_PHRASE[input.project_type] + ' is always looked at on site.');
  }
  if (input.slope === 'Steep or terraced' || input.slope === 'Not sure') out.push('The slope is steep or unknown.');
  if (input.access === 'Steps or a narrow gate, no machine' || input.access === 'Not sure') out.push('Access is restricted or unknown.');
  return out;
}

/* R7: outcome code, in the order the rule gives. */
export function outcomeOf(score, reasons) {
  if (score < 40) return 'not_yet';
  if (!reasons.length) return 'photo';
  return score >= 55 ? 'visit' : 'photo_first';
}

export const OUTCOME_NAME = { visit: 'Site visit', photo: 'Photo quote', photo_first: 'Photo quote', not_yet: 'Not yet' };
export const OUTCOME_STATE = { visit: 'visit_offered', photo: 'photo_asked', photo_first: 'photo_asked', not_yet: 'not_yet' };

/* R8: one line per factor, then the score. */
export function factorLine(key, input, p) {
  const f = FACTORS.find((x) => x.key === key);
  const tail = ' ' + p[key] + ' of ' + f.max + '.';
  if (key === 'budget') {
    const b = bandOf(input.budget);
    if (b === 0) return 'Budget: not known yet.' + tail;
    const min = MIN_BAND[input.project_type];
    const how = b >= min ? 'meets' : b === min - 1 ? 'is one band under' : 'is two or more bands under';
    return 'Budget: ' + input.budget + ' ' + how + ' the example minimum of ' + bandName(min) + ' for this project type.' + tail;
  }
  return f.label + ': ' + input[f.input] + '.' + tail;
}

export function reasonLines(input, p) {
  return FACTORS.map((f) => factorLine(f.key, input, p)).concat('Score: ' + total(p) + ' of 100.');
}

/* R9: questions by outcome. */
export function questions(outcome, type) {
  if (outcome === 'not_yet') return NOT_YET_Q.slice();
  if (outcome === 'visit') return COMMON_Q.concat(TYPE_Q[type], STATE_Q, OWNER_Q, COUNCIL_Q);
  return PHOTO_Q.concat(TYPE_Q[type], STATE_Q, OWNER_Q);
}

/* Numbered run-on list for the message: '1) ... 2) ...'. */
export const joinQuestions = (qs) => qs.map((q, i) => (i + 1) + ') ' + q).join(' ');

/* Fills a reply template. The questions already end in punctuation, so the template's full stop after them is dropped. */
export function fill(outcome, type, qs, name = FIRST_NAME, suburb = SUBURB) {
  const t = TEMPLATES[outcome === 'photo_first' ? 'photo' : outcome];
  return t
    .replace('{first_name}', name)
    .replace('{type_lower}', TYPE_PHRASE[type])
    .replace('{suburb}', suburb)
    .replace('{questions}', joinQuestions(qs))
    .replace(/([?.])\. /, '$1 ');
}

/* Answers given as 'Not sure' (R12). Two or more flags the card 'ask before anything else'. */
export function unknowns(input) {
  return FACTORS.filter((f) => input[f.input] === 'Not sure').map((f) => f.label);
}

/* R11: which factors moved, and by how much, between two point sets. */
export function moves(prev, next) {
  if (!prev || !next) return [];
  return FACTORS.filter((f) => prev[f.key] !== next[f.key]).map((f) => ({ key: f.key, label: f.label, delta: next[f.key] - prev[f.key] }));
}

export const signed = (n) => (n > 0 ? '+' : '') + n;

/* Scores one enquiry. Returns plain data; never markup. */
export function run(input) {
  const error = check(input);
  if (error) return { error };
  const p = points(input);
  const score = total(p);
  const reasons = visitReasons(input);
  const outcome = outcomeOf(score, reasons);
  const qs = questions(outcome, input.project_type);
  const unk = unknowns(input);
  return {
    error: '',
    points: p,
    score,
    visitReasons: reasons,
    outcome,
    outcomeName: OUTCOME_NAME[outcome],
    outcomeLine: OUTCOME_LINES[outcome],
    reasonLines: reasonLines(input, p),
    questions: qs,
    message: fill(outcome, input.project_type, qs),
    state: OUTCOME_STATE[outcome],
    unknowns: unk,
    askFirst: unk.length >= 2,
  };
}
