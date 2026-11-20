// Industries router worked example: pure logic. No page access here.
// Every label, route and reason is copied word for word from content/industries.workflow.json.

export const PROMPT = 'Choose one answer to continue';
export const JUDGEMENT = 'These routes are our own judgement. Many businesses get more than one kind of customer: run it again for each.';

export const Q1_LABEL = 'When a new customer first gets in touch, what do they want most?';
export const Q1 = [
  { value: 'urgent', label: 'Right away: something has failed and they need someone now' },
  { value: 'reservation', label: 'They pick a time or a date' },
  { value: 'quote', label: 'They want a price before they decide' },
];

export const Q2_LABEL = {
  urgent: 'What has gone wrong for them?',
  reservation: 'What are they booking?',
  quote: 'What do they want priced?',
};

// to: a page path, or 'q3' for "Something else".
export const Q2 = {
  urgent: [
    { value: 'power', label: 'Power, wiring or the switchboard', to: '/industries/trades/electrical/' },
    { value: 'water', label: 'Water: a burst pipe, leak, blocked drain or hot water', to: '/industries/trades/plumbing/' },
    { value: 'vehicle', label: 'A broken-down or crashed vehicle', to: '/industries/automotive/towing/' },
    { value: 'other', label: 'Something else', to: 'q3' },
  ],
  reservation: [
    { value: 'table', label: 'A table', to: '/industries/hospitality/restaurants/' },
    { value: 'room', label: 'A room for the night', to: '/industries/hospitality/hotels/' },
    { value: 'hair', label: 'A hair or beauty appointment', to: '/industries/hospitality/salons/' },
    { value: 'massage', label: 'A massage or treatment session', to: '/industries/hospitality/massage-parlours/' },
    { value: 'service', label: 'A vehicle service at a workshop', to: '/industries/automotive/auto-repair/' },
    { value: 'wash', label: 'A car wash or detail', to: '/industries/automotive/car-washing/' },
    { value: 'repeat', label: 'A repeat visit to the same property', to: '/industries/trades/pest-control/' },
    { value: 'other', label: 'Something else', to: 'q3' },
  ],
  quote: [
    { value: 'clean', label: 'A clean of a home or workplace', to: '/industries/trades/cleaning/' },
    { value: 'garden', label: 'A garden or outdoor project', to: '/industries/trades/landscaping/' },
    { value: 'move', label: 'A move to a new address', to: '/industries/automotive/removalists/' },
    { value: 'panel', label: 'Scratch or dent repair on a vehicle', to: '/industries/automotive/scratch-and-dent/' },
    { value: 'trip', label: 'A trip with several stops', to: '/industries/hospitality/travel-agencies/' },
    { value: 'other', label: 'Something else', to: 'q3' },
  ],
};

export const Q3_LABEL = 'Where does most of the work happen?';
export const Q3 = [
  { value: 'property', label: "At the customer's property", to: '/industries/trades/' },
  { value: 'venue', label: 'At my venue, studio or shopfront', to: '/industries/hospitality/' },
  { value: 'vehicle', label: 'On or around a vehicle', to: '/industries/automotive/' },
];

// Short names for the three ways in, used on the board of pages.
export const ARRIVAL = { urgent: 'Urgent call', reservation: 'Reservation', quote: 'Quote request' };

export const PAGES = {
  '/industries/trades/electrical/': { label: 'Electrical', text: 'A fault with the power is a job where the customer is already on the phone. The example sorts urgent faults, switchboard or charger work and planned jobs into different routes, with an after-hours rule.' },
  '/industries/trades/plumbing/': { label: 'Plumbing', text: 'A burst pipe and a bathroom renovation need different first screens. The example reorders a mobile page by the urgency chosen, with the call button first for emergencies.' },
  '/industries/automotive/towing/': { label: 'Towing', text: 'A driver who has broken down needs to be asked where they are before anything else. The example checks location first and ends in a dispatch summary, or a clear handover if the driver is outside your area.' },
  '/industries/hospitality/restaurants/': { label: 'Restaurants', text: 'A diner wants a table, not a tour of your site. The example counts the taps from a map listing to a confirmed table.' },
  '/industries/hospitality/hotels/': { label: 'Hotels', text: 'A guest comparing rooms may also be comparing booking sites. The example sets rooms side by side, hands off to a booking engine and shows the enquiry fallback when the dates are sold out.' },
  '/industries/hospitality/salons/': { label: 'Salons', text: 'A long appointment needs a long gap. The example only offers gaps long enough for the service chosen.' },
  '/industries/hospitality/massage-parlours/': { label: 'Massage Therapy', text: 'A new client often cannot tell which treatment or length to pick. The example narrows a list of treatments by what the client wants and explains why each one stays.' },
  '/industries/automotive/auto-repair/': { label: 'Mechanics', text: 'A request is not a confirmed booking. The example moves a workshop booking from request to confirmed to reminded.' },
  '/industries/automotive/car-washing/': { label: 'Car Detailing', text: 'The right package depends on the size and state of the car. The example re-ranks packages as vehicle size, condition and time change.' },
  '/industries/trades/pest-control/': { label: 'Pest Control', text: 'A repeat visit depends on someone remembering. The example works out the next due date from the last treatment and previews the reminder text.' },
  '/industries/trades/cleaning/': { label: 'Cleaning', text: 'You cannot quote a clean you have not scoped. The example builds a written scope brief you could quote from.' },
  '/industries/trades/landscaping/': { label: 'Landscaping', text: 'A project is either worth a site visit or it is not. The example weighs the project, access, slope, timing and budget band, and lists the reasons.' },
  '/industries/automotive/removalists/': { label: 'Removalists', text: 'A move quote depends on access at both ends. The example counts rooms and flags stairs, lifts and parking distance.' },
  '/industries/automotive/scratch-and-dent/': { label: 'Scratch and Dent Repair', text: 'A quote from photos is only as good as the photos. The example ticks off each angle you need and shows what to ask for when the set is incomplete.' },
  '/industries/hospitality/travel-agencies/': { label: 'Travel Agencies', text: 'A trip quote is worth your time only with the right brief. The example builds a trip stop by stop and tracks the lead\'s status.' },
};

