// Enquiry-to-CRM pipeline worked example: pure logic, no page access.
// Every rule here comes from content/automation.workflow.json (R2 to R14).

export const BUSINESS = 'Example Home Services';
export const STAGES = ['Capture', 'Clean', 'Match', 'Exception check', 'Approval', 'Handover'];

export const MATCH_RULES = ['Email, then phone', 'Email only'];
export const POLICIES = ['Merges and exceptions only', 'Every enquiry'];
export const DECISIONS = ['Approve', 'Send back'];
export const CONSENTS = ['Yes', 'No'];

export const LABELS = {
  match_rule: 'How the automation looks for an existing customer (example setting, the business chooses)',
  approval_policy: 'Which enquiries wait for a person (example setting)',
  decision: 'What the person at the approval step does',
  e1_consent: "ENQ-1 ticked 'OK to text me about this enquiry'",
};

export const DEFAULTS = {
  match_rule: 'Email, then phone',
  approval_policy: 'Merges and exceptions only',
  decision: 'Approve',
  e1_consent: 'Yes',
};

// Starting CRM. The phone numbers are from the list the ACMA publishes for use in fiction.
export const CRM_START = {
  contacts: [
    { id: 'C1', name: 'Sam Example', email: 'sam@example.com', phone: '0491570156', deal: 'D1' },
    { id: 'C2', name: 'Jo Example', email: 'jo@example.com', phone: '0491570157', deal: null },
  ],
  counts: { contacts: 2, open_deals: 1, tasks: 0, notes: 0, texts_queued: 0 },
};

// ENQ-1's consent is null here: it comes from the e1_consent setting.
export const ENQUIRIES = [
  { id: 'ENQ-1', name: 'Priya Example', email: 'priya@example.com', phone: '0491 570 006', request: 'Replace two bathroom taps', consent: null },
  { id: 'ENQ-2', name: 'S. Example', email: 'sam.work@example.com', phone: '+61 491 570 156', request: 'Second quote: fix a leaking outdoor tap', consent: 'Yes' },
  { id: 'ENQ-3', name: 'Alex Example', email: '', phone: '0491 570 15', request: '', consent: 'No' },
];

export const COUNT_LABELS = [
  ['contacts', 'Contacts'],
  ['open_deals', 'Open deals'],
  ['tasks', 'Tasks'],
  ['notes', 'Notes'],
  ['texts_queued', 'Texts queued'],
];

const s = (v) => (v == null ? '' : String(v));

// R3
export function cleanEmail(raw) {
  const value = s(raw).trim().toLowerCase();
  if (!value) return { value, status: 'missing', valid: false };
  const valid = /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(value);
  return { value, status: valid ? 'valid' : 'invalid', valid };
}

// R4
export function cleanPhone(raw) {
  let value = s(raw).replace(/[\s()-]/g, '');
  if (value.startsWith('+61')) value = '0' + value.slice(3);
  if (!value) return { value, status: 'missing', valid: false, mobile: false };
  const valid = /^0\d{9}$/.test(value);
  return {
    value,
    status: valid ? 'valid' : 'invalid (' + value.length + ' digits)',
    valid,
    mobile: valid && value.startsWith('04'),
  };
}

// R6: null when nothing matches, 'skipped' when there is no valid key.
export function findMatch(email, phone, rule, contacts) {
  if (!email.valid && !phone.valid) return 'skipped';
  if (email.valid) {
    const c = contacts.find((x) => x.email === email.value);
    if (c) return { contact: c, key: 'email' };
  }
  if (rule === 'Email, then phone' && phone.valid) {
    const c = contacts.find((x) => x.phone === phone.value);
    if (c) return { contact: c, key: 'phone' };
  }
  return null;
}

// R7. The sample run lists the contact reason first, so that order is used.
export function exceptionReasons(name, request, email, phone) {
  const out = [];
  if (!email.valid && !phone.valid) out.push('no valid email or phone');
  if (!s(name).trim()) out.push('name empty');
  if (!s(request).trim()) out.push('request empty');
  return out;
}

export const firstName = (name) => s(name).trim().split(/\s+/)[0] || '';

