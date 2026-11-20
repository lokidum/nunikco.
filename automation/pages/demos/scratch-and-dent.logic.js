// Scratch and dent worked example: photo-angle checklist, estimate review and booking.
// Pure functions only. Implements rules R1 to R15 of content/scratch-and-dent.workflow.json.
// The six positions, 30 cm, the coin, the required sets, the 50 percent line, the one-day
// reminder, the two offered times and the covered spot are example values, not industry facts.

// Input options, word for word from the spec.
export const DAMAGES = ['Dent', 'Scratch', 'Dent and scratch'];
export const PANELS = ['Driver-side front door', 'Passenger-side rear quarter panel', 'Bonnet', 'Front bumper corner'];
export const QUALITIES = ['Sharp, even light', 'Glare or reflections', 'Blurry or too dark'];
export const REVIEWS = ['Photos are enough for an estimate', 'Needs a look in person'];
export const VISITS = ['Mobile visit', 'Workshop drop-off'];
export const SLOTS = ['1 Tuesday morning', '2 Thursday afternoon', '3 Neither suits'];
export const PAYMENTS = ['Paying myself', 'Claiming on insurance'];

export const DEFAULTS = {
  damage: 'Dent',
  panel: 'Driver-side front door',
  done: [1, 2, 3],
  quality: 'Sharp, even light',
  review: 'Photos are enough for an estimate',
  visit: 'Mobile visit',
  slot: '2 Thursday afternoon',
  payment: 'Paying myself',
};

export const POSITIONS = [1, 2, 3, 4, 5, 6];
export const LABELS = {
  1: 'The whole car from the corner nearest the damage, about three steps back',
  2: 'The whole panel, straight on',
  3: 'Close-up of the damage from about 30 cm',
  4: 'Low angle along the panel, so the light skims across the dent',
  5: 'The damage and the nearest panel edge or trim in one shot',
  6: 'Close-up of the scratch with a coin beside it for scale',
};
export const SHORT = { 1: 'Whole car', 2: 'Whole panel', 3: 'Close-up', 4: 'Low angle', 5: 'Edge', 6: 'Scratch scale' };
export const REQUIRED = { Dent: [1, 2, 3, 4, 5], Scratch: [1, 2, 3, 6], 'Dent and scratch': [1, 2, 3, 4, 5, 6] };
// R6: the close-ups and the low-angle shot are the ones a poor photo spoils.
export const RETAKE_SET = [3, 4, 6];

// Diagram geometry from the spec's "svg" block. Marker = A + out*a + along*b.
export const ANCHORS = {
  'Driver-side front door': { A: [140, 170], out: [1, 0], along: [0, 1] },
  'Passenger-side rear quarter panel': { A: [60, 300], out: [-1, 0], along: [0, 1] },
  Bonnet: { A: [100, 90], out: [0, -1], along: [1, 0] },
  'Front bumper corner': { A: [135, 48], out: [0, -1], along: [1, 0] },
};
// The spec's offsets put markers 2 and 3 about 27 units apart, so their 44 px hit areas overlapped.
// P2, P3, P4 and P6 are spread so every pair of centres is at least 50 units apart (P1 and P5 as in the spec).
export const OFFSETS = { 1: [80, -60], 2: [65, 0], 3: [15, 10], 4: [10, 60], 5: [28, -40], 6: [65, 50] };
// Smallest distance between two marker centres, in view-box units. At a 258 px wide box (a 320 px screen) this keeps 44 px.
export const MIN_MARKER_GAP = 48;
export const VIEWBOX = [-40, -40, 280, 480];
// Class names for each panel, used by the stylesheet to place markers and light the panel.
export const PANEL_CLASS = {
  'Driver-side front door': 'door',
  'Passenger-side rear quarter panel': 'quarter',
  Bonnet: 'bonnet',
  'Front bumper corner': 'bumper',
};

export function markerPos(panel, n) {
  const g = ANCHORS[panel];
  const o = OFFSETS[n];
  if (!g || !o) return null;
  return [g.A[0] + g.out[0] * o[0] + g.along[0] * o[1], g.A[1] + g.out[1] * o[0] + g.along[1] * o[1]];
}

