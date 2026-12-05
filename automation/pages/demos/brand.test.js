// node --test automation/pages/demos/brand.test.js
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import * as L from './brand.logic.js';

const here = (p) => fileURLToPath(new URL(p, import.meta.url));
const spec = JSON.parse(readFileSync(here('../content/brand.workflow.json'), 'utf8'));
const page = JSON.parse(readFileSync(here('../content/brand.json'), 'utf8'));
const staticHtml = readFileSync(here('../content/brand.demo.html'), 'utf8');
const unescape = (s) => s.replace(/&amp;/g, '&').replace(/&#39;/g, "'").replace(/&quot;/g, '"');
const textOf = (html) => unescape(html.replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();
const ALL = L.TEMPLATES.flatMap((t) => L.EDITS.map((e) => ({ template: t.value, edit: e.value })));
const byId = Object.fromEntries(spec.inputs.map((i) => [i.id, i]));

// ── spec agreement ──────────────────────────────────────────────────────

test('choices are a subset of the spec inputs', () => {
  for (const t of L.TEMPLATES) assert.ok(byId.template.options.includes(t.value), t.value);
  for (const e of L.EDITS) assert.ok(byId.edit.options.includes(e.value), e.value);
  assert.equal(L.DEFAULTS.template, byId.template.default);
  assert.ok(byId.edit.options.includes(L.DEFAULTS.edit));
});

test('the message is word for word the spec message template_result', () => {
  assert.equal(L.MESSAGE, spec.messages.find((m) => m.id == 'template_result').text);
});

test('R10: the character limits are the spec example values', () => {
  assert.deepEqual(L.LIMITS, { Flyer: 60, 'Business card': 30, 'Social post': 50 });
  for (const [t, n] of Object.entries(L.LIMITS)) assert.ok(spec.rules[9].includes(`${t} ${n} characters`), t);
});

// ── the rules (R10) ─────────────────────────────────────────────────────

test('R10: wording is allowed within the limit for each template', () => {
  assert.deepEqual(L.verdict('Flyer', 'Change the wording'), { verdict: 'Allowed within limits', rule: 'Keep the main line to 60 characters or fewer.' });
  assert.equal(L.verdict('Business card', 'Change the wording').rule, 'Keep the main line to 30 characters or fewer.');
  assert.equal(L.verdict('Social post', 'Change the wording').rule, 'Keep the main line to 50 characters or fewer.');
});

test('R10: a photo can be swapped except on a business card', () => {
  assert.equal(L.verdict('Flyer', 'Swap the photo').verdict, 'Allowed within limits');
  assert.equal(L.verdict('Social post', 'Swap the photo').verdict, 'Allowed within limits');
  assert.equal(L.verdict('Business card', 'Swap the photo').verdict, 'Not in this template');
});

test('R10: background colour is allowed with the colour check, the font is locked', () => {
  for (const t of L.TEMPLATES) {
    assert.equal(L.verdict(t.value, 'Change the background colour').verdict, 'Allowed within limits');
    assert.match(L.verdict(t.value, 'Change the background colour').rule, /colour check/);
    assert.deepEqual(L.verdict(t.value, 'Change the font'), { verdict: 'Locked', rule: 'Templates use Newsreader and Inter only. Ask for a change in a brief.' });
  }
});

test('spec sample run and alternates', () => {
  const s = spec.sample_run.by_part.Templates;
  const r = L.result(s.inputs);
  assert.equal(r.rule, 'Change the font on a flyer: ' + s.results.verdict + '. ' + s.results.rule);
  assert.equal(r.outcome, 'No, the font is locked');
  assert.ok(s.alternates.flyer_wording.endsWith('60 characters or fewer'));
  assert.match(L.result({ template: 'Flyer', edit: 'Change the wording' }).rule, /60 characters or fewer\.$/);
  assert.match(L.result({ template: 'Business card', edit: 'Swap the photo' }).rule, new RegExp(s.alternates.card_photo));
});

// ── the result ──────────────────────────────────────────────────────────

test('default: flyer wording, up to 60 characters, the owner approves', () => {
  const r = L.result(L.DEFAULTS);
  assert.equal(r.name, 'flyer');
  assert.equal(r.rule, 'Change the wording on a flyer: Allowed within limits. Keep the main line to 60 characters or fewer.');
  assert.equal(r.outcome, 'Yes, up to 60 characters');
  assert.equal(r.office, 'Approve it before it goes out.');
});

test('the awkward paths: no photo on a card, a locked font, both send a brief', () => {
  const card = L.result({ template: 'Business card', edit: 'Swap the photo' });
  assert.equal(card.outcome, 'No, cards have no photo');
  assert.match(card.office, /brief/);
  const font = L.result({ template: 'Social post', edit: 'Change the font' });
  assert.equal(font.outcome, 'No, the font is locked');
  assert.match(font.detail, /social post/);
  assert.match(font.office, /brief/);
});

test('every combination gives its own, short, complete result with no dashes', () => {
  const seen = new Set();
  for (const input of ALL) {
    const r = L.result(input);
    for (const k of ['name', 'rule', 'outcome', 'detail', 'office', 'say']) {
      assert.ok(r[k] && !/[{}]/.test(r[k]), `${k} for ${JSON.stringify(input)}`);
      assert.ok(!/[–—]/.test(r[k]), k);
    }
    assert.ok(r.rule.startsWith(input.edit + ' on a ' + r.name + ': '));
    assert.ok(r.detail.split(/\s+/).length <= 25, r.detail);
    assert.ok(r.outcome.split(/\s+/).length <= 6, r.outcome);
    const allowed = L.verdict(input.template, input.edit).verdict == L.ALLOWED;
    assert.equal(r.outcome.startsWith('Yes'), allowed);
    assert.equal(r.office, allowed ? 'Approve it before it goes out.' : 'Send your designer a short brief if you really need it.');
    seen.add(r.rule + r.outcome + r.detail);
  }
  assert.equal(seen.size, ALL.length);
});

test('unknown input falls back to the defaults', () => {
  assert.deepEqual(L.result({}), L.result(L.DEFAULTS));
  assert.deepEqual(L.result({ template: 'Billboard', edit: 'Move the logo' }), L.result(L.DEFAULTS));
});

// ── the static example ──────────────────────────────────────────────────

test('the static example is the default result, word for word', () => {
  const r = L.result(L.DEFAULTS);
  const outs = [...staticHtml.matchAll(/data-dm-out="(\w+)">([^<]*)</g)];
  assert.deepEqual(outs.map((m) => m[1]).sort(), ['detail', 'name', 'office', 'outcome', 'rule']);
  for (const [, k, v] of outs) assert.equal(unescape(v), r[k], k);
});

test('the static buttons are the logic choices, defaults checked', () => {
  const groups = Object.fromEntries([...staticHtml.matchAll(/data-dm-key="(\w+)">([\s\S]*?)<\/div>/g)].map((m) => [m[1], m[2]]));
  const want = { template: L.TEMPLATES.map((t) => [t.value, t.label]), edit: L.EDITS.map((e) => [e.value, e.label]) };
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
  assert.match(staticHtml, /^<div class="dm-root dm-s" id="dm-brand" data-demo="brand" data-pattern="simple">/);
  assert.equal((staticHtml.match(/class="dm-s-step"/g) || []).length, 3);
  assert.deepEqual([...staticHtml.matchAll(/class="dm-s-title">([^<]+)</g)].map((m) => m[1]), ['You choose', 'What happens', 'What you get']);
  assert.ok(textOf(staticHtml).endsWith('Example with made-up details. Nothing is sent or saved.'));
  assert.ok(!/data-dm-run|<form|<input|<select|\shidden|style=|[–—]/.test(staticHtml));
  for (const cl of staticHtml.matchAll(/class="([^"]+)"/g)) for (const c of cl[1].split(' ')) assert.match(c, /^dm/);
  for (const id of staticHtml.matchAll(/\sid="([^"]+)"/g)) assert.match(id[1], /^dm-brand/);
});

test('the demo heading is short, plain and not used by another page', () => {
  assert.ok(page.demo.heading.length < 60);
  assert.ok(!/[–—]/.test(page.demo.heading + page.demo.lede));
  for (const f of readdirSync(here('../content/')).filter((n) => n.endsWith('.json') && !n.includes('.workflow') && !n.includes(' ') && n != 'brand.json')) {
    const other = JSON.parse(readFileSync(here('../content/' + f), 'utf8'));
    assert.notEqual(other?.demo?.heading, page.demo.heading, f);
  }
});
