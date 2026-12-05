// node --test automation/pages/demos/travel-agencies.test.js
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import * as L from './travel-agencies.logic.js';

const spec = JSON.parse(readFileSync(fileURLToPath(new URL('../content/travel-agencies.workflow.json', import.meta.url)), 'utf8'));
const staticHtml = readFileSync(fileURLToPath(new URL('../content/travel-agencies.demo.html', import.meta.url)), 'utf8');
const unescape = (s) => s.replace(/&amp;/g, '&').replace(/&#39;/g, "'").replace(/&quot;/g, '"');
const textOf = (html) => unescape(html.replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();
const ALL = L.WHO.flatMap((w) => L.BUDGETS.flatMap((budget) => L.DATES.map((d) => ({ who: w.value, budget, date: d.value }))));
const msg = (id) => spec.messages.find((m) => m.id == id).text;
const byId = Object.fromEntries(spec.inputs.map((i) => [i.id, i]));

// ── spec agreement ──────────────────────────────────────────────────────

test('the trip is the spec sample run', () => {
  const s = spec.sample_run;
  assert.deepEqual(L.STOPS, s.inputs.stops);
  assert.equal(L.DEPARTURE, s.inputs.departure);
  assert.equal(s.inputs.flexibility, 'Plus or minus 3 days');
  assert.equal(L.totalNights(), s.results.total_nights);
  assert.equal(L.NAME, s.traveller_first_name);
});

test('choices are a subset of the spec, with its defaults', () => {
  for (const b of L.BUDGETS) assert.ok(byId.budget.options.includes(b), b);
  assert.equal(L.DEFAULTS.budget, byId.budget.default);
  const def = L.WHO.find((w) => w.value == L.DEFAULTS.who);
  assert.equal(def.adults, byId.adults.default);
  assert.equal(def.children, byId.children.default);
  for (const w of L.WHO) assert.ok(w.adults >= 1 && w.children <= byId.children.max);
  assert.equal(L.DEFAULTS.date, byId.departure.default);
});

test('the messages are word for word the spec messages', () => {
  assert.equal(L.ACK, msg('ack_received'));
  assert.equal(L.ASK, msg('ask_missing'));
});

// ── rules ───────────────────────────────────────────────────────────────

test('R9: plus or minus 3 days window', () => {
  assert.equal('Leave ' + L.flexWindow('2027-09-18'), spec.sample_run.results.window);
  assert.equal(L.flexWindow('2027-11-05'), 'between Tue 2 Nov 2027 and Mon 8 Nov 2027');
});

test('R8: budget check, exactly 150 is not flagged', () => {
  assert.equal(L.tight('Under $3,000', 2, 10), false, '3000 / 20 = 150');
  assert.equal(L.tight('Under $3,000', 3, 10), true);
  assert.equal(L.tight('$3,000 to $6,000', 2, 20), false);
  assert.equal(L.tight('Under $3,000', 2, 21), true);
  assert.equal(L.tight('Over $10,000', 9, 30), false);
  assert.equal(L.tight('Not sure yet', 9, 30), false);
  assert.equal(L.tight('Under $3,000', 0, 10), false);
  assert.equal(L.tight('Under $3,000', 2, 0), false);
});

test('R7: open questions in spec order', () => {
  const ids = (who, budget) => L.questions(L.WHO.find((w) => w.value == who), budget, 10).map((q) => q.id);
  assert.deepEqual(ids('2 adults', '$6,000 to $10,000'), []);
  assert.deepEqual(ids('2 adults', 'Under $3,000'), []);
  assert.deepEqual(ids('2 adults', 'Not sure yet'), ['budget']);
  assert.deepEqual(ids('2 adults, 1 child', '$6,000 to $10,000'), ['ages']);
  assert.deepEqual(ids('2 adults, 1 child', 'Under $3,000'), ['ages', 'tight']);
  assert.deepEqual(ids('2 adults, 2 children', 'Not sure yet'), ['ages', 'budget']);
});

// ── the result ──────────────────────────────────────────────────────────

test('sample run: brief ready, ask for the children\'s ages', () => {
  const r = L.result(L.DEFAULTS);
  assert.equal(r.trip, '10 nights for 3 travellers');
  assert.equal(r.when, 'Sam can ' + spec.sample_run.results.window.replace(/^Leave/, 'leave') + '.');
  assert.equal(r.outcome, 'Brief ready, one question to ask');
  assert.equal(r.detail, "You need the children's ages before options can be priced.");
  assert.ok(spec.sample_run.results.notes[0].endsWith('before options can be priced'), 'spec note wording');
  assert.equal(r.office, "Ask Sam for the children's ages.");
  assert.equal(r.text, 'Hi Sam, Example Travel Co here. We have your trip brief: 10 nights across 3 stops, leaving around Sat 18 Sep 2027. A consultant will look at it and come back with options. This was a brief only. Nothing has been booked or held.');
});

test('nothing missing: start on the options', () => {
  const r = L.result({ ...L.DEFAULTS, who: '2 adults' });
  assert.equal(r.outcome, 'Brief ready to quote');
  assert.equal(r.office, 'Start on the options.');
  assert.equal(L.result({ ...L.DEFAULTS, who: '2 adults', budget: 'Under $3,000' }).outcome, 'Brief ready to quote');
});

test('tight budget and children: two questions', () => {
  const r = L.result({ ...L.DEFAULTS, who: '2 adults, 2 children', budget: 'Under $3,000' });
  assert.equal(r.trip, '10 nights for 4 travellers');
  assert.equal(r.outcome, 'Brief ready, two questions to ask');
  assert.match(r.detail, /below \$150 a person a night, an example check/);
  assert.equal(r.office, "Ask Sam for the children's ages and a confirmed budget.");
});

test('budget not sure: ask for a rough budget', () => {
  const r = L.result({ ...L.DEFAULTS, who: '2 adults', budget: 'Not sure yet' });
  assert.equal(r.outcome, 'Brief ready, one question to ask');
  assert.equal(r.office, 'Ask Sam for a rough budget.');
});

test('R6: no departure date blocks the brief and asks for it', () => {
  for (const w of L.WHO) for (const budget of L.BUDGETS) {
    const r = L.result({ who: w.value, budget, date: 'none' });
    assert.equal(r.outcome, 'Brief not ready yet');
    assert.equal(r.when, 'Sam has not said when to leave.');
    assert.equal(r.text, 'Hi Sam, thanks for your brief. One thing before we can start: the date you would like to leave. Reply to this email with it and we will carry on.');
    assert.equal(r.office, 'Nothing until Sam replies.');
  }
});

test('unknown input falls back to the defaults', () => {
  assert.deepEqual(L.result({}), L.result(L.DEFAULTS));
  assert.deepEqual(L.result({ who: '9 adults', budget: 'Free', date: '2027-02-30' }), L.result(L.DEFAULTS));
});

test('every combination gives short, complete sentences with no dashes', () => {
  const seen = new Set();
  for (const input of ALL) {
    const r = L.result(input);
    for (const k of ['trip', 'when', 'text', 'outcome', 'detail', 'office', 'say']) {
      assert.ok(r[k] && !/[{}]|undefined|NaN/.test(r[k]), `${k} for ${JSON.stringify(input)}`);
      assert.ok(!/[–—]/.test(r[k]));
    }
    assert.ok(r.detail.split(/\s+/).length <= 25);
    assert.ok(/\.$/.test(r.office));
    seen.add(r.outcome);
  }
  assert.equal(ALL.length, 18);
  assert.deepEqual([...seen].sort(), ['Brief not ready yet', 'Brief ready to quote', 'Brief ready, one question to ask', 'Brief ready, two questions to ask']);
});

// ── the static example ──────────────────────────────────────────────────

test('the static example is the default result, word for word', () => {
  const r = L.result(L.DEFAULTS);
  const outs = [...staticHtml.matchAll(/data-dm-out="(\w+)">([^<]*)</g)];
  assert.deepEqual(outs.map((m) => m[1]).sort(), ['detail', 'office', 'outcome', 'text', 'trip', 'when']);
  for (const [, k, v] of outs) assert.equal(unescape(v), r[k], k);
});

test('the static buttons are the logic choices, defaults checked', () => {
  const groups = Object.fromEntries([...staticHtml.matchAll(/data-dm-key="(\w+)">([\s\S]*?)<\/div>/g)].map((m) => [m[1], m[2]]));
  const want = { who: L.WHO.map((w) => [w.value, w.label]), budget: L.BUDGETS.map((b) => [b, L.BUDGET_LABELS[b]]), date: L.DATES.map((d) => [d.value, d.label]) };
  assert.deepEqual(Object.keys(groups).sort(), Object.keys(want).sort());
  for (const [k, opts] of Object.entries(want)) {
    const btns = [...groups[k].matchAll(/aria-checked="(true|false)" tabindex="(0|-1)" data-dm-value="([^"]+)">([^<]+)</g)];
    assert.deepEqual(btns.map((b) => [b[3], unescape(b[4])]), opts, k);
    assert.deepEqual(btns.filter((b) => b[1] == 'true').map((b) => b[3]), [L.DEFAULTS[k]], k);
    for (const b of btns) assert.equal(b[2], b[1] == 'true' ? '0' : '-1');
  }
});

test('static example keeps to the simple pattern', () => {
  const words = textOf(staticHtml).split(' ').length;
  assert.ok(words >= 90 && words <= 160, words + ' words');
  assert.match(staticHtml, /^<div class="dm-root dm-s" id="dm-travel-agencies" data-demo="travel-agencies" data-pattern="simple">/);
  assert.equal((staticHtml.match(/class="dm-s-step"/g) || []).length, 3);
  assert.ok(textOf(staticHtml).includes('Example with made-up details. Nothing is sent or saved.'));
  assert.ok(!/data-dm-run|<form|<input|<select|\shidden|style=|[–—]/.test(staticHtml));
  for (const cl of staticHtml.matchAll(/class="([^"]+)"/g)) for (const c of cl[1].split(' ')) assert.match(c, /^dm/);
  for (const id of staticHtml.matchAll(/\sid="([^"]+)"/g)) assert.match(id[1], /^dm-travel-agencies/);
});
