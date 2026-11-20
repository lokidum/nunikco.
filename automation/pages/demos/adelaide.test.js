// node --test automation/pages/demos/adelaide.test.js
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import * as L from './adelaide.logic.js';

const spec = JSON.parse(readFileSync(fileURLToPath(new URL('../content/adelaide.workflow.json', import.meta.url)), 'utf8'));
const staticHtml = readFileSync(fileURLToPath(new URL('../content/adelaide.demo.html', import.meta.url)), 'utf8');
const textOf = (html) => html.replace(/<[^>]+>/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
  .replace(/&#39;|&apos;/g, "'").replace(/&amp;/g, '&').replace(/\s+/g, ' ');
const rule = (n) => spec.rules.find((r) => r.startsWith('R' + n + '.'));
const D = L.DEFAULTS;

// ── the spec's inputs, tables and messages, word for word ───────────────

test('inputs: options and defaults match the spec', () => {
  const by = Object.fromEntries(spec.inputs.map((i) => [i.id, i]));
  assert.deepEqual(L.PACKAGES.map((p) => p.label), by.pkg.options);
  assert.equal(L.packageFor(D.pkg).label, by.pkg.default);
  assert.deepEqual(L.CARS, by.trans.options);
  assert.equal(D.trans, by.trans.default);
  assert.deepEqual(L.SUBURBS, by.suburb.options);
  assert.equal(D.suburb, by.suburb.default);
  assert.deepEqual(L.DAYS, by.day.options);
  assert.equal(D.day, by.day.default);
  assert.equal(D.name, by.name.default);
  assert.equal(L.NAME_MAX, by.name.maxlength);
});

test('R1: package table matches the spec', () => {
  for (const [key, row] of Object.entries(spec.package_table)) {
    const p = L.packageFor(key);
    assert.equal(p.label, row.label);
    assert.equal(p.phrase, row.phrase);
    assert.equal(p.lessons, row.lessons);
    assert.equal(p.price, row.example_price_aud);
  }
  assert.equal(L.packageFor('nope'), null);
});

test('phrase tables and replies match the spec', () => {
  assert.deepEqual(L.TRANS_PHRASE, spec.phrase_tables.transmission);
  assert.deepEqual(L.DAY_PHRASE, spec.phrase_tables.day);
  const msg = Object.fromEntries(spec.messages.map((m) => [m.id, m]));
  assert.equal(L.REPLY_LISTED, msg.school_reply_listed.text);
  assert.equal(L.REPLY_OTHER, msg.school_reply_other.text);
  assert.ok(msg.customer_prefill.text.endsWith(L.CLOSE));
  assert.ok(rule(6).includes('"' + L.CLOSE + '"'));
  assert.ok(rule(10).includes("'" + L.SENT_NOTE + "'"));
  assert.ok(rule(10).includes("'" + L.CLOSED_NOTE + "'"));
  assert.deepEqual(Object.keys(L.STATE_LABEL), spec.states);
});

// ── every test vector ───────────────────────────────────────────────────

for (const v of spec.test_vectors) {
  test('vector: ' + (v.case || 'sample run'), () => {
    assert.equal(L.cleanName(v.inputs.name), v.clean_name);
    const r = L.compose(v.inputs, ['open', 'send']);
    assert.equal(r.name, v.clean_name);
    assert.equal(r.message, v.message);
    assert.equal(r.length, v.length);
    assert.equal(r.message.length, v.length);
    if (v.encoded) assert.equal(r.encoded, v.encoded);
    assert.equal(decodeURIComponent(r.encoded), r.message);
    if (v.checklist) assert.deepEqual(r.checklist, v.checklist);
  });
}

// ── the rules ───────────────────────────────────────────────────────────

test('R1: the price is never in the message', () => {
  for (const p of L.PACKAGES) {
    const r = L.compose({ ...D, pkg: p.value });
    assert.equal(r.price, '$' + p.price);
    assert.ok(!r.message.includes('$'));
    assert.ok(!r.message.includes(String(p.price)));
  }
});

test('R2: four parts joined by single spaces, in order', () => {
  const ps = L.parts(D);
  assert.deepEqual(ps.map((x) => x.key), ['greeting', 'request', 'availability', 'close']);
  assert.equal(L.compose(D).message, ps.map((x) => x.text).join(' '));
  assert.ok(!L.compose(D).message.includes('  '));
});

test('R3: greeting with and without a name', () => {
  assert.equal(L.parts({ ...D, name: 'Mia' })[0].text, "Hi, it's Mia.");
  assert.equal(L.parts({ ...D, name: '' })[0].text, 'Hi there.');
  assert.equal(L.parts({ ...D, name: undefined })[0].text, 'Hi there.');
  assert.equal(L.parts({ ...D, name: null })[0].text, 'Hi there.');
});

test('R4 and R5: request for every suburb', () => {
  for (const s of L.SUBURBS) {
    const req = L.parts({ ...D, suburb: s })[1].text;
    if (s === L.OTHER) {
      assert.equal(req, "I'd like to book the five-lesson pack in an automatic car. My suburb isn't on your list, do you cover it?");
      assert.ok(!req.includes(L.OTHER));
    } else {
      assert.equal(req, "I'd like to book the five-lesson pack in an automatic car, picking up in " + s + '.');
    }
  }
});

test('R6: availability phrase for every option', () => {
  for (const d of L.DAYS) assert.equal(L.parts({ ...D, day: d })[2].text, spec.phrase_tables.day[d]);
});

test('R7: name cleaning order and edges', () => {
  assert.equal(L.cleanName('Sam'), 'Sam');
  assert.equal(L.cleanName('sam'), 'sam'); // not re-capitalised
  assert.equal(L.cleanName(''), '');
  assert.equal(L.cleanName('    '), '');
  assert.equal(L.cleanName('1234'), '');
  assert.equal(L.cleanName('@#$%<>/'), '');
  assert.equal(L.cleanName('<b>Sam</b>'), 'bSamb');
  assert.equal(L.cleanName('Sam https://x.y'), 'Sam httpsxy');
  assert.equal(L.cleanName('  Jo\t\n Ann  '), 'Jo Ann');
  assert.equal(L.cleanName("D'Arcy-Lee"), "D'Arcy-Lee");
  assert.equal(L.cleanName('Zoë'), 'Zoë');
  assert.equal(L.cleanName('Łucja'), 'Łucja');
  assert.equal(L.cleanName('Ana 2 Bea'), 'Ana Bea'); // digit removed, then spaces collapse
  assert.equal(L.cleanName('a'.repeat(20)), 'a'.repeat(20));
  assert.equal(L.cleanName('a'.repeat(21)), 'a'.repeat(20));
  assert.equal(L.cleanName('Abcdefghijklmnopqrs tuv'), 'Abcdefghijklmnopqrs'); // cut at a space, end trimmed again
  assert.equal(L.cleanName('x'.repeat(500)).length, 20);
  assert.equal(L.cleanName(12), '');
});

test('R8: the message changes with every input', () => {
  const base = L.compose(D).message;
  for (const [k, v] of [['pkg', 'ten'], ['trans', 'Manual'], ['suburb', 'Glenelg'], ['day', 'Any day'], ['name', 'Kai']]) {
    assert.notEqual(L.compose({ ...D, [k]: v }).message, base, k);
  }
});

test('R9: encoding round trips and has no raw spaces', () => {
  const r = L.compose({ ...D, name: "Jo-Ann O'Neil" });
  assert.equal(decodeURIComponent(r.encoded), r.message);
  assert.ok(!r.encoded.includes(' '));
  assert.ok(!('link' in r));
});

test('R11: checklist branches', () => {
  assert.deepEqual(L.checklist({ ...D, pkg: 'ten', trans: 'Manual', suburb: 'Modbury' }), [
    'Reply with two times.',
    'Offer an instructor who teaches manual lessons.',
    'Suburb Modbury is in the example service area.',
    'Pack of 10 lessons. Confirm how payment works before the first lesson.',
  ]);
  assert.equal(L.checklist({ ...D, pkg: 'single' })[3], 'One lesson. Offer a time and mention the packs.');
});

test('R12 and R13: states, reply and checklist only after a send', () => {
  assert.equal(L.stateAfter([]), 'composing');
  assert.equal(L.stateAfter(undefined), 'composing');
  assert.equal(L.stateAfter(['open']), 'opened');
  assert.equal(L.stateAfter(['open', 'send']), 'sent');
  assert.equal(L.stateAfter(['open', 'close']), 'not_sent');
  assert.equal(L.stateAfter(['send']), 'composing'); // cannot send what was never opened
  assert.equal(L.stateAfter(['close']), 'composing');
  assert.equal(L.stateAfter(['open', 'send', 'close']), 'sent');
  assert.equal(L.stateAfter(['open', 'close', 'send']), 'not_sent');
  const opened = L.compose(D, ['open']);
  assert.equal(opened.state, 'opened');
  assert.deepEqual(opened.checklist, []);
  assert.equal(opened.reply, '');
  const closed = L.compose(D, ['open', 'close']);
  assert.deepEqual(closed.checklist, []);
  assert.equal(closed.reply, '');
  assert.equal(L.compose(D, ['open', 'send']).reply, L.REPLY_LISTED);
  assert.equal(L.compose({ ...D, suburb: L.OTHER }, ['open', 'send']).reply, L.REPLY_OTHER);
  for (const st of spec.states) assert.ok(L.STATE_LABEL[st] && !L.STATE_LABEL[st].includes('_'));
});

test('invalid inputs throw instead of composing a wrong message', () => {
  assert.throws(() => L.parts({ ...D, pkg: 'twenty' }), RangeError);
  assert.throws(() => L.parts({ ...D, trans: 'Electric' }), RangeError);
  assert.throws(() => L.parts({ ...D, suburb: 'Hahndorf' }), RangeError);
  assert.throws(() => L.parts({ ...D, day: 'Sundays' }), RangeError);
});

test('extreme name still gives a short, safe message', () => {
  const r = L.compose({ ...D, name: '<script>' + '9'.repeat(1000) + 'Ann' });
  assert.equal(r.name, 'scriptAnn');
  assert.ok(!/[<>0-9]/.test(r.parts[0].text));
});

// ── the sample run, and that the static example shows it ────────────────

test('sample run', () => {
  const want = spec.sample_run.results;
  const r = L.compose(D, ['open', 'send']);
  assert.equal(r.name, want.cleaned_name);
  assert.equal(r.message, want.message);
  assert.equal(r.length, want.message_length_characters);
  assert.equal(r.encoded, want.encoded_message);
  assert.equal(r.state, want.state_after_send);
  assert.deepEqual(r.checklist, want.school_checklist);
  assert.equal(r.reply, want.school_reply);
  assert.ok(want.example_price_shown.startsWith(r.price));
  const alt = spec.sample_run.alternates.somewhere_else;
  const a = L.compose({ ...D, ...alt.inputs_changed, pkg: 'single' }, ['open', 'send']);
  assert.equal(a.message, alt.message);
  assert.ok(a.checklist.includes(alt.school_checklist_extra));
  assert.equal(L.compose(D, ['open', 'close']).state, spec.sample_run.alternates.closed_without_sending.state);
});

test('the static example shows the sample run exactly', () => {
  const t = textOf(staticHtml);
  const want = spec.sample_run.results;
  const alt = spec.sample_run.alternates.somewhere_else;
  const must = [
    spec.sample_run.business, want.message, want.encoded_message, want.link_shape, want.school_reply,
    String(want.message_length_characters) + ' characters', '$350', '$75', '$650',
    ...want.school_checklist, alt.message, alt.school_checklist_extra, L.REPLY_OTHER,
    L.SENT_NOTE, L.CLOSED_NOTE, 'South Australia',
    ...Object.values(spec.sample_run.inputs).filter(Boolean),
    ...L.SUBURBS, ...L.DAYS,
  ];
  for (const s of must) assert.ok(t.includes(s), 'static example is missing: ' + s);
  for (const st of ['not_sent', 'composing', 'customer_prefill', 'R11']) assert.ok(!t.includes(st), 'internal key shown: ' + st);
  assert.ok(!/[\u2013\u2014]/.test(staticHtml), 'no en or em dashes');
  assert.ok(!/<form|<script|style=|hidden|<a /i.test(staticHtml));
});

test('no en or em dashes in the logic', () => {
  const src = readFileSync(fileURLToPath(new URL('./adelaide.logic.js', import.meta.url)), 'utf8');
  assert.ok(!/[\u2013\u2014]/.test(src));
});
