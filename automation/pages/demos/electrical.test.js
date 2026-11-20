// node --test automation/pages/demos/electrical.test.js
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import * as L from './electrical.logic.js';

const spec = JSON.parse(readFileSync(fileURLToPath(new URL('../content/electrical.workflow.json', import.meta.url)), 'utf8'));
const staticHtml = readFileSync(fileURLToPath(new URL('../content/electrical.demo.html', import.meta.url)), 'utf8');
const textOf = (html) => html.replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ');
const input = (o) => ({ ...L.DEFAULTS, ...o });
const specInput = (id) => spec.inputs.find((x) => x.id === id);

// ── the contract: options, defaults, messages ───────────────────────────

test('options, labels and defaults match the spec word for word', () => {
  const lists = { branch: L.BRANCHES, a_danger: L.YES_NO, a_extent: L.EXTENTS, b_job: L.B_JOBS, b_photo: L.YES_NO,
    c_type: L.C_TYPES, c_when: L.C_WHENS, day: L.DAYS, time: L.TIMES, oncall: L.YES_NO };
  for (const [id, list] of Object.entries(lists)) {
    const s = specInput(id);
    assert.deepEqual(list, s.options, id);
    assert.equal(L.DEFAULTS[id], s.default, id);
    assert.equal(L.Q[id], s.label, id);
  }
  assert.equal(spec.inputs.length, Object.keys(lists).length);
});

test('message texts equal the spec', () => {
  for (const m of spec.messages) assert.equal(L.MESSAGES[m.id], m.text, m.id);
  assert.equal(Object.keys(L.MESSAGES).length, spec.messages.length);
});

test('time options convert to the minutes the spec lists', () => {
  const note = specInput('time').note;
  for (const t of L.TIMES) {
    const m = new RegExp(t.replace(/[.:]/g, '\\$&') + ' = (\\d+)').exec(note);
    assert.ok(m, t);
    assert.equal(L.parseTime(t), +m[1], t);
    assert.equal(L.formatTime(+m[1]), t);
  }
});

test('parseTime rejects what is not a 12-hour time', () => {
  for (const bad of ['', '  ', '13:00 pm', '0:30 am', '7:60 am', '7.30 pm', '7:30', '19:30', 'noon', null, undefined, 1170]) {
    assert.equal(L.parseTime(bad), null, String(bad));
  }
  assert.equal(L.parseTime('12:00 am'), 0);
  assert.equal(L.parseTime('11:59 pm'), 1439);
  assert.equal(L.formatTime(0), '12:00 am');
  assert.equal(L.formatTime(1439), '11:59 pm');
});

// ── R2: service hours and the boundaries named in the spec ─────────────

test('R2: hours boundaries', () => {
  const at = (d, t) => L.inHours(d, L.parseTime(t));
  assert.equal(at('Fri', '5:00 pm'), false);
  assert.equal(at('Fri', '4:59 pm'), true);
  assert.equal(at('Sat', '12:00 pm'), false);
  assert.equal(at('Sat', '8:00 am'), true);
  assert.equal(at('Sat', '7:59 am'), false);
  assert.equal(at('Mon', '7:00 am'), true);
  assert.equal(at('Mon', '6:59 am'), false);
  assert.equal(at('Sat', '11:59 am'), true);
  assert.equal(at('Sat', '10:00 am'), true);
  for (const t of L.TIMES) assert.equal(at('Sun', t), false, 'Sun ' + t);
  assert.equal(L.inHours('Funday', 600), false);
});

// ── R3: next opening ────────────────────────────────────────────────────

test('R3: next opening, every case', () => {
  const n = (d, t) => L.nextOpening(d, L.parseTime(t));
  assert.equal(n('Wed', '6:30 am'), 'Wed 7:00 am');
  assert.equal(n('Mon', '11:30 pm'), 'Tue 7:00 am');
  assert.equal(n('Thu', '7:30 pm'), 'Fri 7:00 am');
  assert.equal(n('Thu', '5:00 pm'), 'Fri 7:00 am');
  assert.equal(n('Fri', '5:00 pm'), 'Sat 8:00 am');
  assert.equal(n('Fri', '11:30 pm'), 'Sat 8:00 am');
  assert.equal(n('Sat', '7:59 am'), 'Sat 8:00 am');
  assert.equal(n('Sat', '6:30 am'), 'Sat 8:00 am');
  assert.equal(n('Sat', '12:00 pm'), 'Mon 7:00 am');
  assert.equal(n('Sun', '6:30 am'), 'Mon 7:00 am');
  assert.equal(n('Sun', '11:30 pm'), 'Mon 7:00 am');
  assert.equal(n('Fri', '6:30 am'), 'Fri 7:00 am');
  assert.equal(n('Thu', '10:00 am'), null, 'in hours has no next opening');
  assert.equal(n('Nope', '10:00 am'), null);
});

