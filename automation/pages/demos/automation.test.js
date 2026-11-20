// node --test automation/pages/demos/automation.test.js
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import * as L from './automation.logic.js';

const spec = JSON.parse(readFileSync(fileURLToPath(new URL('../content/automation.workflow.json', import.meta.url)), 'utf8'));
const staticHtml = readFileSync(fileURLToPath(new URL('../content/automation.demo.html', import.meta.url)), 'utf8');
const textOf = (html) => html.replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/&#39;|&apos;/g, "'").replace(/&quot;/g, '"').replace(/\s+/g, ' ');
const staticText = textOf(staticHtml);
const enq = (o) => ({ id: 'ENQ-9', name: 'Kim Example', email: '', phone: '', request: 'Fix a gate', consent: 'Yes', ...o });

// ── the spec's inputs, stages and data ─────────────────────────────────

test('inputs match the spec: labels, options and defaults', () => {
  const lists = { match_rule: L.MATCH_RULES, approval_policy: L.POLICIES, decision: L.DECISIONS, e1_consent: L.CONSENTS };
  for (const inp of spec.inputs) {
    assert.equal(L.LABELS[inp.id], inp.label, inp.id);
    assert.deepEqual(lists[inp.id], inp.options, inp.id);
    assert.equal(L.DEFAULTS[inp.id], inp.default, inp.id);
  }
  assert.deepEqual(L.STAGES, spec.stages);
  assert.equal(L.BUSINESS, spec.example_business);
});

test('starting CRM and enquiries match the spec', () => {
  assert.deepEqual(L.CRM_START.counts, spec.crm_start.counts);
  spec.crm_start.contacts.forEach((c, i) => {
    const m = L.CRM_START.contacts[i];
    assert.deepEqual([m.id, m.name, m.email, m.phone], [c.id, c.name, c.email, c.phone]);
    assert.equal(m.deal, c.open_deal ? c.open_deal.split(' ')[0] : null);
  });
  spec.enquiries.forEach((e, i) => {
    const m = L.ENQUIRIES[i];
    assert.deepEqual([m.id, m.name, m.email, m.phone, m.request], [e.id, e.name, e.email_raw, e.phone_raw, e.request]);
  });
  assert.equal(L.ENQUIRIES[0].consent, null);
  assert.equal(L.ENQUIRIES[1].consent, 'Yes');
  assert.equal(L.ENQUIRIES[2].consent, 'No');
});

// ── R3 and R4: cleaning ────────────────────────────────────────────────

test('R3: clean_vectors for email', () => {
  for (const v of spec.clean_vectors.email) {
    const r = L.cleanEmail(v.in);
    assert.equal(r.value, v.out, JSON.stringify(v.in));
    assert.equal(r.status, v.status, JSON.stringify(v.in));
  }
});

test('R3: email edges', () => {
  assert.equal(L.cleanEmail(undefined).status, 'missing');
  assert.equal(L.cleanEmail(null).status, 'missing');
  assert.equal(L.cleanEmail('a@@b.com').status, 'invalid');
  assert.equal(L.cleanEmail('@b.com').status, 'invalid');
  assert.equal(L.cleanEmail('a@b.').status, 'invalid');
  assert.equal(L.cleanEmail('a@.com').status, 'invalid');
  assert.equal(L.cleanEmail('\tA@B.CO\n').value, 'a@b.co');
  assert.equal(L.cleanEmail('x'.repeat(500) + '@example.com').status, 'valid');
});

test('R4: clean_vectors for phone', () => {
  for (const v of spec.clean_vectors.phone) {
    const r = L.cleanPhone(v.in);
    assert.equal(r.value, v.out, JSON.stringify(v.in));
    assert.equal(r.status, v.status, JSON.stringify(v.in));
    assert.equal(r.mobile, v.mobile, JSON.stringify(v.in));
  }
});

test('R4: phone edges', () => {
  assert.equal(L.cleanPhone(undefined).status, 'missing');
  assert.equal(L.cleanPhone('  ').status, 'missing');
  assert.equal(L.cleanPhone('04915701566').status, 'invalid (11 digits)');
  assert.equal(L.cleanPhone('1491570156').status, 'invalid (10 digits)');
  assert.equal(L.cleanPhone('0491.570.156').status, 'invalid (12 digits)'); // dots are not removed
  assert.equal(L.cleanPhone('+610491570156').value, '00491570156');
  assert.equal(L.cleanPhone('61 491 570 156').status, 'invalid (11 digits)'); // no plus, no swap
  assert.equal(L.cleanPhone('(04) 9157-0156').mobile, true);
  assert.equal(L.cleanPhone('0391570156').mobile, false);
});

