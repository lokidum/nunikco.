// Trades hub worked example, simple pattern: pick the stage where the last lost job went
// quiet and whether that stage is handled the same way every time; see the two checks for
// it, whether it leaks, and which trade example to read next.
// Pure functions only. Follows rules R1, R5, R6, R7 and R9 of content/trades.workflow.json,
// cut down to one stage at a time: the full eight-check audit is not on the page.

export const BUSINESS = 'Example Trade Services';

// The two questions. Values are what the logic uses; labels are what the buttons say.
export const STAGES = [
  { value: 'found', label: 'First search' },
  { value: 'first_contact', label: 'First contact' },
  { value: 'quote', label: 'The quote' },
  { value: 'follow_up', label: 'Follow-up' },
];
export const HANDLED = ['Yes', 'Sometimes', 'No'];
export const DEFAULTS = { stage: 'quote', handled: 'No' };

// What each stage is called in a sentence, and its two checks (spec inputs) in plain words.
export const NAMES = { found: 'the first search', first_contact: 'first contact', quote: 'the quote', follow_up: 'follow-up' };
export const CHECKS = {
  found: 'Does the top of your page on a phone show your trade, your area and a way to contact you, and does each job type you want more of have its own page?',
  first_contact: 'Do urgent and planned jobs go down different paths, and does every enquiry get a reply within a time you have set, even while you are on a job?',
  quote: 'Before a price or a visit, do you ask for size, access and photos, and can you turn down a job that does not fit before you drive out?',
  follow_up: 'Does a quote with no reply get a follow-up on a set day, and does a finished job prompt the next visit?',
};

// R6 and R7: the trade page whose example shows the stage handled, and why (R9).
export const PAGES = {
  found: [{ path: '/industries/trades/plumbing/', trade: 'plumbing', why: 'what a page leads with' }],
  first_contact: [{ path: '/industries/trades/electrical/', trade: 'electrical', why: 'urgent and planned jobs kept apart' }],
  quote: [
    { path: '/industries/trades/cleaning/', trade: 'cleaning', why: 'collecting the job details' },
    { path: '/industries/trades/landscaping/', trade: 'landscaping', why: 'screening a job before a visit' },
  ],
  follow_up: [{ path: '/industries/trades/pest-control/', trade: 'pest control', why: 'reminders and a chase schedule' }],
};

const cap = (s) => s[0].toUpperCase() + s.slice(1);

/**
 * The whole result for one choice of inputs (the DEFAULTS shape), as plain sentences.
 * Each key except `say` fills the element with the same data-dm-out name in the demo.
 */
export function result(input) {
  const stage = STAGES.some((s) => s.value == input.stage) ? input.stage : DEFAULTS.stage;
  const handled = HANDLED.includes(input.handled) ? input.handled : DEFAULTS.handled;
  const name = NAMES[stage];
  const pages = PAGES[stage];
  const r = { checks: CHECKS[stage] };
  if (handled == HANDLED[0]) {
    // R1 Yes: the business already does it, so this stage has no gap (as R5, no recommendation).
    r.rule = 'Handled the same way every time, so both checks count as yes.';
    r.outcome = 'No gap at ' + name;
    r.detail = 'The job went quiet somewhere else. Pick another stage above, or compare yours with the ' + pages[0].trade + ' example.';
    r.todo = 'Nothing at this stage.';
  } else {
    // R1 No: not done, or done only when someone remembers. R6 and R7 pick the page.
    r.rule = handled == HANDLED[1]
      ? 'Sometimes, or only when someone remembers, counts as no, so this is a leak.'
      : 'With no set way, nothing catches the job here, so this is a leak.';
    r.outcome = 'Your leak is ' + name;
    r.detail = pages.length == 2
      ? 'Read the ' + pages[0].trade + ' example first for ' + pages[0].why + ', then the ' + pages[1].trade + ' one for ' + pages[1].why + '.'
      : 'Read the ' + pages[0].trade + ' example next. It shows ' + pages[0].why + '.';
    r.todo = 'Set one step for ' + name + ' that happens every time.';
  }
  r.say = cap(r.outcome) + '. ' + r.detail;
  return r;
}
