// node --test automation/pages/demos/scratch-and-dent.test.js
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import * as L from './scratch-and-dent.logic.js';

const read = (p) => readFileSync(fileURLToPath(new URL(p, import.meta.url)), 'utf8');
const spec = JSON.parse(read('../content/scratch-and-dent.workflow.json'));
const staticHtml = read('../content/scratch-and-dent.demo.html');
const css = read('./scratch-and-dent.css');
const norm = (t) => t.replace(/\s+/g, ' ').trim();
const textOf = (html) => norm(html.replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/&#39;/g, "'"));
const staticText = textOf(staticHtml);
const inStatic = (t) => staticText.includes(norm(t));
const cssVars = (sel) => {
  const m = css.match(new RegExp('#dm-scratch-and-dent \\' + sel + '\\{([^}]*)\\}'));
  assert.ok(m, 'no CSS rule for ' + sel);
  return Object.fromEntries([...m[1].matchAll(/--dm-(\w+):(-?\d+)/g)].map((x) => [x[1], Number(x[2])]));
};
const input = (over) => ({ ...L.DEFAULTS, ...over });

// ── the contract matches the spec ─────────────────────────────────────

test('inputs: options and defaults are word for word from the spec', () => {
  const by = Object.fromEntries(spec.inputs.map((i) => [i.id, i]));
  assert.deepEqual(L.DAMAGES, by.damage.options);
  assert.deepEqual(L.PANELS, by.panel.options);
  assert.deepEqual(L.QUALITIES, by.quality.options);
  assert.deepEqual(L.REVIEWS, by.review.options);
  assert.deepEqual(L.VISITS, by.visit.options);
  assert.deepEqual(L.SLOTS, by.slot.options);
  assert.deepEqual(L.PAYMENTS, by.payment.options);
  assert.deepEqual(L.POSITIONS, by.done.options);
  for (const i of spec.inputs) assert.deepEqual(L.DEFAULTS[i.id], i.default, i.id);
});

test('positions, required sets and geometry match the spec', () => {
  for (const n of L.POSITIONS) {
    assert.equal(L.LABELS[n], spec.position_labels[n]);
    assert.equal(L.SHORT[n], spec.position_short_labels[n]);
  }
  assert.deepEqual(L.REQUIRED, spec.required_by_damage);
  assert.deepEqual(L.ANCHORS, spec.svg.panel_anchors);
  assert.deepEqual(L.VIEWBOX, spec.svg.viewBox.split(' ').map(Number));
  // P2, P3, P4 and P6 are spread out from the spec's offsets so the 44 px hit areas do not overlap (QA finding 2).
  for (const n of [1, 5]) {
    const [a, b] = L.OFFSETS[n];
    assert.ok(spec.svg.marker_offsets.includes(`P${n} (${a},${b})`), 'offset P' + n);
  }
});

test('marker hit areas never overlap on any panel', () => {
  // 44 px targets need centres 44 px apart. The diagram box is 258 px wide at a 320 px screen, so 48 units is enough there.
  assert.ok(L.MIN_MARKER_GAP * (258 / L.VIEWBOX[2]) >= 44);
  for (const panel of L.PANELS) {
    for (const i of L.POSITIONS) {
      for (const j of L.POSITIONS) {
        if (j <= i) continue;
        const [a, b] = [L.markerPos(panel, i), L.markerPos(panel, j)];
        const d = Math.hypot(a[0] - b[0], a[1] - b[1]);
        assert.ok(d >= L.MIN_MARKER_GAP, `${panel}: markers ${i} and ${j} are ${d.toFixed(1)} units apart`);
      }
    }
  }
});

test('templates equal the spec messages', () => {
  const tpl = (t) => t.replace('{list of missing}', '{missing}').replace('{list of retake}', '{retake}');
  for (const m of spec.messages) assert.equal(L.TEMPLATES[m.key], tpl(m.text), m.key);
  assert.deepEqual(L.QUALITY_PROBLEM, spec.message_variables.quality_problem);
  assert.deepEqual(L.SLOT_TEXT, spec.message_variables.slot_text);
  assert.deepEqual(L.PURPOSE, spec.message_variables.purpose);
});

// ── every test vector ─────────────────────────────────────────────────

for (const tv of spec.test_vectors) {
  test('vector ' + tv.name, () => {
    const r = L.run(tv.inputs);
    const e = tv.expect;
    assert.deepEqual(r.required, e.required);
    assert.equal(r.percent, e.percent);
    assert.deepEqual(r.missing, e.missing);
    assert.deepEqual(r.retake, e.retake);
    assert.equal(r.status, e.status);
    assert.equal(r.review_path, e.review_path);
    assert.equal(r.final_state, e.final_state);
    assert.deepEqual(r.messages, e.messages);
  });
}

// ── rules and edges ───────────────────────────────────────────────────

test('R3: only whole numbers 1 to 6 count, once each, ascending', () => {
  assert.deepEqual(L.cleanDone([3, 3, 9, 0, 'x', 2]), [2, 3]);
  assert.deepEqual(L.cleanDone([6, 1, 1.5, -1, 7, '4', null, undefined, NaN, Infinity]), [1, 6]);
  assert.deepEqual(L.cleanDone([]), []);
  assert.deepEqual(L.cleanDone(null), []);
  assert.deepEqual(L.cleanDone('1,2,3'), []);
  assert.deepEqual(L.cleanDone([5, 4, 3, 2, 1, 6, 6, 6]), [1, 2, 3, 4, 5, 6]);
});

test('R4: percent is floored, never rounded up', () => {
  assert.equal(L.percentOf([1, 2, 3, 4, 5], [1, 2, 3]), 60);
  assert.equal(L.percentOf([1, 2, 3, 4, 5, 6], [1, 2, 3, 4, 5]), 83);
  assert.equal(L.percentOf([1, 2, 3, 4, 5, 6], [1, 2, 3]), 50);
  assert.equal(L.percentOf([1, 2, 3, 4, 5, 6], [1, 2, 3, 4]), 66);
  assert.equal(L.percentOf([1, 2, 3, 4, 5, 6], [1]), 16);
  assert.equal(L.percentOf([1, 2, 3, 6], [1, 2, 3]), 75);
  assert.equal(L.percentOf([1, 2, 3, 4, 5], []), 0);
  assert.equal(L.percentOf([], []), 0);
});

test('R2: an optional photo shows as received but adds nothing', () => {
  const r = L.run(input({ damage: 'Scratch', done: [4, 5] }));
  assert.equal(r.percent, 0);
  assert.deepEqual(r.extra, [4, 5]);
  assert.equal(r.status, 'hold');
  const p = L.positions(r);
  assert.equal(p[3].state, 'extra');
  assert.equal(p[3].text, 'Received, optional');
  assert.equal(p[0].state, 'open');
  const dent = L.positions(L.run(input()));
  assert.equal(dent[5].state, 'skip');
  assert.equal(dent[5].text, 'Optional');
});

test('R6: retake only for marked, required close-ups and low angle, and only when quality is poor', () => {
  const sharp = L.run(input({ done: [1, 2, 3, 4, 5] }));
  assert.deepEqual(sharp.retake, []);
  const glare = L.run(input({ done: [1, 2, 3, 4, 5], quality: 'Glare or reflections' }));
  assert.deepEqual(glare.retake, [3, 4]);
  assert.equal(glare.status, 'retake');
  // 6 is marked but optional for a dent, so it is not asked for again.
  assert.deepEqual(L.run(input({ done: [1, 2, 3, 4, 5, 6], quality: 'Blurry or too dark' })).retake, [3, 4]);
  // An unsent close-up is missing, not a retake.
  const r = L.run(input({ done: [1, 2, 5], quality: 'Blurry or too dark' }));
  assert.deepEqual(r.retake, []);
  assert.deepEqual(r.missing, [3, 4]);
  assert.equal(L.positions(glare)[2].state, 'redo');
});

test('R7 and R8: hold with a retake block, the boundary at 50', () => {
  const r = L.run(input({ done: [3], quality: 'Blurry or too dark' }));
  assert.equal(r.percent, 20);
  assert.equal(r.status, 'hold');
  assert.equal(r.messages[0].text,
    'Hi Jess, thanks for your enquiry about the dent on the driver-side front door. We have 20 percent of the photos we need, which is not enough to look at it yet. Please send:\n'
    + '- The whole car from the corner nearest the damage, about three steps back\n- The whole panel, straight on\n- Low angle along the panel, so the light skims across the dent\n- The damage and the nearest panel edge or trim in one shot\n'
    + 'Also retake these, as they came out blurry or too dark:\n- Close-up of the damage from about 30 cm\n'
    + 'Stand in shade or even light, and wipe the panel first. You do not need to show the number plate. Send them here: photos.example.invalid/jess');
  assert.equal(L.run(input({ damage: 'Scratch', done: [1, 2] })).status, 'ask_missing'); // 2 of 4 is exactly 50
  assert.equal(L.run(input({ damage: 'Scratch', done: [1] })).status, 'hold'); // 25
  assert.equal(L.run(input({ done: [1, 2] })).status, 'hold'); // 40
});

test('R13: only the hold message mentions the plate', () => {
  const runs = [
    L.run(input({ done: [] })), L.run(input()), L.run(input({ done: [1, 2, 3, 4, 5], quality: 'Glare or reflections' })),
    L.run(input({ done: [1, 2, 3, 4, 5] })), L.run(input({ done: [1, 2, 3, 4, 5], review: 'Needs a look in person', visit: 'Workshop drop-off' })),
  ];
  for (const r of runs) {
    for (const m of r.messages) assert.equal(/plate/.test(m.text), m.key === 'hold', m.key);
  }
  for (const n of L.POSITIONS) assert.ok(!/plate/i.test(L.LABELS[n]));
});

test('R9 to R12: review, slot, visit and insurance paths', () => {
  const ins = L.run(input({ done: [1, 2, 3, 4, 5], review: 'Needs a look in person', visit: 'Workshop drop-off', slot: '1 Tuesday morning', payment: 'Claiming on insurance' }));
  assert.equal(ins.review_path, 'inspection');
  assert.equal(ins.final_state, 'booked');
  assert.equal(ins.messages[0].key, 'inspection');
  assert.ok(ins.messages[0].text.includes('We cannot advise on your claim.'));
  assert.deepEqual(ins.messages[1], { key: 'booked_workshop', text: 'Booked: Tuesday morning, to look at the car and give you a price. Please drop the car at our workshop at that time. The address is on your confirmation.' });
  assert.ok(!ins.messages[1].text.includes('insurance'));
  assert.equal(ins.task, null);
  const wait = L.run(input({ done: [1, 2, 3, 4, 5], slot: '3 Neither suits' }));
  assert.equal(wait.final_state, 'waitlisted');
  assert.equal(wait.task, 'Phone the customer with the next three open times');
  // Not ready: review, visit, slot and payment change nothing.
  const a = L.run(input({ review: 'Needs a look in person', slot: '3 Neither suits', payment: 'Claiming on insurance', visit: 'Workshop drop-off' }));
  assert.deepEqual(a.messages, L.run(input()).messages);
  assert.equal(a.review_path, null);
  assert.equal(a.task, null);
});

test('no price is ever shown or invented, and the avoided terms never appear', () => {
  const all = [];
  for (const d of L.DAMAGES) for (const q of L.QUALITIES) for (const rv of L.REVIEWS) for (const sl of L.SLOTS) for (const pay of L.PAYMENTS) {
    for (const done of [[], [1], [1, 2, 3], [1, 2, 3, 4, 5, 6]]) {
      const r = L.run({ damage: d, panel: 'Bonnet', done, quality: q, review: rv, visit: 'Mobile visit', slot: sl, payment: pay });
      for (const m of r.messages) all.push(m.text);
      assert.ok(r.percent >= 0 && r.percent <= 100);
      assert.ok(L.STATUS_LABEL[r.final_state]);
      assert.ok(!/[{}]/.test(r.messages.map((m) => m.text).join('')), 'unfilled placeholder');
    }
  }
  const text = all.join('\n');
  assert.ok(!/\$|\d+\.\d\d|dollar/.test(text));
  for (const bad of spec.terminology.avoid) assert.ok(!text.toLowerCase().includes(bad.toLowerCase()), bad);
  assert.ok(!/[–—]/.test(text));
});

test('invalid option values fall back to the defaults', () => {
  const r = L.run({ damage: 'Rust', panel: 'Roof', done: [1, 2, 3], quality: '?', review: 9, visit: null, slot: '4', payment: undefined });
  assert.deepEqual(r.input, L.DEFAULTS);
  assert.equal(L.run(undefined).status, 'hold');
  assert.equal(L.run({}).percent, 0);
});

test('marker geometry: positions, percentages and the stylesheet agree', () => {
  assert.deepEqual(L.markerPos('Driver-side front door', 1), [220, 110]);
  assert.deepEqual(L.markerPos('Passenger-side rear quarter panel', 1), [-20, 240]);
  assert.deepEqual(L.markerPos('Bonnet', 1), [40, 10]);
  assert.deepEqual(L.markerPos('Front bumper corner', 6), [185, -17]);
  assert.equal(L.markerPos('Roof', 1), null);
  assert.equal(L.markerPos('Bonnet', 7), null);
  for (const panel of L.PANELS) {
    for (const n of L.POSITIONS) {
      const [x, y] = L.markerPos(panel, n);
      assert.ok(x >= -40 && x <= 240 && y >= -40 && y <= 440, panel + ' ' + n + ' inside the view box');
      // The stylesheet places markers with the same formula from custom properties.
      const v = { ...cssVars('.dm-sd-' + L.PANEL_CLASS[panel]), ...cssVars('.dm-sd-m' + n) };
      const cx = v.ax + v.ox * v.a + v.lx * v.b;
      const cy = v.ay + v.oy * v.a + v.ly * v.b;
      assert.deepEqual([cx, cy], [x, y], 'CSS position ' + panel + ' ' + n);
      const [l, t] = L.markerPercent(panel, n);
      assert.ok(Math.abs((cx + 40) / 2.8 - l) < 0.01 && Math.abs((cy + 40) / 4.8 - t) < 0.01);
    }
  }
});

test('the static diagrams draw each ray from its marker to the door', () => {
  const rays = [...staticHtml.matchAll(/<line x1="(-?\d+)" y1="(-?\d+)" x2="(-?\d+)" y2="(-?\d+)"\/>/g)].map((m) => m.slice(1).map(Number));
  assert.equal(rays.length, 12);
  const A = L.ANCHORS['Driver-side front door'].A;
  rays.forEach((r, i) => assert.deepEqual(r, [...L.markerPos('Driver-side front door', (i % 6) + 1), ...A], 'ray ' + i));
});

test('thread and sentence', () => {
  const r = L.run(input({ done: [1, 2, 3, 4, 5] }));
  const t = L.thread(r);
  assert.equal(t.length, 3);
  assert.deepEqual(t[1], { text: '2', meta: 'Jess replies', side: 'out' });
  assert.equal(L.sentence(r), '100 percent. Estimate from photos. Booked.');
  assert.equal(L.sentence(L.run(input())), '60 percent, 3 of 5 required photos. Asking for the missing photos.');
  assert.equal(L.thread(L.run(input())).length, 1);
});

// ── the static example is the sample run ──────────────────────────────

test('static example shows the sample run word for word', () => {
  const sr = spec.sample_run;
  const r1 = L.run({ ...sr.inputs, done: sr.round_1.done });
  assert.equal(r1.percent, sr.round_1.percent);
  assert.deepEqual(r1.missing, sr.round_1.missing);
  assert.equal(r1.status, sr.round_1.status);
  assert.equal(r1.messages[0].text, sr.round_1.message);
  const r2 = L.run({ ...sr.inputs, done: sr.round_2.done });
  assert.equal(r2.final_state, sr.round_2.final_state);
  assert.equal(r2.review_path, sr.round_2.review_path);
  assert.deepEqual(r2.messages, sr.round_2.messages);
  for (const m of [...r1.messages, ...r2.messages]) assert.ok(inStatic(m.text), 'static lacks: ' + m.text.slice(0, 60));
  for (const v of Object.values(sr.inputs)) assert.ok(inStatic(v), 'static lacks input ' + v);
  assert.ok(inStatic('60 percent') && inStatic('100 percent'));
  assert.ok(staticHtml.includes('aria-valuenow="60"') && staticHtml.includes('aria-valuenow="100"'));
});

test('static example shows the failure paths with the logic\'s exact messages', () => {
  const alt = [
    L.run(input({ done: [3] })),
    L.run(input({ done: [1, 2, 3, 4, 5], quality: 'Glare or reflections' })),
    L.run(input({ done: [1, 2, 3, 4, 5], review: 'Needs a look in person', visit: 'Workshop drop-off', slot: '1 Tuesday morning' })),
    L.run(input({ done: [1, 2, 3, 4, 5], slot: '3 Neither suits' })),
  ];
  for (const r of alt) for (const m of r.messages) assert.ok(inStatic(m.text), 'static lacks: ' + m.text.slice(0, 70));
  assert.ok(inStatic(L.TEMPLATES.insurance_line));
  assert.ok(inStatic(L.WAITLIST_TASK));
});

test('static markup keeps the contract', () => {
  assert.ok(!/[–—]/.test(staticHtml));
  assert.ok(!/\sstyle=|<form|<script|<template|<noscript|\shidden[\s>=]|href="#/.test(staticHtml));
  for (const m of staticHtml.matchAll(/class="([^"]+)"/g)) for (const c of m[1].split(/\s+/)) assert.ok(c.startsWith('dm-'), c);
  for (const m of staticHtml.matchAll(/\sid="([^"]+)"/g)) assert.ok(m[1].startsWith('dm-scratch-and-dent'), m[1]);
  for (const m of staticHtml.matchAll(/aria-hidden="true"/g)) {
    const before = staticHtml.slice(0, m.index);
    assert.ok(/<svg[^>]*$/.test(before), 'aria-hidden only on svg');
  }
  assert.ok(!/customer_confirmed|ask_missing|booked_mobile|review_path|\bR\d+\b/.test(staticText));
});