// ── R6 and R7: match and exception ─────────────────────────────────────

test('R6: email first, then phone, first contact wins, names never used', () => {
  const C = [
    { id: 'C1', name: 'A', email: 'a@x.com', phone: '0491570001' },
    { id: 'C2', name: 'B', email: 'b@x.com', phone: '0491570001' },
  ];
  const e = L.cleanEmail;
  const p = L.cleanPhone;
  assert.equal(L.findMatch(e('b@x.com'), p('0491570001'), 'Email, then phone', C).contact.id, 'C2');
  assert.equal(L.findMatch(e('b@x.com'), p('0491570001'), 'Email, then phone', C).key, 'email');
  const byPhone = L.findMatch(e('z@x.com'), p('0491 570 001'), 'Email, then phone', C);
  assert.deepEqual([byPhone.contact.id, byPhone.key], ['C1', 'phone']);
  assert.equal(L.findMatch(e('z@x.com'), p('0491570001'), 'Email only', C), null);
  assert.equal(L.findMatch(e(''), p('0491570001'), 'Email only', C), null);
  assert.equal(L.findMatch(e('bad'), p('123'), 'Email, then phone', C), 'skipped');
  assert.equal(L.findMatch(e(''), p(''), 'Email only', C), 'skipped');
  assert.equal(L.findMatch(e('a@x.com'), p(''), 'Email, then phone', []), null);
});

test('R7: exception reasons in the order the sample run uses', () => {
  const none = L.cleanEmail('');
  const bad = L.cleanPhone('12');
  assert.deepEqual(L.exceptionReasons('', '', none, bad), ['no valid email or phone', 'name empty', 'request empty']);
  assert.deepEqual(L.exceptionReasons('  ', 'x', L.cleanEmail('a@b.co'), bad), ['name empty']);
  assert.deepEqual(L.exceptionReasons('Kim', 'x', L.cleanEmail('a@b.co'), bad), []);
});

test('R7: an exception is never merged, even with a match', () => {
  const r = L.run(L.DEFAULTS, [enq({ email: 'sam@example.com', request: '  ' })]);
  const lane = r.lanes[0];
  assert.equal(lane.route, 'exception');
  assert.ok(lane.log.some((x) => x.text === 'Match check: email matches C1 Sam Example.'));
  assert.equal(lane.log.find((x) => x.stage === 4).text, 'Route: exception, request empty.');
  assert.deepEqual(r.counts, { contacts: 2, open_deals: 1, tasks: 1, notes: 0, texts_queued: 0 });
});

// ── the sample run, exactly ────────────────────────────────────────────

test('sample run: routes, approvals, finals and every log line', () => {
  const r = L.run(spec.sample_run.inputs);
  for (const lane of r.lanes) {
    const want = spec.sample_run.results[lane.id];
    assert.equal(lane.route, want.route, lane.id);
    assert.equal(lane.waits, want.approval_needed, lane.id);
    assert.equal(lane.final, want.final, lane.id);
    assert.deepEqual(lane.log.map((x) => x.text), want.log, lane.id);
  }
  assert.deepEqual(r.counts, spec.sample_run.crm_after);
  assert.equal(r.duplicate, spec.sample_run.duplicate_created);
  assert.equal(r.check, 'No duplicate created.');
});

test('sample run: log lines are tagged with the right stage', () => {
  const [one, two] = L.run().lanes;
  assert.deepEqual(one.log.map((x) => x.stage), [1, 2, 3, 4, 5, 6]);
  assert.deepEqual(two.log.map((x) => x.stage), [1, 2, 3, 4, 5, 5, 6]);
});

