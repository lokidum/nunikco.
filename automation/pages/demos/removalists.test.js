// node --test automation/pages/demos/removalists.test.js
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import * as L from './removalists.logic.js';
import { weekday } from './kit.js';

const spec = JSON.parse(readFileSync(fileURLToPath(new URL('../content/removalists.workflow.json', import.meta.url)), 'utf8'));
const staticHtml = readFileSync(fileURLToPath(new URL('../content/removalists.demo.html', import.meta.url)), 'utf8');
const unescape = (s) => s.replace(/&amp;/g, '&').replace(/&#39;/g, "'").replace(/&quot;/g, '"');
const textOf = (html) => unescape(html.replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();
const ALL = L.ACCESS.flatMap((access) => L.BULKY.flatMap((bulky) => L.DATES.map((date) => ({ access, bulky, date }))));
const byId = Object.fromEntries(spec.inputs.map((i) => [i.id, i]));

// ── spec agreement ──────────────────────────────────────────────────────

test('every button maps to options the spec has', () => {
  for (const a of L.ACCESS) {
    assert.ok(byId.pickup_level.options.includes(L.ACCESS_SPEC[a].level), a);
    assert.ok(byId.pickup_parking.options.includes(L.ACCESS_SPEC[a].parking), a);
  }
  for (const b of L.BULKY.slice(1)) assert.ok(byId.bulky.options.includes(b), b);
  for (const d of L.DATES) assert.ok(byId.tied.options.includes(L.DATE_SPEC[d]), d);
  assert.equal(L.MOVE_DATE, byId.move_date.default);
  assert.equal(L.NAME, spec.sample_run.customer_first_name);
});

test('the example move date is a weekday, so R8 adds no weekend note', () => {
  assert.ok(![0, 6].includes(weekday(L.MOVE_DATE)));
  assert.equal(L.day(L.MOVE_DATE), spec.sample_run.results.move_date_display);
});

test('the three emails are word for word the spec messages', () => {
  const m = Object.fromEntries(spec.messages.map((x) => [x.id, x.text]));
  assert.equal(L.MESSAGES.ready, m.ready_message);
  assert.equal(L.MESSAGES.confirm, m.confirm_message);
  assert.equal(L.MESSAGES.photos, m.photo_message);
});

test('the verdicts are the spec R9 wording', () => {
  for (const v of Object.values(L.VERDICTS)) assert.ok(spec.rules.find((r) => r.startsWith('R9.')).includes("'" + v + "'"), v);
});

// ── the rules ───────────────────────────────────────────────────────────

test('R9: 0 checks ready, 1 or 2 confirm, 3 or more photos', () => {
  assert.equal(L.tierFor(0), 'ready');
  assert.equal(L.tierFor(1), 'confirm');
  assert.equal(L.tierFor(2), 'confirm');
  assert.equal(L.tierFor(3), 'photos');
  assert.equal(L.tierFor(4), 'photos');
});

test('R6 and R7: access and bulky checks, bulky with stairs adds one more', () => {
  const keys = (i) => L.checks(i).map((c) => c.key);
  assert.deepEqual(keys({ access: 'Easy access', bulky: 'None', date: 'Flexible' }), []);
  assert.deepEqual(keys({ access: 'Stairs inside', bulky: 'None', date: 'Flexible' }), ['stairs']);
  assert.deepEqual(keys({ access: 'Lift', bulky: 'Piano', date: 'Flexible' }), ['lift', 'bulky']);
  assert.deepEqual(keys({ access: 'Restricted parking', bulky: 'None', date: 'Flexible' }), ['restricted']);
  assert.deepEqual(keys({ access: 'Stairs inside', bulky: 'Piano', date: 'Flexible' }), ['stairs', 'bulky', 'bulky_stairs']);
  assert.deepEqual(keys({ access: 'Stairs inside', bulky: 'Pool table', date: 'Settlement day' }), ['stairs', 'bulky', 'bulky_stairs', 'date_tied']);
});

test('R10: photo topics leave out the settlement date', () => {
  const r = L.result({ access: 'Stairs inside', bulky: 'Piano', date: 'Settlement day' });
  assert.equal(r.tier, 'photos');
  assert.ok(!/settlement/.test(r.text));
  const c = L.result({ access: 'Lift', bulky: 'None', date: 'Settlement day' });
  assert.equal(c.text, 'Hi Tanvi, thanks for your move brief. Before we send a written quote we need to confirm: the lift at pick-up; your settlement or lease date. We will contact you to go through them.');
});

// ── the result ──────────────────────────────────────────────────────────

test('default: stairs and a piano, three checks, photos first', () => {
  const r = L.result(L.DEFAULTS);
  assert.equal(r.count, 'three things to check: the stairs, the piano and the piano on the stairs');
  assert.equal(r.outcome, 'Ask for photos or a video walk-through first');
  assert.equal(r.text, 'Hi Tanvi, thanks for your move brief. To quote properly we would like photos or a short video of: the stairs at pick-up; your bulky items (Piano). Reply with them when you can. Nothing is booked yet.');
  assert.equal(r.office, 'Phone Tanvi if no photos come after one follow-up.');
});

test('easy access, nothing bulky, flexible: ready, the quote goes out', () => {
  const r = L.result({ access: 'Easy access', bulky: 'None', date: 'Flexible' });
  assert.equal(r.count, 'nothing to check');
  assert.equal(r.outcome, 'Ready to quote from this brief');
  assert.equal(r.text, 'Hi Tanvi, thanks for your move brief. We have what we need and will send a written quote for Fri 14 May 2027.');
  assert.equal(r.office, 'Send the written quote.');
});

test('one or two checks: a call, worded for one or for both', () => {
  const one = L.result({ access: 'Restricted parking', bulky: 'None', date: 'Flexible' });
  assert.equal(one.count, 'one thing to check: truck parking');
  assert.equal(one.office, 'Call Tanvi to go through it.');
  assert.match(one.detail, /the flagged item with/);
  const two = L.result({ access: 'Easy access', bulky: 'Pool table', date: 'Settlement day' });
  assert.equal(two.count, 'two things to check: the pool table and the settlement date');
  assert.equal(two.office, 'Call Tanvi to go through them.');
  assert.match(two.detail, /both flagged items/);
});

test('unknown input falls back to the defaults', () => {
  assert.deepEqual(L.result({}), L.result(L.DEFAULTS));
  assert.deepEqual(L.result({ access: 'Helicopter', bulky: 'Boat', date: 'Never' }), L.result(L.DEFAULTS));
});

test('every combination gives a complete, consistent result with no dashes', () => {
  const tiers = new Set();
  for (const input of ALL) {
    const r = L.result(input);
    tiers.add(r.tier);
    for (const k of ['count', 'text', 'outcome', 'detail', 'office', 'say']) {
      assert.ok(r[k] && !/[{}]|undefined/.test(r[k]), `${k} for ${JSON.stringify(input)}`);
      assert.ok(!/[–—]/.test(r[k]));
    }
    const n = L.checks(input).length;
    assert.equal(r.tier, L.tierFor(n));
    assert.equal(r.outcome, L.VERDICTS[r.tier]);
    if (r.tier == 'photos') assert.ok(/short video of: \S/.test(r.text), 'photo topics are never empty');
    if (input.bulky != 'None' && r.tier != 'ready') assert.ok(r.text.includes('(' + input.bulky + ')'));
    assert.ok(r.detail.split(/\s+/).length <= 25);
    assert.ok(!/cubic|truck size|\$|price/i.test(r.text + r.detail + r.office), 'R14: no volumes or prices');
  }
  assert.deepEqual([...tiers].sort(), ['confirm', 'photos', 'ready']);
});

// ── the static example ──────────────────────────────────────────────────

test('the static example is the default result, word for word', () => {
  const r = L.result(L.DEFAULTS);
  const outs = [...staticHtml.matchAll(/data-dm-out="(\w+)">([^<]*)</g)];
  assert.deepEqual(outs.map((m) => m[1]).sort(), ['count', 'detail', 'office', 'outcome', 'text']);
  for (const [, k, v] of outs) assert.equal(unescape(v), r[k], k);
});

test('the static buttons are the logic choices, defaults checked', () => {
  const groups = Object.fromEntries([...staticHtml.matchAll(/data-dm-key="(\w+)">([\s\S]*?)<\/div>/g)].map((m) => [m[1], m[2]]));
  const want = { access: L.ACCESS, bulky: L.BULKY, date: L.DATES };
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
  assert.match(staticHtml, /^<div class="dm-root dm-s" id="dm-removalists" data-demo="removalists" data-pattern="simple">/);
  assert.equal((staticHtml.match(/class="dm-s-step"/g) || []).length, 3);
  assert.ok(textOf(staticHtml).includes('Example with made-up details. Nothing is sent or saved.'));
  assert.ok(/example rules, you set your own/.test(staticHtml));
  assert.ok(!/data-dm-run|<form|<input|<select|\shidden|style=|[–—]/.test(staticHtml));
  for (const cl of staticHtml.matchAll(/class="([^"]+)"/g)) for (const c of cl[1].split(' ')) assert.match(c, /^dm/);
  for (const id of staticHtml.matchAll(/\sid="([^"]+)"/g)) assert.match(id[1], /^dm-removalists/);
});