test('R3: every day and time gives a next opening exactly when after hours', () => {
  for (const d of L.DAYS) {
    for (const t of L.TIMES) {
      const m = L.parseTime(t);
      assert.equal(L.nextOpening(d, m) === null, L.inHours(d, m), d + ' ' + t);
    }
  }
});

test('hours reason reads the sample run wording', () => {
  assert.equal(L.hoursReason('Thu', 1170), 'Thursday after 5:00 pm');
  assert.equal(L.hoursReason('Fri', 1020), 'Friday at 5:00 pm, closing time');
  assert.equal(L.hoursReason('Wed', 390), 'Wednesday before 7:00 am');
  assert.equal(L.hoursReason('Sun', 600), 'Sunday, closed all day');
  assert.equal(L.hoursReason('Thu', 600), 'Thursday between 7:00 am and 5:00 pm');
  assert.equal(L.hoursFor('Sat'), '8:00 am to 12:00 pm');
  assert.equal(L.hoursFor('Sun'), 'closed');
});

// ── test vectors, word for word ─────────────────────────────────────────

test('every test vector', () => {
  for (const v of spec.test_vectors) {
    const r = L.run(v.inputs);
    const e = v.expected;
    const name = JSON.stringify(v.inputs);
    assert.equal(r.route, e.route, name);
    if ('in_service_hours' in e) assert.equal(r.inHours, e.in_service_hours, name);
    if ('next_opening' in e) assert.equal(r.next, e.next_opening, name);
    if ('contact_line' in e) assert.equal(r.contact, e.contact_line, name);
    assert.equal(!!r.card, e.job_card, name);
    if (e.message) assert.deepEqual(r.texts, [e.message], name);
    if (e.texts) assert.deepEqual([...r.texts].sort(), [...e.texts].sort(), name);
    if (e.photo_line) assert.ok(r.card.some(([k, val]) => k === 'Photo' && val === e.photo_line), name);
  }
});

// ── the sample run and its alternates ───────────────────────────────────

test('sample run', () => {
  const sr = spec.sample_run;
  const r = L.run(sr.inputs);
  assert.equal(r.inHours, false);
  assert.equal('No (' + r.reason + ')', sr.results.in_service_hours);
  assert.equal(r.route, sr.results.route);
  assert.equal(r.next, sr.results.next_opening);
  assert.equal(r.contact, sr.results.contact_line);
  assert.equal(r.received, 'Thu 7:30 pm');
  assert.deepEqual(r.texts, ['callback_open']);
  assert.equal(r.messages[0].text, 'Example Electrical: we have your request. We are closed now. The office will ring you at Fri 7:00 am. If anyone is in danger, call 000.');
  assert.deepEqual(r.card.slice(0, 3), [['Branch', 'No power or a safety fault'],
    ['Is anyone in danger, or is there fire or smoke?', 'No'], ['Who else has no power?', 'Only this property']]);
  assert.ok(r.card.some(([k, v]) => k === 'Note' && v === L.A_CARD_LINE));
  assert.equal(r.canMiss, true);
});

test('sample run alternates', () => {
  const sr = spec.sample_run;
  for (const [name, alt] of Object.entries(sr.alternates)) {
    const { route, contact_line, texts, ...rest } = alt;
    const r = L.run({ ...sr.inputs, ...rest });
    assert.equal(r.route, route, name);
    if (contact_line) assert.equal(r.contact, contact_line, name);
    if (texts) for (const t of texts) assert.ok(r.texts.includes(t), name + ' ' + t);
  }
});

// ── rules one by one ────────────────────────────────────────────────────

test('R4: danger is a safety stop at any time, no job, no extent asked', () => {
  for (const d of L.DAYS) {
    for (const t of L.TIMES) {
      const r = L.run(input({ a_danger: 'Yes', a_extent: L.EXTENTS[0], day: d, time: t, oncall: 'Yes' }));
      assert.equal(r.route, 'safety_stop');
      assert.equal(r.card, null);
      assert.equal(r.messages[0].text, L.MESSAGES.safety_stop);
      assert.equal(r.messages[0].channel, 'On screen');
      assert.deepEqual(r.answers.map((a) => a[1]), ['Yes']);
    }
  }
  // Extent is not asked, so a missing extent does not block the safety stop.
  assert.equal(L.run(input({ a_danger: 'Yes', a_extent: undefined })).route, 'safety_stop');
});