test('messages: templates equal the spec, placeholders filled', () => {
  const t = Object.fromEntries(spec.messages.map((m) => [m.id, m.text]));
  assert.equal(L.ackText('{first_name}', '{request}'), t.acknowledgement);
  assert.equal(L.mergeTaskText('{name}', '{request}', 'D1'), t.office_task_merge);
  assert.equal(L.EXCEPTION_TASK, t.office_task_exception);
  const r = L.run();
  assert.deepEqual(r.messages.map((m) => m.text), [
    'Hi Priya, Example Home Services here. We have your enquiry: Replace two bathroom taps. A person will reply with next steps. Reply STOP to opt out.',
    'Reply to Sam Example: new enquiry on an existing customer. Second quote: fix a leaking outdoor tap. Open deal D1 already exists.',
    'Incomplete enquiry, no way to reply. Raw form attached. Decide whether to close it.',
  ]);
  assert.equal(L.firstName('  Priya   Example '), 'Priya');
  assert.equal(L.firstName('S. Example'), 'S.');
  assert.equal(L.firstName(''), '');
});

// ── every test vector ──────────────────────────────────────────────────

spec.test_vectors.forEach((v, n) => {
  test('test vector ' + (n + 1) + ': ' + Object.values(v.inputs).join(', '), () => {
    const r = L.run(v.inputs);
    assert.deepEqual(r.lanes.map((x) => x.route), v.routes);
    assert.deepEqual(r.lanes.map((x) => x.waits), v.approval_needed);
    assert.deepEqual(r.lanes.map((x) => x.final), v.final);
    assert.deepEqual(r.counts, v.crm_after);
    assert.equal(r.duplicate, v.duplicate_created);
  });
});

// ── the alternates the spec spells out ─────────────────────────────────

test('alternate: email only creates C4 S. Example and deal D3 with a text, and reports the duplicate', () => {
  const r = L.run({ ...L.DEFAULTS, match_rule: 'Email only' });
  const two = r.lanes[1];
  assert.equal(two.log[2].text, 'Match check (email only): no match.');
  assert.equal(two.log.at(-1).text, "Handover: contact C4 S. Example created, deal D3 'New enquiry' opened, acknowledgement text queued.");
  assert.deepEqual(r.counts, { contacts: 4, open_deals: 3, tasks: 1, notes: 0, texts_queued: 2 });
  assert.equal(r.check, 'Duplicate created: ENQ-2 is the same person as C1 Sam Example, and the CRM now holds two records for them.');
  assert.equal(r.messages[1].text, 'Hi S., Example Home Services here. We have your enquiry: Second quote: fix a leaking outdoor tap. A person will reply with next steps. Reply STOP to opt out.');
});

test('alternate: send back holds ENQ-2 and ENQ-3 with the held log lines', () => {
  const r = L.run({ ...L.DEFAULTS, decision: 'Send back' });
  for (const lane of r.lanes.slice(1)) {
    assert.deepEqual(lane.log.slice(-2).map((x) => x.text), ['Decision: sent back. Nothing changed in the CRM.', 'Held: enquiry stays in the review list. Nothing created.']);
    assert.equal(lane.end, 5);
  }
  assert.equal(r.lanes[0].final, 'Handed over: new contact and deal');
  assert.equal(r.messages.length, 1);
});

test('alternate: every enquiry waits, new proposal wording', () => {
  const r = L.run({ ...L.DEFAULTS, approval_policy: 'Every enquiry' });
  assert.equal(r.lanes[0].log[4].text, 'Approval needed: create contact and deal.');
});

test('R10: consent checked before mobile', () => {
  const no = L.run({ ...L.DEFAULTS, e1_consent: 'No' });
  assert.equal(no.lanes[0].log.at(-1).text, "Handover: contact C3 Priya Example created, deal D2 'New enquiry' opened, no text (no consent ticked).");
  const landline = L.run(L.DEFAULTS, [enq({ phone: '(02) 5550 0100' })]);
  assert.equal(landline.lanes[0].log.at(-1).text, "Handover: contact C3 Kim Example created, deal D2 'New enquiry' opened, no text (no mobile number).");
  const neither = L.run(L.DEFAULTS, [enq({ phone: '02 5550 0100', consent: 'No' })]);
  assert.match(neither.lanes[0].log.at(-1).text, /no text \(no consent ticked\)\.$/);
  const emailOnly = L.run(L.DEFAULTS, [enq({ email: 'kim@example.com', phone: '' })]);
  assert.equal(emailOnly.lanes[0].route, 'new');
  assert.match(emailOnly.lanes[0].log.at(-1).text, /no mobile number/);
  assert.equal(emailOnly.counts.texts_queued, 0);
});

