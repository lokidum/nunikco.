// Towing worked example, simple pattern: pick where the driver is and whether they are safe;
// see what they are shown, what you get and what the office has to do.
// Pure functions only. Follows rules R1 to R16 of content/towing.workflow.json.
// The vehicle and destination are fixed to the sample run (a ute going to a workshop).
// Suburbs, rings and arrival ranges are example values the business sets.

export const BUSINESS = 'Example Towing';
export const JOB = 'EX-1042'; // R8
export const VEHICLE = 'Ute or 4WD';
export const DESTINATION_SHORT = 'a workshop (address to confirm)'; // A workshop I name

// R4: coverage lookup. null means not listed (R6), never in area.
export const COVERAGE = {
  Mockvale: { inArea: true, ring: 'outer' },
  Testville: { inArea: false, ring: null },
};
export const UNLISTED = 'My suburb is not listed';
// R9: example arrival ranges.
export const RANGES = { inner: '20 to 40 minutes', outer: '40 to 70 minutes' };

// The two questions. Values are what the logic uses; labels are what the buttons say.
export const SUBURBS = [
  { value: 'Mockvale', label: 'Mockvale' },
  { value: 'Testville', label: 'Testville' },
  { value: UNLISTED, label: 'Other' },
];
export const SAFETY = [
  { value: 'Safe and off the road', label: 'Safe' },
  { value: 'Safe, but on or beside a live road', label: 'Near traffic' },
  { value: 'Not safe, or someone is hurt', label: 'Not safe' },
];
export const DEFAULTS = { suburb: 'Mockvale', safety: 'Safe, but on or beside a live road' };

// Messages, word for word from the spec.
export const MESSAGES = {
  danger_screen: 'If you are in danger or someone is hurt, call 000 now.',
  handover_area: 'Thanks for telling us where you are. {suburb} is outside the area Example Towing covers, so we cannot send a truck there. Try your insurer, your roadside assistance provider or a towing operator that serves {suburb}. If you are in danger, call 000.',
  handover_unlisted: 'We could not match your suburb to the area Example Towing covers. The office will phone to confirm where you are. If you are in danger, call 000.',
  customer_received: 'Example Towing: we have your request, ref EX-1042. {vehicle} at {suburb}, going to: {destination_short}. Estimated arrival {arrival_range}, confirmed when a driver is assigned. The driver will show you a towing form to read before anything is loaded.',
};

export const fill = (text, values) => text.replace(/\{(\w+)\}/g, (m, k) => (k in values ? values[k] : m));

/** R2: danger first, then area (outside or not listed), otherwise dispatch. */
export function ending(suburb, safety) {
  if (safety == SAFETY[2].value) return 'danger';
  if (suburb == UNLISTED) return 'handover_unlisted';
  if (!COVERAGE[suburb].inArea) return 'handover_area';
  return 'dispatch_summary';
}

/**
 * The whole result for one choice of inputs (the DEFAULTS shape), as plain sentences.
 * Each key except `say` and `ending` fills the element with the same data-dm-out name.
 */
export function result(input) {
  const suburb = SUBURBS.some((x) => x.value == input.suburb) ? input.suburb : DEFAULTS.suburb;
  const safety = SAFETY.some((x) => x.value == input.safety) ? input.safety : DEFAULTS.safety;
  const end = ending(suburb, safety);
  const r = { ending: end };
  if (end == 'danger') {
    // R3, R15: the danger screen and nothing else.
    r.lead = 'They are not safe, so whatever the suburb, the screen shows only this:';
    r.msg = MESSAGES.danger_screen;
    r.outcome = 'No questions, just call 000';
    r.detail = 'No job is created, and a caller in danger never reads an out-of-area message.';
    r.office = 'Nothing.';
  } else if (end == 'handover_unlisted') {
    // R6: unconfirmed, never in area.
    r.lead = 'Their suburb is not on your list, so it is never treated as in area. They see:';
    r.msg = MESSAGES.handover_unlisted;
    r.outcome = 'A call back to confirm the location';
    r.detail = 'No job is created and no more questions are asked until the office knows where they are.';
    r.office = 'Phone the caller to confirm the location.';
  } else if (end == 'handover_area') {
    // R5: a plain handover naming the suburb.
    r.lead = suburb + ' is outside your area, so they see this and get it by text:';
    r.msg = fill(MESSAGES.handover_area, { suburb });
    r.outcome = 'No job, and no truck sent';
    r.detail = 'They are not asked about the vehicle or where it goes, and they know who to try next.';
    r.office = 'Nothing.';
  } else {
    // R8 to R10: dispatch summary with the sample vehicle and destination.
    const range = RANGES[COVERAGE[suburb].ring];
    r.lead = suburb + ' is in your area, so after the vehicle and destination questions they get this text:';
    r.msg = fill(MESSAGES.customer_received, { vehicle: VEHICLE, suburb, destination_short: DESTINATION_SHORT, arrival_range: range });
    const high = safety == SAFETY[1].value; // R10
    r.outcome = 'Job ' + JOB + ', ' + (high ? 'high' : 'normal') + ' priority';
    r.detail = (high ? 'Priority is raised because the ute is beside a live road. ' : 'The ute is off the road, so priority stays normal. ')
      + 'Arrival is ' + range + ', an example range you set.';
    r.office = 'Assign a driver. The summary is already on your screen.';
  }
  r.say = r.outcome + '. Office: ' + r.office;
  return r;
}
