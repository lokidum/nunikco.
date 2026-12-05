// Canberra worked example, simple pattern: our own site. Pick what a visitor looks for first,
// where they are and how they get in touch; see what they find on the page and what they get.
// Pure functions only. Every fact is quoted from sample_run in content/canberra.workflow.json
// (the live pages), so nothing here is made up and nothing here is an example value.

// The three questions. Values are what the logic uses and what the buttons say.
export const LOOKS = ['The price', 'Past results'];
export const PLACES = ['In the ACT', 'Outside the ACT'];
export const CONTACTS = ['Book a call', 'Write a brief', 'Calendar will not load'];
export const DEFAULTS = { look: 'The price', place: 'In the ACT', contact: 'Book a call' };

// Facts from the live pages, as the spec quotes them.
export const PRICE_FROM = '$1,250';
export const EMAIL = 'hello@nunik.co';
export const CALL_GIVES = 'Within one working day you have a scoped plan and a fixed price.';
export const BRIEF_REPLY = 'We will be back within one working day with the right questions and a clear next move.';

const FIND = {
  'The price': 'The prices are on the page: small business sites from ' + PRICE_FROM + ', with no GST on top and no lock-in contract.',
  'Past results': 'The results are on the page: two driving schools run by their owners, and it says they are in Adelaide, not Canberra.',
};
const WHERE = {
  'In the ACT': 'You are in the ACT, so we will come to you for a coffee.',
  'Outside the ACT': 'You are outside the ACT, so you pick a fifteen minute window to talk instead.',
};

const pick = (list, v) => (list.includes(v) ? v : null);

/**
 * The whole result for one choice of inputs (the DEFAULTS shape), as plain sentences.
 * Each key except `say` fills the element with the same data-dm-out name in the demo.
 */
export function result(input) {
  const look = pick(LOOKS, input.look) || DEFAULTS.look;
  const place = pick(PLACES, input.place) || DEFAULTS.place;
  const contact = pick(CONTACTS, input.contact) || DEFAULTS.contact;
  const r = { find: FIND[look], where: WHERE[place] };
  if (contact == CONTACTS[2]) {
    // The awkward path: the calendar embed fails, so the plain email fallback beside it is used.
    r.outcome = 'An email instead of the calendar';
    r.detail = 'The page says: email ' + EMAIL + ' with two times that suit and we will confirm one.';
    r.you = 'Send two times that suit.';
  } else if (contact == CONTACTS[1]) {
    r.outcome = 'A brief sent in about a minute';
    r.detail = 'Six short screens. ' + BRIEF_REPLY;
    r.you = 'Say the one thing you want fixed, in ten words or more.';
  } else {
    r.outcome = place == PLACES[0] ? 'Coffee in Canberra, or a fifteen minute call' : 'A fifteen minute call, in your own timezone';
    r.detail = 'No pitch deck, no obligation. ' + CALL_GIVES;
    r.you = 'Pick a time that suits.';
  }
  r.say = r.outcome + '. You have to: ' + r.you;
  return r;
}