// Marker centre as a percentage of the diagram box (the stylesheet holds the same numbers).
export function markerPercent(panel, n) {
  const p = markerPos(panel, n);
  if (!p) return null;
  const r = (v) => Math.round(v * 100) / 100;
  return [r(((p[0] - VIEWBOX[0]) / VIEWBOX[2]) * 100), r(((p[1] - VIEWBOX[1]) / VIEWBOX[3]) * 100)];
}

// Message templates, word for word from the spec's "messages".
export const TEMPLATES = {
  hold: 'Hi Jess, thanks for your enquiry about the {damage_l} on the {panel_l}. We have {percent} percent of the photos we need, which is not enough to look at it yet. Please send:\n{missing}{retake_block}\nStand in shade or even light, and wipe the panel first. You do not need to show the number plate. Send them here: photos.example.invalid/jess',
  ask_missing: 'Hi Jess, thanks for the photos of your {damage_l} on the {panel_l}. We have {percent} percent of what we need. Still to send:\n{missing}{retake_block}\nUse the same link: photos.example.invalid/jess',
  retake_block: '\nAlso retake these, as they came out {quality_problem}:\n{retake}',
  retake: 'Hi Jess, we have every photo of your {damage_l} on the {panel_l}, but some came out {quality_problem}. Please retake:\n{retake}\nUse the same link: photos.example.invalid/jess',
  estimate: 'Hi Jess, we have what we need. From your photos we can give you an estimate for the {damage_l} on the {panel_l}, attached to this message. It is an estimate from photos, not a quote. The technician confirms it in person, and nothing extra is done without your OK.{insurance_line}\nChoose a time: 1 Tuesday morning, 2 Thursday afternoon, 3 neither suits.',
  inspection: 'Hi Jess, the photos are clear, thank you. This one needs a look in person before we can give you a price, because photos do not show enough to estimate it.{insurance_line}\nChoose a time: 1 Tuesday morning, 2 Thursday afternoon, 3 neither suits.',
  insurance_line: '\nIf you are claiming on insurance, check your policy excess and whether your insurer needs a particular repairer first. We cannot advise on your claim.',
  booked_mobile: 'Booked: {slot_text}, to {purpose}. We will come to you. Please park somewhere covered or shaded with room to walk around the car. If the spot or the weather does not suit, we will move the visit and tell you.',
  booked_workshop: 'Booked: {slot_text}, to {purpose}. Please drop the car at our workshop at that time. The address is on your confirmation.',
  waitlisted: 'No problem, Jess. We will phone you with the next three open times.',
};
export const QUALITY_PROBLEM = { 'Glare or reflections': 'with glare on the paint', 'Blurry or too dark': 'blurry or too dark' };
export const SLOT_TEXT = { '1 Tuesday morning': 'Tuesday morning', '2 Thursday afternoon': 'Thursday afternoon' };
export const PURPOSE = {
  estimate: 'repair the {damage_l} on the {panel_l} once the technician has confirmed your estimate',
  inspection: 'look at the car and give you a price',
};
export const WAITLIST_TASK = 'Phone the customer with the next three open times';

// Plain-word names for the states, so no internal identifier reaches the page.
export const STATUS_LABEL = {
  hold: 'On hold: under half the photos',
  ask_missing: 'Asking for the missing photos',
  retake: 'Asking for retakes',
  ready: 'Ready for staff review',
  booked: 'Booked',
  waitlisted: 'Waiting list: office to phone',
};
export const STATUS_TONE = { hold: 'fail', ask_missing: 'wait', retake: 'wait', ready: 'ok', booked: 'ok', waitlisted: 'wait' };
export const REVIEW_LABEL = { estimate: 'Estimate from photos', inspection: 'Look in person first' };

export const fill = (text, values) => text.replace(/\{(\w+)\}/g, (m, k) => (k in values ? values[k] : m));
export const bulletList = (ns) => ns.map((n) => '- ' + LABELS[n]).join('\n');

const pick = (list, v) => (list.includes(v) ? v : list[0]);

// R3: whole numbers 1 to 6 only, each once, ascending. Text, 0, 7 and up, fractions are ignored.
export function cleanDone(done) {
  if (!Array.isArray(done)) return [];
  return POSITIONS.filter((n) => done.some((v) => v === n));
}

// R2 and R4: required set and the floor percentage.
export function percentOf(required, done) {
  if (!required.length) return 0;
  const got = required.filter((n) => done.includes(n)).length;
  return Math.floor((100 * got) / required.length);
}

