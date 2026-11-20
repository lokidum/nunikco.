// node --test automation/pages/demos/car-washing.test.js
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import * as L from './car-washing.logic.js';

const spec = JSON.parse(readFileSync(fileURLToPath(new URL('../content/car-washing.workflow.json', import.meta.url)), 'utf8'));
const staticHtml = readFileSync(fileURLToPath(new URL('../content/car-washing.demo.html', import.meta.url)), 'utf8');
const textOf = (html) => html.replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/\s+/g, ' ');
const staticText = textOf(staticHtml);
const D = L.DEFAULTS;
const full = (inputs) => ({ ...D, ...inputs });

test('inputs: option lists and defaults match the spec word for word', () => {
  const lists = { size: L.SIZES, condition: L.CONDITIONS, time: L.TIMES, service: L.SERVICES, suburb: L.SUBURBS, site: L.SITES };
  for (const inp of spec.inputs) {
    assert.deepEqual(lists[inp.id], inp.options, inp.id);
    assert.equal(D[inp.id], inp.default, inp.id);
  }
});

test('packages and add-ons match the spec', () => {
  assert.deepEqual(L.PACKAGES.map((p) => [p.name, p.base, p.level]), spec.packages.map((p) => [p.name, p.base_minutes, p.built_for_level]));
  assert.deepEqual(L.ADDONS.map((a) => [a.name, a.extra]), spec.addons.map((a) => [a.name, a.extra_minutes]));
});

test('R2: size adders and slots', () => {
  assert.deepEqual(L.SIZES.map(L.sizeAdder), [0, 15, 30, 45]);
  assert.deepEqual(L.TIMES.map(L.slotMinutes), [90, 180, 300, 480]);
  assert.throws(() => L.sizeAdder('Bus'), RangeError);
  assert.throws(() => L.slotMinutes(''), RangeError);
  assert.throws(() => L.neededLevel(undefined), RangeError);
});

test('R3: needed level and scope', () => {
  assert.deepEqual(L.CONDITIONS.map(L.neededLevel), [1, 2, 3, 4]);
  assert.deepEqual(L.CONDITIONS.map(L.neededScope), ['out', 'both', 'both', 'both']);
});

test('R5 to R7: the score table by condition', () => {
  const table = { Light: [70, 30, 35, 35], Normal: [25, 25, 60, 50], Heavy: [10, 10, 70, 60], Neglected: [10, 10, 55, 70] };
  L.CONDITIONS.forEach((c) => {
    const r = L.rank(full({ condition: c, time: 'A full day, up to 8 hours', service: 'Drop-off' }));
    const byKey = Object.fromEntries(r.cards.map((x) => [x.key, x.score]));
    assert.deepEqual(['A', 'B', 'C', 'D'].map((k) => byKey[k]), table[c.split(':')[0]], c);
  });
});

test('R6: depth points at every distance', () => {
  assert.deepEqual([-3, -2, -1, 0, 1, 2, 3].map(L.depth), [0, 0, 15, 30, 20, 10, 10]);
});

test('R12: every coverage and depth line', () => {
  assert.equal(L.coverageLine('out', 'out'), 'Covers the outside, which is what you described.');
  assert.equal(L.coverageLine('out', 'both'), 'Covers the inside as well, which you did not ask for.');
  assert.equal(L.coverageLine('out', 'in'), 'Covers the inside only. The outside stays untouched.');
  assert.equal(L.coverageLine('both', 'out'), 'Covers the outside only. The inside stays untouched.');
  assert.equal(L.coverageLine('both', 'in'), 'Covers the inside only. The outside stays untouched.');
  assert.equal(L.coverageLine('both', 'both'), 'Covers the inside and outside.');
  assert.equal(L.depthLine(0), 'Built for this level of dirt.');
  assert.equal(L.depthLine(-1), 'Built for a lighter state than yours, so some marks may stay.');
  assert.equal(L.depthLine(-3), 'Built for a much lighter state than yours.');
  assert.equal(L.depthLine(1), 'More thorough than your car needs.');
  assert.equal(L.depthLine(3), 'Far more than your car needs.');
});

