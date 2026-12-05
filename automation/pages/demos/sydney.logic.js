// Sydney worked example, simple pattern: pick where the job is and whether the customer
// sends it once or twice; see which team hears about it, the one reply, and what the office does.
// Pure functions only. Follows rules S2 to S8 of content/sydney.workflow.json.
// The areas, suburbs, teams and the 48 hour window are example values the business sets.

export const BUSINESS = 'Example Property Services';
export const WINDOW_HOURS = 48; // example value (S1)

// Three example service areas, checked from the top row down (S4).
export const AREAS = [
  { area: 'West', team: 'West team', suburbs: ['Parramatta', 'Blacktown', 'Penrith', 'Castle Hill'] },
  { area: 'North', team: 'North team', suburbs: ['Chatswood', 'Manly', 'Mosman', 'Hornsby'] },
  { area: 'South', team: 'South team', suburbs: ['Cronulla', 'Sutherland', 'Miranda', 'Kogarah'] },
];

// The two questions. Each suburb comes with the made-up customer and job from the spec.
export const PLACES = [
  { value: 'Parramatta', name: 'Priya', job: 'Gutter clean' },
  { value: 'Mosman', name: 'Dana', job: 'Fence repair' },
  { value: 'Cronulla', name: 'Sam', job: 'Gutter clean' },
  { value: 'Newcastle', name: 'Mei', job: 'Fence repair' },
];
export const SENDS = ['Sends it once', 'Sends it twice'];
export const DEFAULTS = { place: 'Parramatta', sends: 'Sends it once' };

// The repeat comes the next morning, as in the spec sample run (enquiry 4, 23 h 50 min after enquiry 1).
export const REPEAT_GAP_MINUTES = 1430;

// Messages, word for word from the spec.
export const ROUTED = 'Hi {first_name}, thanks for your enquiry about {job} in {suburb}. Our {team} will be in touch. This is an example message from Example Property Services.';
export const OUT_OF_AREA = 'Hi {first_name}, thanks for getting in touch. We do not cover {suburb} at the moment, so we cannot take this job. If you have another address in one of our areas, please send it through. This is an example message from Example Property Services.';

export const fill = (text, values) => text.replace(/\{(\w+)\}/g, (m, k) => (k in values ? values[k] : m));

/** S2: trim, collapse spaces, compare without case. */
export const tidy = (s) => String(s ?? '').trim().replace(/\s+/g, ' ');

/** S4: the first row that lists the tidied suburb exactly, or null. */
export function route(suburb, areas = AREAS) {
  const t = tidy(suburb).toLowerCase();
  if (!t) return null;
  return areas.find((a) => a.suburbs.some((s) => tidy(s).toLowerCase() == t)) || null;
}

/** S3: a repeat of the same contact and job counts as a duplicate within the window, boundary included. */
export const isDuplicate = (gapMinutes, hours = WINDOW_HOURS) => gapMinutes >= 0 && gapMinutes <= hours * 60;

/**
 * The whole result for one choice of inputs (the DEFAULTS shape), as plain sentences.
 * Each key except `say` fills the element with the same data-dm-out name in the demo.
 */
export function result(input) {
  const p = PLACES.find((x) => x.value == input.place) || PLACES[0];
  const twice = input.sends == SENDS[1];
  const row = route(p.value);
  const job = p.job.toLowerCase();
  const r = {};
  const repeat = p.name + ' sends it again the next morning, inside ' + WINDOW_HOURS +
    ' hours (an example, you set your own), so it is caught as a repeat';
  if (row) {
    r.happens = 'The site checks ' + p.value + ' against your three service areas (example areas, you set your own). It is on the ' +
      row.area + ' list, so the ' + row.team + ' gets the job details and ' + p.name + ' gets this reply:';
    r.msg = fill(ROUTED, { first_name: p.name, job, suburb: p.value, team: row.team });
    if (twice) {
      r.outcome = 'Sent to the ' + row.team + ', just once';
      r.detail = repeat + ' and nobody is told twice.';
      r.office = 'Nothing. The repeat is listed in case you want to look.';
    } else {
      r.outcome = 'Sent to the ' + row.team;
      r.detail = 'One enquiry, one team, one reply. Nobody in the office had to read it and pass it on.';
      r.office = 'Nothing.';
    }
  } else {
    // S7: no row lists the suburb.
    r.happens = 'The site checks ' + p.value + ' against your three service areas (example areas, you set your own). It is not on any list, so no team is told and ' +
      p.name + ' gets this reply:';
    r.msg = fill(OUT_OF_AREA, { first_name: p.name, suburb: p.value });
    if (twice) {
      r.outcome = 'Turned away politely, just once';
      r.detail = repeat + ' and gets no second reply.';
    } else {
      r.outcome = 'Turned away politely';
      r.detail = 'Nobody spends time quoting a job you cannot take, and ' + p.name + ' knows where she stands straight away.';
    }
    r.office = 'Glance at the list of places you do not cover, in case it is one you would take on.';
  }
  r.say = r.outcome + '. Office: ' + r.office;
  return r;
}
