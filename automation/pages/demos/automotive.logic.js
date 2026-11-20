// Automotive worked example: three-lane intake comparison.
// Pure functions only. Implements rules R1 to R12 of content/automotive.workflow.json.
// The lanes, fields and response targets are example values a business sets, not industry rules.

export const BUSINESS = 'Example Motor Services';
export const FIRST_NAME = 'Jordan';

// Input options, word for word from the spec.
export const JOBS = [
  'Service, repair or warning light',
  'Wash, polish or detailing',
  'Dent, scratch or paint damage',
  'Home or office move',
  'Broken down, flat battery or crashed',
];
export const LOCATIONS = ['Safe at home or at the workshop', 'Stuck on the road or in a car park'];
export const DEFAULTS = { job: 'Dent, scratch or paint damage', location: 'Safe at home or at the workshop' };

export const LANE_KEYS = ['booked', 'photo', 'dispatch'];
export const LANE_NAMES = { booked: 'Booked service', photo: 'Photo quote', dispatch: 'Urgent dispatch' };
export const MOVE_LANE = 'Photo quote (move variant)';

// R10: example response targets, set by the business.
export const TARGETS = {
  booked: 'Booking confirmation at once',
  photo: 'Written quote by the next business day',
  dispatch: 'Dispatcher phone call within 10 minutes',
};

// Fields in the spec's order. "move" is the R6 label for the move variant.
export const FIELDS = [
  { id: 'name_mobile', label: 'Name and mobile number' },
  { id: 'vehicle', label: 'Make, model and year' },
  { id: 'rego', label: 'Registration' },
  { id: 'job_detail', label: 'What the job is', move: 'Size of the move and big items' },
  { id: 'preferred_day', label: 'Preferred day and drop-off time', move: 'Moving date and flexibility' },
  { id: 'photos', label: 'Photos from set angles', move: 'Photos of bulky items and access' },
  { id: 'location', label: 'Where the vehicle is now', move: 'Pick-up address, floor, lift or stairs' },
  { id: 'safe_to_wait', label: 'Is the customer somewhere safe to wait? (yes or no)' },
  { id: 'destination', label: 'Where the vehicle should go', move: 'Delivery address, floor, lift or stairs' },
];

// R5 and R6, one letter per field in FIELDS order: r required, o optional, n not asked.
export const TABLES = {
  booked: 'rrrrrnnnn',
  photo: 'rrornrnnn',
  dispatch: 'rrnrnnrrr',
  move: 'rnnrrrrnr',
};
export const STATUS = { r: 'Required', o: 'Optional', n: 'Not asked' };

// R2 and R3, by index of JOBS.
const JOB_LANE = ['booked', 'booked', 'photo', 'photo', 'dispatch'];
export const JOB_LABELS = ['service or repair', 'wash or detail', 'dent or paint repair', 'move', 'breakdown'];
export const PAGES = [
  '/industries/automotive/auto-repair/',
  '/industries/automotive/car-washing/',
  '/industries/automotive/scratch-and-dent/',
  '/industries/automotive/removalists/',
  '/industries/automotive/towing/',
];
export const PAGE_NAMES = [
  'Mechanics: workshop service booking',
  'Car detailing: package recommender',
  'Scratch and dent: photo-angle checklist',
  'Removalists: move brief',
  'Towing: location-first dispatch',
];