test('R5: neighbours out goes to the distributor at any time, no job', () => {
  for (const d of L.DAYS) {
    for (const t of L.TIMES) {
      const r = L.run(input({ a_extent: L.EXTENTS[0], day: d, time: t, oncall: 'Yes' }));
      assert.equal(r.route, 'distributor_redirect');
      assert.equal(r.card, null);
      assert.equal(r.contact, null);
      assert.equal(r.messages[0].text, L.MESSAGES.distributor_redirect);
    }
  }
});

test('R6, R7: a fault in hours is call now, after hours never is', () => {
  for (const d of L.DAYS) {
    for (const t of L.TIMES) {
      for (const ext of ['Only this property', 'Not sure']) {
        for (const oc of L.YES_NO) {
          const r = L.run(input({ a_extent: ext, day: d, time: t, oncall: oc }));
          const inH = L.inHours(d, L.parseTime(t));
          assert.equal(r.route, inH ? 'call_now' : 'callback');
          if (inH) {
            assert.equal(r.contact, 'Now');
            assert.deepEqual(r.texts, ['call_now']);
          } else if (oc === 'Yes') {
            assert.equal(r.contact, 'On-call electrician rings within 30 minutes');
            assert.deepEqual(r.texts, ['callback_oncall']);
          } else {
            assert.equal(r.contact, 'Office rings at ' + L.nextOpening(d, L.parseTime(t)));
            assert.deepEqual(r.texts, ['callback_open']);
          }
        }
      }
    }
  }
});

test('R6: Branch B is always a quote visit; oncall is ignored', () => {
  for (const d of L.DAYS) {
    for (const t of L.TIMES) {
      for (const job of L.B_JOBS) {
        const a = L.run(input({ branch: L.BRANCHES[1], b_job: job, day: d, time: t, oncall: 'Yes' }));
        const b = L.run(input({ branch: L.BRANCHES[1], b_job: job, day: d, time: t, oncall: 'No' }));
        assert.equal(a.route, 'quote_visit');
        assert.deepEqual(a, b);
      }
    }
  }
});

test('R6: Branch C, this week is a callback, otherwise a quote visit', () => {
  const C = (o) => L.run(input({ branch: L.BRANCHES[2], ...o }));
  assert.equal(C({ c_when: 'This week' }).route, 'callback');
  assert.equal(C({ c_when: 'Within 2 weeks' }).route, 'quote_visit');
  assert.equal(C({ c_when: 'Flexible' }).route, 'quote_visit');
  const today = C({ c_when: 'This week', day: 'Tue', time: '10:00 am' });
  assert.equal(today.contact, 'Office rings today');
  assert.equal(today.messages[0].text, 'Example Electrical: thanks for your extra lights or power points request. The office will ring you today to see when we can fit it in.');
  const late = C({ c_when: 'This week', day: 'Tue', time: '7:30 pm', oncall: 'Yes' });
  assert.equal(late.contact, 'Office rings at Wed 7:00 am');
  assert.deepEqual(late.texts, ['callback_open']);
  assert.equal(late.canMiss, true);
  const q = C({ c_when: 'Flexible', c_type: 'Other planned work', day: 'Sat', time: '10:00 am' });
  assert.equal(q.contact, 'Office confirms a visit time today');
  assert.equal(q.messages[0].text, 'Example Electrical: thanks for your planned electrical work request. The office will confirm a time for a quote visit today.');
  assert.equal(C({ c_type: 'Renovation or rewire', time: '11:30 pm' }).messages[0].text,
    'Example Electrical: thanks for your renovation or rewire request. We are closed now. The office will confirm a time for a quote visit at Fri 7:00 am.');
  // Type only changes wording, never the route.
  for (const ct of L.C_TYPES) assert.equal(C({ c_type: ct, c_when: 'This week' }).route, 'callback');
});

