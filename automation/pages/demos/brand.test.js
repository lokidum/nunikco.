// node --test automation/pages/demos/brand.test.js
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import * as L from './brand.logic.js';

const spec = JSON.parse(readFileSync(fileURLToPath(new URL('../content/brand.workflow.json', import.meta.url)), 'utf8'));
const staticHtml = readFileSync(fileURLToPath(new URL('../content/brand.demo.html', import.meta.url)), 'utf8');
const textOf = (html) => html.replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/\s+/g, ' ');
const staticText = textOf(staticHtml);
const input = (id) => spec.inputs.find((i) => i.id === id);
const ALL = L.ITEMS.map((i) => i.id);

// ── spec agreement ──────────────────────────────────────────────────────

test('options and defaults are word for word from the spec', () => {
  assert.deepEqual(L.PARTS, input('part').options);
  assert.deepEqual(L.GROUNDS, input('logo_ground').options);
  assert.deepEqual(L.PALETTE, input('text_colour').options);
  assert.deepEqual(L.PALETTE, input('background_colour').options);
  assert.deepEqual(L.SIZES, input('text_size').options);
  assert.deepEqual(L.ROLES, input('type_role').options);
  assert.deepEqual(L.TEMPLATE_NAMES, input('template').options);
  assert.deepEqual(L.EDITS, input('edit').options);
  assert.deepEqual(L.ITEMS, input('received').options);
  for (const i of spec.inputs) assert.deepEqual(L.DEFAULTS[i.id], i.default, i.id);
});

test('message templates equal the spec messages', () => {
  for (const m of spec.messages) assert.equal(L.MSG[m.id], m.text, m.id);
  assert.equal(Object.keys(L.MSG).length, spec.messages.length);
});

test('colour data equals brand_tokens', () => {
  for (const c of spec.brand_tokens.colours) {
    const mine = L.COLOURS[c.id];
    assert.equal(mine.hex, c.hex);
    assert.equal(mine.rgb, c.rgb);
    assert.equal(mine.role, c.role);
    assert.equal(mine.L, c.luminance);
  }
});

test('the luminances match the WCAG formula from the hex values (R4)', () => {
  const lin = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
  for (const [name, c] of Object.entries(L.COLOURS)) {
    const [r, g, b] = c.rgb.split(', ').map((x) => lin(+x / 255));
    assert.ok(Math.abs(0.2126 * r + 0.7152 * g + 0.0722 * b - c.L) < 5e-6, name);
  }
});

// ── R4 and R6: ratio and display ────────────────────────────────────────

test('R4: ratio is symmetric and a colour with itself is exactly 1', () => {
  for (const a of L.PALETTE) {
    assert.equal(L.ratio(a, a), 1);
    for (const b of L.PALETTE) assert.equal(L.ratio(a, b), L.ratio(b, a));
  }
});

test('R6: ratios are truncated, never rounded', () => {
  assert.ok(Math.abs(L.ratio('Teal', 'Ink') - 1.9682) < 1e-3);
  assert.equal(L.showRatio(L.ratio('Teal', 'Ink')), '1.96:1');
  assert.equal(L.showRatio(1.9999), '1.99:1');
  assert.equal(L.showRatio(4.499), '4.49:1');
  assert.equal(L.showRatio(1), '1.00:1');
  assert.equal(L.showRatio(3), '3.00:1');
  assert.equal(L.showRatio(21), '21.00:1');
});

// ── test vectors ────────────────────────────────────────────────────────

const many = (v) => (Array.isArray(v) ? v : [v]);

