// Automotive worked example, simple pattern: pick the job and where the customer is;
// see which form the site opens, the one text Jordan gets, and what the office has to do.
// Pure functions only. Follows rules R2, R4, R9 and R10 of content/automotive.workflow.json.
// The forms and response targets are example values a business sets, not industry rules.

export const BUSINESS = 'Example Motor Services';
export const NAME = 'Jordan';

// The jobs, word for word from the spec, with the routing of R2 and R3.
export const JOBS = {
  'Service, repair or warning light': { lane: 'booked', page: '/industries/automotive/auto-repair/', label: 'service or repair' },
  'Wash, polish or detailing': { lane: 'booked', page: '/industries/automotive/car-washing/', label: 'wash or detail' },
  'Dent, scratch or paint damage': { lane: 'photo', page: '/industries/automotive/scratch-and-dent/', label: 'dent or paint repair' },
  'Home or office move': { lane: 'move', page: '/industries/automotive/removalists/', label: 'move' },
  'Broken down, flat battery or crashed': { lane: 'dispatch', page: '/industries/automotive/towing/', label: 'breakdown' },
};
export const LANE_NAMES = { booked: 'Booked service', photo: 'Photo quote', move: 'Photo quote (move variant)', dispatch: 'Urgent dispatch' };
export const MESSAGE_IDS = { booked: 'acknowledge_booked', photo: 'acknowledge_photo', move: 'acknowledge_move', dispatch: 'acknowledge_dispatch' };
export const TOWING = '/industries/automotive/towing/';

// The two questions. Values are what the logic uses; labels are what the buttons say.
export const JOB_CHOICES = [
  { value: 'Service, repair or warning light', label: 'Service' },
  { value: 'Dent, scratch or paint damage', label: 'Dent or scratch' },
  { value: 'Broken down, flat battery or crashed', label: 'Breakdown' },
  { value: 'Home or office move', label: 'Removal' },
];
export const SAFE = 'Safe at home or at the workshop';
export const STUCK = 'Stuck on the road or in a car park';
export const WHERE_CHOICES = [
  { value: SAFE, label: 'Safe at home' },
  { value: STUCK, label: 'Stuck on the road' },
];
export const DEFAULTS = { job: 'Dent, scratch or paint damage', where: SAFE };

// Messages from the spec, word for word, without the trailing "(Example)" tag:
// the demo's note line already says every detail is made up.
export const MESSAGES = {
  acknowledge_booked: 'Hi {first_name}, thanks for booking a {job_label} with Example Motor Services. We have you down for Thursday, 8:30 am drop-off. Reply 1 to confirm or 2 to see other times.',
  acknowledge_photo: 'Hi {first_name}, thanks for your {job_label} enquiry. To give you a written quote we need 4 photos: the whole car from the front left, the whole car from the rear right, the damaged panel straight on, and a close-up of the worst spot. Reply here with them.',
  acknowledge_move: 'Hi {first_name}, thanks for your move enquiry. To quote it we need photos of the bulky or fragile items and of the access at both ends, plus the pick-up and delivery addresses. Reply here with them.',
  acknowledge_dispatch: 'Hi {first_name}, we have your location. A dispatcher will phone you within 10 minutes (example target, the business sets its own). If you cannot take calls, reply with a better number.',
};
// R4 in plain words: the form a stuck customer skips.
export const SKIPPED = { booked: 'booking form', photo: 'photo quote form' };

export const fill = (text, values) => text.replace(/\{(\w+)\}/g, (m, k) => (k in values ? values[k] : m));

/**
 * R2 to R4 and R7: the lane, page and first message for any job and location.
 * An unknown job gets no lane. Stuck on the road moves a vehicle job to dispatch;
 * a move ignores the location and a breakdown is dispatch already.
 */
export function route(job, where) {
  const j = JOBS[job];
  if (!j) return { lane: null, page: null, override: false, message: null };
  const override = where == STUCK && (j.lane == 'booked' || j.lane == 'photo');
  const lane = override ? 'dispatch' : j.lane;
  return { lane, page: override ? TOWING : j.page, override, message: MESSAGE_IDS[lane], from: j.lane };
}

// What each lane's form asks for, in plain words (R5, R6), and what it leaves the business.
const LANES = {
  booked: {
    form: 'booking form. It asks for name and mobile, the car, the rego, the job and a drop-off day.',
    outcome: 'A booking with everything the workshop needs',
    detail: 'It goes straight into your diary with the job and the car. Jordan can reply 2 for another time.',
    office: 'Nothing.',
  },
  photo: {
    form: 'photo quote form. It asks for name and mobile, the car, the damage and photos.',
    outcome: 'A dent job you can price without seeing the car',
    detail: 'Your estimator gets the car details with the photos in order, ready to price.',
    office: 'Send a written quote by the next business day (an example target).',
  },
  move: {
    form: 'moving quote form. It asks for name and mobile, the size of the move, the date, photos and both addresses.',
    outcome: 'A move you can quote without a visit',
    detail: 'Your estimator gets both addresses, the access and the big items in one place.',
    office: 'Send a written quote by the next business day (an example target).',
  },
  dispatch: {
    form: 'urgent dispatch form. It asks for name and mobile, the car, what happened, where it is, where it should go and if Jordan is safe.',
    outcome: 'An urgent job that skips the queue',
    detail: 'Your dispatcher sees first where the car is, where it should go and whether Jordan is safe to wait.',
    office: 'Phone Jordan back within the 10 minutes the text promises.',
  },
};

/**
 * The whole result for one choice of inputs (the DEFAULTS shape), as plain sentences.
 * Each key except `say` fills the element with the same data-dm-out name in the demo.
 */
export function result(input) {
  const job = JOB_CHOICES.some((c) => c.value == input.job) ? input.job : DEFAULTS.job;
  const where = WHERE_CHOICES.some((c) => c.value == input.where) ? input.where : DEFAULTS.where;
  const rt = route(job, where);
  const lane = LANES[rt.lane];
  let how = 'Your site opens the ' + lane.form;
  if (rt.override) how = NAME + ' is stuck, so your site skips the ' + SKIPPED[rt.from] + ' and opens the ' + lane.form;
  else if (rt.lane == 'move' && where == STUCK) how = 'A removal is not a car job, so where Jordan is changes nothing. ' + how;
  const r = {
    how,
    text: fill(MESSAGES[rt.message], { first_name: NAME, job_label: JOBS[job].label }),
    outcome: lane.outcome,
    detail: lane.detail,
    office: lane.office,
  };
  if (rt.override) r.outcome = 'A stuck car that skips the queue';
  r.say = r.outcome + '. Office: ' + r.office;
  return r;
}