test('R11: a merge into a contact with no open deal adds one note, not two', () => {
  const r = L.run(L.DEFAULTS, [enq({ email: 'JO@example.com ' })]);
  assert.equal(r.lanes[0].final, 'Handed over: merged into Jo Example');
  assert.equal(r.lanes[0].log.at(-1).text, 'Handover: note added to Jo Example, task created for the office. No new contact, no text.');
  assert.deepEqual(r.counts, { contacts: 2, open_deals: 1, tasks: 1, notes: 1, texts_queued: 0 });
});

test('edges: no enquiries, empty name, unknown settings', () => {
  const empty = L.run(L.DEFAULTS, []);
  assert.deepEqual(empty.counts, L.CRM_START.counts);
  assert.equal(empty.check, 'No duplicate created.');
  const noName = L.run(L.DEFAULTS, [enq({ name: '', email: 'kim@example.com' })]);
  assert.equal(noName.lanes[0].log[0].text, 'ENQ-9 captured: web form, no name given.');
  assert.equal(noName.lanes[0].route, 'exception');
  assert.throws(() => L.run({ match_rule: 'Name' }), RangeError);
  assert.throws(() => L.run({ decision: 'approve' }), RangeError);
  // Partial settings fall back to the defaults.
  assert.deepEqual(L.run({ decision: 'Approve' }).counts, spec.sample_run.crm_after);
  // Inputs are not changed by a run.
  const copy = JSON.stringify([L.ENQUIRIES, L.CRM_START]);
  L.run({ ...L.DEFAULTS, match_rule: 'Email only' });
  assert.equal(JSON.stringify([L.ENQUIRIES, L.CRM_START]), copy);
});

test('extreme: many new enquiries number contacts and deals in order', () => {
  const list = Array.from({ length: 30 }, (_, i) => enq({ id: 'ENQ-' + (i + 1), email: 'p' + i + '@example.com', phone: '0491 570 ' + String(200 + i) }));
  const r = L.run(L.DEFAULTS, list);
  assert.match(r.lanes[29].log.at(-1).text, /contact C32 Kim Example created, deal D31 /);
  assert.equal(r.counts.contacts, 32);
  assert.equal(r.counts.texts_queued, 30);
});

// ── the live board ─────────────────────────────────────────────────────

test('laneAt: stops, position, status and newest line', () => {
  const [one, two, three] = L.run().lanes;
  assert.deepEqual(L.laneAt(one, 0), { pos: 0, stops: Array(6).fill('todo'), log: [], latest: '', status: 'Not started', tone: '' });
  assert.deepEqual(L.laneAt(one, 6).stops, ['done', 'done', 'done', 'done', 'skip', 'done']);
  assert.deepEqual(L.laneAt(three, 6).stops, ['done', 'done', 'skip', 'flag', 'done', 'done']);
  assert.equal(L.laneAt(two, 4).status, 'Possible duplicate');
  assert.equal(L.laneAt(two, 5).latest, 'Decision: approved by the office.');
  assert.equal(L.laneAt(two, 6).status, 'Handed over: merged into Sam Example');
  const held = L.run({ ...L.DEFAULTS, decision: 'Send back' }).lanes[1];
  assert.equal(L.laneAt(held, 6).pos, 5);
  assert.deepEqual(L.laneAt(held, 6).stops, ['done', 'done', 'done', 'done', 'flag', 'todo']);
  assert.deepEqual([L.laneAt(held, 6).status, L.laneAt(held, 6).tone], ['Held for review', 'fail']);
  assert.equal(L.laneAt(one, -3).pos, 0);
  assert.equal(L.laneAt(one, 99).pos, 6);
});

test('countsAt: the CRM changes only at Handover', () => {
  const r = L.run();
  assert.deepEqual(L.countsAt(r, 5), L.CRM_START.counts);
  assert.deepEqual(L.countsAt(r, 6), r.counts);
});

// ── the static example and the logic agree ─────────────────────────────