// R7: first match wins.
export function statusOf(percent, missing, retake) {
  if (percent < 50) return 'hold';
  if (missing.length) return 'ask_missing';
  if (retake.length) return 'retake';
  return 'ready';
}

// Unknown option values fall back to the spec default (the first option), as the live
// controls can only send listed values.
export function normalise(input) {
  const i = input || {};
  return {
    damage: pick(DAMAGES, i.damage),
    panel: pick(PANELS, i.panel),
    done: cleanDone(i.done),
    quality: pick(QUALITIES, i.quality),
    review: pick(REVIEWS, i.review),
    visit: pick(VISITS, i.visit),
    slot: SLOTS.includes(i.slot) ? i.slot : DEFAULTS.slot,
    payment: pick(PAYMENTS, i.payment),
  };
}

export function run(input) {
  const s = normalise(input);
  const required = REQUIRED[s.damage];
  const done = s.done;
  const percent = percentOf(required, done);
  const missing = required.filter((n) => !done.includes(n));
  const poor = s.quality !== QUALITIES[0];
  const retake = poor ? required.filter((n) => done.includes(n) && RETAKE_SET.includes(n)) : [];
  const extra = done.filter((n) => !required.includes(n));
  const status = statusOf(percent, missing, retake);
  const v = {
    damage_l: s.damage.toLowerCase(),
    panel_l: s.panel.toLowerCase(),
    percent: String(percent),
    missing: bulletList(missing),
    retake: bulletList(retake),
    quality_problem: QUALITY_PROBLEM[s.quality] || '',
    insurance_line: s.payment === PAYMENTS[1] ? TEMPLATES.insurance_line : '',
  };
  v.retake_block = retake.length ? fill(TEMPLATES.retake_block, v) : '';
  const messages = [];
  let review_path = null;
  let final_state = status;
  let task = null;
  if (status !== 'ready') {
    messages.push({ key: status, text: fill(TEMPLATES[status], v) });
  } else {
    review_path = s.review === REVIEWS[0] ? 'estimate' : 'inspection';
    messages.push({ key: review_path, text: fill(TEMPLATES[review_path], v) });
    if (s.slot === SLOTS[2]) {
      final_state = 'waitlisted';
      task = WAITLIST_TASK;
      messages.push({ key: 'waitlisted', text: TEMPLATES.waitlisted });
    } else {
      final_state = 'booked';
      const key = s.visit === VISITS[0] ? 'booked_mobile' : 'booked_workshop';
      v.slot_text = SLOT_TEXT[s.slot];
      v.purpose = fill(PURPOSE[review_path], v);
      messages.push({ key, text: fill(TEMPLATES[key], v) });
    }
  }
  return { input: s, required, done, percent, missing, retake, extra, status, review_path, final_state, messages, task };
}

// One row per position for the checklist and the diagram markers.
export function positions(r) {
  return POSITIONS.map((n) => {
    const required = r.required.includes(n);
    const marked = r.done.includes(n);
    let state = 'open';
    let text = 'Still to send';
    if (!required) {
      state = marked ? 'extra' : 'skip';
      text = marked ? 'Received, optional' : 'Optional';
    } else if (r.retake.includes(n)) {
      state = 'redo';
      text = 'Retake';
    } else if (marked) {
      state = 'got';
      text = 'Received';
    }
    return { n, short: SHORT[n], label: LABELS[n], required, marked, state, text };
  });
}

// The phone thread: business messages with the customer's reply between them when ready.
export function thread(r) {
  const meta = 'SMS from Example Dent Repair';
  const out = [{ text: r.messages[0].text, meta, side: 'in' }];
  if (r.status === 'ready') {
    out.push({ text: r.input.slot.charAt(0), meta: 'Jess replies', side: 'out' });
    out.push({ text: r.messages[1].text, meta, side: 'in' });
  }
  return out;
}

// One plain sentence for the live region.
export function sentence(r) {
  const got = r.required.length - r.missing.length;
  let t = r.percent + ' percent, ' + got + ' of ' + r.required.length + ' required photos. ' + STATUS_LABEL[r.final_state] + '.';
  if (r.status === 'ready') t = r.percent + ' percent. ' + REVIEW_LABEL[r.review_path] + '. ' + STATUS_LABEL[r.final_state] + '.';
  return t;
}