test('R9: Branch B texts and photo line', () => {
  const B = (o) => L.run(input({ branch: L.BRANCHES[1], day: 'Thu', time: '10:00 am', ...o }));
  const ev = B({ b_job: 'EV charger install', b_photo: 'No' });
  assert.deepEqual(ev.texts, ['quote_visit_today', 'photo_request', 'ev_questions']);
  assert.equal(ev.messages[0].text, 'Example Electrical: thanks for your EV charger install request. The office will confirm a time for a quote visit today.');
  assert.ok(ev.card.some(([k, v]) => k === 'Photo' && v === L.PHOTO_ASKED));
  const sb = B({ b_job: 'Switchboard upgrade or repair', b_photo: 'No' });
  assert.deepEqual(sb.texts, ['quote_visit_today', 'photo_request']);
  const sbY = B({ b_job: 'Switchboard upgrade or repair', b_photo: 'Yes' });
  assert.deepEqual(sbY.texts, ['quote_visit_today']);
  assert.ok(sbY.card.some(([k, v]) => k === 'Photo' && v === 'Photo attached'));
  const evY = B({ b_job: 'EV charger install', b_photo: 'Yes' });
  assert.deepEqual(evY.texts, ['quote_visit_today', 'ev_questions']);
  assert.equal(sb.canMiss, false);
});

test('R10: job card fields', () => {
  const a = L.run(input({}));
  assert.deepEqual(a.card.map((r) => r[0]), ['Branch', L.Q.a_danger, L.Q.a_extent, 'Route', 'Received', 'Contact line', 'Note']);
  const b = L.run(input({ branch: L.BRANCHES[1] }));
  assert.deepEqual(b.card.map((r) => r[0]), ['Branch', L.Q.b_job, L.Q.b_photo, 'Route', 'Received', 'Contact line', 'Photo']);
  const c = L.run(input({ branch: L.BRANCHES[2] }));
  assert.deepEqual(c.card.map((r) => r[0]), ['Branch', L.Q.c_type, L.Q.c_when, 'Route', 'Received', 'Contact line']);
  assert.ok(c.card.every(([, v]) => v !== L.A_CARD_LINE));
});

test('answers to other branches are ignored', () => {
  const plain = L.run(input({ branch: L.BRANCHES[2] }));
  const noisy = L.run(input({ branch: L.BRANCHES[2], a_danger: 'Yes', a_extent: L.EXTENTS[0], b_job: 'nonsense', b_photo: '' }));
  assert.deepEqual(noisy, plain);
  const A = L.run(input({ c_type: undefined, c_when: 'x', b_job: undefined }));
  assert.equal(A.route, 'callback');
});

// ── R11: incomplete and invalid input ───────────────────────────────────

test('R11: anything required missing shows the prompt and no route', () => {
  const bad = [
    {}, { branch: '' }, { branch: 'Plumbing' },
    { a_danger: undefined }, { a_danger: 'Maybe' },
    { a_extent: undefined }, { a_extent: 'Everyone' },
    { branch: L.BRANCHES[1], b_job: undefined }, { branch: L.BRANCHES[1], b_photo: '' },
    { branch: L.BRANCHES[2], c_type: null }, { branch: L.BRANCHES[2], c_when: 'Never' },
    { day: '' }, { day: 'Thursday' }, { time: '' }, { time: '25:00 pm' }, { time: undefined },
  ];
  for (const o of bad) {
    const r = Object.keys(o).length ? L.run(input(o)) : L.run({});
    assert.equal(r.error, 'Answer every question to see the route', JSON.stringify(o));
    assert.equal(r.route, null);
    assert.equal(r.card, null);
    assert.deepEqual(r.messages, []);
  }
});

test('extreme input: off-list but real times still route by the clock', () => {
  assert.equal(L.run(input({ time: '12:00 am' })).route, 'callback');
  assert.equal(L.run(input({ time: '12:00 am' })).next, 'Thu 7:00 am');
  assert.equal(L.run(input({ day: 'Mon', time: '6:59 am' })).route, 'callback');
  assert.equal(L.run(input({ day: 'Mon', time: '11:00 am' })).route, 'call_now');
  // A missing on-call setting is read as No.
  assert.equal(L.run(input({ oncall: undefined })).contact, 'Office rings at Fri 7:00 am');
});

test('R12: missed call text', () => {
  const m = L.missed();
  assert.equal(m.message.text, L.MESSAGES.missed_call);
  assert.equal(m.state, 'Waiting');
});

test('fill leaves unknown placeholders alone', () => {
  assert.equal(L.fill('{a} and {b}', { a: 1 }), '1 and {b}');
});

// ── the static example agrees with the logic ────────────────────────────

