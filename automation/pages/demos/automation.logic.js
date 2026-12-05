// Automation worked example, simple pattern: pick an enquiry, how the automation looks for
// an existing customer and what the office does when asked; see where the enquiry ends up.
// Pure functions only. Follows rules R3 to R12 of content/automation.workflow.json, with the
// approval setting fixed at its default ("Merges and exceptions only") and ENQ-1's text
// consent fixed at its default ("Yes"). The settings are example values the business sets.

// The three questions. Values are what the logic uses; the buttons show the same words.
export const ENQUIRY_KINDS = ['New', 'Returning', 'Incomplete'];
export const MATCH_RULES = ['Email, then phone', 'Email only'];
export const DECISIONS = ['Approves', 'Sends it back'];
export const DEFAULTS = { enquiry: 'New', rule: 'Email, then phone', office: 'Approves' };

// The spec's starting CRM and its three enquiries (all made up).
export const CRM = [
  { id: 'C1', name: 'Sam Example', email: 'sam@example.com', phone: '0491570156', deal: 'D1 Gutter clean quote' },
  { id: 'C2', name: 'Jo Example', email: 'jo@example.com', phone: '0491570157', deal: null },
];
export const ENQUIRIES = {
  'New': { id: 'ENQ-1', name: 'Priya Example', email: 'priya@example.com', phone: '0491 570 006', request: 'Replace two bathroom taps', consent: 'Yes' },
  'Returning': { id: 'ENQ-2', name: 'S. Example', email: 'sam.work@example.com', phone: '+61 491 570 156', request: 'Second quote: fix a leaking outdoor tap', consent: 'Yes' },
  'Incomplete': { id: 'ENQ-3', name: 'Alex Example', email: '', phone: '0491 570 15', request: '', consent: 'No' },
};

/** R3: trimmed, lower case; status valid, invalid or missing. */
export function cleanEmail(raw) {
  const out = String(raw || '').trim().toLowerCase();
  const status = !out ? 'missing' : /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(out) ? 'valid' : 'invalid';
  return { out, status };
}

/** R4: spaces, hyphens and brackets removed, +61 becomes 0; valid at ten digits starting 0. */
export function cleanPhone(raw) {
  let out = String(raw || '').replace(/[\s\-()]/g, '');
  if (out.startsWith('+61')) out = '0' + out.slice(3);
  const ok = /^0\d{9}$/.test(out);
  const status = !out ? 'missing' : ok ? 'valid' : 'invalid (' + out.length + ' digits)';
  return { out, status, mobile: ok && out.startsWith('04') };
}

/** R6 to R8: the route for one enquiry under one matching rule. */
export function route(enq, rule, crm = CRM) {
  const email = cleanEmail(enq.email);
  const phone = cleanPhone(enq.phone);
  const reasons = [];
  if (!String(enq.name || '').trim()) reasons.push('name empty');
  if (!String(enq.request || '').trim()) reasons.push('request empty');
  if (email.status != 'valid' && phone.status != 'valid') reasons.push('no valid email or phone');
  let match = null;
  let by = null;
  if (email.status == 'valid' || phone.status == 'valid') {
    if (email.status == 'valid') match = crm.find((c) => c.email == email.out) || null;
    if (match) by = 'email';
    else if (rule == MATCH_RULES[0] && phone.status == 'valid') {
      match = crm.find((c) => c.phone == phone.out) || null;
      if (match) by = 'phone';
    }
  }
  const kind = reasons.length ? 'exception' : match ? 'merge' : 'new';
  return { kind, match: kind == 'merge' ? match : null, by, reasons, email, phone };
}

/** R9 with the default setting: only merges and exceptions wait for the office. */
export const waits = (kind) => kind != 'new';

const EXAMPLE_RULE = ' (an example rule, you set your own).';

/**
 * The whole result for one choice of inputs (the DEFAULTS shape), as plain sentences.
 * Each key except `say` fills the element with the same data-dm-out name in the demo.
 */
export function result(input) {
  const which = ENQUIRY_KINDS.includes(input.enquiry) ? input.enquiry : DEFAULTS.enquiry;
  const rule = MATCH_RULES.includes(input.rule) ? input.rule : DEFAULTS.rule;
  const approve = (DECISIONS.includes(input.office) ? input.office : DEFAULTS.office) == DECISIONS[0];
  const enq = ENQUIRIES[which];
  const r = route(enq, rule);
  const out = {};

  if (r.kind == 'exception') {
    out.happens = 'Alex Example sends a form with no email, a phone number one digit short and no request. There is nothing valid to match on.';
    out.wait = 'An incomplete enquiry waits for your office' + EXAMPLE_RULE;
    if (approve) {
      // R12
      out.outcome = 'A task for your office';
      out.detail = 'The form is attached as it arrived. No contact, no deal and no text, because there is no way to reply.';
      out.office = 'Decide whether to close it.';
    } else {
      out.outcome = 'Held for review';
      out.detail = 'Nothing is created. The enquiry stays on the review list, so it is not lost.';
      out.office = 'Check the review list and decide whether to close it.';
    }
  } else if (r.kind == 'merge') {
    const first = r.match.name.split(' ')[0];
    out.happens = enq.name + ' asks for a second quote to fix a leaking outdoor tap, from a new email. The email matches no one, but the phone matches ' + r.match.name + ', who already has an open gutter clean quote.';
    out.wait = 'A possible duplicate waits for your office to check' + EXAMPLE_RULE;
    if (approve) {
      // R11
      out.outcome = 'Added to ' + first + "'s record, no duplicate";
      out.detail = 'A note goes on ' + first + "'s contact and open quote, with a task for the office. No new record and no automatic text.";
      out.office = 'Reply to ' + first + ' about the outdoor tap.';
    } else {
      out.outcome = 'Held for review';
      out.detail = 'Nothing changes in your CRM. The enquiry stays on the review list, so it is not lost.';
      out.office = 'Check the review list and reply to ' + first + '.';
    }
  } else if (which == 'Returning') {
    // Email only lets the returning customer through as new (R10, R14).
    out.happens = enq.name + ' asks for a second quote to fix a leaking outdoor tap, from a new email. The email matches no one and the phone is never checked, so Sam looks like a new customer.';
    out.wait = 'New customers go straight through without waiting for your office' + EXAMPLE_RULE;
    out.outcome = 'Duplicate: Sam now has two records';
    out.detail = 'A second contact and deal are made, and an automatic text goes out as if Sam were new.';
    out.office = 'Find the two records and merge them by hand.';
  } else {
    // R10: new, consent ticked and a mobile, so the acknowledgement is queued.
    const checked = rule == MATCH_RULES[0] ? 'Her email and phone are' : 'Her email is';
    out.happens = enq.name + ' asks to replace two bathroom taps. ' + checked + ' tidied and checked against your CRM. There is no match, so she is new.';
    out.wait = 'New customers go straight through without waiting for your office' + EXAMPLE_RULE;
    out.outcome = 'New contact and deal for Priya';
    out.detail = 'She gets a text straight away saying a person will reply with next steps.';
    out.office = 'Reply to Priya about the taps.';
  }
  out.say = out.outcome + '. Your office: ' + out.office;
  return out;
}
