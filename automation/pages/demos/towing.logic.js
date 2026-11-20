// Towing worked example: location-first dispatch.
// Pure functions only. Implements rules R1 to R16 of content/towing.workflow.json.
// Suburbs, arrival ranges and the priority rule are example values the business sets.

export const BUSINESS = 'Example Towing';
export const REF = 'EX-1042';

// The four questions, in the fixed order of R1. Labels and options word for word from the spec.
export const QUESTIONS = [
  { id: 'suburb', label: 'Where are you?' },
  { id: 'safety', label: 'Are you safe?' },
  { id: 'vehicle', label: 'What needs towing?' },
  { id: 'destination', label: 'Where should it go?' },
];
export const UNLISTED = 'My suburb is not listed';
export const DANGER = 'Not safe, or someone is hurt';
export const LIVE_ROAD = 'Safe, but on or beside a live road';
export const OPTIONS = {
  suburb: ['Exampleton', 'Sampleford', 'Mockvale', 'Demoburg', 'Testville', 'Faraway Heights', 'My suburb is not listed'],
  safety: ['Safe and off the road', 'Safe, but on or beside a live road', 'Not safe, or someone is hurt'],
  vehicle: ['Car or small SUV', 'Ute or 4WD', 'Van or light commercial', 'Motorbike', 'Caravan or trailer', 'Truck or bus'],
  destination: ['My home', 'A workshop I name', 'Example Towing yard', 'Not sure yet'],
};
export const DEFAULTS = { suburb: 'Mockvale', safety: 'Safe, but on or beside a live road', vehicle: 'Ute or 4WD', destination: 'A workshop I name' };

// R4: coverage by lookup. A ring of null means listed but outside the area.
export const RING = { Exampleton: 'inner', Sampleford: 'inner', Mockvale: 'outer', Demoburg: 'outer', Testville: null, 'Faraway Heights': null };
// R9: example arrival ranges by ring.
export const ETA = { inner: '20 to 40 minutes', outer: '40 to 70 minutes' };
export const ETA_NOTE = ' (estimate, confirmed when a driver is assigned)';
// R10: example priority rule.
export const PRIORITY = { 'Safe and off the road': 'Normal', 'Safe, but on or beside a live road': 'High, vehicle on or beside a live road' };
// R11: vehicle_table. null means not towed.
export const EQUIPMENT = {
  'Car or small SUV': 'Tilt tray',
  'Ute or 4WD': 'Tilt tray',
  'Van or light commercial': 'Tilt tray, office confirms weight',
  'Motorbike': 'Tilt tray with bike straps',
  'Caravan or trailer': 'Hook-up tow truck, office confirms hitch type',
  'Truck or bus': null,
};
// R12: destination_lines, and the short form used in the customer text.
export const DEST_LINE = {
  'My home': 'Home address, to be confirmed with the caller and written on the towing form before loading',
  'A workshop I name': 'Workshop name and full address, to be confirmed with the caller and written on the towing form before loading',
  'Example Towing yard': 'Example Towing yard. Storage charges to be stated on the towing form before loading',
  'Not sure yet': 'Not chosen yet. The office phones the caller to confirm before the driver loads',
};
export const DEST_SHORT = {
  'My home': 'home',
  'A workshop I name': 'a workshop (address to confirm)',
  'Example Towing yard': 'the Example Towing yard',
  'Not sure yet': 'to be confirmed',
};
export const TASK_LOCATION = 'Phone the caller to confirm the location';
export const TASK_DESTINATION = 'Phone the caller to confirm the destination before loading';
// R8 and R13: the summary always ends with this note.
export const DRIVER_NOTE = 'Show the towing form with the destination and the fees before the vehicle is loaded.';
export const OTHER_STATES = 'This rests on the Queensland rule that the form includes the destination address and fees and is signed before the tow. Other states differ, check your regulator.';

// Message templates, word for word from the spec's "messages".
export const MESSAGES = {
  danger_screen: 'If you are in danger or someone is hurt, call 000 now.',
  handover_area: 'Thanks for telling us where you are. {suburb} is outside the area Example Towing covers, so we cannot send a truck there. Try your insurer, your roadside assistance provider or a towing operator that serves {suburb}. If you are in danger, call 000.',
  handover_unlisted: 'We could not match your suburb to the area Example Towing covers. The office will phone to confirm where you are. If you are in danger, call 000.',
  handover_vehicle: 'Example Towing does not tow trucks or buses, so we cannot send a truck for this vehicle. Your insurer, your roadside assistance provider or a heavy vehicle towing operator can help. If you are in danger, call 000.',
  customer_received: 'Example Towing: we have your request, ref EX-1042. {vehicle} at {suburb}, going to: {destination_short}. Estimated arrival {arrival_range}, confirmed when a driver is assigned. The driver will show you a towing form to read before anything is loaded.',
  office_summary: 'EX-1042 | {suburb_line} | Priority: {priority} | {equipment} | {destination_line} | Arrival range {arrival_range} | Tasks: {office_tasks_or_none}',
  driver_note: 'Show the towing form with the destination and the fees before the vehicle is loaded. Do not load until the destination is agreed.',
};
export const CHANNEL = {
  danger_screen: 'On screen',
  handover_area: 'On screen and SMS',
  handover_unlisted: 'On screen',
  handover_vehicle: 'On screen',
  customer_received: 'SMS',
  office_summary: 'Office screen',
  driver_note: 'Driver screen',
};
// Plain labels for each ending, never the internal names.
export const ENDING_LABEL = {
  danger: 'Danger: call 000',
  handover_area: 'Outside the area',
  handover_unlisted: 'Location not confirmed',
  handover_vehicle: 'Vehicle not towed',
  dispatch_summary: 'Dispatch summary',
};