test('static example shows the sample run, every message and the failure paths', () => {
  const t = textOf(staticHtml);
  const r = L.run(spec.sample_run.inputs);
  for (const s of ['Example Electrical', 'Thu 7:30 pm', 'Fri 7:00 am', 'Office rings at Fri 7:00 am', 'Only this property',
    'No (Thursday after 5:00 pm)', L.DANGER_LINE, L.CERT_LINE, L.A_CARD_LINE, 'Photo attached', 'On-call electrician rings within 30 minutes',
    'Office confirms a visit time today', 'Answer every question to see the route', '[example number]']) {
    assert.ok(t.includes(s), s);
  }
  assert.ok(t.includes(r.messages[0].text), 'sample text');
  // Every message in the spec appears word for word, placeholders filled as in the example.
  const v = { next_opening: 'Fri 7:00 am', work: 'EV charger install' };
  for (const id of Object.keys(L.MESSAGES)) {
    if (id === 'callback_today' || id === 'quote_visit_after') continue;
    assert.ok(t.includes(L.fill(L.MESSAGES[id], v)), id);
  }
  assert.ok(t.includes(L.fill(L.MESSAGES.callback_today, { work: 'extra lights or power points' })), 'callback_today');
  assert.ok(t.includes(L.fill(L.MESSAGES.quote_visit_after, { work: 'EV charger install', next_opening: 'Mon 7:00 am' })), 'quote_visit_after');
  for (const label of Object.values(L.ROUTE_LABEL)) assert.ok(t.includes(label), label);
  assert.ok(!/[–—]/.test(staticHtml), 'no en or em dashes');
  for (const st of spec.states) if (st.includes('_')) assert.ok(!t.includes(st), 'no internal name ' + st);
});

test('no dashes in the logic texts', () => {
  for (const s of Object.values(L.MESSAGES).concat(Object.values(L.Q), [L.CERT_LINE, L.PHOTO_ASKED])) {
    assert.ok(!/[–—]/.test(s), s);
  }
});

test('static alternates table: every row agrees with the logic, messages included', () => {
  const rows = [...staticHtml.matchAll(/<tr><td data-dm-l="Answers">[\s\S]*?<\/tr>/g)].map((m) => textOf(m[0]));
  const A = { branch: L.BRANCHES[0], a_danger: 'No', a_extent: 'Only this property', oncall: 'No' };
  const ev = { branch: L.BRANCHES[1], b_job: 'EV charger install', b_photo: 'No' };
  const cases = [
    [{ ...A, day: 'Thu', time: '10:00 am' }, true],
    [{ ...A, oncall: 'Yes', day: 'Thu', time: '7:30 pm' }, true],
    [{ ...A, a_extent: 'Not sure', day: 'Fri', time: '5:00 pm' }, false],
    [{ ...A, a_danger: 'Yes', day: 'Thu', time: '7:30 pm' }, true],
    [{ ...A, a_extent: L.EXTENTS[0], day: 'Thu', time: '7:30 pm' }, true],
    [{ ...ev, day: 'Thu', time: '10:00 am' }, true],
    [{ ...ev, day: 'Sat', time: '12:00 pm' }, 'first'],
    [{ branch: L.BRANCHES[1], b_job: 'Switchboard upgrade or repair', b_photo: 'Yes', day: 'Wed', time: '6:30 am' }, false],
    [{ branch: L.BRANCHES[2], c_type: 'Extra lights or power points', c_when: 'This week', day: 'Thu', time: '10:00 am' }, true],
    [{ branch: L.BRANCHES[2], c_type: 'Renovation or rewire', c_when: 'This week', day: 'Sat', time: '7:59 am' }, false],
  ];
  assert.equal(rows.length, cases.length);
  cases.forEach(([input, shown], i) => {
    const r = L.run(input), row = rows[i];
    assert.ok(row.includes(input.day + ' ' + input.time) || row.includes('Any time'), 'row ' + i + ' time');
    assert.ok(row.includes(L.ROUTE_LABEL[r.route]), 'row ' + i + ' route');
    if (r.contact && r.contact !== 'Now') assert.ok(row.includes(r.contact), 'row ' + i + ' contact');
    if (!r.contact) assert.ok(row.includes('No job created'), 'row ' + i + ' no job');
    const want = shown === 'first' ? r.messages.slice(0, 1) : shown ? r.messages : [];
    for (const m of want) assert.ok(row.includes(m.text), 'row ' + i + ' ' + m.id);
    if (!shown) assert.ok(row.includes(r.next), 'row ' + i + ' next opening named');
  });
});
