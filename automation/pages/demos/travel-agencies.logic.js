// Travel agency worked example, simple pattern: pick who is going, a budget band and
// whether a departure date was given; see the email the traveller gets and whether the
// brief is ready to quote. Pure functions only. Follows rules R5 to R9 of
// content/travel-agencies.workflow.json. The budget bands and the $150 a person a night
// check are example values the business sets, not industry facts.

import { addDays, formatDate } from './kit.js';

export const NAME = 'Sam';
// The trip is fixed to the spec's sample run: Tokyo 5, Kyoto 3, Osaka 2, leaving Sat 18 Sep 2027.
export const STOPS = [{ place: 'Tokyo', nights: 5 }, { place: 'Kyoto', nights: 3 }, { place: 'Osaka', nights: 2 }];
export const DEPARTURE = '2027-09-18';
export const FLEX_DAYS = 3; // "Plus or minus 3 days", the spec default
export const CHECK = 150; // dollars a person a night, example value (R8)

// The three questions. Values are what the logic uses; labels are what the buttons say.
export const WHO = [
  { value: '2 adults', label: 'None', adults: 2, children: 0 },
  { value: '2 adults, 1 child', label: '1 child', adults: 2, children: 1 },
  { value: '2 adults, 2 children', label: '2 children', adults: 2, children: 2 },
];
export const BUDGETS = ['Under $3,000', '$6,000 to $10,000', 'Not sure yet'];
export const BUDGET_LABELS = { 'Under $3,000': 'Under $3k', '$6,000 to $10,000': '$6k to $10k', 'Not sure yet': 'Not sure yet' };
export const UPPER = { 'Under $3,000': 3000, '$3,000 to $6,000': 6000, '$6,000 to $10,000': 10000 };
export const DATES = [
  { value: DEPARTURE, label: 'Sat 18 Sep' },
  { value: 'none', label: 'Not given' },
];
export const DEFAULTS = { who: '2 adults, 1 child', budget: '$6,000 to $10,000', date: DEPARTURE };

// Messages ack_received and ask_missing, word for word from the spec.
export const ACK = 'Hi {first_name}, Example Travel Co here. We have your trip brief: {total_nights} nights across {stop_count} stops, leaving around {departure}. A consultant will look at it and come back with options. This was a brief only. Nothing has been booked or held.';
export const ASK = 'Hi {first_name}, thanks for your brief. One thing before we can start: {first_gap}. Reply to this email with it and we will carry on.';
// The missing departure date (R6 d), in the words a traveller would read.
export const DATE_GAP = 'the date you would like to leave';

export const fill = (text, values) => text.replace(/\{(\w+)\}/g, (m, k) => (k in values ? values[k] : m));

/** "Sat 18 Sep 2027" */
export const day = (iso) => formatDate(iso, { short: true });

export const totalNights = (stops = STOPS) => stops.reduce((n, s) => n + s.nights, 0);

/** R9, plus or minus 3 days. */
export const flexWindow = (iso) => 'between ' + day(addDays(iso, -FLEX_DAYS)) + ' and ' + day(addDays(iso, FLEX_DAYS));

/** R8: true when the band's upper edge is under $150 a person a night. Exactly 150 is fine. */
export function tight(budget, travellers, nights) {
  const upper = UPPER[budget];
  if (!upper || travellers < 1 || nights < 1) return false;
  return upper / (travellers * nights) < CHECK;
}

/** R7: the open questions, in spec order, each as what to ask the traveller for. */
export function questions(who, budget, nights) {
  const q = [];
  if (who.children > 0) q.push({ id: 'ages', ask: "the children's ages", why: "You need the children's ages before options can be priced." });
  if (budget == 'Not sure yet') q.push({ id: 'budget', ask: 'a rough budget', why: NAME + ' has not picked a budget yet.' });
  if (tight(budget, who.adults + who.children, nights)) q.push({ id: 'tight', ask: 'a confirmed budget', why: budget + ' works out below $' + CHECK + ' a person a night, an example check you set.' });
  return q;
}

const COUNT = ['', 'one question', 'two questions', 'three questions'];
const travellersText = (n) => n + (n == 1 ? ' traveller' : ' travellers');

/**
 * The whole result for one choice of inputs (the DEFAULTS shape), as plain sentences.
 * Each key except `say` fills the element with the same data-dm-out name in the demo.
 */
export function result(input) {
  const who = WHO.find((w) => w.value == input.who) || WHO.find((w) => w.value == DEFAULTS.who);
  const budget = BUDGETS.includes(input.budget) ? input.budget : DEFAULTS.budget;
  const date = DATES.some((d) => d.value == input.date) ? input.date : DEFAULTS.date;
  const nights = totalNights();
  const r = { trip: nights + ' nights for ' + travellersText(who.adults + who.children) };
  if (date == 'none') {
    // R6 (d): a blocking gap. The traveller is asked for the one missing thing.
    r.when = NAME + ' has not said when to leave.';
    r.text = fill(ASK, { first_name: NAME, first_gap: DATE_GAP });
    r.outcome = 'Brief not ready yet';
    r.detail = NAME + ' is asked for the date first, so nobody researches a trip that has no dates.';
    r.office = 'Nothing until ' + NAME + ' replies.';
  } else {
    r.when = NAME + ' can leave ' + flexWindow(date) + '.';
    r.text = fill(ACK, { first_name: NAME, total_nights: nights, stop_count: STOPS.length, departure: day(date) });
    const q = questions(who, budget, nights);
    if (q.length == 0) {
      r.outcome = 'Brief ready to quote';
      r.detail = 'Stops, nights, travellers, dates and budget are all there.';
      r.office = 'Start on the options.';
    } else {
      r.outcome = 'Brief ready, ' + COUNT[q.length] + ' to ask';
      r.detail = q.map((x) => x.why).join(' ');
      r.office = 'Ask ' + NAME + ' for ' + q.map((x) => x.ask).join(' and ') + '.';
    }
  }
  r.say = r.trip + '. ' + r.outcome + '. Consultant: ' + r.office;
  return r;
}