// Messages, word for word from the spec's "messages".
export const TEMPLATES = {
  acknowledge_booked: 'Hi {first_name}, thanks for booking a {job_label} with Example Motor Services. We have you down for Thursday, 8:30 am drop-off. Reply 1 to confirm or 2 to see other times. (Example)',
  acknowledge_photo: 'Hi {first_name}, thanks for your {job_label} enquiry. To give you a written quote we need 4 photos: the whole car from the front left, the whole car from the rear right, the damaged panel straight on, and a close-up of the worst spot. Reply here with them. (Example)',
  acknowledge_move: 'Hi {first_name}, thanks for your move enquiry. To quote it we need photos of the bulky or fragile items and of the access at both ends, plus the pick-up and delivery addresses. Reply here with them. (Example)',
  acknowledge_dispatch: 'Hi {first_name}, we have your location. A dispatcher will phone you within 10 minutes (example target, the business sets its own). If you cannot take calls, reply with a better number. (Example)',
  dispatch_out_of_area: 'Hi {first_name}, that location is outside the area Example Motor Services covers, so we cannot send a truck. Please contact a tow operator closer to you. (Example)',
  override_note: 'You said the customer is stuck, so this goes to Urgent dispatch instead of {original_lane}.',
};
export const PROMPT = 'Choose a job type to see which lane it needs.';

export const fill = (text, values) => text.replace(/\{(\w+)\}/g, (m, k) => (k in values ? values[k] : m));

// The field table of one lane: [{ id, label, status }] with status 'r', 'o' or 'n'.
export function laneTable(key, move) {
  const code = TABLES[move && key === 'photo' ? 'move' : key];
  if (!code) return [];
  return FIELDS.map((f, i) => ({ id: f.id, label: (move && key === 'photo' && f.move) || f.label, status: code[i] }));
}

// How one field compares across the three lanes.
export function compareField(id, move) {
  const i = FIELDS.findIndex((f) => f.id === id);
  if (i < 0) return null;
  return LANE_KEYS.map((key) => ({ lane: key, ...laneTable(key, move)[i] }));
}

// The whole result for one pair of inputs.
export function run(input) {
  const job = input && typeof input.job === 'string' ? input.job : '';
  const location = input && input.location;
  const j = JOBS.indexOf(job);
  const none = {
    lane: null, laneKey: null, move: false, niche_page: null, page_name: null, override: false, original_lane: null,
    required: [], optional: [], not_asked: [], counts: { required: 0, optional: 0, not_asked: 0 },
    message_id: null, message: null, note: null, target: null, prompt: PROMPT, job_label: null,
  };
  if (j < 0) return none; // R7

  const move = j === 3;
  let laneKey = JOB_LANE[j];
  let page = j;
  // R4: a vehicle job with a customer stuck on the road goes to dispatch. A move ignores location.
  const override = j < 3 && location === LOCATIONS[1];
  const original = LANE_NAMES[laneKey];
  if (override) { laneKey = 'dispatch'; page = 4; }

  const table = laneTable(laneKey, move);
  const pickIds = (s) => table.filter((f) => f.status === s).map((f) => f.id);
  const required = pickIds('r');
  const optional = pickIds('o');
  const not_asked = pickIds('n');
  const message_id = laneKey === 'booked' ? 'acknowledge_booked'
    : laneKey === 'dispatch' ? 'acknowledge_dispatch'
      : move ? 'acknowledge_move' : 'acknowledge_photo';
  const vals = { first_name: FIRST_NAME, job_label: JOB_LABELS[j], original_lane: original };
  return {
    lane: move ? MOVE_LANE : LANE_NAMES[laneKey],
    laneKey,
    move,
    niche_page: PAGES[page],
    page_name: PAGE_NAMES[page],
    override,
    original_lane: override ? original : null,
    original_key: override ? JOB_LANE[j] : null,
    required,
    optional,
    not_asked,
    counts: { required: required.length, optional: optional.length, not_asked: not_asked.length },
    message_id,
    message: fill(TEMPLATES[message_id], vals),
    note: override ? fill(TEMPLATES.override_note, vals) : null,
    target: TARGETS[laneKey],
    prompt: null,
    job_label: JOB_LABELS[j],
  };
}

// Plain-words names for field ids, for the reading sentence.
export const labelOf = (id, move) => {
  const f = FIELDS.find((x) => x.id === id);
  return f ? (move && f.move) || f.label : '';
};
