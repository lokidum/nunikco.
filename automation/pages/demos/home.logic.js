// Home page worked example, simple pattern: pick where the business is now and whether
// you want the price or a real example; see what the work involves and what to do next.
// Pure functions only. Every fact comes from content/home.workflow.json (the three paths,
// the published prices, the two named clients and our own enquiry form). Nothing is made up.

// The two questions. Values are what the logic uses; labels are what the buttons say.
export const WHERE = [
  { value: 'build', label: 'No website yet' },
  { value: 'fix', label: 'My site needs work' },
  { value: 'automate', label: 'Too much done by hand' },
  { value: 'unsure', label: 'Not sure yet' },
];
export const SHOW = [
  { value: 'price', label: 'The price' },
  { value: 'example', label: 'A real example' },
];
export const DEFAULTS = { where: 'build', show: 'price' };

// Path names, as the spec labels them.
export const PATHS = { build: 'Build something new', fix: 'Fix what you have', automate: 'Automate the busywork' };

// What happens on each path: the spec's steps, shortened to two sentences.
export const HAPPENS = {
  build: 'You start with a 15 minute call to work out the right first move, then get a fixed price in writing. We build the site with weekly walk-throughs and launch it with Google Search Console set up.',
  fix: 'We look at where your enquiries come from today and what a visitor can do in one tap, then decide whether to tidy the site or rebuild it. If the web address changes, every old page is redirected before launch.',
  automate: 'We find the job someone repeats by hand and join your tools so nothing is retyped: the form, the calendar, the inbox and the customer list. We run one real enquiry through it before you rely on it.',
  unsure: 'Choose "Not sure yet" on our enquiry form: "Tell us what is going on and we will work out the fit." We then point you to one of three paths: build something new, fix what you have or automate the busywork.',
};

// What you get: a bold line and one sentence, for each path and each choice of "Show me".
export const GET = {
  build: {
    price: ['From $1,250 for a small business website', 'A business website of 6 to 15 pages is $2,400, and hosting and support is $45 a month. Nothing is added for GST, and you own the site and the domain once it is paid for.'],
    example: ['Rams Driving Academy: more than 100 Google reviews', 'We built the website and set up and manage its Google Business Profile. The owner reports about 5 new paying students a month from the website.'],
  },
  fix: {
    price: ['From $1,250 for the website and $650 for a logo', 'A business website of 6 to 15 pages is $2,400. There is no separate published price for a full rebrand beyond logo design.'],
    example: ['Adelaide Confident Driving Academy: a new name and a new web address', 'Every old page was redirected to a new thirteen page site with WhatsApp booking. It had more than 150 clicks from Google Search in the 28 days to 19 November 2026.'],
  },
  automate: {
    price: ['A fixed price within one working day', 'There is no published automation price. After a 15 minute call or a short brief you get a scoped plan and a fixed price. Take it or leave it.'],
    example: ['Our own enquiry form, six screens long', 'Answers stay on the visitor\'s own device for 30 days. If someone leaves part-way after giving a valid email address, we get one notice saying where they stopped.'],
  },
  unsure: {
    price: ['From $1,250 for a small business website', 'Logo design is $650 and hosting and support is $45 a month. Automation has no published price: you get a fixed price within one working day of a call or brief.'],
    example: ['Two driving schools and our own site', 'Rams Driving Academy has more than 100 Google reviews. Adelaide Confident Driving Academy moved to a new name and web address. Our own enquiry form shows the automation work.'],
  },
};

// The one thing the visitor has to do next, per path (the spec's next steps).
export const TODO = {
  build: 'Book a 15 minute call.',
  fix: 'Book a 15 minute call.',
  automate: 'Send a short brief or book a 15 minute call.',
  unsure: 'Send a short brief.',
};

/**
 * The whole result for one choice of inputs (the DEFAULTS shape), as plain sentences.
 * Each key except `say` fills the element with the same data-dm-out name in the demo.
 */
export function result(input) {
  const where = WHERE.some((x) => x.value == input.where) ? input.where : DEFAULTS.where;
  const show = SHOW.some((x) => x.value == input.show) ? input.show : DEFAULTS.show;
  const [outcome, detail] = GET[where][show];
  const r = { happens: HAPPENS[where], outcome, detail, todo: TODO[where] };
  r.say = (PATHS[where] ? PATHS[where] + '. ' : '') + outcome + '. You do: ' + r.todo;
  return r;
}