test('R9: mobile status order', () => {
  assert.equal(L.mobileStatus(full({ suburb: 'Testfield', site: 'No tap or power' })), 'blocked_area');
  assert.equal(L.mobileStatus(full({ suburb: 'Demoburg', site: 'No tap or power' })), 'blocked_site');
  assert.equal(L.mobileStatus(full({ suburb: 'Demoburg' })), 'request');
  assert.equal(L.mobileStatus(full({ suburb: 'Suburb not listed' })), 'request');
  assert.equal(L.mobileStatus(full({ suburb: 'Sampleville', site: 'Tap and power, open sun' })), 'ok');
  assert.equal(L.mobileStatus(full({ service: 'Drop-off', suburb: 'Testfield', site: 'No tap or power' })), 'ok');
});

for (const v of spec.test_vectors) {
  test('vector: ' + v.case, () => {
    const s = full(v.inputs);
    const r = L.rank(s);
    assert.equal(r.status, v.mobile_status);
    assert.deepEqual(r.cards.map((c) => ({ rank: c.rank, package: c.name, minutes: c.minutes, score: c.score, tier: c.tier })), v.ranking);
    assert.equal(r.cards[0].name, v.top_package);
    const a = L.addons(r);
    assert.deepEqual(a.list.map((x) => ({ name: x.name, extra_minutes: x.extra, fits_slot: x.fits })), v.addons);
    if (v.drop_off_top) {
      assert.match(L.banner(s, r), new RegExp('Drop-off would put ' + v.drop_off_top.package + ' first, at about ' + v.drop_off_top.minutes + ' minutes\\.$'));
    }
    if (v.shortest) {
      assert.equal(L.banner(s, r), 'Nothing fits a ' + r.slot + ' minute slot for this vehicle. The shortest package is ' + v.shortest.package + ' at about ' + v.shortest.minutes + ' minutes. Choose a longer slot.');
    }
  });
}

test('sample run: reasons, tags, add-ons and leaves-out line', () => {
  const sr = spec.sample_run;
  const r = L.rank(sr.inputs);
  assert.equal(r.status, 'ok');
  r.cards.forEach((c, i) => {
    const want = sr.results.ranking[i];
    assert.equal(c.name, want.package);
    assert.equal(c.minutes, want.minutes);
    assert.equal(c.tag, want.tag);
    assert.deepEqual(c.reasons, want.reasons);
  });
  const a = L.addons(r);
  assert.deepEqual(a.together, { minutes: 245, over: false });
  assert.equal(L.banner(sr.inputs, r), null);
  assert.equal(L.WASH_WATER, sr.results.wash_water_line);
  assert.equal(L.leavesOut(r.cards[2]), sr.results.if_customer_picks_rank_3);
  assert.equal(L.leavesOut(r.cards[0]), null);
});

test('R10 and R13: open sun makes Deep detail unavailable for mobile only', () => {
  const r = L.rank(full({ site: 'Tap and power, open sun' }));
  const d = r.cards.find((c) => c.key === 'D');
  assert.equal(d.tier, 2);
  assert.equal(d.tag, 'Not available');
  assert.equal(d.reasons[2], 'Deep detail needs shade for mobile jobs in this example.');
  const drop = L.rank(full({ service: 'Drop-off', site: 'Tap and power, open sun' }));
  assert.equal(drop.cards.find((c) => c.key === 'D').tier, 0);
});

test('R10: tier 2 beats tier 1 (blocked and too long stays Not available)', () => {
  const r = L.rank(full({ suburb: 'Testfield', time: 'Up to 1.5 hours' }));
  assert.ok(r.cards.every((c) => c.tier === 2 && c.tag === 'Not available'));
  assert.equal(r.cards[0].reasons[2], 'Mobile service is not offered in Testfield in this example.');
  const s = L.rank(full({ site: 'No tap or power' }));
  assert.equal(s.cards[0].reasons[2], 'The crew needs a tap and power on site in this example.');
});

test('R14: banners', () => {
  const area = full({ suburb: 'Testfield' });
  assert.equal(L.banner(area, L.rank(area)), 'Testfield is outside the example mobile area. Drop-off would put Inside and out first, at about 180 minutes.');
  const site = full({ site: 'No tap or power' });
  assert.equal(L.banner(site, L.rank(site)), 'Mobile needs a tap and power on site in this example. Drop-off would put Inside and out first, at about 180 minutes.');
  const edge = full({ suburb: 'Demoburg' });
  assert.equal(L.banner(edge, L.rank(edge)), spec.messages[4].text);
  // Drop-off pick follows the same slot: a blocked mobile job in a 90 minute slot
  const tight = full({ suburb: 'Testfield', time: 'Up to 1.5 hours' });
  assert.equal(L.banner(tight, L.rank(tight)), 'Testfield is outside the example mobile area. Drop-off would put Exterior refresh first, at about 90 minutes. The package built for this car, Inside and out, needs about 180 minutes. Choose a longer slot.');
});

