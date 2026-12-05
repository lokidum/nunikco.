// Scratch and dent worked example, simple pattern: pick the damage and which photos Jess
// sends; see the photos asked for, the one text she gets, and what the business has to do.
// Pure functions only. Follows rules R2 to R9 and R15 of content/scratch-and-dent.workflow.json.
// The photo list, which shots each damage needs and the wording are example values the business sets.

export const NAME = 'Jess';
export const PANEL = 'Driver-side front door'; // fixed in this example

// The two questions. Values are what the logic uses; DAMAGE_LABELS and SENDS are what the buttons say.
export const DAMAGES = ['Dent', 'Scratch', 'Dent and scratch'];
export const DAMAGE_LABELS = { Dent: 'Dent', Scratch: 'Scratch', 'Dent and scratch': 'Both' };
export const SENDS = ['Three', 'All', 'All, blurry'];
export const DEFAULTS = { damage: 'Dent', sends: 'Three' };
export const A_DAMAGE = { Dent: 'a dent', Scratch: 'a scratch', 'Dent and scratch': 'a dent and a scratch' };

// R2: which of the six photo positions each damage needs (example values).
export const REQUIRED = { Dent: [1, 2, 3, 4, 5], Scratch: [1, 2, 3, 6], 'Dent and scratch': [1, 2, 3, 4, 5, 6] };

// Position labels, word for word from the spec, and the plain names used in the sentence above the text.
export const LABELS = {
  1: 'The whole car from the corner nearest the damage, about three steps back',
  2: 'The whole panel, straight on',
  3: 'Close-up of the damage from about 30 cm',
  4: 'Low angle along the panel, so the light skims across the dent',
  5: 'The damage and the nearest panel edge or trim in one shot',
  6: 'Close-up of the scratch with a coin beside it for scale',
};
export const PLAIN = { 1: 'whole car', 2: 'whole panel', 3: 'close-up', 4: 'low angle', 5: 'panel edge', 6: 'coin for scale' };

export const SHARP = 'Sharp, even light';
export const QUALITY_PROBLEM = { 'Glare or reflections': 'with glare on the paint', 'Blurry or too dark': 'blurry or too dark' };

// Messages, word for word from the spec (R15).
export const MESSAGES = {
  hold: 'Hi Jess, thanks for your enquiry about the {damage_l} on the {panel_l}. We have {percent} percent of the photos we need, which is not enough to look at it yet. Please send:\n{list of missing}{retake_block}\nStand in shade or even light, and wipe the panel first. You do not need to show the number plate. Send them here: photos.example.invalid/jess',
  ask_missing: 'Hi Jess, thanks for the photos of your {damage_l} on the {panel_l}. We have {percent} percent of what we need. Still to send:\n{list of missing}{retake_block}\nUse the same link: photos.example.invalid/jess',
  retake_block: '\nAlso retake these, as they came out {quality_problem}:\n{list of retake}',
  retake: 'Hi Jess, we have every photo of your {damage_l} on the {panel_l}, but some came out {quality_problem}. Please retake:\n{list of retake}\nUse the same link: photos.example.invalid/jess',
  estimate: 'Hi Jess, we have what we need. From your photos we can give you an estimate for the {damage_l} on the {panel_l}, attached to this message. It is an estimate from photos, not a quote. The technician confirms it in person, and nothing extra is done without your OK.{insurance_line}\nChoose a time: 1 Tuesday morning, 2 Thursday afternoon, 3 neither suits.',
};

export const fill = (text, values) => text.replace(/\{([\w ]+)\}/g, (m, k) => (k in values ? values[k] : m));

const WORDS = ['no', 'one', 'two', 'three', 'four', 'five', 'six'];
export const count = (n) => WORDS[n] ?? String(n);

/** "a, b and c" */
export function andList(items) {
  return items.length < 2 ? items.join('') : items.slice(0, -1).join(', ') + ' and ' + items[items.length - 1];
}