for (const tv of spec.test_vectors) {
  test('vector: ' + tv.name, () => {
    const i = tv.inputs;
    if (tv.part === 'Logo') {
      for (const w of many(i.logo_width_px)) {
        const r = L.logo(i.logo_ground, w);
        if (tv.expect.other_results === 'none') {
          assert.equal(r.invalid, true, String(w));
          assert.deepEqual(r.messages, [tv.expect.message]);
          assert.equal(r.version, undefined);
          continue;
        }
        for (const k of ['version', 'wordmark_colour', 'wordmark_contrast', 'accent_colour', 'accent_contrast', 'width_ok', 'clear_space_px']) {
          assert.equal(r[k], tv.expect[k], k);
        }
        if (tv.expect.message) assert.equal(r.messages[1], tv.expect.message);
      }
    } else if (tv.part === 'Colour') {
      const r = L.colour(i.text_colour, i.background_colour, i.text_size);
      assert.equal(r.ratio, tv.expect.ratio);
      assert.equal(r.verdict, tv.expect.verdict);
      if (tv.expect.message) assert.ok(r.message.startsWith(tv.expect.message));
    } else if (tv.part === 'Type') {
      const px = many(i.type_px);
      const ex = Array.isArray(tv.expect) ? tv.expect : px.map(() => tv.expect);
      px.forEach((p, n) => {
        const r = L.type(i.type_role, p);
        const e = ex[n];
        if (e.other_results === 'none') {
          assert.equal(r.invalid, true, String(p));
          assert.equal(r.message, e.message);
          assert.equal(r.status, undefined);
          return;
        }
        assert.equal(r.status, e.status);
        assert.equal(r.line_height_px, e.line_height_px);
        if (e.font) assert.equal(r.font, e.font);
      });
    } else if (tv.part === 'Templates') {
      const r = L.template(i.template, i.edit);
      assert.equal(r.verdict, tv.expect.verdict);
      if (tv.expect.limit_characters) {
        assert.equal(r.limit_characters, tv.expect.limit_characters);
        assert.ok(r.rule.includes(tv.expect.limit_characters + ' characters or fewer'));
      }
    } else if (tv.part === 'Sign-off') {
      const sets = {
        'all eight': ALL,
        'all except ownership': ALL.filter((x) => x !== 'ownership'),
        'all except type_system and templates, ticked in any order': ['guidelines', 'social', 'ownership', 'logo_files', 'icons_graphics', 'colour_palette'],
        none: [],
      };
      assert.ok(i.received in sets, i.received);
      assert.equal(L.signoff(sets[i.received]).message, tv.expect.message);
    } else {
      assert.fail('unknown part ' + tv.part);
    }
  });
}

// ── rules and edges beyond the vectors ──────────────────────────────────

test('R2: every ground has a version, single colour on Tan and Rust only', () => {
  for (const g of L.GROUNDS) {
    const r = L.logo(g, 240);
    assert.equal(r.single, g === 'Tan' || g === 'Rust', g);
    assert.equal(r.messages.length, 2);
    assert.ok(r.messages[0].startsWith('Use the ' + r.version + ' logo on ' + g + '.'));
  }
  assert.equal(L.logo('Bone', 240).messages[0], 'Use the Primary logo on Bone. Wordmark Ink, 14.12:1. Accent marks Rust, 3.53:1.');
  assert.equal(L.logo('Rust', 240).messages[0], 'Use the Single colour Ink logo on Rust. Wordmark and accent marks both Ink, 3.99:1.');
});

test('R2: Ink beats Bone on Rust, Tan beats Rust on Teal', () => {
  assert.ok(L.ratio('Ink', 'Rust') > L.ratio('Bone', 'Rust'));
  assert.ok(L.ratio('Rust', 'Teal') < 3);
  assert.ok(L.ratio('Tan', 'Teal') > 3);
});

test('logo caption only claims the width the page really shows', () => {
  const big = L.logo('Teal', 2000);
  assert.equal(L.logoBoxPx(big), 2600);
  assert.equal(L.logoCaption(big, 2600), 'Teal ground, shown at 2000 px wide with 300 px of clear space.');
  assert.equal(L.logoCaption(big, 246), 'Teal ground, 2000 px wide with 300 px of clear space, drawn to scale to fit this screen.');
  const std = L.logo('Teal', 240);
  assert.equal(L.logoBoxPx(std), 312);
  assert.equal(L.logoCaption(std, 312), 'Teal ground, shown at 240 px wide with 36 px of clear space.');
  assert.equal(L.logoCaption(std, 311.6), 'Teal ground, shown at 240 px wide with 36 px of clear space.'); // sub-pixel rounding
  assert.match(L.logoCaption(std, 300), /drawn to scale/);
  const small = L.logo('Tan', 95);
  assert.equal(L.logoBoxPx(small), 95); // no clear space below the minimum
  assert.equal(L.logoCaption(small, 95), 'Tan ground, shown at 95 px wide.');
  assert.equal(L.logoCaption(small, 60), 'Tan ground, 95 px wide, drawn to scale to fit this screen.');
});