test('R14: edge of area with nothing fitting shows the nothing-fits banner, not the request', () => {
  const s = full({ suburb: 'Demoburg', size: 'Van or seven-seater', time: 'Up to 1.5 hours', condition: 'Normal: a few weeks of use, inside and out' });
  const r = L.rank(s);
  assert.match(L.banner(s, r), /^Nothing fits a 90 minute slot/);
  assert.ok(r.cards.every((c) => c.tag === 'Needs a longer slot'));
  assert.deepEqual(L.addons(r).list, []);
});

test('R16: request tags every tier 0 card', () => {
  const r = L.rank(full({ suburb: 'Demoburg', site: 'Tap and power, open sun' }));
  assert.deepEqual(r.cards.map((c) => c.tag), ['Request, office confirms', 'Request, office confirms', 'Request, office confirms', 'Not available']);
});

test('R15: add-on rules by top package and level', () => {
  const normal = full({ condition: 'Normal: a few weeks of use, inside and out', service: 'Drop-off' });
  assert.deepEqual(L.addons(L.rank(normal)).list.map((a) => a.name), ['Wheel arches and door jambs']);
  const neglected = full({ condition: 'Neglected: stains, smells or months of build-up', service: 'Drop-off', time: 'A full day, up to 8 hours' });
  assert.deepEqual(L.addons(L.rank(neglected)), { list: [], line: L.D_LINE });
  // Neglected but D too long: C is top at level 4, no add-on rule
  const tight = full({ condition: 'Neglected: stains, smells or months of build-up', service: 'Drop-off', time: 'Up to 3 hours' });
  const rt = L.rank(tight);
  assert.equal(rt.cards[0].key, 'C');
  assert.deepEqual(L.addons(rt).list, []);
  // Heavy SUV in 3 hours: C 180 equals the slot, both add-ons do not fit
  const h = L.addons(L.rank(full({ time: 'Up to 3 hours' })));
  assert.deepEqual(h.list.map((a) => a.fits), [false, false]);
  assert.equal(h.together, null);
});

test('R15: top package B shows the second-visit line', () => {
  // Light car, 90 minute slot, van: A 105 too long, B 135 too long. Small car: A 60 first.
  // B is top only when A is unavailable but B fits: never with these rules, so call addons on a crafted result.
  const r = { slot: 180, need: 1, cards: [{ key: 'B', tier: 0, minutes: 90 }] };
  assert.deepEqual(L.addons(r), { list: [], line: L.B_LINE });
});

test('R15: together over the slot', () => {
  // Heavy sedan, C 165 in 180: arches 185 no, pet 210 no. Heavy small, C 150 in 180: arches fits, pet 195 no.
  const small = L.addons(L.rank(full({ size: 'Small hatch or coupe', time: 'Up to 3 hours', service: 'Drop-off' })));
  assert.deepEqual(small.list.map((a) => a.fits), [true, false]);
  assert.equal(small.together, null);
  const r = { slot: 200, need: 3, cards: [{ key: 'C', tier: 0, minutes: 150 }] };
  assert.deepEqual(L.addons(r).together, { minutes: 215, over: true });
});

test('step 4: totals and longer slots', () => {
  const c = L.rank(D).cards[0];
  assert.deepEqual(L.total(c, [], 300), { minutes: 180, fits: true });
  assert.deepEqual(L.total(c, ['Wheel arches and door jambs', 'Pet hair and sand removal'], 300), { minutes: 245, fits: true });
  assert.deepEqual(L.total(c, ['Pet hair and sand removal'], 200), { minutes: 225, fits: false });
  assert.equal(L.longerSlot('Up to 3 hours'), 'Up to 5 hours');
  assert.equal(L.longerSlot('A full day, up to 8 hours'), null);
  assert.equal(L.slotFor(225), 'Up to 5 hours');
  assert.equal(L.slotFor(90), 'Up to 1.5 hours');
  assert.equal(L.slotFor(481), null);
});

