// node --test automation/pages/demos/removalists.test.js
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import * as L from './removalists.logic.js';

const spec = JSON.parse(readFileSync(fileURLToPath(new URL('../content/removalists.workflow.json', import.meta.url)), 'utf8'));
const staticHtml = readFileSync(fileURLToPath(new URL('../content/removalists.demo.html', import.meta.url)), 'utf8');
const textOf = (html) => html.replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/&#39;|&rsquo;/g, "'").replace(/\s+/g, ' ');
const staticText = textOf(staticHtml);
const D = L.DEFAULTS;
const brief = (more) => ({ ...structuredClone(D), ...more });
const plain = (flags) => flags.map((f) => ({ severity: f.severity, text: f.text }));

// ── the spec's inputs, word for word ───────────────────────────────────

test('inputs: options and defaults match the spec', () => {
  const by = Object.fromEntries(spec.inputs.map((i) => [i.id, i]));
  for (const r of L.ROOMS) {
    assert.equal(by[r.id].label, r.label);
    assert.equal(by[r.id].type, 'counter');
    assert.equal(by[r.id].min, 0);
    assert.equal(by[r.id].max, L.MAX_ROOMS);
    assert.equal(D.rooms[r.id], by[r.id].default);
  }
  assert.deepEqual(L.BULKY, by.bulky.options);
  assert.deepEqual(D.bulky, by.bulky.default);
  for (const k of ['pickup_level', 'delivery_level']) {
    assert.deepEqual(L.LEVELS, by[k].options);
    assert.equal(D[k], by[k].default);
  }
  for (const k of ['pickup_parking', 'delivery_parking']) {
    assert.deepEqual(L.PARKING, by[k].options);
    assert.equal(D[k], by[k].default);
  }
  assert.deepEqual(L.FLEX, by.flex.options);
  assert.deepEqual(L.TIED, by.tied.options);
  assert.equal(D.flex, by.flex.default);
  assert.equal(D.tied, by.tied.default);
  assert.equal(D.move_date, by.move_date.default);
  assert.equal(L.MIN_DATE, by.move_date.min);
  assert.equal(L.MAX_DATE, by.move_date.max);
});

test('templates equal the spec messages', () => {
  const m = Object.fromEntries(spec.messages.map((x) => [x.id, x.text]));
  assert.equal(L.TEMPLATES.ready, m.ready_message);
  assert.equal(L.TEMPLATES.confirm, m.confirm_message);
  assert.equal(L.TEMPLATES.photos, m.photo_message);
});

test('defaults are the sample run inputs', () => {
  const s = spec.sample_run.inputs;
  assert.deepEqual(D.rooms, s.rooms);
  for (const k of Object.keys(s)) if (k != 'rooms') assert.deepEqual(D[k], s[k], k);
});

// ── every test vector ──────────────────────────────────────────────────

for (const v of spec.test_vectors) {
  test('vector: ' + v.name, () => {
    const r = L.run(v.inputs, 'Tanvi');
    const e = v.expected;
    assert.equal(r.verdict, e.verdict);
    if (e.missing) {
      assert.deepEqual(r.missing, e.missing);
      assert.equal(r.flags, undefined, 'no flags on an incomplete brief');
      assert.equal(r.message, undefined, 'no message on an incomplete brief');
      return;
    }
    assert.equal(r.total_rooms, e.total_rooms);
    assert.equal(r.rooms_line, e.rooms_line);
    assert.deepEqual(r.bulky, e.bulky);
    assert.equal(r.move_date_display, e.move_date_display);
    assert.deepEqual(plain(r.flags), e.flags);
    assert.equal(r.check_count, e.check_count);
    assert.equal(r.message, e.message);
  });
}

test('sample run results equal the spec', () => {
  const r = L.run(D);
  const e = spec.sample_run.results;
  assert.equal(r.total_rooms, e.total_rooms);
  assert.equal(r.rooms_line, e.rooms_line);
  assert.deepEqual(r.bulky, e.bulky);
  assert.deepEqual(plain(r.flags), e.flags);
  assert.equal(r.check_count, e.check_count);
  assert.equal(r.verdict, e.verdict);
  assert.equal(r.message, e.message);
  assert.equal(r.state, 'photos_requested');
  assert.equal(r.note_count, 4);
});

// ── R2: counters ───────────────────────────────────────────────────────

