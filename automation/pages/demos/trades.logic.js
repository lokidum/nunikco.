// Trades hub worked example: the lead-leak audit. Pure functions only.
// Everything here follows content/trades.workflow.json (rules R1 to R11).

export const BUSINESS = 'Example Trade Services';
export const YES = 'Yes';
export const NO = 'No';

// R1: eight checks, two per stage, in this order. `q` is the question, `short` the to-do label.
export const CHECKS = [
  { id: 'F1', stage: 'found', q: 'On a phone, does the top of your page show your trade, the area you cover and a way to contact you without scrolling?', short: 'Top of mobile page shows trade, area and contact' },
  { id: 'F2', stage: 'found', q: 'Does each job type you want more of have its own page or section that says what you do and where you do it?', short: 'Each job type has its own page or section' },
  { id: 'C1', stage: 'first_contact', q: 'Do urgent enquiries and planned jobs go down different paths, such as a different number, form or reply?', short: 'Urgent and planned enquiries take different paths' },
  { id: 'C2', stage: 'first_contact', q: 'Does every enquiry get a reply or an acknowledgement within a time you have set, including while you are on a job?', short: 'Every enquiry acknowledged within a set time' },
  { id: 'Q1', stage: 'quote', q: 'Before you offer a price or a visit, do you ask for the details the job needs, such as size, access and photos?', short: 'Job details collected before a price or visit' },
  { id: 'Q2', stage: 'quote', q: 'Do you have a way to decline or defer jobs that do not fit, such as too small, too far or wrong timing, before you drive out?', short: 'Poor-fit jobs declined or deferred before a visit' },
  { id: 'U1', stage: 'follow_up', q: 'Does a quote that gets no reply get a follow-up on a day you decided in advance?', short: 'Quiet quotes chased on a set day' },
  { id: 'U2', stage: 'follow_up', q: 'When a job finishes, does something prompt the next visit or the next service, instead of relying on memory?', short: 'Finished jobs prompt the next visit' },
];

export const STAGES = [
  { id: 'found', label: 'Found', checks: ['F1', 'F2'] },
  { id: 'first_contact', label: 'First contact', checks: ['C1', 'C2'] },
  { id: 'quote', label: 'Quote', checks: ['Q1', 'Q2'] },
  { id: 'follow_up', label: 'Follow-up', checks: ['U1', 'U2'] },
];

// The spec's defaults, which are also the sample run.
export const DEFAULTS = { F1: 'Yes', F2: 'No', C1: 'Yes', C2: 'No', Q1: 'No', Q2: 'No', U1: 'Yes', U2: 'No' };

// R6, R9: the trade pages, in the order the spec lists them.
export const PAGES = [
  { path: '/industries/trades/plumbing/', label: 'Call-first page layout', trade: 'Plumbing' },
  { path: '/industries/trades/electrical/', label: 'Electrical job intake router', trade: 'Electrical' },
  { path: '/industries/trades/cleaning/', label: 'Recurring-clean scope builder', trade: 'Cleaning' },
  { path: '/industries/trades/landscaping/', label: 'Project-fit worksheet', trade: 'Landscaping' },
  { path: '/industries/trades/pest-control/', label: 'Treatment reminder and rebooking', trade: 'Pest control' },
];

export const NO_GAP = 'All eight checks are in place. The audit found no gap, so pick the trade page whose example you want to compare with yours.';
export const UNDER = 'This counts what you already do. It is not a benchmark and says nothing about how many jobs you lose.';

export const page = (path) => PAGES.find((p) => p.path === path) || null;
export const stageLabel = (id) => (STAGES.find((s) => s.id === id) || {}).label || '';

// Only an exact "Yes" or "No" counts as an answer; anything else is unanswered.
export function clean(answers) {
  const a = answers && typeof answers == 'object' ? answers : {};
  const out = {};
  for (const c of CHECKS) out[c.id] = a[c.id] === YES || a[c.id] === NO ? a[c.id] : null;
  return out;
}

// R3: the prompt shown until all eight are answered. The spec's vector for 7 says "the last check".
export function prompt(k) {
  return k + ' of 8 answered. Answer ' + (k == 7 ? 'the last check' : 'the remaining checks') + ' to see your result.';
}

// R6: the page for a weak stage.
export function route(stage, a) {
  if (stage == 'found') return '/industries/trades/plumbing/';
  if (stage == 'first_contact') return '/industries/trades/electrical/';
  if (stage == 'follow_up') return '/industries/trades/pest-control/';
  if (stage == 'quote') return a.Q1 === NO ? '/industries/trades/cleaning/' : '/industries/trades/landscaping/';
  return null;
}

// The whole audit. Returns plain data. The message ends at the page names (the link cards
// under it carry the paths), so no unbreakable URL sits in the prose.
export function audit(answers) {
  const a = clean(answers);
  const answered = CHECKS.filter((c) => a[c.id]).length;
  const scores = {};
  for (const s of STAGES) scores[s.id] = s.checks.filter((id) => a[id] === YES).length;
  const r = { answers: a, answered, scores, complete: answered == 8 };
  if (!r.complete) {
    return { ...r, state: 'incomplete', prompt: prompt(answered), total: null, weakest: null, page: null, also: null, message: '', links: [], todo: [] };
  }
  // R2
  const total = STAGES.reduce((n, s) => n + scores[s.id], 0);
  r.total = total;
  r.totalText = total + ' of 8 checks in place';
  // R8: every No, grouped by stage, in check order.
  r.todo = CHECKS.filter((c) => a[c.id] === NO).map((c) => ({ stage: stageLabel(c.stage), text: c.short }));
  if (total == 8) {
    // R5
    return { ...r, state: 'no_gap', weakest: null, page: null, also: null, message: NO_GAP, links: PAGES.slice() };
  }
  // R4: lowest score, the earliest stage wins a tie.
  let weak = STAGES[0];
  for (const s of STAGES) if (scores[s.id] < scores[weak.id]) weak = s;
  const path = route(weak.id, a);
  // R7
  const also = weak.id == 'quote' && a.Q1 === NO && a.Q2 === NO ? '/industries/trades/landscaping/' : null;
  const message = 'Your weakest stage is ' + weak.label + ', with ' + scores[weak.id] + ' of 2 checks in place. Read the ' + page(path).label +
    (also ? ' example first, then the ' + page(also).label + '.' : ' example next.');
  return { ...r, state: 'gap_found', weakest: weak.id, page: path, also, message, links: also ? [page(path), page(also)] : [page(path)] };
}

// One short line for the top of the pipe and the live region: the running total and the weakest stage.
export function summary(r) {
  if (!r.complete) return r.answered + ' of 8 answered';
  return r.totalText + '. ' + (r.weakest ? 'Weakest stage: ' + stageLabel(r.weakest) + '.' : 'No gap found.');
}

// Labels a visitor reads instead of the spec's state names.
export const STATE_LABEL = { incomplete: 'Not finished', gap_found: 'Gap found', no_gap: 'No gap found' };
