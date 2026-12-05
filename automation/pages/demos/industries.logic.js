// Industries worked example, simple pattern: pick how new customers reach you and where
// the work happens; see the hub of pages that fits and which page in it to read next.
// Pure functions only. Follows content/industries.workflow.json: the hub comes from where
// the work happens (R4), the match sentence from hub_lead and hub_place (R5), and the pages
// to read next are the spec's own routes (q2_to_page) for that first move inside that hub.
// The routes are the page author's judgement, not an industry fact (R9).

// The two questions. Values are spec ids; labels are what the buttons say.
export const REACH = [
  { value: 'urgent', label: 'In a hurry' },
  { value: 'reservation', label: 'To book a time' },
  { value: 'quote', label: 'To ask for a price' },
];
export const PLACE = [
  { value: 'property', label: 'At their place' },
  { value: 'venue', label: 'At my premises' },
  { value: 'vehicle', label: 'On a vehicle' },
];
export const DEFAULTS = { reach: 'urgent', place: 'property' };

// From the spec: hub_lead, hub_place, q3_to_hub and hub_sentence.
export const LEAD = {
  urgent: 'Your customers reach you in a hurry',
  reservation: 'Your customers reach you ready to pick a time',
  quote: 'Your customers reach you wanting a price first',
};
export const WHERE = {
  property: "at the customer's property",
  venue: 'at your venue, studio or shopfront',
  vehicle: 'on or around a vehicle',
};
export const HUB = {
  property: { path: '/industries/trades/', label: 'Trades', text: 'The trades hub scores eight yes or no checks across finding you, first contact, quoting and follow-up, then names the weakest stage.' },
  venue: { path: '/industries/hospitality/', label: 'Hospitality', text: 'The hospitality hub sets out the shortest booking path for a diner, an overnight guest and an appointment client.' },
  vehicle: { path: '/industries/automotive/', label: 'Automotive', text: 'The automotive hub puts a booked service, a photo quote and an urgent dispatch line side by side, field by field.' },
};

// The spec's own words for each first move (terminology.use).
export const FIRST = { urgent: 'an urgent call', reservation: 'a booking', quote: 'a quote request' };

// From the spec: routes.q2_to_page, with each page's label from reasons.
export const PAGES = {
  urgent: [
    ['/industries/trades/electrical/', 'Electrical'],
    ['/industries/trades/plumbing/', 'Plumbing'],
    ['/industries/automotive/towing/', 'Towing'],
  ],
  reservation: [
    ['/industries/hospitality/restaurants/', 'Restaurants'],
    ['/industries/hospitality/hotels/', 'Hotels'],
    ['/industries/hospitality/salons/', 'Salons'],
    ['/industries/hospitality/massage-parlours/', 'Massage Therapy'],
    ['/industries/automotive/auto-repair/', 'Mechanics'],
    ['/industries/automotive/car-washing/', 'Car Detailing'],
    ['/industries/trades/pest-control/', 'Pest Control'],
  ],
  quote: [
    ['/industries/trades/cleaning/', 'Cleaning'],
    ['/industries/trades/landscaping/', 'Landscaping'],
    ['/industries/automotive/removalists/', 'Removalists'],
    ['/industries/automotive/scratch-and-dent/', 'Scratch and Dent Repair'],
    ['/industries/hospitality/travel-agencies/', 'Travel Agencies'],
  ],
};

/** "A", "A or B", "A, B, C or D" */
export function either(list) {
  return list.length < 2 ? list.join('') : list.slice(0, -1).join(', ') + ' or ' + list[list.length - 1];
}

/** The pages for this first move that sit inside this hub, in spec order. */
export function pagesFor(reach, place) {
  const hub = HUB[place].path;
  return PAGES[reach].filter(([path]) => path.startsWith(hub)).map(([, label]) => label);
}

/**
 * The whole result for one choice of inputs (the DEFAULTS shape), as plain sentences.
 * Each key except `say` fills the element with the same data-dm-out name in the demo.
 */
export function result(input) {
  const reach = REACH.some((x) => x.value == input.reach) ? input.reach : DEFAULTS.reach;
  const place = PLACE.some((x) => x.value == input.place) ? input.place : DEFAULTS.place;
  const hub = HUB[place];
  const pages = pagesFor(reach, place);
  const r = {
    match: LEAD[reach] + ' and the work happens ' + WHERE[place] + '.',
    outcome: 'Start with ' + hub.label,
    detail: hub.text,
    // The awkward path: no page in this hub starts with that first move.
    next: pages.length ? either(pages) + '.' : 'any of its pages. None starts with ' + FIRST[reach] + ' yet.',
  };
  r.say = hub.label + '. Then read: ' + r.next;
  return r;
}