test('R2: counters step by 1 and stop at 0 and 10', () => {
  assert.equal(L.stepCount(3, 1), 4);
  assert.equal(L.stepCount(3, -1), 2);
  assert.equal(L.stepCount(0, -1), 0);
  assert.equal(L.stepCount(10, 1), 10);
  assert.equal(L.stepCount(9, 5), 10, 'a big step still moves one');
  assert.equal(L.stepCount(4, 0), 4);
});

test('R2: bad counter values are brought into range', () => {
  assert.equal(L.clampCount(-3), 0);
  assert.equal(L.clampCount(11), 10);
  assert.equal(L.clampCount(2.7), 2);
  assert.equal(L.clampCount('4'), 4);
  assert.equal(L.clampCount(''), 0);
  assert.equal(L.clampCount(undefined), 0);
  assert.equal(L.clampCount(NaN), 0);
  assert.equal(L.clampCount(Infinity), 0);
  assert.equal(L.totalRooms({ bedrooms: 2 }), 2, 'missing categories count as 0');
  assert.equal(L.totalRooms(undefined), 0);
});

test('R2 and R5: total and rooms line', () => {
  assert.equal(L.totalRooms(D.rooms), 7);
  assert.equal(L.roomsLine({ bedrooms: 0, living: 0, study: 0, garage: 0, outdoor: 2 }), 'Outdoor area: 2');
  assert.equal(L.roomsLine({ bedrooms: 0, living: 1, study: 0, garage: 3, outdoor: 0 }), 'Living and dining areas: 1; Garage or shed: 3');
  assert.equal(L.roomsLine({}), '');
});

// ── R3: date ───────────────────────────────────────────────────────────

test('R3: valid move dates', () => {
  assert.equal(L.validDate('2020-01-01'), true);
  assert.equal(L.validDate('2035-12-31'), true);
  assert.equal(L.validDate('2028-02-29'), true);
  assert.equal(L.validDate('2019-12-31'), false);
  assert.equal(L.validDate('2036-01-01'), false);
  assert.equal(L.validDate('2027-02-29'), false);
  assert.equal(L.validDate('2027-02-30'), false);
  assert.equal(L.validDate('14/05/2027'), false);
  assert.equal(L.validDate(''), false);
  assert.equal(L.validDate(undefined), false);
  assert.equal(L.validDate(20270514), false);
});

test('R11: date display', () => {
  assert.equal(L.showDate('2027-05-14'), 'Fri 14 May 2027');
  assert.equal(L.showDate('2027-03-07'), 'Sun 7 Mar 2027');
});

// ── R4: incomplete ─────────────────────────────────────────────────────

test('R4: rooms message first, date message second', () => {
  const none = { bedrooms: 0, living: 0, study: 0, garage: 0, outdoor: 0 };
  assert.deepEqual(L.run(brief({ rooms: none })).missing, [L.MISSING_ROOMS]);
  assert.deepEqual(L.run(brief({ move_date: '' })).missing, [L.MISSING_DATE]);
  assert.deepEqual(L.run(brief({ rooms: none, move_date: '2019-01-01' })).missing, [L.MISSING_ROOMS, L.MISSING_DATE]);
  assert.equal(L.run(brief({ rooms: none })).state, 'incomplete');
  assert.equal(L.run(brief({ rooms: { outdoor: 1 } })).verdict, L.VERDICTS.photos, 'one room is enough');
});

// ── R6 to R8: flags ────────────────────────────────────────────────────

test('R6: every access option at each end', () => {
  const quiet = { bulky: [], tied: 'No', flex: 'Flexible by a few days', move_date: '2027-05-12' };
  const sev = (k, v) => plain(L.flagsFor(brief({ ...quiet, pickup_level: L.LEVELS[0], pickup_parking: L.PARKING[0], delivery_level: L.LEVELS[0], delivery_parking: L.PARKING[0], [k]: v })));
  assert.deepEqual(sev('pickup_level', L.LEVELS[0]), []);
  assert.deepEqual(sev('pickup_level', L.LEVELS[1]), [{ severity: 'note', text: 'Pick-up: a few outside steps. Note how many.' }]);
  assert.deepEqual(sev('delivery_level', L.LEVELS[2]), [{ severity: 'check', text: 'Delivery: stairs inside. Ask how many flights and whether large items fit the stairwell.' }]);
  assert.deepEqual(sev('delivery_level', L.LEVELS[3]), [{ severity: 'check', text: 'Delivery: lift. Ask whether it must be booked and when it can be used.' }]);
  assert.deepEqual(sev('delivery_parking', L.PARKING[1]), [{ severity: 'note', text: 'Delivery: short carry from the truck to the door.' }]);
  assert.deepEqual(sev('pickup_parking', L.PARKING[2]), [{ severity: 'check', text: 'Pick-up: long carry from the truck. Ask how far and over what ground.' }]);
  assert.deepEqual(sev('pickup_parking', 'Helicopter pad'), [], 'an unknown option raises nothing');
});