export const fill = (text, values) => text.replace(/\{(\w+)\}/g, (m, k) => (k in values ? values[k] : m));

/** "Ute or 4WD" becomes "ute or 4WD": lower case, but a word in capitals (4WD, SUV) stays as written. */
export const lowerVehicle = (v) => v.replace(/\S+/g, (w) => (w === w.toUpperCase() && /[A-Z]/.test(w) ? w : w.toLowerCase()));

/** {vehicle} starts a sentence in the customer text, so its first letter is a capital: "Ute or 4WD at Mockvale". */
export const sentenceVehicle = (v) => {
  const s = lowerVehicle(v);
  return s.charAt(0).toUpperCase() + s.slice(1);
};

/** R4: 'in' with its ring, 'out', 'unlisted', or 'unknown' for a value that is not an option. */
export function coverage(suburb) {
  if (suburb === UNLISTED) return { status: 'unlisted', ring: null };
  if (!Object.prototype.hasOwnProperty.call(RING, suburb)) return { status: 'unknown', ring: null };
  const ring = RING[suburb];
  return ring ? { status: 'in', ring } : { status: 'out', ring: null };
}

/** The suburb line the office sees. The spec defines the in-area form; the other two are plain descriptions. */
export function suburbLine(suburb) {
  const c = coverage(suburb);
  if (c.status === 'in') return suburb + ', in area, ' + c.ring + ' ring';
  if (c.status === 'out') return suburb + ', outside the area';
  if (c.status === 'unlisted') return 'Not listed, location to confirm';
  return '';
}

/**
 * Work the flow through for the answers given so far. Later answers may be missing.
 * Returns:
 *   error        '' or a message when an answer is not one of the options
 *   asked        question ids asked, in order (R1)
 *   next         the id of the next question to ask, or null once the flow has ended
 *   ending       null, 'danger', 'handover_area', 'handover_unlisted', 'handover_vehicle' or 'dispatch_summary' (R2)
 *   job          true only for the dispatch summary
 *   board        what the office sees so far: { suburb_line, priority, equipment, destination_line, arrival_range };
 *                priority and arrival_range are dropped when the flow ends without a job
 *   tasks        office tasks
 *   messages     [{ id, channel, text }]
 */
export function run(a) {
  a = a || {};
  const r = { error: '', asked: [], next: null, ending: null, job: false, board: {}, tasks: [], messages: [] };
  const end = (ending, ids, values) => {
    r.ending = ending;
    // Priority and the arrival range belong to a job. An ending without a job has neither.
    if (ending !== 'dispatch_summary') {
      delete r.board.priority;
      delete r.board.arrival_range;
    }
    r.messages = ids.map((id) => ({ id, channel: CHANNEL[id], text: fill(MESSAGES[id], values || {}) }));
    return r;
  };
  for (const q of QUESTIONS) {
    const v = a[q.id];
    r.asked.push(q.id);
    if (v === undefined || v === null || v === '') {
      r.next = q.id;
      return r;
    }
    if (!OPTIONS[q.id].includes(v)) {
      r.error = 'Pick one of the listed answers for "' + q.label + '"';
      r.next = q.id;
      return r;
    }
    if (q.id === 'suburb') r.board.suburb_line = suburbLine(v);
    if (q.id === 'safety') {
      // R2, R3: danger first, whatever the suburb.
      if (v === DANGER) return end('danger', ['danger_screen']);
      const c = coverage(a.suburb);
      // R5, R6: then the area.
      if (c.status === 'out') return end('handover_area', ['handover_area'], { suburb: a.suburb });
      if (c.status === 'unlisted') {
        r.tasks.push(TASK_LOCATION);
        return end('handover_unlisted', ['handover_unlisted']);
      }
      r.board.priority = PRIORITY[v];
      r.board.arrival_range = ETA[c.ring];
    }
    if (q.id === 'vehicle') {
      // R7: a vehicle the business does not tow.
      if (!EQUIPMENT[v]) return end('handover_vehicle', ['handover_vehicle']);
      r.board.equipment = EQUIPMENT[v];
    }
    if (q.id === 'destination') {
      r.board.destination_line = DEST_LINE[v];
      if (v === 'Not sure yet') r.tasks.push(TASK_DESTINATION);
    }
  }
  // R8: every answer given and nothing ended the flow.
  r.job = true;
  const b = r.board;
  return end('dispatch_summary', ['customer_received', 'office_summary', 'driver_note'], {
    suburb: a.suburb,
    vehicle: sentenceVehicle(a.vehicle),
    destination_short: DEST_SHORT[a.destination],
    arrival_range: b.arrival_range,
    suburb_line: b.suburb_line,
    priority: b.priority,
    equipment: b.equipment,
    destination_line: b.destination_line,
    office_tasks_or_none: r.tasks.length ? r.tasks.join('; ') : 'none',
  });
}
