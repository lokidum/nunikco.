// node --test automation/pages/demos/scratch-and-dent.test.js
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import * as L from './scratch-and-dent.logic.js';

const spec = JSON.parse(readFileSync(fileURLToPath(new URL('../content/scratch-and-dent.workflow.json', import.meta.url)), 'utf8'));
const staticHtml = readFileSync(fileURLToPath(new URL('../content/scratch-and-dent.demo.html', import.meta.url)), 'utf8');
const unescape = (s) => s.replace(/&amp;/g, '&').replace(/&#39;/g, "'").replace(/&quot;/g, '"');
const textOf = (html) => unescape(html.replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();
const ALL = L.DAMAGES.flatMap((damage) => L.SENDS.map((sends) => ({ damage, sends })));
const msg = (key) => spec.messages.find((m) => m.key == key).text;

// ── rules R2 to R7 against the spec test vectors ────────────────────────

for (const v of spec.test_vectors) {
  test(`spec ${v.name}: percent, missing, retake and status`, () => {
    const e = L.evaluate(v.inputs.damage, v.inputs.done, v.inputs.quality);
    assert.deepEqual(e.required, v.expect.required);
    assert.equal(e.percent, v.expect.percent);
    assert.deepEqual(e.missing, v.expect.missing);
    assert.deepEqual(e.retake, v.expect.retake);
    assert.equal(e.status, v.expect.status);
  });
  const first = v.expect.messages && v.expect.messages[0];
  if (first && ['hold', 'ask_missing', 'retake'].includes(first.key)) {
    test(`spec ${v.name}: the text is word for word`, () => {
      const e = L.evaluate(v.inputs.damage, v.inputs.done, v.inputs.quality);
      assert.equal(L.message(v.inputs.damage, v.inputs.panel, v.inputs.quality, e), first.text);
    });
  }
}

test('R3: only whole numbers 1 to 6 count, once each, in order', () => {
  assert.deepEqual(L.cleanDone([3, 3, 9, 0, 'x', 2, 1.5, -1]), [2, 3]);
  assert.deepEqual(L.cleanDone(undefined), []);
});

test('R4: percent rounds down, so 100 only when complete', () => {
  assert.equal(L.evaluate('Dent and scratch', [1, 2, 3, 4, 5], L.SHARP).percent, 83);
  assert.equal(L.evaluate('Dent and scratch', [1, 2, 3], L.SHARP).percent, 50);
  assert.equal(L.evaluate('Dent', [], L.SHARP).percent, 0);
});

test('R6: a close-up not yet sent is missing, not a retake', () => {
  const e = L.evaluate('Dent', [1, 2, 5], 'Blurry or too dark');
  assert.deepEqual(e.missing, [3, 4]);
  assert.deepEqual(e.retake, []);
});

// ── spec agreement ──────────────────────────────────────────────────────

test('choices, labels and messages come from the spec', () => {
  const byId = Object.fromEntries(spec.inputs.map((i) => [i.id, i]));
  assert.deepEqual(L.DAMAGES, byId.damage.options);
  assert.equal(L.DEFAULTS.damage, byId.damage.default);
  assert.ok(byId.panel.options.includes(L.PANEL));
  assert.equal(L.PANEL, byId.panel.default);
  assert.equal(L.NAME, spec.sample_run.customer_first_name);
  for (const k of Object.keys(L.REQUIRED)) assert.deepEqual(L.REQUIRED[k], spec.required_by_damage[k]);
  for (const k of Object.keys(L.LABELS)) assert.equal(L.LABELS[k], spec.position_labels[k]);
  for (const k of Object.keys(L.QUALITY_PROBLEM)) assert.equal(L.QUALITY_PROBLEM[k], spec.message_variables.quality_problem[k]);
  for (const k of Object.keys(L.MESSAGES)) assert.equal(L.MESSAGES[k], msg(k), k);
});

test('sample run, round 1 and round 2: the default and the complete set', () => {
  assert.equal(L.result(L.DEFAULTS).text, spec.sample_run.round_1.message);
  const est = spec.sample_run.round_2.messages.find((m) => m.key == 'estimate').text;
  assert.equal(L.result({ ...L.DEFAULTS, sends: 'All' }).text, est);
});

// ── the result ──────────────────────────────────────────────────────────

test('three photos: asks only for what is missing', () => {
  assert.equal(L.result(L.DEFAULTS).outcome, 'Jess is asked for the two missing photos only');
  assert.equal(L.result({ damage: 'Scratch', sends: 'Three' }).outcome, 'Jess is asked for the one missing photo only');
  const both = L.result({ damage: 'Dent and scratch', sends: 'Three' });
  assert.equal(both.outcome, 'Jess is asked for the three missing photos only');
  assert.match(both.text, /We have 50 percent/);
});

test('all, blurry: retake the close-ups and low angle only', () => {
  const r = L.result({ damage: 'Dent', sends: 'All, blurry' });
  assert.equal(r.outcome, 'Jess retakes two photos, not the whole set');
  assert.equal(r.detail, 'The other three are kept. Once the retakes are sharp, you can give an estimate.');
  assert.match(r.text, /^Hi Jess, we have every photo of your dent on the driver-side front door, but some came out blurry or too dark\. Please retake:\n- Close-up of the damage from about 30 cm\n- Low angle along/);
  assert.equal(L.result({ damage: 'Dent and scratch', sends: 'All, blurry' }).outcome, 'Jess retakes three photos, not the whole set');
});

test('all of them: ready for an estimate, a person still sets the price', () => {
  for (const damage of L.DAMAGES) {
    const r = L.result({ damage, sends: 'All' });
    assert.equal(r.outcome, 'Ready for an estimate, first time');
    assert.equal(r.office, 'Look at the photos and attach your estimate. No price is set for you.');
    assert.match(r.text, /It is an estimate from photos, not a quote\./);
  }
});

test('the damage changes the list asked for', () => {
  assert.match(L.result(L.DEFAULTS).need, /You ask for five photos \(an example list\): whole car, whole panel, close-up, low angle and panel edge\.$/);
  assert.match(L.result({ ...L.DEFAULTS, damage: 'Scratch' }).need, /^Jess has a scratch on her driver-side front door\. You ask for four photos/);
  assert.match(L.result({ ...L.DEFAULTS, damage: 'Dent and scratch' }).need, /a dent and a scratch .* six photos .* panel edge and coin for scale\.$/);
});

test('unknown input falls back to the defaults', () => {
  assert.deepEqual(L.result({}), L.result(L.DEFAULTS));
  assert.deepEqual(L.result({ damage: 'Hail', sends: 'Ten photos' }), L.result(L.DEFAULTS));
});

test('every combination gives complete, distinct sentences with no dashes or price', () => {
  const seen = new Set();
  for (const input of ALL) {
    const r = L.result(input);
    for (const k of ['need', 'sent', 'text', 'outcome', 'detail', 'office', 'say']) {
      assert.ok(r[k] && !/[{}]|undefined|\.\./.test(r[k]), `${k} for ${JSON.stringify(input)}`);
      assert.ok(!/[–—$]|instant quote|guaranteed|plate/i.test(r[k]), `${k} for ${JSON.stringify(input)}`);
    }
    assert.ok(r.detail.split(/\s+/).length <= 20);
    seen.add(r.need + r.text + r.outcome);
  }
  assert.equal(seen.size, ALL.length);
});

// ── the static example ──────────────────────────────────────────────────

test('the static example is the default result, word for word', () => {
  const r = L.result(L.DEFAULTS);
  const outs = [...staticHtml.matchAll(/data-dm-out="(\w+)">([^<]*)</g)];
  assert.deepEqual(outs.map((m) => m[1]).sort(), ['detail', 'need', 'office', 'outcome', 'sent', 'text']);
  for (const [, k, v] of outs) assert.equal(unescape(v), r[k], k);
});

test('the static buttons are the logic choices, defaults checked', () => {
  const groups = Object.fromEntries([...staticHtml.matchAll(/data-dm-key="(\w+)">([\s\S]*?)<\/div>/g)].map((m) => [m[1], m[2]]));
  const want = { damage: L.DAMAGES.map((d) => [d, L.DAMAGE_LABELS[d]]), sends: L.SENDS.map((o) => [o, o]) };
  assert.deepEqual(Object.keys(groups).sort(), Object.keys(want).sort());
  for (const [k, opts] of Object.entries(want)) {
    const btns = [...groups[k].matchAll(/aria-checked="(true|false)" tabindex="(0|-1)" data-dm-value="([^"]+)">([^<]+)</g)];
    assert.deepEqual(btns.map((b) => [b[3], b[4]]), opts, k);
    assert.deepEqual(btns.filter((b) => b[1] == 'true').map((b) => b[3]), [L.DEFAULTS[k]], k);
    for (const b of btns) assert.equal(b[2], b[1] == 'true' ? '0' : '-1');
  }
});

test('static example keeps to the simple pattern', () => {
  const words = textOf(staticHtml).split(' ').length;
  assert.ok(words >= 90 && words <= 160, words + ' words');
  assert.match(staticHtml, /^<div class="dm-root dm-s" id="dm-scratch-and-dent" data-demo="scratch-and-dent" data-pattern="simple">/);
  assert.equal((staticHtml.match(/class="dm-s-step"/g) || []).length, 3);
  assert.equal((staticHtml.match(/class="dm-s-q"/g) || []).length, 2);
  assert.ok(textOf(staticHtml).includes('Example with made-up details. Nothing is sent or saved.'));
  assert.ok(!/data-dm-run|<form|<input|<select|<svg|\shidden|style=|[–—]/.test(staticHtml));
  for (const cl of staticHtml.matchAll(/class="([^"]+)"/g)) for (const c of cl[1].split(' ')) assert.match(c, /^dm/);
  for (const id of staticHtml.matchAll(/\sid="([^"]+)"/g)) assert.match(id[1], /^dm-scratch-and-dent/);
});

test('the script only mounts the simple pattern', () => {
  const js = readFileSync(fileURLToPath(new URL('./scratch-and-dent.js', import.meta.url)), 'utf8');
  assert.match(js, /mountSimple\('scratch-and-dent', result\)/);
  assert.ok(!/fetch|localStorage|sessionStorage|setTimeout|setInterval|XMLHttpRequest/.test(js + readFileSync(fileURLToPath(new URL('./scratch-and-dent.logic.js', import.meta.url)), 'utf8')));
});