test('R6: order is pick-up then delivery, level then parking', () => {
  const f = L.flagsFor(brief({ bulky: [], pickup_level: L.LEVELS[1], pickup_parking: L.PARKING[1], delivery_level: L.LEVELS[3], delivery_parking: L.PARKING[3] }));
  assert.deepEqual(f.map((x) => x.text.split('.')[0]), [
    'Pick-up: a few outside steps', 'Pick-up: short carry from the truck to the door',
    'Delivery: lift', 'Delivery: truck parking is restricted']);
});

test('R7: bulky items follow option order, and the stairs check needs stairs inside', () => {
  const f = L.flagsFor(brief({ bulky: ['Safe', 'Piano', 'Safe', 'Kayak'], pickup_level: L.LEVELS[0], delivery_level: L.LEVELS[2] }));
  const t = f.map((x) => x.text);
  const i = t.indexOf('Bulky items listed: 2. Notes below.');
  assert.ok(i >= 0);
  assert.ok(t[i + 1].startsWith('Piano:'));
  assert.ok(t[i + 2].startsWith('Safe:'));
  assert.equal(t[i + 3], 'Bulky items and stairs on the same move. Ask for photos of the stairwell.');
  const lift = L.flagsFor(brief({ pickup_level: L.LEVELS[3], delivery_level: L.LEVELS[1] })).map((x) => x.text);
  assert.ok(!lift.some((x) => x.startsWith('Bulky items and stairs')), 'a lift is not stairs');
  const none = L.flagsFor(brief({ bulky: [] })).map((x) => x.text);
  assert.ok(!none.some((x) => x.startsWith('Bulky')), 'no bulky flags without items');
});

test('R8: date flags in order, flexible adds nothing, weekend only on a valid date', () => {
  const t = (more) => L.flagsFor(brief({ bulky: [], pickup_level: L.LEVELS[0], pickup_parking: L.PARKING[0], delivery_level: L.LEVELS[0], delivery_parking: L.PARKING[0], ...more })).map((x) => x.text.split('.')[0]);
  assert.deepEqual(t({ tied: 'Yes', flex: 'Fixed date', move_date: '2027-05-16' }), [
    'Date is tied to a settlement or lease end', 'Date is fixed', 'Move date is a Saturday or Sunday']);
  assert.deepEqual(t({ flex: 'Flexible by a week or more', move_date: '2027-05-15' }), ['Move date is a Saturday or Sunday']);
  assert.deepEqual(t({ flex: 'Flexible by a few days', move_date: '2027-05-17' }), []);
  assert.deepEqual(t({ move_date: '2027-02-30' }), []);
});

// ── R9 to R11: verdict, topics, message ────────────────────────────────

test('R9: thresholds', () => {
  assert.equal(L.tierFor(0), 'ready');
  assert.equal(L.tierFor(1), 'confirm');
  assert.equal(L.tierFor(2), 'confirm');
  assert.equal(L.tierFor(3), 'photos');
  assert.equal(L.tierFor(12), 'photos');
});

test('R9: notes never change the verdict', () => {
  const r = L.run(brief({ bulky: [], pickup_level: L.LEVELS[1], pickup_parking: L.PARKING[1], delivery_level: L.LEVELS[1], delivery_parking: L.PARKING[1], flex: 'Fixed date', move_date: '2027-05-15' }));
  assert.equal(r.check_count, 0);
  assert.equal(r.note_count, 6);
  assert.equal(r.verdict, L.VERDICTS.ready);
  assert.equal(r.message, 'Hi Tanvi, thanks for your move brief. We have what we need and will send a written quote for Sat 15 May 2027.');
});

