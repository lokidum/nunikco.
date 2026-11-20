// Adelaide worked example: lesson package and WhatsApp hand-off.
// Pure functions only. Implements rules R1 to R15 of content/adelaide.workflow.json.
// Packages, prices, suburbs, availability options and the name limit are example
// values that the made-up school sets, not industry facts (R1).

export const SCHOOL = 'Example Driving School';

// Input options, word for word from the spec.
export const PACKAGES = [
  { value: 'single', label: 'Single lesson', phrase: 'a single lesson', lessons: 1, price: 75 },
  { value: 'five', label: 'Five-lesson pack', phrase: 'the five-lesson pack', lessons: 5, price: 350 },
  { value: 'ten', label: 'Ten-lesson pack', phrase: 'the ten-lesson pack', lessons: 10, price: 650 },
];
export const CARS = ['Automatic', 'Manual'];
export const SUBURBS = ['Salisbury', 'Glenelg', 'Norwood', 'Marion', 'Modbury', 'Prospect', 'Somewhere else'];
export const OTHER = 'Somewhere else';
export const DAYS = ['Weekday mornings', 'Weekdays after 4 pm', 'Saturday mornings', 'Any day'];
export const NAME_MAX = 20;

export const DEFAULTS = { pkg: 'five', trans: 'Automatic', suburb: 'Marion', day: 'Weekdays after 4 pm', name: 'Sam' };

// Phrase tables, word for word.
export const TRANS_PHRASE = { Automatic: 'in an automatic car', Manual: 'in a manual car' };
export const DAY_PHRASE = {
  'Weekday mornings': "I'm free on weekday mornings.",
  'Weekdays after 4 pm': "I'm free on weekdays after 4 pm.",
  'Saturday mornings': "I'm free on Saturday mornings.",
  'Any day': 'Any day suits me.',
};
export const CLOSE = 'What is your first available time?';

// School reply drafts (R12). Times are example text, not real availability.
export const REPLY_LISTED = 'Thanks for getting in touch. We can offer Tuesday 4:30 pm or Thursday 5:00 pm. Which suits you?';
export const REPLY_OTHER = 'Thanks for asking. I will check whether we cover your suburb and come back to you with two times or an honest no.';

// Plain words for the four states (R13). Never shown as the raw key.
export const STATE_LABEL = { composing: 'Composing', opened: 'Open in WhatsApp, not sent', sent: 'Sent (simulated)', not_sent: 'Closed without sending' };

export const SENT_NOTE = 'Sent in this example only. Nothing was sent.';
export const CLOSED_NOTE = 'Nothing was sent, so the school sees nothing.';

export const packageFor = (key) => PACKAGES.find((p) => p.value === key) || null;

/** R7: clean the optional first name. */
export function cleanName(raw) {
  let s = String(raw == null ? '' : raw)
    .replace(/[^\p{L}\s'-]/gu, '')
    .replace(/\s+/g, ' ')
    .trim();
  const chars = Array.from(s);
  if (chars.length > NAME_MAX) s = chars.slice(0, NAME_MAX).join('').trimEnd();
  return s;
}

/** R2 to R6: the message as its four parts, in order. */
export function parts(input) {
  const p = packageFor(input.pkg);
  if (!p) throw new RangeError('Unknown package: ' + input.pkg);
  if (!(input.trans in TRANS_PHRASE)) throw new RangeError('Unknown car type: ' + input.trans);
  if (!SUBURBS.includes(input.suburb)) throw new RangeError('Unknown suburb: ' + input.suburb);
  if (!(input.day in DAY_PHRASE)) throw new RangeError('Unknown availability: ' + input.day);
  const name = cleanName(input.name);
  const base = "I'd like to book " + p.phrase + ' ' + TRANS_PHRASE[input.trans];
  return [
    { key: 'greeting', label: 'Greeting', text: name ? "Hi, it's " + name + '.' : 'Hi there.' },
    { key: 'request', label: 'Request', text: input.suburb === OTHER
      ? base + ". My suburb isn't on your list, do you cover it?"
      : base + ', picking up in ' + input.suburb + '.' },
    { key: 'availability', label: 'Availability', text: DAY_PHRASE[input.day] },
    { key: 'close', label: 'Question', text: CLOSE },
  ];
}

/** R11: the school's checklist after a simulated send. */
export function checklist(input) {
  const p = packageFor(input.pkg);
  return [
    'Reply with two times.',
    'Offer an instructor who teaches ' + (input.trans === 'Manual' ? 'manual' : 'automatic') + ' lessons.',
    input.suburb === OTHER
      ? 'Check the suburb against your service area before offering times.'
      : 'Suburb ' + input.suburb + ' is in the example service area.',
    p.lessons === 1
      ? 'One lesson. Offer a time and mention the packs.'
      : 'Pack of ' + p.lessons + ' lessons. Confirm how payment works before the first lesson.',
  ];
}

/** R13: the state after a list of actions ('open', 'send', 'close'). Any input change clears the actions. */
export function stateAfter(actions) {
  let st = 'composing';
  for (const a of actions || []) {
    if (a === 'open' && st === 'composing') st = 'opened';
    else if (a === 'send' && st === 'opened') st = 'sent';
    else if (a === 'close' && st === 'opened') st = 'not_sent';
  }
  return st;
}

/** Everything the example shows for one set of inputs. */
export function compose(input, actions) {
  const ps = parts(input);
  const message = ps.map((x) => x.text).join(' ');
  const state = stateAfter(actions);
  const p = packageFor(input.pkg);
  return {
    name: cleanName(input.name),
    parts: ps,
    message,
    length: Array.from(message).length,
    encoded: encodeURIComponent(message),
    price: '$' + p.price,
    state,
    checklist: state === 'sent' ? checklist(input) : [],
    reply: state === 'sent' ? (input.suburb === OTHER ? REPLY_OTHER : REPLY_LISTED) : '',
  };
}
