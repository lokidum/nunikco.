// node --test automation/pages/demos/cleaning.test.js
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import * as L from './cleaning.logic.js';

const read = (p) => readFileSync(fileURLToPath(new URL(p, import.meta.url)), 'utf8');
const spec = JSON.parse(read('../content/cleaning.workflow.json'));
const staticHtml = read('../content/cleaning.demo.html');
const decode = (s) => s.replace(/&amp;/g, '&').replace(/&#39;|&apos;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>');
const textOf = (html) => decode(html.replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ');
const flat = (s) => s.replace(/\s+/g, ' ');
const input = (id) => spec.inputs.find((x) => x.id == id);

// ── the spec's word-for-word lists ─────────────────────────────────────

test('option lists and defaults match the spec word for word', () => {
  const lists = { service: L.SERVICES, bedrooms: L.BEDROOMS, bathrooms: L.BATHROOMS, storeys: L.STOREYS, area: L.AREAS,
    toilets: L.TOILETS, key: L.KEYS, alarm: L.ALARMS, pets: L.PETS, parking: L.PARKING, state: L.STATES };
  for (const [id, list] of Object.entries(lists)) assert.deepEqual(list, input(id).options, id);
  for (const id of Object.keys(L.DEFAULTS)) {
    const x = input(id);
    if (x.default !== undefined) assert.deepEqual(L.DEFAULTS[id], x.default, id);
  }
  const f = input('frequency');
  L.SERVICES.forEach((s, i) => {
    assert.deepEqual(L.FREQUENCIES[i], f.options_by_service[s]);
    assert.equal(L.FREQUENCY_DEFAULTS[i], f.default_by_service[s]);
    assert.deepEqual(L.ADDONS[i], input('addons').options_by_service[s]);
  });
  assert.equal(L.DEFAULTS.frequency, f.default_by_service[L.DEFAULTS.service]);
});

test('question, note and message wording match the spec word for word', () => {
  assert.deepEqual(L.Q, spec.question_wording);
  assert.deepEqual(L.NOTES, spec.note_wording);
  for (const m of spec.messages) assert.equal(L.MESSAGES[m.id], m.text, m.id);
  assert.ok(spec.rules.find((r) => r.startsWith('R10')).includes(L.STATE_CAVEAT));
});

test('the sample run is the defaults', () => {
  const s = spec.sample_run.inputs;
  for (const k of Object.keys(s)) assert.deepEqual(L.DEFAULTS[k], s[k], k);
});

// ── test vectors (binding) ──────────────────────────────────────────────

spec.test_vectors.forEach((v, i) => {
  test(`test vector ${i + 1}: ${v.inputs.service}, ${v.expected.status}`, () => {
    const r = L.run(v.inputs);
    assert.equal(r.size, v.expected.size);
    assert.equal(r.frequency, v.expected.frequency);
    assert.deepEqual(r.addons, v.expected.addons);
    assert.equal(r.status, v.expected.status);
    assert.deepEqual(r.questions, v.expected.questions);
    assert.deepEqual(r.notes, v.expected.notes);
    assert.equal(r.brief, v.expected.brief);
  });
});

test('sample run and alternates', () => {
  const r = L.run(spec.sample_run.inputs);
  const x = spec.sample_run.results;
  assert.equal(r.brief, spec.sample_run.brief);
  assert.equal(r.size, x.size);
  assert.deepEqual(r.questions, x.questions);
  assert.deepEqual(r.notes, x.notes);
  assert.equal(r.status, x.status);
  for (const [name, alt] of Object.entries(spec.sample_run.alternates)) assert.equal(L.run(alt.inputs).status, alt.status, name);
});

// ── rules ───────────────────────────────────────────────────────────────

test('R2: frequency outside the type list becomes the type default', () => {
  assert.equal(L.run({ service: 'End of lease clean', frequency: 'Weekly' }).frequency, 'One-off');
  assert.equal(L.run({ service: 'Commercial clean', frequency: 'Fortnightly' }).frequency, 'Three nights a week');
  assert.equal(L.run({ service: 'Commercial clean', frequency: 'Weekly' }).frequency, 'Weekly');
  assert.equal(L.run({ service: 'Regular home clean' }).frequency, 'Fortnightly');
});

test('R3: invalid, missing and wrong-typed answers fall back to the R3 defaults', () => {
  const r = L.run({ service: 'End of lease clean', bedrooms: '7', bathrooms: 0, storeys: null, key: 'Under the mat', alarm: '', pets: 'Goat', parking: undefined, state: 'Tasmania' });
  assert.equal(r.size, '2 bedrooms, 1 bathroom, one storey');
  assert.equal(r.inputs.key, 'Someone on site');
  assert.equal(r.inputs.alarm, 'No alarm');
  assert.equal(r.inputs.pets, 'No pets');
  assert.equal(r.inputs.parking, 'Driveway or on-site');
  assert.equal(r.inputs.state, 'Another state or territory');
  const c = L.run({ service: 'Commercial clean', area: 'Huge', toilets: '12' });
  assert.equal(c.size, 'Under 100 square metres, 1 to 2 toilets');
});

test('R3: options are matched exactly, not by case or spacing', () => {
  assert.equal(L.run({ bedrooms: '5 OR MORE' }).inputs.bedrooms, '2');
  assert.equal(L.run({ key: ' Someone on site' }).inputs.key, 'Someone on site');
  assert.equal(L.run({ bedrooms: 3 }).inputs.bedrooms, '2'); // a number is not the option '3'
});

test('empty and missing input: an unknown type reads as Regular home clean with fallbacks', () => {
  for (const x of [undefined, null, {}, { service: 'Window cleaning' }]) {
    const r = L.run(x);
    assert.equal(r.inputs.service, 'Regular home clean');
    assert.equal(r.size, '2 bedrooms, 1 bathroom, one storey');
    assert.equal(r.status, 'Ready to quote');
    assert.deepEqual(r.questions, []);
    assert.match(r.brief, /\nAdd-ons: None\n/);
    assert.match(r.brief, /\nAsk before quoting:\nNothing outstanding\.\n/);
  }
});

test('R3: inputs that do not apply are ignored', () => {
  const home = L.run({ ...L.DEFAULTS, area: 'Over 1000 square metres', toilets: '6 or more', state: 'NSW' });
  assert.equal(home.status, 'Quote after answers');
  assert.doesNotMatch(home.brief, /State:|toilets|NSW/);
  const com = L.run({ ...L.DEFAULTS, service: 'Commercial clean', bedrooms: '5 or more', bathrooms: '4 or more', storeys: 'Three or more storeys', pets: 'Cat' });
  assert.equal(com.inputs.pets, 'No pets');
  assert.doesNotMatch(com.brief, /Pets:|bedroom|height/);
  assert.notEqual(com.status, 'Photos or visit first');
  assert.ok(!com.questions.includes(L.Q.height));
});

test('R4: add-ons not offered are dropped, the rest print in list order, duplicates once', () => {
  const r = L.run({ addons: ['Inside cupboards', 'Blinds', 'Inside oven', 'Inside oven', 42] });
  assert.deepEqual(r.addons, ['Inside oven', 'Inside cupboards']);
  assert.match(r.brief, /\nAdd-ons: Inside oven, Inside cupboards\n/);
  assert.deepEqual(L.run({ addons: 'Inside oven' }).addons, []);
  assert.deepEqual(L.run({ service: 'End of lease clean', addons: L.ADDONS[1].slice().reverse() }).addons, L.ADDONS[1]);
});

test('R5: every bedroom and bathroom label', () => {
  const beds = ['Studio', '1 bedroom', '2 bedrooms', '3 bedrooms', '4 bedrooms', '5 or more bedrooms'];
  const baths = ['1 bathroom', '2 bathrooms', '3 bathrooms', '4 or more bathrooms'];
  L.BEDROOMS.forEach((b, i) => assert.ok(L.run({ bedrooms: b }).size.startsWith(beds[i] + ', ')));
  L.BATHROOMS.forEach((b, i) => assert.equal(L.run({ bedrooms: 'Studio', bathrooms: b, storeys: 'Three or more storeys' }).size, 'Studio, ' + baths[i] + ', three or more storeys'));
  L.AREAS.forEach((a) => L.TOILETS.forEach((t) => assert.equal(L.run({ service: 'Commercial clean', area: a, toilets: t }).size, a + ', ' + t + ' toilets')));
});

test('R6: status boundaries', () => {
  const base = { ...L.DEFAULTS, key: 'Someone on site', alarm: 'No alarm', pets: 'No pets', parking: 'Driveway or on-site', addons: [] };
  assert.equal(L.run(base).status, 'Ready to quote');
  assert.equal(L.run({ ...base, bedrooms: '4', bathrooms: '3' }).status, 'Ready to quote');
  assert.equal(L.run({ ...base, bedrooms: '5 or more' }).status, 'Photos or visit first');
  assert.equal(L.run({ ...base, bathrooms: '4 or more' }).status, 'Photos or visit first');
  assert.equal(L.run({ ...base, storeys: 'Three or more storeys' }).status, 'Quote after answers');
  const com = { ...base, service: 'Commercial clean' };
  assert.equal(L.run({ ...com, area: '300 to 1000 square metres' }).status, 'Quote after answers'); // the site question is always asked
  assert.equal(L.run({ ...com, area: 'Over 1000 square metres' }).status, 'Photos or visit first');
  for (const v of spec.test_vectors) assert.doesNotMatch(L.run(v.inputs).brief, /\$|\bhours? of\b|\bminutes?\b/);
});

test('R7: alarm questions depend on who is on site', () => {
  const q = (key, alarm) => L.run({ key, alarm, pets: 'No pets', parking: 'Driveway or on-site', addons: [] }).questions;
  assert.deepEqual(q('Someone on site', 'Alarm, customer disarms'), []);
  assert.deepEqual(q('Someone on site', 'No alarm'), []);
  assert.deepEqual(q('Someone on site', 'Alarm, code supplied to us'), [L.Q.alarm_code]);
  assert.deepEqual(q('Key supplied to us', 'Alarm, customer disarms'), [L.Q.key['Key supplied to us'], L.Q.alarm_disarm]);
});

test('R7: every question type, fixed order, numbered without gaps', () => {
  const r = L.run({ service: 'Regular home clean', bedrooms: '5 or more', bathrooms: '4 or more', storeys: 'Three or more storeys',
    key: 'Lockbox or hidden key', alarm: 'Alarm, customer disarms', pets: 'Other animal', parking: 'Paid or building visitor parking', addons: ['Interior windows'] });
  assert.deepEqual(r.questions, [L.Q.key['Lockbox or hidden key'], L.Q.alarm_disarm, L.Q.pets['Other animal'],
    L.Q.parking['Paid or building visitor parking'], L.Q.size_home, L.Q.height, L.Q.addons_recurring]);
  r.questions.forEach((q, i) => assert.ok(r.brief.includes('\n' + (i + 1) + '. ' + q + '\n')));
  assert.equal(r.status, 'Photos or visit first');
  // End of lease never asks the every-visit question, whatever add-ons are chosen.
  assert.ok(!L.run({ service: 'End of lease clean', addons: L.ADDONS[1] }).questions.includes(L.Q.addons_recurring));
  // Carpet area question only for Commercial.
  assert.ok(!L.run({ service: 'End of lease clean', addons: ['Carpet steam clean'] }).questions.includes(L.Q.commercial_carpet));
  for (const st of L.STATES) assert.equal(L.run({ service: 'End of lease clean', state: st }).questions.at(-1), L.Q.eol_state[st]);
});

test('R7: each question is tagged with the part that raised it', () => {
  const r = L.run(spec.test_vectors[4].inputs);
  assert.deepEqual(r.asks.map((a) => a.part), ['access', 'access', 'access', 'job', 'addons', 'addons', 'job']);
  assert.deepEqual(L.countByPart(r), { access: 3, job: 2, addons: 2 });
  assert.deepEqual(L.countByPart(L.run(spec.test_vectors[1].inputs)), { access: 1, state: 3 });
  for (const v of spec.test_vectors) {
    const x = L.run(v.inputs);
    assert.equal(x.lines.map((l) => l.text).join('\n'), x.brief);
    const ids = L.partsFor(x.inputs.service).map((p) => p.id);
    for (const l of x.lines) assert.ok(l.part == '' || ids.includes(l.part), l.text);
  }
});

test('R1: five parts for end of lease, four otherwise', () => {
  assert.deepEqual(L.partsFor('End of lease clean').map((p) => p.name), ['Job', 'Frequency', 'Access', 'Add-ons', 'State']);
  assert.deepEqual(L.partsFor('Commercial clean').map((p) => p.name), ['Job', 'Frequency', 'Access', 'Add-ons']);
});

test('changing the type resets frequency and drops add-ons the new type does not offer', () => {
  let s = { ...L.DEFAULTS, frequency: 'Weekly', addons: ['Inside oven', 'Interior windows', 'Inside fridge'] };
  s = L.changeService(s, 'End of lease clean');
  assert.equal(s.frequency, 'One-off');
  assert.deepEqual(s.addons, ['Inside oven', 'Interior windows']);
  s = L.changeService(s, 'Commercial clean');
  assert.equal(s.frequency, 'Three nights a week');
  assert.deepEqual(s.addons, ['Interior windows']);
  s = L.changeService(s, 'Regular home clean');
  assert.equal(s.frequency, 'Fortnightly');
  assert.deepEqual(s.addons, ['Interior windows']);
  assert.equal(s.bedrooms, '3'); // size answers are kept for when the type comes back
});

// ── messages ────────────────────────────────────────────────────────────

test('messages fill every placeholder', () => {
  const r = L.run(spec.sample_run.inputs);
  const m = L.messages(r, 'Sam');
  assert.equal(m.enquiry_received, 'Hi Sam, thanks for the details. Example Cleaning Co. will confirm 5 things before quoting. We will not guess at the rest.');
  assert.equal(m.questions_follow_up, 'Hi Sam, to quote your regular home clean we need to confirm: ' + r.questions.join(' ').slice(0, -1) + '. Reply to this message with the answers.');
  assert.ok(!m.questions_follow_up.includes('..'));
  assert.equal(m.photos_request, spec.messages[2].text.replace('{first_name}', 'Sam'));
  for (const v of spec.test_vectors) for (const t of Object.values(L.messages(L.run(v.inputs), 'Sam'))) assert.doesNotMatch(t, /[{}]/);
});

// ── the static example agrees with the logic ────────────────────────────

test('static example shows the sample brief, messages, every option chosen and the failure paths', () => {
  const r = L.run(spec.sample_run.inputs);
  const pre = staticHtml.match(/<pre[^>]*>([\s\S]*?)<\/pre>/);
  assert.ok(pre, 'the brief is in a <pre>');
  assert.equal(decode(pre[1]), spec.sample_run.brief);
  const text = textOf(staticHtml);
  const m = L.messages(r, 'Sam');
  for (const t of [m.enquiry_received, m.questions_follow_up]) assert.ok(text.includes(flat(t)), t.slice(0, 50));
  const large = L.messages(L.run(spec.sample_run.alternates.large_home.inputs), 'Sam');
  assert.ok(text.includes(large.photos_request));
  for (const v of Object.values(spec.sample_run.inputs)) for (const x of [].concat(v)) assert.ok(text.includes(x), x);
  assert.ok(text.includes(L.STATE_CAVEAT));
  for (const st of L.STATES) assert.ok(text.includes(flat(L.Q.eol_state[st])), st);
  for (const st of L.STATUSES) assert.ok(text.includes(st), st);
  for (const p of spec.steps) assert.ok(p.n >= 1);
  assert.ok(text.includes('Example Cleaning Co.'));
  assert.doesNotMatch(staticHtml, /[\u2013\u2014]|style=|<form|<script|<[^>]*\shidden[\s>=]|<template|<noscript|href="#/);
  for (const c of staticHtml.match(/class="([^"]+)"/g).flatMap((x) => x.slice(7, -1).split(' '))) assert.ok(c.startsWith('dm-'), c);
  for (const id of (staticHtml.match(/id="([^"]+)"/g) || [])) assert.ok(id.startsWith('id="dm-cleaning'), id);
});

test('no dashes in any wording', () => {
  const all = JSON.stringify([L.Q, L.NOTES, L.MESSAGES, L.SERVICES, L.ADDONS, L.FREQUENCIES]);
  assert.doesNotMatch(all, /[\u2013\u2014]/);
});

// ── fixes after QA ─────────────────────────────────────────────────────

test('copy label says Copied only while the brief is unchanged since the copy (S2)', () => {
  const before = L.run(L.DEFAULTS);
  assert.equal(L.copyLabel(null, before.brief), 'Copy the brief');
  assert.equal(L.copyLabel(before.brief, before.brief), 'Copied');
  const after = L.run({ ...L.DEFAULTS, alarm: 'No alarm' });
  assert.notEqual(after.brief, before.brief);
  assert.equal(L.copyLabel(before.brief, after.brief), 'Copy the brief');
  // Changing back to the copied answers makes the clipboard match again.
  assert.equal(L.copyLabel(before.brief, L.run(L.DEFAULTS).brief), 'Copied');
  assert.equal(L.copyLabel('', ''), 'Copied');
  assert.equal(L.copyLabel(undefined, ''), 'Copy the brief');
});

test('brief summary for the narrow-screen line (S3)', () => {
  assert.equal(L.briefSummary(L.run(L.DEFAULTS)), 'Brief now: Quote after answers, 5 questions to ask.');
  const ready = L.run({ service: 'Regular home clean', bedrooms: 'Studio', bathrooms: '1', storeys: 'One storey', key: 'Someone on site', alarm: 'No alarm', pets: 'No pets', parking: 'Driveway or on-site', addons: [] });
  assert.equal(L.briefSummary(ready), 'Brief now: Ready to quote, nothing to ask.');
  const one = L.run({ ...L.DEFAULTS, key: 'Someone on site', alarm: 'No alarm', pets: 'No pets', parking: 'Driveway or on-site', addons: ['Inside oven'] });
  assert.equal(L.briefSummary(one), 'Brief now: Quote after answers, 1 question to ask.');
  assert.ok(!/[\u2013\u2014]/.test(L.briefSummary(one)));
});