test('messages match the spec templates', () => {
  const fill = (t, m) => t.replace(/\{([^}]+)\}/g, (_, k) => m[k]);
  const c = L.rank(D).cards[0];
  assert.equal(L.bookingText(c, 180, 'Mobile'), fill(spec.messages[0].text, { package: 'Inside and out', minutes: 180, 'mobile or drop-off': 'mobile', scope: 'the inside and outside' }));
  assert.equal(L.prepText(c), fill(spec.messages[2].text, { package: 'Inside and out' }));
  assert.equal(L.worseText('Inside and out', 'Pet hair and sand removal', 45), fill(spec.messages[3].text, { package: 'Inside and out', 'add-on': 'Pet hair and sand removal', minutes: 45 }));
  assert.equal(L.REQUEST_TEXT, spec.messages[4].text);
});

test('every input combination ranks four cards without throwing', () => {
  let n = 0;
  for (const size of L.SIZES) for (const condition of L.CONDITIONS) for (const time of L.TIMES)
    for (const service of L.SERVICES) for (const suburb of L.SUBURBS) for (const site of L.SITES) {
      const s = { size, condition, time, service, suburb, site };
      const r = L.rank(s);
      assert.equal(r.cards.length, 4);
      assert.deepEqual(r.cards.map((c) => c.rank), [1, 2, 3, 4]);
      for (let i = 1; i < 4; i++) assert.ok(r.cards[i - 1].tier <= r.cards[i].tier);
      L.banner(s, r);
      L.addons(r);
      n++;
    }
  assert.equal(n, 4 * 4 * 4 * 2 * 5 * 3);
});

test('static example shows the sample run word for word', () => {
  const sr = spec.sample_run;
  const r = L.rank(sr.inputs);
  for (const v of Object.values(sr.inputs)) assert.ok(staticText.includes(v), v);
  for (const c of r.cards) {
    assert.ok(staticText.includes(c.name));
    assert.ok(staticText.includes(c.covers), c.covers);
    for (const line of c.reasons) assert.ok(staticText.includes(line), line);
  }
  for (const t of ['Wheel arches and door jambs', 'Pet hair and sand removal', 'All together: 245 minutes', sr.results.wash_water_line,
    sr.results.if_customer_picks_rank_3, L.bookingText(r.cards[0], 180, 'Mobile'), L.prepText(r.cards[0]),
    L.worseText('Inside and out', 'Pet hair and sand removal', 45), L.REQUEST_TEXT,
    L.banner(full({ suburb: 'Testfield' }), L.rank(full({ suburb: 'Testfield' }))),
    L.banner(full({ site: 'No tap or power' }), L.rank(full({ site: 'No tap or power' }))),
    'Nothing fits a 90 minute slot for this vehicle. The shortest package is Exterior refresh at about 105 minutes. Choose a longer slot.',
    'Deep detail needs shade for mobile jobs in this example.']) {
    assert.ok(staticText.includes(t), t);
  }
});

test('no dashes or banned words in the static example or the logic', () => {
  const logic = readFileSync(fileURLToPath(new URL('./car-washing.logic.js', import.meta.url)), 'utf8');
  for (const src of [staticHtml, logic]) {
    assert.ok(!/[\u2013\u2014]/.test(src));
    for (const w of spec.terminology.avoid) assert.ok(!src.toLowerCase().includes(w.toLowerCase()), w);
  }
  assert.ok(!/\$\d/.test(staticHtml));
});

// Fixes after QA (automation/qa/reports/car-washing.md, S1, S3, S4, S5).
const VAN_NORMAL_3H = full({ size: 'Van or seven-seater', condition: 'Normal: a few weeks of use, inside and out', time: 'Up to 3 hours' });
const SMALL_NEGLECTED_90 = full({ size: 'Small hatch or coupe', condition: 'Neglected: stains, smells or months of build-up', time: 'Up to 1.5 hours', service: 'Drop-off' });

test('S1: a weaker package that fits does not pass for the best match', () => {
  const r = L.rank(VAN_NORMAL_3H);
  assert.equal(r.cards[0].name, 'Exterior refresh');
  assert.equal(L.mismatch(r).name, 'Inside and out');
  assert.equal(L.banner(VAN_NORMAL_3H, r), 'The package built for this car, Inside and out, needs about 195 minutes. Choose a longer slot.');
  assert.equal(L.slotFor(L.mismatch(r).minutes), 'Up to 5 hours');
  assert.equal(L.headline(VAN_NORMAL_3H, r), 'Built for this car: Inside and out, 195 minutes. It needs a longer slot.');
  // Picking the rank 1 card now says what it leaves out.
  assert.equal(L.leavesOut(r.cards[0], r.cards[0]), 'This leaves out: Covers the outside only. The inside stays untouched. Built for a lighter state than yours, so some marks may stay. Confirm to continue.');

  const n = L.rank(SMALL_NEGLECTED_90);
  assert.equal(L.banner(SMALL_NEGLECTED_90, n), 'The package built for this car, Deep detail, needs about 270 minutes. Choose a longer slot.');
});

