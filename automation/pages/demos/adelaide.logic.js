// Adelaide worked example, simple pattern: pick a lesson package, a car type and a pick-up
// suburb; see the WhatsApp message the learner sends and what the school office has to do.
// Pure functions only. Follows rules R1 to R6, R11 and R12 of content/adelaide.workflow.json.
// Packages, prices and suburbs are example values the school sets, not industry facts.

export const NAME = 'Sam';
export const DAY = "I'm free on weekdays after 4 pm."; // the spec's default availability (R6)
export const CLOSE = 'What is your first available time?';

// The three questions. Values are what the logic uses; labels are what the buttons say.
export const PACKAGES = [
  { value: 'single', button: 'One', label: 'Single lesson', phrase: 'a single lesson', lessons: 1, price: 75 },
  { value: 'five', button: 'Five', label: 'Five-lesson pack', phrase: 'the five-lesson pack', lessons: 5, price: 350 },
  { value: 'ten', button: 'Ten', label: 'Ten-lesson pack', phrase: 'the ten-lesson pack', lessons: 10, price: 650 },
];
export const CARS = ['Automatic', 'Manual'];
export const TRANS_PHRASE = { Automatic: 'in an automatic car', Manual: 'in a manual car' };
export const OTHER = 'Somewhere else';
export const SUBURBS = ['Marion', 'Glenelg', OTHER];
export const SUBURB_BUTTON = { Marion: 'Marion', Glenelg: 'Glenelg', [OTHER]: 'Other' };
export const DEFAULTS = { pkg: 'five', trans: 'Automatic', suburb: 'Marion' };

/** R2 to R6: the message exactly as it sits in the WhatsApp text box. */
export function message(pkg, trans, suburb) {
  const p = PACKAGES.find((x) => x.value == pkg);
  const ask = "I'd like to book " + p.phrase + ' ' + TRANS_PHRASE[trans];
  const request = suburb == OTHER
    ? ask + ". My suburb isn't on your list, do you cover it?"
    : ask + ', picking up in ' + suburb + '.';
  return ["Hi, it's " + NAME + '.', request, DAY, CLOSE].join(' ');
}

/**
 * The whole result for one choice of inputs (the DEFAULTS shape), as plain sentences.
 * Each key except `say` fills the element with the same data-dm-out name in the demo.
 */
export function result(input) {
  const p = PACKAGES.find((x) => x.value == input.pkg) || PACKAGES.find((x) => x.value == DEFAULTS.pkg);
  const trans = CARS.includes(input.trans) ? input.trans : DEFAULTS.trans;
  const suburb = SUBURBS.includes(input.suburb) ? input.suburb : DEFAULTS.suburb;
  const car = trans.toLowerCase();
  const who = (trans == 'Automatic' ? 'an' : 'a') + ' ' + car + ' instructor'; // R11: one who teaches that car type
  const r = {
    pick: p.phrase + ' ($' + p.price + ', an example price)',
    text: message(p.value, trans, suburb),
  };
  if (suburb == OTHER) {
    // R5, R11 and R12: the suburb is not on the list, so the office checks first.
    r.outcome = 'A question first: do you cover Sam\'s suburb?';
    r.detail = 'You reply that you will check, then come back with two times or an honest no.';
    r.office = 'Check you cover the suburb, then offer two times with ' + who + ' or say no.';
  } else {
    // R4, R11 and R12: everything the office needs is already in the message.
    r.outcome = 'A booking request from ' + suburb + ', ready to answer';
    r.detail = 'You reply with two times, such as Tuesday 4:30 pm or Thursday 5:00 pm, and Sam picks one.';
    r.office = 'Offer two times with ' + who + (p.lessons == 1 ? ' and mention the packs.' : ' and confirm how the pack is paid.');
  }
  r.say = p.label + ', ' + car + ', ' + suburb + '. ' + r.outcome + '. Office: ' + r.office;
  return r;
}