export const ackText = (first, request) =>
  'Hi ' + first + ', Example Home Services here. We have your enquiry: ' + request + '. A person will reply with next steps. Reply STOP to opt out.';
export const mergeTaskText = (name, request, deal) =>
  'Reply to ' + name + ': new enquiry on an existing customer. ' + request + '.' + (deal ? ' Open deal ' + deal + ' already exists.' : '');
export const EXCEPTION_TASK = 'Incomplete enquiry, no way to reply. Raw form attached. Decide whether to close it.';
export const NO_DUPLICATE = 'No duplicate created.';

const PROPOSAL = {
  new: () => 'create contact and deal',
  merge: (c) => 'add this enquiry to ' + c.name + ' as a note and task, no new contact',
  exception: () => 'create a task with the raw form, no contact, no deal',
};

function check(settings) {
  for (const [k, list] of [['match_rule', MATCH_RULES], ['approval_policy', POLICIES], ['decision', DECISIONS], ['e1_consent', CONSENTS]]) {
    if (!list.includes(settings[k])) throw new RangeError('Unknown value for ' + k);
  }
}

// One full run. Returns plain data: a lane per enquiry, the CRM counts, queued messages and the result check.
export function run(settings = DEFAULTS, enquiries = ENQUIRIES, crm = CRM_START) {
  const set = { ...DEFAULTS, ...settings };
  check(set);
  const counts = { ...crm.counts };
  let nextC = crm.contacts.length + 1;
  let nextD = crm.counts.open_deals + 1;
  const messages = [];
  let duplicate = null;

  const lanes = enquiries.map((q, i) => {
    const consent = q.consent == null ? set.e1_consent : q.consent;
    const name = s(q.name).trim();
    const request = s(q.request).trim();
    const email = cleanEmail(q.email);
    const phone = cleanPhone(q.phone);
    const log = [];
    const add = (stage, text) => log.push({ stage, text });

    add(1, q.id + ' captured: web form, ' + (name || 'no name given') + '.');
    add(2, 'Cleaned. Email: ' + (email.valid ? email.value : email.status)
      + '. Phone: ' + (phone.valid ? phone.value : phone.status)
      + '. Request: ' + (request ? 'present' : 'missing') + '.');

    const m = findMatch(email, phone, set.match_rule, crm.contacts);
    if (m === 'skipped') add(3, 'Match check skipped: no valid email or phone to match on.');
    else if (!m) add(3, 'Match check (' + set.match_rule.toLowerCase() + '): no match.');
    else if (m.key === 'email') add(3, 'Match check: email matches ' + m.contact.id + ' ' + m.contact.name + '.');
    else add(3, 'Match check: phone matches ' + m.contact.id + ' ' + m.contact.name + ' (no email match).');

    const reasons = exceptionReasons(name, request, email, phone);
    const route = reasons.length ? 'exception' : m && m !== 'skipped' ? 'merge' : 'new';
    const contact = route === 'merge' ? m.contact : null;
    add(4, route === 'exception' ? 'Route: exception, ' + reasons.join(', ') + '.'
      : route === 'merge' ? 'Route: possible duplicate of ' + contact.id + '.' : 'Route: new enquiry.');

    const waits = route !== 'new' || set.approval_policy === 'Every enquiry';
    const held = waits && set.decision === 'Send back';
    if (!waits) add(5, 'Approval: not required under this setting.');
    else {
      add(5, 'Approval needed: ' + PROPOSAL[route](contact) + '.');
      add(5, held ? 'Decision: sent back. Nothing changed in the CRM.' : 'Decision: approved by the office.');
    }

    let final;
    if (held) {
      add(6, 'Held: enquiry stays in the review list. Nothing created.');
      final = 'Held for review';
    } else if (route === 'new') {
      const cid = 'C' + nextC++;
      const did = 'D' + nextD++;
      counts.contacts++;
      counts.open_deals++;
      let tail;
      if (consent !== 'Yes') tail = ', no text (no consent ticked)';
      else if (!phone.mobile) tail = ', no text (no mobile number)';
      else {
        tail = ', acknowledgement text queued';
        counts.texts_queued++;
        messages.push({ kind: 'sms', lane: i, to: name, text: ackText(firstName(name), request) });
      }
      add(6, 'Handover: contact ' + cid + ' ' + name + " created, deal " + did + " 'New enquiry' opened" + tail + '.');
      final = 'Handed over: new contact and deal';
      // R14: compares with the contacts the CRM held before the run.
      const same = crm.contacts.find((c) => c.phone === phone.value);
      if (same && !duplicate) duplicate = 'Duplicate created: ' + q.id + ' is the same person as ' + same.id + ' ' + same.name + ', and the CRM now holds two records for them.';
    } else if (route === 'merge') {
      counts.notes += contact.deal ? 2 : 1;
      counts.tasks++;
      add(6, 'Handover: note added to ' + contact.name + (contact.deal ? ' and to open deal ' + contact.deal : '') + ', task created for the office. No new contact, no text.');
      messages.push({ kind: 'task', lane: i, to: 'the office', text: mergeTaskText(contact.name, request, contact.deal) });
      final = 'Handed over: merged into ' + contact.name;
    } else {
      counts.tasks++;
      add(6, 'Handover: task created, raw form attached. No contact, no deal, no text.');
      messages.push({ kind: 'task', lane: i, to: 'the office', text: EXCEPTION_TASK });
      final = 'Handed over: task for the office';
    }

    return {
      id: q.id, name, raw: q, consent, email, phone, route, waits, held, final,
      skipped: m === 'skipped', match: m && m !== 'skipped' ? m : null, reasons, log, end: held ? 5 : 6,
    };
  });

  return { settings: set, lanes, counts, messages, duplicate: !!duplicate, check: duplicate || NO_DUPLICATE };
}