export const HUBS = {
  '/industries/trades/': { label: 'Trades', text: 'The trades hub scores eight yes or no checks across finding you, first contact, quoting and follow-up, then names the weakest stage.' },
  '/industries/hospitality/': { label: 'Hospitality', text: 'The hospitality hub sets out the shortest booking path for a diner, an overnight guest and an appointment client.' },
  '/industries/automotive/': { label: 'Automotive', text: 'The automotive hub puts a booked service, a photo quote and an urgent dispatch line side by side, field by field.' },
};

export const HUB_LEAD = {
  urgent: 'Your customers reach you in a hurry',
  reservation: 'Your customers reach you ready to pick a time',
  quote: 'Your customers reach you wanting a price first',
};

export const HUB_PLACE = {
  property: "at the customer's property",
  venue: 'at your venue, studio or shopfront',
  vehicle: 'on or around a vehicle',
};

const find = (list, v) => (list || []).find((o) => o.value === v) || null;

// R1, R2: keep only answers that are valid for the answers before them.
export function clean(input) {
  const s = input || {};
  const q1 = find(Q1, s.q1) ? s.q1 : null;
  const q2 = q1 && find(Q2[q1], s.q2) ? s.q2 : null;
  const q3 = q2 === 'other' && find(Q3, s.q3) ? s.q3 : null;
  return { q1, q2, q3 };
}

// R6: answering a question clears every later answer, unless the answer is unchanged.
export function choose(state, key, value) {
  const s = clean(state);
  if (key === 'q1') return s.q1 === value ? s : clean({ q1: value });
  if (key === 'q2') return s.q2 === value ? s : clean({ q1: s.q1, q2: value });
  if (key === 'q3') return clean({ ...s, q3: value });
  return s;
}

// R5: the reason for a hub.
export function hubReason(q1, q3) {
  const hub = find(Q3, q3);
  if (!find(Q1, q1) || !hub) return '';
  return HUB_LEAD[q1] + ' and the work happens ' + HUB_PLACE[q3] + '. ' + HUBS[hub.to].text;
}

// Every page in board order: the niches by way in, then the hubs.
export function allPages() {
  const out = [];
  for (const k of ['urgent', 'reservation', 'quote']) {
    for (const o of Q2[k]) if (o.to !== 'q3') out.push({ path: o.to, label: PAGES[o.to].label, group: k });
  }
  for (const o of Q3) out.push({ path: o.to, label: HUBS[o.to].label, group: 'hub' });
  return out;
}

// The pages a visitor could still end on from these answers.
export function reachable(state) {
  const s = clean(state);
  const hubs = Q3.map((o) => o.to);
  if (s.q3) return [find(Q3, s.q3).to];
  if (s.q2 === 'other') return hubs;
  if (s.q2) return [find(Q2[s.q1], s.q2).to];
  if (s.q1) return Q2[s.q1].filter((o) => o.to !== 'q3').map((o) => o.to).concat(hubs);
  return allPages().map((p) => p.path);
}

// The whole run: which question is being asked, how many have been answered, and the result (R1 to R7).
export function run(input) {
  const s = clean(input);
  const asked = (s.q1 ? 1 : 0) + (s.q2 ? 1 : 0) + (s.q3 ? 1 : 0);
  let result = null;
  if (s.q2 && s.q2 !== 'other') {
    const page = find(Q2[s.q1], s.q2).to;
    result = { page, label: PAGES[page].label, reason: PAGES[page].text, hub: false };
  } else if (s.q3) {
    const page = find(Q3, s.q3).to;
    result = { page, label: HUBS[page].label, reason: hubReason(s.q1, s.q3), hub: true };
  }
  const asking = result ? null : !s.q1 ? 'q1' : !s.q2 ? 'q2' : 'q3';
  return {
    answers: s,
    asking,
    questions_asked: asked,
    result,
    prompt: result ? null : PROMPT,
    note: result ? JUDGEMENT : null,
    reachable: reachable(s),
  };
}