test('static example shows every log line, final label, message and count of the sample run', () => {
  const r = L.run(spec.sample_run.inputs);
  for (const lane of r.lanes) {
    for (const x of lane.log) assert.ok(staticText.includes(x.text), 'missing log: ' + x.text);
    assert.ok(staticText.includes(lane.final), 'missing final: ' + lane.final);
  }
  for (const m of r.messages) assert.ok(staticText.includes(m.text), 'missing message: ' + m.text);
  assert.ok(staticText.includes(r.check));
  for (const v of Object.values(spec.sample_run.inputs)) assert.ok(staticText.includes(v), 'missing input ' + v);
  for (const st of L.STAGES) assert.ok(staticText.includes(st));
  assert.ok(staticText.includes('Whether your texts need consent depends on what they say. Check the ACMA guidance.'));
  assert.ok(staticText.includes('Example Home Services'));
});

test('static example follows the markup rules', () => {
  assert.doesNotMatch(staticHtml, /<(form|script|template|noscript)\b/);
  assert.doesNotMatch(staticHtml, /\s(style|hidden|on[a-z]+)=/);
  assert.doesNotMatch(staticHtml, /aria-hidden/);
  assert.doesNotMatch(staticHtml, /[–—]/);
  for (const m of staticHtml.matchAll(/class="([^"]+)"/g)) for (const c of m[1].split(/\s+/)) assert.ok(c.startsWith('dm-'), c);
  for (const m of staticHtml.matchAll(/id="([^"]+)"/g)) assert.ok(m[1].startsWith('dm-automation'), m[1]);
  assert.match(staticHtml, /^<div class="dm-root" id="dm-automation" data-demo="automation">/);
});

test('no internal identifiers or dashes in any text the logic produces', () => {
  const all = [];
  for (const v of spec.test_vectors) {
    const r = L.run(v.inputs);
    for (const lane of r.lanes) {
      all.push(...lane.log.map((x) => x.text), lane.final);
      for (let k = 0; k <= 6; k++) all.push(L.laneAt(lane, k).status);
    }
    all.push(r.check, ...r.messages.map((m) => m.text));
  }
  for (const t of all) {
    assert.doesNotMatch(t, /[–—]/, t);
    assert.doesNotMatch(t, /\b(needs_approval|handed_over|held_for_review|R\d+|match_rule|approval_policy)\b/, t);
  }
});

// ── fixes from the QA pass ─────────────────────────────────────────────

test('count() picks the singular for exactly one', () => {
  assert.equal(L.count(0, 'task'), '0 tasks');
  assert.equal(L.count(1, 'task'), '1 task');
  assert.equal(L.count(2, 'task'), '2 tasks');
  assert.equal(L.count(1, 'open deal'), '1 open deal');
});

test('the finished announcement pluralises every count by its number', () => {
  // QA H6: every option at its other extreme gives 1 task and 1 text queued.
  const h6 = L.finishedSummary(L.run({ match_rule: 'Email only', approval_policy: 'Every enquiry', decision: 'Approve', e1_consent: 'No' }));
  assert.match(h6, /CRM now has 4 contacts, 3 open deals, 1 task, 0 notes and 1 text queued\./);
  assert.doesNotMatch(h6, /\b1 (contacts|open deals|tasks|notes|texts)\b/);
  const def = L.finishedSummary(L.run(L.DEFAULTS));
  assert.match(def, /CRM now has 3 contacts, 2 open deals, 2 tasks, 2 notes and 1 text queued\. No duplicate created\.$/);
  assert.ok(def.startsWith('Finished. ENQ-1: Handed over: new contact and deal. '));
  for (const v of spec.test_vectors) assert.doesNotMatch(L.finishedSummary(L.run(v.inputs)), /\b1 [a-z ]*s\b(?! queued)/);
});

test('every ten-digit phone in the example is on the ACMA fiction list, and the static text says so', () => {
  const acma = ['0491570006', '0491570156', '0491570157', '0491570158', '0491570159', '0491570110', '0491570313', '0491570737'];
  const phones = [...L.CRM_START.contacts.map((c) => c.phone), ...L.ENQUIRIES.map((q) => L.cleanPhone(q.phone).value)];
  for (const p of phones) if (p.length === 10) assert.ok(acma.includes(p), p);
  assert.ok(staticText.includes('the phone numbers are from the list the ACMA publishes for use in fiction'));
  assert.doesNotMatch(staticText, /range set aside for fiction/);
  assert.match(spec.crm_start.note, /list the ACMA publishes for use in fiction/);
});

test('the board key explains plain numbers, so unreached stops do not read as rings', () => {
  assert.ok(staticText.includes('Plain number: not reached yet.'));
  assert.equal(L.STOP_WORDS.todo, 'not reached');
});