// Where a lane stands after k of the six stages have run (0 to 6), for the live board.
// stops: one status per stage: 'done', 'skip' (passed through without stopping), 'flag', or 'todo'.
export function laneAt(lane, k) {
  const pos = Math.max(0, Math.min(k, lane.end));
  const stops = STAGES.map((_, j) => {
    const n = j + 1;
    if (n > pos) return 'todo';
    if (n === 3 && lane.skipped) return 'skip';
    if (n === 4 && lane.route === 'exception') return 'flag';
    if (n === 5) return lane.held ? 'flag' : lane.waits ? 'done' : 'skip';
    return 'done';
  });
  const log = lane.log.filter((x) => x.stage <= k);
  let status;
  let tone = '';
  if (k <= 0) status = 'Not started';
  else if (k === 1) status = 'Captured';
  else if (k === 2) status = 'Cleaned';
  else if (k === 3) status = 'Match checked';
  else if (k === 4) {
    status = lane.route === 'exception' ? 'Exception' : lane.route === 'merge' ? 'Possible duplicate' : 'New enquiry';
    if (lane.route !== 'new') tone = 'wait';
  } else if (k === 5) {
    status = !lane.waits ? 'No approval needed' : lane.held ? 'Sent back' : 'Approved';
    if (lane.held) tone = 'fail';
  } else {
    status = lane.final;
    tone = lane.held ? 'fail' : 'ok';
  }
  return { pos, stops, log, latest: log.length ? log[log.length - 1].text : '', status, tone };
}

// CRM counts after k stages: they only change at the Handover stage.
export const countsAt = (result, k) => (k >= 6 ? result.counts : CRM_START.counts);

export const STOP_WORDS = { done: 'passed', skip: 'passed without stopping', flag: 'flagged', todo: 'not reached' };

// Count with the right noun: count(1, 'task') is '1 task', count(2, 'task') is '2 tasks'.
export const count = (n, one, many = one + 's') => n + ' ' + (n === 1 ? one : many);

// The one sentence announced when a run finishes.
export function finishedSummary(result) {
  const c = result.counts;
  return 'Finished. ' + result.lanes.map((x) => x.id + ': ' + x.final).join('. ') + '. CRM now has '
    + count(c.contacts, 'contact') + ', ' + count(c.open_deals, 'open deal') + ', ' + count(c.tasks, 'task') + ', '
    + count(c.notes, 'note') + ' and ' + count(c.texts_queued, 'text') + ' queued. ' + result.check;
}