test('R10: one check with a lease date only, confirm', () => {
  const r = L.run(brief({ bulky: [], pickup_level: L.LEVELS[0], pickup_parking: L.PARKING[0], delivery_level: L.LEVELS[0], delivery_parking: L.PARKING[0], tied: 'Yes' }));
  assert.equal(r.check_count, 1);
  assert.equal(r.message, 'Hi Tanvi, thanks for your move brief. Before we send a written quote we need to confirm: your settlement or lease date. We will contact you to go through them.');
});

test('R10: photo topics leave out the lease date and the bulky-and-stairs check', () => {
  const r = L.run(brief({ tied: 'Yes' }));
  assert.equal(r.check_count, 5);
  assert.equal(r.message, 'Hi Tanvi, thanks for your move brief. To quote properly we would like photos or a short video of: the stairs at pick-up; truck parking at pick-up; your bulky items (Piano, Large fridge or freezer). Reply with them when you can. Nothing is booked yet.');
});

test('R12: the copied summary holds every section', () => {
  const r = L.run(D);
  const s = L.summaryText(r);
  assert.ok(s.includes(r.verdict));
  assert.ok(s.includes(r.rooms_line + ' (total 7)'));
  assert.ok(s.includes('Piano, Large fridge or freezer'));
  for (const f of r.flags) assert.ok(s.includes(f.text));
  assert.ok(s.includes(r.message));
  assert.ok(L.summaryText(L.run(brief({ bulky: [] }))).includes('Bulky items: None listed'));
  assert.equal(L.summaryText(L.run(brief({ move_date: '' }))), 'Brief incomplete\nEnter a valid move date.');
});

test('R14: no volumes, prices, trucks, crews or hours in any output', () => {
  const bad = /cubic|\$|\bm3\b|tonne|truck size|crew of|\bhours?\b|price/i;
  for (const v of spec.test_vectors) {
    const r = L.run(v.inputs);
    assert.ok(!bad.test(L.summaryText(r)), v.name);
  }
  assert.ok(!bad.test(staticText.replace(/no volumes or prices/gi, '')));
});

// ── the static example and the logic agree ─────────────────────────────

test('static example shows the whole sample run', () => {
  const r = L.run(D);
  assert.ok(staticHtml.includes('id="dm-removalists"'));
  for (const s of [r.verdict, r.rooms_line, r.move_date_display, r.message, 'Example Removals', 'Tanvi',
    'Flexible by a few days', 'Stairs inside', 'Parking restricted', 'A few outside steps', 'Short carry from the truck']) {
    assert.ok(staticText.includes(s), 'missing: ' + s);
  }
  for (const f of r.flags) assert.ok(staticText.includes(f.text), 'missing flag: ' + f.text);
  assert.ok(staticText.includes('Total rooms 7') || staticText.includes('7 rooms'), 'total rooms');
});

test('static example shows the other paths with their exact messages', () => {
  const ready = L.run(spec.test_vectors[1].inputs);
  const confirm = L.run(spec.test_vectors[4].inputs);
  assert.ok(staticText.includes(ready.message));
  assert.ok(staticText.includes(confirm.message));
  assert.ok(staticText.includes(L.MISSING_ROOMS));
  assert.ok(staticText.includes(L.MISSING_DATE));
  assert.ok(staticText.includes(L.VERDICTS.ready));
  assert.ok(staticText.includes(L.VERDICTS.confirm));
  assert.ok(staticText.includes(L.VERDICTS.incomplete));
});

test('static example has no dashes and no internal identifiers', () => {
  assert.ok(!/[–—]/.test(staticHtml));
  assert.ok(!/photos_requested|customer_confirmed|\bR\d+\b|pickup_level|flex\b/.test(staticText));
});

test('count line uses singular forms for 1 (tally, state line, end cards)', () => {
  assert.equal(L.countLine(1, 0), '1 check, 0 notes');
  assert.equal(L.countLine(0, 1), '0 checks, 1 note');
  assert.equal(L.countLine(1, 1), '1 check, 1 note');
  assert.equal(L.countLine(4, 4), '4 checks, 4 notes');
  // The tester's repro: ground level and truck at the door at both ends, no bulky items, tied Yes.
  const r = L.run(brief({
    pickup_level: L.LEVELS[0], pickup_parking: L.PARKING[0],
    delivery_level: L.LEVELS[0], delivery_parking: L.PARKING[0], bulky: [], tied: 'Yes',
  }));
  assert.equal(L.countLine(r.check_count, r.note_count), '1 check, 0 notes');
});
