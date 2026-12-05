// Restaurant worked example, simple pattern: pick where the diner starts on your map listing,
// the party size and whether they ask about allergens; see every tap to a confirmed table.
// Pure functions only. Follows rules R1 to R10 of content/restaurants.workflow.json, with the
// other spec inputs held at their defaults: row of size buttons, tonight, 7:30 pm, phone autofill,
// allergen information as a link on the menu screen (unless the diner finds none).
// Every value here (times, the online limit, the screen opening on 2) is an example value.

export const LIMIT = 6; // online party limit, example value (R1)
export const START_PARTY = 2; // the booking screen opens on 2 (R1)
export const TIME = '7:30 pm';

// The three questions. Values are what the logic uses; labels are what the buttons say.
export const ENTRIES = [
  { value: 'A', label: 'Reserve', taps: 1, path: 'The diner taps Reserve on your map listing and goes straight to booking.' },
  { value: 'B', label: 'Menu', taps: 2, path: 'The diner taps Menu on your map listing, then Book a table.' },
  { value: 'C', label: 'Website', taps: 3, path: 'The diner taps Website on your map listing, then Menu, then Book a table.' },
];
export const PARTIES = ['2', '4', '8'];
export const ALLERGENS = [
  { value: 'none', label: 'None' },
  { value: 'menu', label: 'Found' },
  { value: 'missing', label: 'Not found' },
];
export const DEFAULTS = { entry: 'B', party: '4', allergen: 'none' };

export const AUTHORITY = 'Check your state food authority for what applies to your menu.';

const entryOf = (v) => ENTRIES.find((e) => e.value == v);

/** R2 to R9: the taps for one choice, and whether it ends in a booking or a group enquiry. */
export function taps(entry, party, allergen) {
  const n = Number(party);
  const group = n > LIMIT;
  const allergenTaps = allergen == 'menu' ? (entry == 'A' ? 3 : 1) : 0;
  const parts = {
    entry: entryOf(entry).taps,
    allergen: allergenTaps,
    party: n == START_PARTY ? 0 : 1,
    time: group ? 0 : 1,
    final: 1,
  };
  const total = Object.values(parts).reduce((a, b) => a + b, 0);
  return { parts, total, route: group ? 'enquiry' : 'booked', unresolved: allergen == 'missing' };
}

/** R10: the lowest total over the three starting points, and the first route that reaches it. */
export function fewest(party, allergen) {
  let best = null;
  for (const e of ENTRIES) {
    const t = taps(e.value, party, allergen).total;
    if (!best || t < best.total) best = { entry: e, total: t };
  }
  return best;
}

const plural = (n) => n + (n == 1 ? ' tap' : ' taps');

/**
 * The whole result for one choice of inputs (the DEFAULTS shape), as plain sentences.
 * Each key except `say` fills the element with the same data-dm-out name in the demo.
 */
export function result(input) {
  const entry = entryOf(input.entry) ? input.entry : DEFAULTS.entry;
  const party = PARTIES.includes(input.party) ? input.party : DEFAULTS.party;
  const allergen = ALLERGENS.some((a) => a.value == input.allergen) ? input.allergen : DEFAULTS.allergen;
  const t = taps(entry, party, allergen);
  const best = fewest(party, allergen);
  const group = t.route == 'enquiry';

  let path = entryOf(entry).path;
  if (allergen == 'menu') {
    path += entry == 'A'
      ? ' To check allergens they open your menu, then the allergen list, then go back.'
      : ' On the menu they open the allergen list first.';
  } else if (allergen == 'missing') {
    path += ' They look for allergen information and find none.';
  }

  let booking;
  if (group) booking = 'A party of ' + party + ' is over your online limit, so they tap ' + party + ', then Send group enquiry.';
  else if (party == String(START_PARTY)) booking = 'The screen is already on 2, so they tap ' + TIME + ', then Confirm booking.';
  else booking = 'They tap ' + party + ' people, ' + TIME + ', then Confirm booking.';

  const r = { path, booking };
  r.outcome = (group ? 'Group enquiry sent in ' : 'Booked in ') + plural(t.total);

  const why = group
    ? 'No times are offered, so a person has to reply. '
    : t.unresolved ? 'Their allergen question goes unanswered, so they phone or ask on arrival. ' : '';
  const route = best.total < t.total
    ? 'Starting from ' + best.entry.label + ' on your listing makes it ' + plural(best.total) + '.'
    : 'That is already the fewest taps for this ' + (group ? 'enquiry' : 'booking') + '.';
  r.detail = why + route;

  const fix = 'Put allergen information on your menu page. ' + AUTHORITY;
  if (group && t.unresolved) r.office = 'Reply to the group enquiry by hand, and put allergen information on your menu page.';
  else if (group) r.office = 'Reply to the group enquiry by hand.';
  else if (t.unresolved) r.office = fix;
  else r.office = 'Nothing. The table is in your reservation book.';

  r.say = r.outcome + '. ' + r.detail + ' Front of house: ' + r.office;
  return r;
}