test('R3: width boundaries and invalid input', () => {
  assert.equal(L.logo('Teal', 1).width_ok, false);
  assert.equal(L.logo('Teal', 95).clear_space_px, null);
  assert.equal(L.logo('Teal', 96).clear_space_px, 15); // 14.4 rounds up
  assert.equal(L.logo('Teal', 100).clear_space_px, 15); // exact, not pushed up
  assert.equal(L.logo('Teal', 2000).clear_space_px, 300);
  assert.equal(L.logo('Teal', '240').clear_space_px, 36); // a number input reports a string
  assert.equal(L.logo('Teal', ' 240 ').clear_space_px, 36);
  for (const bad of ['', ' ', 0, -5, 2001, 240.5, '240.5', 'abc', NaN, Infinity, null, undefined, '1,000']) {
    const r = L.logo('Teal', bad);
    assert.equal(r.invalid, true, String(bad));
    assert.deepEqual(r.messages, ['Enter a whole number from 1 to 2000']);
  }
  assert.equal(L.logo('Bone', 95).messages[1], L.MSG.logo_small);
  assert.equal(L.logo('Teal', 240).messages[1], 'Clear space: 36 px on every side (15% of the width, rounded up). Example rule.');
});

test('R5: thresholds compare the unrounded ratio, same colour always fails', () => {
  for (const a of L.PALETTE) for (const b of L.PALETTE) for (const s of L.SIZES) {
    const r = L.colour(a, b, s);
    const need = s === L.SIZES[1] ? 3 : 4.5;
    assert.equal(r.verdict, a !== b && L.ratio(a, b) >= need ? 'Allowed' : 'Not allowed', a + ' ' + b + ' ' + s);
  }
  const same = L.colour('Bone', 'Bone', L.SIZES[1]);
  assert.equal(same.message, 'Same colour: no contrast. 1.00:1. Not allowed.');
  assert.equal(same.verdict, 'Not allowed');
});

test('R5 and R7: the sample colour result and roles', () => {
  const r = L.colour('Rust', 'Bone', 'Body text');
  assert.equal(r.message, 'Rust on Bone: 3.53:1. Body text needs 4.5:1. Not allowed.');
  assert.equal(r.role_text, 'Accent: the two accent marks in the wordmark, buttons, and large text');
  assert.equal(r.role_background, 'Light ground, and text on dark grounds');
  assert.equal(L.colour('Rust', 'Bone', L.SIZES[1]).message, 'Rust on Bone: 3.53:1. Large text (18 pt, or 14 pt bold, and up) needs 3:1. Allowed.');
  assert.equal(L.colour('Ink', 'Bone', 'Body text').message, 'Ink on Bone: 14.12:1. Body text needs 4.5:1. Allowed.');
});

test('R8 and R9: type roles, line heights and invalid sizes', () => {
  assert.equal(L.type('Body', 16).message, 'Body: Inter 400. Line height 26 px at 16 px. OK for screen.');
  assert.equal(L.type('Body', 15).message, 'Body: Inter 400. Line height 24 px at 15 px. Below the minimum of 16 px for this role.');
  assert.equal(L.type('Subheading', 20).line_height_px, 26);
  assert.equal(L.type('Subheading', 19).status, 'Below the minimum of 20 px for this role');
  assert.equal(L.type('Headline', 27).status, 'Below the minimum of 28 px for this role');
  assert.equal(L.type('Body', 1).line_height_px, 2);
  assert.equal(L.type('Body', 200).line_height_px, 320);
  assert.equal(L.type('Body', '16').line_height_px, 26);
  assert.equal(L.type('Body', 16).line_height, '1.6');
  assert.equal(L.type('Label', 12).case, 'Uppercase, letter spacing 0.08 em');
  for (const bad of ['', 0, 201, 16.5, 'abc', -1, null]) {
    const r = L.type('Headline', bad);
    assert.deepEqual(r, { invalid: true, message: 'Enter a whole number from 1 to 200' }, String(bad));
  }
});

