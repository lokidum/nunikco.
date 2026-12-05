// node --test automation/pages/demos/automation.test.js
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import * as L from './automation.logic.js';

const spec = JSON.parse(readFileSync(fileURLToPath(new URL('../content/automation.workflow.json', import.meta.url)), 'utf8'));
const staticHtml = readFileSync(fileURLToPath(new URL('../content/automation.demo.html', import.meta.url)), 'utf8');
const unescape = (s) => s.replace(/&amp;/g, '&').replace(/&#39;/g, "'").replace(/&quot;/g, '"');
const textOf = (html) => unescape(html.replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();
const ALL = L.ENQUIRY_KINDS.flatMap((enquiry) => L.MATCH_RULES.flatMap((rule) => L.DECISIONS.map((office) => ({ enquiry, rule, office }))));
const byId = Object.fromEntries(spec.inputs.map((i) => [i.id, i]));

// ── spec agreement ──────────────────────────────────────────────────────

test('the matching rules are the spec options, with its default', () => {
  assert.deepEqual(L.MATCH_RULES, byId.match_rule.options);
  assert.equal(L.DEFAULTS.rule, byId.match_rule.default);
  assert.equal(L.DEFAULTS.office, 'Approves');
  assert.equal(byId.decision.default, 'Approve');
});

test('the CRM and the three enquiries are the spec data', () => {
  spec.crm_start.contacts.forEach((c, i) => {
    const m = L.CRM[i];
    assert.deepEqual([m.id, m.name, m.email, m.phone, m.deal], [c.id, c.name, c.email, c.phone, c.open_deal]);
  });
  const enqs = Object.values(L.ENQUIRIES);
  spec.enquiries.forEach((e, i) => {
    const m = enqs[i];
    assert.deepEqual([m.id, m.name, m.email, m.phone, m.request], [e.id, e.name, e.email_raw, e.phone_raw, e.request]);
  });
  assert.equal(L.ENQUIRIES['New'].consent, byId.e1_consent.default);
});

// ── the rules ───────────────────────────────────────────────────────────

test('R3: email cleaning matches the spec vectors', () => {
  for (const v of spec.clean_vectors.email) {
    const c = L.cleanEmail(v.in);
    assert.equal(c.out, v.out, v.in);
    assert.equal(c.status, v.status, v.in);
  }
});

test('R4: phone cleaning matches the spec vectors', () => {
  for (const v of spec.clean_vectors.phone) {
    const c = L.cleanPhone(v.in);
    assert.equal(c.out, v.out, v.in);
    assert.equal(c.status, v.status, v.in);
    assert.equal(c.mobile, v.mobile, v.in);
  }
});

test('R6 to R8: routes follow the spec test vectors', () => {
  const kinds = Object.keys(L.ENQUIRIES);
  for (const v of spec.test_vectors.filter((x) => x.inputs.approval_policy == 'Merges and exceptions only')) {
    const routes = kinds.map((k) => L.route(L.ENQUIRIES[k], v.inputs.match_rule).kind);
    assert.deepEqual(routes, v.routes, JSON.stringify(v.inputs));
    assert.deepEqual(routes.map(L.waits), v.approval_needed, JSON.stringify(v.inputs));
  }
});

test('R6: email first, phone only when the rule allows it', () => {
  const r = L.route(L.ENQUIRIES['Returning'], 'Email, then phone');
  assert.equal(r.match.id, 'C1');
  assert.equal(r.by, 'phone');
  assert.equal(L.route({ name: 'Sam', email: ' SAM@example.com ', phone: '', request: 'x' }, 'Email only').by, 'email');
  assert.equal(L.route(L.ENQUIRIES['Returning'], 'Email only').match, null);
});

test('R7: an exception lists its reasons and is never matched', () => {
  const r = L.route(L.ENQUIRIES['Incomplete'], 'Email, then phone');
  assert.equal(r.kind, 'exception');
  assert.deepEqual(r.reasons, ['request empty', 'no valid email or phone']);
  assert.equal(L.route({ name: '', email: 'sam@example.com', phone: '', request: 'x' }, 'Email only').match, null);
});

// ── the result ──────────────────────────────────────────────────────────

test('default: Priya is a new contact and deal, nothing waits', () => {
  const r = L.result(L.DEFAULTS);
  assert.equal(r.outcome, 'New contact and deal for Priya');
  assert.match(r.detail, /text straight away/);
  assert.equal(r.office, 'Reply to Priya about the taps.');
});

test('the office choice does not change an enquiry that never waits', () => {
  for (const rule of L.MATCH_RULES) {
    assert.deepEqual(L.result({ enquiry: 'New', rule, office: 'Sends it back' }), L.result({ enquiry: 'New', rule, office: 'Approves' }));
  }
  assert.deepEqual(L.result({ enquiry: 'Returning', rule: 'Email only', office: 'Sends it back' }), L.result({ enquiry: 'Returning', rule: 'Email only', office: 'Approves' }));
});

test('existing customer, email then phone: merged on approval, held when sent back', () => {
  const a = L.result({ enquiry: 'Returning', rule: 'Email, then phone', office: 'Approves' });
  assert.equal(a.outcome, "Added to Sam's record, no duplicate");
  assert.match(a.happens, /phone matches Sam Example/);
  assert.match(a.detail, /No new record and no automatic text/);
  const b = L.result({ enquiry: 'Returning', rule: 'Email, then phone', office: 'Sends it back' });
  assert.equal(b.outcome, 'Held for review');
  assert.match(b.detail, /Nothing changes in your CRM/);
});

test('existing customer, email only: a duplicate is created (R14)', () => {
  const r = L.result({ enquiry: 'Returning', rule: 'Email only', office: 'Approves' });
  assert.equal(r.outcome, 'Duplicate: Sam now has two records');
  assert.match(r.happens, /phone is never checked/);
  assert.equal(r.office, 'Find the two records and merge them by hand.');
});

test('missing details: a task on approval, held when sent back, under either rule', () => {
  for (const rule of L.MATCH_RULES) {
    const a = L.result({ enquiry: 'Incomplete', rule, office: 'Approves' });
    assert.equal(a.outcome, 'A task for your office');
    assert.equal(a.office, 'Decide whether to close it.');
    assert.match(a.detail, /No contact, no deal and no text/);
    assert.equal(L.result({ enquiry: 'Incomplete', rule, office: 'Sends it back' }).outcome, 'Held for review');
  }
});

test('the matching rule changes what is checked for a new customer', () => {
  assert.match(L.result(L.DEFAULTS).happens, /email and phone are tidied/);
  assert.match(L.result({ ...L.DEFAULTS, rule: 'Email only' }).happens, /email is tidied/);
});

test('unknown input falls back to the defaults', () => {
  assert.deepEqual(L.result({}), L.result(L.DEFAULTS));
  assert.deepEqual(L.result({ enquiry: 'Spam', rule: 'Name', office: 'Ignores' }), L.result(L.DEFAULTS));
});

test('every combination gives short, complete sentences with no dashes', () => {
  const outcomes = new Set();
  for (const input of ALL) {
    const r = L.result(input);
    for (const k of ['happens', 'wait', 'outcome', 'detail', 'office', 'say']) {
      assert.ok(r[k] && !/[{}]|undefined|null/.test(r[k]), `${k} for ${JSON.stringify(input)}`);
      assert.ok(!/[–—]/.test(r[k]));
    }
    assert.ok(r.detail.split(/\s+/).length <= 25);
    assert.ok(r.wait.includes('example rule'));
    outcomes.add(r.outcome);
  }
  assert.equal(ALL.length, 12);
  assert.equal(outcomes.size, 5);
});

// ── the static example ──────────────────────────────────────────────────

test('the static example is the default result, word for word', () => {
  const r = L.result(L.DEFAULTS);
  const outs = [...staticHtml.matchAll(/data-dm-out="(\w+)">([^<]*)</g)];
  assert.deepEqual(outs.map((m) => m[1]).sort(), ['detail', 'happens', 'office', 'outcome', 'wait']);
  for (const [, k, v] of outs) assert.equal(unescape(v), r[k], k);
});

test('the static buttons are the logic choices, defaults checked', () => {
  const groups = Object.fromEntries([...staticHtml.matchAll(/data-dm-key="(\w+)">([\s\S]*?)<\/div>/g)].map((m) => [m[1], m[2]]));
  const want = { enquiry: L.ENQUIRY_KINDS, rule: L.MATCH_RULES, office: L.DECISIONS };
  assert.deepEqual(Object.keys(groups).sort(), Object.keys(want).sort());
  for (const [k, opts] of Object.entries(want)) {
    const btns = [...groups[k].matchAll(/aria-checked="(true|false)" tabindex="(0|-1)" data-dm-value="([^"]+)">([^<]+)</g)];
    assert.deepEqual(btns.map((b) => [b[3], b[4]]), opts.map((o) => [o, o]), k);
    assert.deepEqual(btns.filter((b) => b[1] == 'true').map((b) => b[3]), [L.DEFAULTS[k]], k);
    for (const b of btns) assert.equal(b[2], b[1] == 'true' ? '0' : '-1');
  }
});

test('static example keeps to the simple pattern', () => {
  const words = textOf(staticHtml).split(' ').length;
  assert.ok(words >= 90 && words <= 160, words + ' words');
  assert.match(staticHtml, /^<div class="dm-root dm-s" id="dm-automation" data-demo="automation" data-pattern="simple">/);
  assert.equal((staticHtml.match(/class="dm-s-step"/g) || []).length, 3);
  assert.ok(textOf(staticHtml).includes('Example with made-up details. Nothing is sent or saved.'));
  assert.ok(!/data-dm-run|<form|<input|<select|\shidden|style=|[–—]|@/.test(staticHtml));
  for (const cl of staticHtml.matchAll(/class="([^"]+)"/g)) for (const c of cl[1].split(' ')) assert.match(c, /^dm/);
  for (const id of staticHtml.matchAll(/\sid="([^"]+)"/g)) assert.match(id[1], /^dm-automation/);
});