/** R15: each label on its own line starting with "- ". */
export const listOf = (positions) => positions.map((p) => '- ' + LABELS[p]).join('\n');

/** R3: only whole numbers 1 to 6 count, each once, in ascending order. */
export function cleanDone(done) {
  return [...new Set((done || []).filter((n) => Number.isInteger(n) && n >= 1 && n <= 6))].sort((a, b) => a - b);
}

/** R2 to R7: required, percent, missing, retake and status for one set of photos. */
export function evaluate(damage, done, quality) {
  const required = REQUIRED[damage];
  const have = cleanDone(done);
  const got = required.filter((p) => have.includes(p));
  const percent = Math.floor((100 * got.length) / required.length);
  const missing = required.filter((p) => !have.includes(p));
  const retake = quality == SHARP ? [] : got.filter((p) => [3, 4, 6].includes(p));
  const status = percent < 50 ? 'hold' : missing.length ? 'ask_missing' : retake.length ? 'retake' : 'ready';
  return { required, percent, missing, retake, status };
}

/** R8 and R9: the one text the customer gets for this status (estimate path, paying themselves). */
export function message(damage, panel, quality, e) {
  const values = {
    damage_l: damage.toLowerCase(), panel_l: panel.toLowerCase(), percent: e.percent,
    quality_problem: QUALITY_PROBLEM[quality] || '', 'list of missing': listOf(e.missing), 'list of retake': listOf(e.retake),
    insurance_line: '',
  };
  values.retake_block = e.retake.length ? fill(MESSAGES.retake_block, values) : '';
  return fill(MESSAGES[e.status == 'ready' ? 'estimate' : e.status], values);
}

/**
 * The whole result for one choice of inputs (the DEFAULTS shape), as plain sentences.
 * Each key except `say` fills the element with the same data-dm-out name in the demo.
 */
export function result(input) {
  const damage = DAMAGES.includes(input.damage) ? input.damage : DEFAULTS.damage;
  const sends = SENDS.includes(input.sends) ? input.sends : DEFAULTS.sends;
  const required = REQUIRED[damage];
  const done = sends == SENDS[0] ? [1, 2, 3] : required;
  const quality = sends == SENDS[2] ? 'Blurry or too dark' : SHARP;
  const e = evaluate(damage, done, quality);
  const n = count(required.length);
  const r = {
    need: NAME + ' has ' + A_DAMAGE[damage] + ' on her ' + PANEL.toLowerCase() + '. You ask for ' + n + ' photos (an example list): ' + andList(required.map((p) => PLAIN[p])) + '.',
    text: message(damage, PANEL, quality, e),
  };
  if (e.status == 'ask_missing') {
    const m = count(e.missing.length);
    r.sent = 'She sends three and gets this text:';
    r.outcome = NAME + ' is asked for the ' + (e.missing.length == 1 ? 'one missing photo' : m + ' missing photos') + ' only';
    r.detail = 'Once all ' + n + ' are in and sharp, you can give an estimate.';
    r.office = 'Nothing. The list is written for you.';
  } else if (e.status == 'retake') {
    const m = count(e.retake.length);
    r.sent = 'She sends all ' + n + ', but ' + m + ' come out blurry. She gets this text:';
    r.outcome = NAME + ' retakes ' + m + ' photos, not the whole set';
    r.detail = 'The other ' + count(required.length - e.retake.length) + ' are kept. Once the retakes are sharp, you can give an estimate.';
    r.office = 'Nothing. The list is written for you.';
  } else {
    r.sent = 'She sends all ' + n + ', sharp and well lit, and gets this text:';
    r.outcome = 'Ready for an estimate, first time';
    r.detail = 'Every photo you need is in, so ' + NAME + ' gets your estimate from photos and two times to choose from.';
    r.office = 'Look at the photos and attach your estimate. No price is set for you.';
  }
  r.say = r.sent.replace(/[.,]? (and|She) gets this text:$/, '. ') + r.outcome + '. You: ' + r.office;
  return r;
}