test('R10: every template and edit has a verdict and rule', () => {
  for (const t of L.TEMPLATE_NAMES) for (const e of L.EDITS) {
    const r = L.template(t, e);
    assert.ok(['Allowed within limits', 'Locked', 'Not in this template'].includes(r.verdict));
    assert.equal(r.message, e + ' on a ' + t + ': ' + r.verdict + '. ' + r.rule);
    assert.ok(r.rule.endsWith('.'));
  }
  assert.equal(L.template('Flyer', 'Change the font').message,
    'Change the font on a Flyer: Locked. Templates use Newsreader and Inter only. Ask for a change in a brief.');
  assert.equal(L.template('Flyer', 'Swap the photo').verdict, 'Allowed within limits');
  assert.equal(L.template('Social post', 'Change the wording').limit_characters, 50);
});

test('R11: sign-off ignores order, duplicates and unknown ids', () => {
  assert.equal(L.signoff([...ALL].reverse()).ready, true);
  assert.equal(L.signoff([...ALL, 'ownership', 'nonsense']).message, 'Ready to sign off: all 8 items received.');
  assert.equal(L.signoff(undefined).count_missing, 8);
  assert.deepEqual(L.signoff(['ownership']).missing.length, 7);
});

// ── the static example shows the sample run ─────────────────────────────

test('static example shows every sample run value and message', () => {
  const run = spec.sample_run.by_part;
  const lo = L.logo(run.Logo.inputs.logo_ground, run.Logo.inputs.logo_width_px);
  const co = L.colour(run.Colour.inputs.text_colour, run.Colour.inputs.background_colour, run.Colour.inputs.text_size);
  const ty = L.type(run.Type.inputs.type_role, run.Type.inputs.type_px);
  const te = L.template(run.Templates.inputs.template, run.Templates.inputs.edit);
  const so = L.signoff(L.DEFAULTS.received);
  const must = [
    ...lo.messages, ...L.logo('Rust', 95).messages, L.MSG.logo_invalid,
    co.message, co.role_text, co.role_background, L.colour('Rust', 'Bone', L.SIZES[1]).message,
    L.colour('Ink', 'Bone', 'Body text').message, L.MSG.colour_same,
    ty.message, L.type('Body', 15).message, L.MSG.type_invalid,
    te.message, L.template('Flyer', 'Change the wording').message, L.template('Business card', 'Swap the photo').message,
    so.message, L.MSG.signoff_ready,
    run.Type.results.line_height, run.Templates.results.rule,
  ];
  for (const k of ['version', 'wordmark_contrast', 'accent_contrast']) must.push(run.Logo.results[k]);
  for (const c of ['Rust', 'Bone']) must.push(L.COLOURS[c].hex, L.COLOURS[c].rgb);
  for (const m of must) assert.ok(staticText.includes(m), 'missing from the static example: ' + m);
  for (const i of L.ITEMS) assert.ok(staticText.includes(i.label), i.label);
});

test('static example obeys the markup contract', () => {
  assert.ok(!/[\u2013\u2014]/.test(staticHtml), 'no en or em dashes');
  assert.ok(!/\shidden[\s>=]|display:\s*none|<template|<noscript|<form|<script|\sstyle=|\son[a-z]+=|href="#/.test(staticHtml));
  for (const m of staticHtml.matchAll(/class="([^"]+)"/g)) for (const c of m[1].split(/\s+/)) assert.ok(c.startsWith('dm-'), c);
  for (const m of staticHtml.matchAll(/\sid="([^"]+)"/g)) assert.ok(m[1].startsWith('dm-brand'), m[1]);
  for (const m of staticHtml.matchAll(/aria-hidden="true"/g)) {
    const before = staticHtml.slice(0, m.index);
    assert.ok(/<svg[^>]*$/.test(before), 'aria-hidden only on svg');
  }
  assert.ok(staticText.split(' ').filter(Boolean).length >= 180);
});