test('S1: the drop-off pick in a blocked banner names the better package too', () => {
  const s = { ...SMALL_NEGLECTED_90, service: 'Mobile', suburb: 'Testfield' };
  assert.equal(L.banner(s, L.rank(s)), 'Testfield is outside the example mobile area. Drop-off would put Exterior refresh first, at about 60 minutes. The package built for this car, Deep detail, needs about 270 minutes. Choose a longer slot.');
  assert.equal(L.headline(s, L.rank(s)), 'Mobile is not offered for this job. Drop-off pick: Exterior refresh, 60 minutes.');
});

test('S1: mismatch and request lines together, request alone unchanged', () => {
  const s = { ...VAN_NORMAL_3H, suburb: 'Demoburg' };
  assert.equal(L.banner(s, L.rank(s)), 'The package built for this car, Inside and out, needs about 195 minutes. Choose a longer slot. ' + L.REQUEST_TEXT);
});

test('S1: no mismatch when the best match fits, when nothing fits, or when every card is unavailable', () => {
  for (const v of spec.test_vectors) {
    const s = full(v.inputs);
    const r = L.rank(s);
    assert.equal(L.mismatch(r), null, v.case);
  }
  assert.equal(L.headline(D, L.rank(D)), 'Recommended: Inside and out, 180 minutes.');
});

test('S1: across every input, the ringed best match is never beaten on score by a card that is not unavailable', () => {
  for (const size of L.SIZES) for (const condition of L.CONDITIONS) for (const time of L.TIMES) {
    const r = L.rank({ ...D, size, condition, time, service: 'Drop-off' });
    const b = L.bestMatch(r);
    assert.ok(r.cards.every((c) => c.score <= b.score));
    if (r.cards[0].tier === 0 && b.tier === 1) assert.equal(L.mismatch(r), b);
    if (r.cards[0].tier === 0 && b.tier === 0) assert.equal(b.key, r.cards[0].key);
  }
});

test('S4: the leaves-out line lists only what is really left out', () => {
  const r = L.rank(D);
  const deep = r.cards.find((c) => c.key === 'D');
  assert.equal(L.leavesOut(deep, r.cards[0]), 'This takes 120 minutes more than the recommended package, Inside and out. Confirm to continue.');
  const light = L.rank(full({ condition: 'Light: dusty outside, tidy inside', service: 'Drop-off' }));
  const b = light.cards.find((c) => c.key === 'B');
  assert.equal(L.leavesOut(b, light.cards[0]), 'This leaves out: Covers the inside only. The outside stays untouched. Confirm to continue.');
  const c = light.cards.find((x) => x.key === 'C');
  assert.equal(L.leavesOut(c, light.cards[0]), 'This takes 90 minutes more than the recommended package, Exterior refresh. Confirm to continue.');
  assert.equal(L.leavesOut(r.cards[0], r.cards[0]), null);
  // Never a positive line after "This leaves out:"
  for (const condition of L.CONDITIONS) for (const time of L.TIMES) {
    const x = L.rank({ ...D, condition, time, service: 'Drop-off' });
    for (const card of x.cards) {
      const t = L.leavesOut(card, x.cards[0]) || '';
      for (const good of ['Covers the inside and outside.', 'Built for this level of dirt.', 'More thorough', 'Far more', 'which is what you described', 'which you did not ask for']) {
        assert.ok(!(t.startsWith('This leaves out:') && t.includes(good)), t);
      }
    }
  }
});

test('S3: a request gets an acknowledgement, not the prep text', () => {
  const c = L.rank(D).cards[0];
  const t = L.requestAckText(c);
  assert.equal(t, 'Hi Sam, Example Detailing Co. has your request for Inside and out. The office will confirm a time before anything is booked. Nothing to do until then.');
  assert.ok(!/arrive|times booked/.test(t));
});
