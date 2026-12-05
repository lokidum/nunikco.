// Landscaping worked example, simple pattern: pick the job, the budget and when they want it;
// see the example score, why, and whether someone drives out, asks for photos or waits.
// Pure functions only. Follows rules R2 to R7 of content/landscaping.workflow.json.
// Every point weight, budget band, minimum band and cut-off is an example value the business sets (R1).

export const NAME = 'Jordan';
export const SUBURB = 'Exampleton';

// R3: budget bands in order. 'Not sure' is band 0.
export const BANDS = ['Under $2,000', '$2,000 to $5,000', '$5,000 to $15,000', '$15,000 to $40,000', 'Over $40,000'];
export const band = (budget) => BANDS.indexOf(budget) + 1;
export const MIN_BAND = {
  'Planting and garden beds': 1, 'Turf and lawn': 1, 'Paving or patio': 2,
  'Retaining wall': 3, 'Deck or pergola': 3, 'Full garden redesign': 4,
};

// R5: points tables.
export const TIMING_PTS = { 'Within 4 weeks': 18, '1 to 3 months': 25, '3 to 6 months': 15, 'No date, just exploring': 0 };
export const TYPE_PTS = {
  'Planting and garden beds': 12, 'Turf and lawn': 12, 'Paving or patio': 15,
  'Retaining wall': 15, 'Deck or pergola': 15, 'Full garden redesign': 10,
};
export const ACCESS_PTS = {
  'Open, a vehicle reaches the work area': 15, 'Side access, wheelbarrow only': 9,
  'Steps or a narrow gate, no machine': 4, 'Not sure': 6,
};
export const SLOPE_PTS = { 'Flat': 10, 'Gentle fall': 7, 'Steep or terraced': 3, 'Not sure': 4 };

export const TYPE_PHRASES = {
  'Planting and garden beds': 'planting and garden beds', 'Turf and lawn': 'turf and lawn',
  'Paving or patio': 'paving or patio', 'Retaining wall': 'retaining wall',
  'Deck or pergola': 'deck or pergola', 'Full garden redesign': 'full garden redesign',
};

/** R4: budget points for a project type. */
export function budgetPoints(type, budget) {
  if (budget == 'Not sure') return 10;
  const gap = MIN_BAND[type] - band(budget);
  return gap <= 0 ? 35 : gap == 1 ? 14 : 0;
}

/** R6: reasons someone needs to see the site. */
export function visitReasons(i) {
  const r = [];
  if (['Retaining wall', 'Deck or pergola', 'Full garden redesign'].includes(i.project_type)) {
    r.push('A ' + TYPE_PHRASES[i.project_type] + ' is always looked at on site.');
  }
  if (['Steep or terraced', 'Not sure'].includes(i.slope)) r.push('The slope is steep or unknown.');
  if (['Steps or a narrow gate, no machine', 'Not sure'].includes(i.access)) r.push('Access is restricted or unknown.');
  return r;
}

/** R2 and R7: the score and the recommendation for all five answers. */
export function assess(i) {
  const points = {
    budget: budgetPoints(i.project_type, i.budget),
    timing: TIMING_PTS[i.timing],
    type: TYPE_PTS[i.project_type],
    access: ACCESS_PTS[i.access],
    slope: SLOPE_PTS[i.slope],
  };
  const score = Object.values(points).reduce((a, b) => a + b, 0);
  const reasons = visitReasons(i);
  let outcome;
  if (score < 40) outcome = 'Not yet';
  else if (!reasons.length) outcome = 'Photo quote';
  else if (score >= 55) outcome = 'Site visit';
  else outcome = 'Photo quote';
  return { points, score, reasons, outcome };
}

// The three questions on the page. Access and slope are fixed for this example.
export const TYPES = [
  { value: 'Paving or patio', label: 'Paving or patio' },
  { value: 'Retaining wall', label: 'Retaining wall' },
];
export const BUDGETS = [
  { value: 'Under $2,000', label: 'Under $2k' },
  { value: '$5,000 to $15,000', label: '$5k to $15k' },
];
export const TIMINGS = [
  { value: '1 to 3 months', label: 'In 1 to 3 months' },
  { value: 'No date, just exploring', label: 'Just looking' },
];
export const ACCESS = 'Side access, wheelbarrow only';
export const SLOPE = 'Gentle fall';
export const DEFAULTS = { type: 'Retaining wall', budget: '$5,000 to $15,000', timing: '1 to 3 months' };

const pick = (list, v, d) => (list.some((x) => x.value == v) ? v : d);

/**
 * The whole result for one choice of inputs (the DEFAULTS shape), as plain sentences.
 * Each key except `say` fills the element with the same data-dm-out name in the demo.
 */
export function result(input) {
  const type = pick(TYPES, input.type, DEFAULTS.type);
  const budget = pick(BUDGETS, input.budget, DEFAULTS.budget);
  const timing = pick(TIMINGS, input.timing, DEFAULTS.timing);
  const a = assess({ project_type: type, budget, timing, access: ACCESS, slope: SLOPE });
  const job = TYPE_PHRASES[type] + (type == 'Paving or patio' ? ' job' : '');
  const exploring = timing == 'No date, just exploring';
  const budgetOk = a.points.budget == 35;

  const money = budgetOk ? 'The budget fits a ' + job
    : a.points.budget == 14 ? 'The budget is one step under the example minimum for a ' + job
    : 'The budget is well under the example minimum for a ' + job;
  const when = exploring ? 'there is no date yet.' : 'the work is wanted in 1 to 3 months.';

  const r = { score: a.score + ' of 100', why: money + ', and ' + when };
  if (a.outcome == 'Not yet') {
    r.outcome = 'Not yet';
    r.detail = 'The score is under 40, so ' + NAME + ' is asked for a rough budget and when the work should be finished.';
    r.office = 'Nothing. No reply in 5 days and it is parked for you to review.';
  } else if (a.outcome == 'Site visit') {
    r.outcome = 'Book a site visit';
    r.detail = a.reasons[0] + ' ' + NAME + ' gets a reply with the questions to answer before you come.';
    r.office = !budgetOk ? 'Drive out once ' + NAME + ' confirms the budget.'
      : exploring ? 'Drive out once ' + NAME + ' gives a rough date.'
      : 'Drive out to ' + SUBURB + ' once ' + NAME + ' replies.';
  } else {
    // Photo quote. With these fixed answers only paving lands here, and it has no reason to visit (R6).
    r.outcome = 'Quote from photos';
    r.detail = 'Nothing on a ' + job + ' needs eyes on site, so ' + NAME + ' sends photos and gets a first price range.';
    r.office = 'Price it from the photos. No drive.';
  }
  r.say = 'Score ' + r.score + '. ' + r.outcome + '. You have to do: ' + r.office;
  return r;
}
