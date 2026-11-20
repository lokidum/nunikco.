// node --test automation/pages/demos/towing.test.js
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import * as L from './towing.logic.js';

const read = (p) => readFileSync(fileURLToPath(new URL(p, import.meta.url)), 'utf8');
const spec = JSON.parse(read('../content/towing.workflow.json'));
const staticHtml = read('../content/towing.demo.html');
const textOf = (html) => html.replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/&#39;|&rsquo;/g, "'").replace(/&quot;/g, '"').replace(/\s+/g, ' ');
const staticText = textOf(staticHtml);
const msg = (r, id) => (r.messages.find((m) => m.id === id) || {}).text;

// ── the spec, word for word ─────────────────────────────────────────────

test('questions, options and defaults match the spec', () => {
  assert.deepEqual(L.QUESTIONS.map((q) => q.id), spec.inputs.map((i) => i.id));
  for (const input of spec.inputs) {
    assert.equal(L.QUESTIONS.find((q) => q.id === input.id).label, input.label);
    assert.deepEqual(L.OPTIONS[input.id], input.options);
    assert.equal(L.DEFAULTS[input.id], input.default);
  }
});

test('message templates and channels equal the spec', () => {
  for (const m of spec.messages) {
    assert.equal(L.MESSAGES[m.id], m.text, m.id);
    assert.equal(L.CHANNEL[m.id], m.channel, m.id);
  }
  assert.equal(Object.keys(L.MESSAGES).length, spec.messages.length);
});

test('coverage, vehicle and destination tables equal the spec', () => {
  for (const s of spec.coverage.suburbs) assert.equal(L.RING[s.name], s.ring, s.name);
  assert.deepEqual(L.ETA, spec.coverage.eta_bands_example);
  for (const [v, row] of Object.entries(spec.vehicle_table)) assert.equal(L.EQUIPMENT[v], row.towed ? row.equipment : null, v);
  assert.deepEqual(L.DEST_LINE, spec.destination_lines);
  assert.deepEqual([L.TASK_LOCATION, L.TASK_DESTINATION], spec.office_tasks.map((t) => t.replace(/ \(R\d+\)$/, '')));
  assert.equal(L.DRIVER_NOTE, spec.sample_run.results.driver_note);
});

// ── every test vector ───────────────────────────────────────────────────

for (const v of spec.test_vectors) {
  test('vector: ' + v.name, () => {
    const r = L.run(v.inputs);
    const e = v.expected;
    assert.equal(r.error, '');
    assert.equal(r.ending, e.ending);
    assert.equal(r.next, null);
    assert.deepEqual(r.asked, e.questions_asked);
    assert.deepEqual(r.tasks, e.office_tasks);
    assert.equal(r.job, e.job_created);
    if (e.message) assert.deepEqual(r.messages.map((m) => m.id), [e.message]);
    for (const k of ['suburb_line', 'priority', 'equipment', 'destination_line', 'arrival_range']) {
      if (k in e) assert.equal(r.board[k], e[k], k);
    }
  });
}

// ── the rules ───────────────────────────────────────────────────────────

test('R1: questions are asked in order, one at a time', () => {
  assert.deepEqual(L.run({}), { error: '', asked: ['suburb'], next: 'suburb', ending: null, job: false, board: {}, tasks: [], messages: [] });
  const one = L.run({ suburb: 'Mockvale' });
  assert.equal(one.next, 'safety');
  assert.equal(one.board.suburb_line, 'Mockvale, in area, outer ring');
  // A later answer without an earlier one is not used.
  assert.equal(L.run({ vehicle: 'Ute or 4WD' }).next, 'suburb');
  assert.equal(L.run({ suburb: 'Mockvale', vehicle: 'Ute or 4WD' }).next, 'safety');
  const three = L.run({ suburb: 'Mockvale', safety: 'Safe and off the road', vehicle: 'Motorbike' });
  assert.equal(three.next, 'destination');
  assert.equal(three.board.equipment, 'Tilt tray with bike straps');
  assert.equal(three.job, false);
});

test('R2 and R3: danger wins over every suburb, and nothing else is shown', () => {
  for (const suburb of L.OPTIONS.suburb) {
    const r = L.run({ suburb, safety: L.DANGER, vehicle: 'Ute or 4WD', destination: 'My home' });
    assert.equal(r.ending, 'danger', suburb);
    assert.deepEqual(r.asked, ['suburb', 'safety']);
    assert.deepEqual(r.messages, [{ id: 'danger_screen', channel: 'On screen', text: 'If you are in danger or someone is hurt, call 000 now.' }]);
    assert.deepEqual(r.tasks, []);
    assert.equal(r.job, false);
    assert.equal(r.board.priority, undefined);
  }
});

test('R4: coverage lookup, and an unlisted suburb is never treated as in area', () => {
  assert.deepEqual(L.coverage('Exampleton'), { status: 'in', ring: 'inner' });
  assert.deepEqual(L.coverage('Demoburg'), { status: 'in', ring: 'outer' });
  assert.deepEqual(L.coverage('Faraway Heights'), { status: 'out', ring: null });
  assert.deepEqual(L.coverage(L.UNLISTED), { status: 'unlisted', ring: null });
  for (const bad of ['', 'mockvale', 'Atlantis', 'toString', '__proto__', undefined]) assert.equal(L.coverage(bad).status, 'unknown', String(bad));
  assert.equal(L.suburbLine('Sampleford'), 'Sampleford, in area, inner ring');
  assert.equal(L.suburbLine('Testville'), 'Testville, outside the area');
  assert.equal(L.suburbLine(L.UNLISTED), 'Not listed, location to confirm');
  assert.equal(L.suburbLine('Atlantis'), '');
});

test('R5: outside the area names the suburb, twice, and asks nothing more', () => {
  for (const suburb of ['Testville', 'Faraway Heights']) {
    for (const safety of ['Safe and off the road', L.LIVE_ROAD]) {
      const r = L.run({ suburb, safety, vehicle: 'Car or small SUV', destination: 'My home' });
      assert.equal(r.ending, 'handover_area');
      assert.equal(msg(r, 'handover_area'), L.MESSAGES.handover_area.replaceAll('{suburb}', suburb));
      assert.deepEqual(r.asked, ['suburb', 'safety']);
      assert.equal(r.job, false);
    }
  }
});

test('R6: suburb not listed creates the location task only', () => {
  const r = L.run({ suburb: L.UNLISTED, safety: L.LIVE_ROAD });
  assert.equal(r.ending, 'handover_unlisted');
  assert.equal(msg(r, 'handover_unlisted'), L.MESSAGES.handover_unlisted);
  assert.deepEqual(r.tasks, ['Phone the caller to confirm the location']);
});

test('R7: truck or bus ends before the destination question, for every in-area suburb', () => {
  for (const suburb of ['Exampleton', 'Sampleford', 'Mockvale', 'Demoburg']) {
    const r = L.run({ suburb, safety: L.LIVE_ROAD, vehicle: 'Truck or bus', destination: 'My home' });
    assert.equal(r.ending, 'handover_vehicle');
    assert.deepEqual(r.asked, ['suburb', 'safety', 'vehicle']);
    assert.equal(r.board.destination_line, undefined);
    assert.equal(r.job, false);
  }
});

test('R8 to R12: the dispatch summary for every in-area combination', () => {
  let n = 0;
  for (const suburb of ['Exampleton', 'Sampleford', 'Mockvale', 'Demoburg']) {
    for (const safety of ['Safe and off the road', L.LIVE_ROAD]) {
      for (const vehicle of L.OPTIONS.vehicle.filter((v) => v !== 'Truck or bus')) {
        for (const destination of L.OPTIONS.destination) {
          const r = L.run({ suburb, safety, vehicle, destination });
          n++;
          assert.equal(r.ending, 'dispatch_summary');
          assert.equal(r.job, true);
          assert.equal(r.board.arrival_range, L.ETA[L.RING[suburb]]);
          assert.equal(r.board.priority, safety === L.LIVE_ROAD ? 'High, vehicle on or beside a live road' : 'Normal');
          assert.equal(r.board.equipment, spec.vehicle_table[vehicle].equipment);
          assert.equal(r.board.destination_line, spec.destination_lines[destination]);
          assert.deepEqual(r.tasks, destination === 'Not sure yet' ? [L.TASK_DESTINATION] : []);
          assert.match(msg(r, 'customer_received'), /ref EX-1042\./);
          assert.deepEqual(r.messages.map((m) => m.id), ['customer_received', 'office_summary', 'driver_note']);
        }
      }
    }
  }
  assert.equal(n, 4 * 2 * 5 * 4);
});

test('the sample run, word for word', () => {
  const r = L.run(spec.sample_run.inputs);
  const res = spec.sample_run.results;
  assert.equal(r.ending, spec.sample_run.ending);
  assert.deepEqual(r.asked, spec.sample_run.questions_asked);
  assert.equal(r.board.suburb_line, res.suburb_line);
  assert.equal(r.board.priority, res.priority);
  assert.equal(r.board.equipment, res.equipment);
  assert.equal(r.board.destination_line, res.destination_line);
  assert.equal(r.board.arrival_range + L.ETA_NOTE, res.arrival_range);
  assert.deepEqual(r.tasks, res.office_tasks);
  assert.equal(msg(r, 'customer_received'), 'Example Towing: we have your request, ref EX-1042. Ute or 4WD at Mockvale, going to: a workshop (address to confirm). Estimated arrival 40 to 70 minutes, confirmed when a driver is assigned. The driver will show you a towing form to read before anything is loaded.');
  assert.equal(msg(r, 'office_summary'), 'EX-1042 | Mockvale, in area, outer ring | Priority: High, vehicle on or beside a live road | Tilt tray | Workshop name and full address, to be confirmed with the caller and written on the towing form before loading | Arrival range 40 to 70 minutes | Tasks: none');
  assert.equal(msg(r, 'driver_note'), L.MESSAGES.driver_note);
});

test('the alternates in the sample run', () => {
  for (const [name, alt] of Object.entries(spec.sample_run.alternates)) {
    const r = L.run(alt.inputs);
    assert.equal(r.ending, alt.ending, name);
    if (alt.questions_asked) assert.deepEqual(r.asked, alt.questions_asked, name);
    if (alt.office_task) assert.deepEqual(r.tasks, [alt.office_task], name);
  }
});

test('placeholders: vehicle starts its sentence with a capital, destination short form, tasks or none', () => {
  assert.equal(L.lowerVehicle('Car or small SUV'), 'car or small SUV');
  assert.equal(L.lowerVehicle('Van or light commercial'), 'van or light commercial');
  assert.equal(L.lowerVehicle('Motorbike'), 'motorbike');
  const yard = L.run({ suburb: 'Exampleton', safety: 'Safe and off the road', vehicle: 'Motorbike', destination: 'Example Towing yard' });
  assert.equal(L.sentenceVehicle('Ute or 4WD'), 'Ute or 4WD');
  assert.equal(L.sentenceVehicle('Car or small SUV'), 'Car or small SUV');
  assert.equal(L.sentenceVehicle('Van or light commercial'), 'Van or light commercial');
  for (const v of L.OPTIONS.vehicle) assert.match(L.sentenceVehicle(v), /^[A-Z]/, v);
  assert.match(msg(yard, 'customer_received'), /ref EX-1042\. Motorbike at Exampleton, going to: the Example Towing yard\. Estimated arrival 20 to 40 minutes,/);
  const unsure = L.run({ suburb: 'Demoburg', safety: L.LIVE_ROAD, vehicle: 'Caravan or trailer', destination: 'Not sure yet' });
  assert.match(msg(unsure, 'customer_received'), /going to: to be confirmed\./);
  assert.match(msg(unsure, 'office_summary'), /\| Tasks: Phone the caller to confirm the destination before loading$/);
  const home = L.run({ suburb: 'Sampleford', safety: 'Safe and off the road', vehicle: 'Car or small SUV', destination: 'My home' });
  assert.match(msg(home, 'customer_received'), /ref EX-1042\. Car or small SUV at Sampleford, going to: home\./);
  for (const r of [yard, unsure, home]) for (const m of r.messages) assert.ok(!/[{}]/.test(m.text), m.text);
});

test('every sentence in the customer text starts with a capital, for every dispatch', () => {
  for (const vehicle of L.OPTIONS.vehicle.filter((v) => v !== 'Truck or bus')) {
    for (const destination of L.OPTIONS.destination) {
      const t = msg(L.run({ suburb: 'Demoburg', safety: 'Safe and off the road', vehicle, destination }), 'customer_received');
      for (const m of t.matchAll(/\. (\S)/g)) assert.match(m[1], /[A-Z]/, t);
    }
  }
});

test('an ending without a job leaves no priority or arrival range on the office screen', () => {
  const cases = [
    { suburb: 'Sampleford', safety: 'Safe and off the road', vehicle: 'Truck or bus' },
    { suburb: 'Mockvale', safety: L.LIVE_ROAD, vehicle: 'Truck or bus' },
    { suburb: 'Testville', safety: 'Safe and off the road' },
    { suburb: L.UNLISTED, safety: L.LIVE_ROAD },
    { suburb: 'Exampleton', safety: L.DANGER },
  ];
  for (const a of cases) {
    const r = L.run(a);
    assert.equal(r.job, false, JSON.stringify(a));
    assert.ok(r.ending && r.ending !== 'dispatch_summary', JSON.stringify(a));
    assert.equal(r.board.priority, undefined, JSON.stringify(a));
    assert.equal(r.board.arrival_range, undefined, JSON.stringify(a));
  }
  // While the flow is still open, the office already sees the priority and range the safety answer set.
  const open = L.run({ suburb: 'Sampleford', safety: 'Safe and off the road' });
  assert.equal(open.ending, null);
  assert.equal(open.board.priority, 'Normal');
  assert.equal(open.board.arrival_range, '20 to 40 minutes');
});

// ── empty, invalid and odd input ────────────────────────────────────────

test('empty and missing input starts at the first question', () => {
  for (const a of [undefined, null, {}, { suburb: '' }, { suburb: null }]) {
    const r = L.run(a);
    assert.equal(r.next, 'suburb');
    assert.equal(r.ending, null);
    assert.equal(r.error, '');
  }
});

test('an answer that is not an option is refused and the flow waits on that question', () => {
  const cases = [
    [{ suburb: 'Atlantis' }, 'suburb'],
    [{ suburb: 'mockvale' }, 'suburb'],
    [{ suburb: 'toString' }, 'suburb'],
    [{ suburb: 'Mockvale', safety: 'Fine' }, 'safety'],
    [{ suburb: 'Mockvale', safety: 'Safe and off the road', vehicle: 'Tank' }, 'vehicle'],
    [{ suburb: 'Mockvale', safety: 'Safe and off the road', vehicle: 'Ute or 4WD', destination: 'The moon' }, 'destination'],
    [{ suburb: 'Mockvale', safety: 'Safe and off the road', vehicle: 'Ute or 4WD', destination: 42 }, 'destination'],
  ];
  for (const [a, at] of cases) {
    const r = L.run(a);
    assert.equal(r.next, at, JSON.stringify(a));
    assert.ok(r.error.startsWith('Pick one of the listed answers'), JSON.stringify(a));
    assert.equal(r.ending, null);
    assert.equal(r.job, false);
    assert.deepEqual(r.messages, []);
  }
});

test('extra keys and long strings are ignored or refused, never echoed', () => {
  const r = L.run({ ...L.DEFAULTS, plate: 'ABC123', suburb: 'Mockvale' });
  assert.equal(r.ending, 'dispatch_summary');
  assert.ok(!JSON.stringify(r).includes('ABC123'));
  const long = L.run({ suburb: 'x'.repeat(10000) });
  assert.ok(!long.error.includes('xxx'));
});

// ── R13 to R16, and the house style ─────────────────────────────────────

test('R13: the driver note ends the summary, with the other states line', () => {
  assert.ok(staticText.includes(L.DRIVER_NOTE));
  assert.ok(staticText.includes('Other states differ, check your regulator.'));
});

test('R15 and R16: no other safety advice, no 24 hour promise and no guarantee', () => {
  const all = JSON.stringify([L.MESSAGES, L.DEST_LINE, L.ENDING_LABEL, L.OTHER_STATES]) + staticText;
  for (const bad of [/24 ?hour/i, /24\/7/, /guarantee/i, /promise/i, /rescue/i, /emergency/i, /instant/i]) assert.ok(!bad.test(all), String(bad));
  assert.ok(staticText.includes('If you are in danger or someone is hurt, call 000 now.'));
});

test('no output contains an em or en dash', () => {
  const all = JSON.stringify([L.MESSAGES, L.run(L.DEFAULTS), L.run({ suburb: 'Testville', safety: 'Safe and off the road' })]) + staticHtml;
  assert.ok(!/[–—]/.test(all));
});

// ── the static example agrees with the logic ────────────────────────────

test('the static example shows the sample run, every message and the endings', () => {
  const s = staticText;
  const r = L.run(spec.sample_run.inputs);
  for (const v of Object.values(spec.sample_run.inputs)) assert.ok(s.includes(v), v);
  for (const q of L.QUESTIONS) assert.ok(s.includes(q.label), q.label);
  for (const v of Object.values(r.board)) assert.ok(s.includes(v), v);
  assert.ok(s.includes(spec.sample_run.results.arrival_range));
  for (const m of r.messages) assert.ok(s.includes(m.text), m.id);
  for (const alt of Object.values(spec.sample_run.alternates)) {
    for (const m of L.run(alt.inputs).messages) assert.ok(s.includes(m.text), m.id);
  }
  assert.ok(s.includes(L.TASK_LOCATION));
  assert.ok(s.includes(L.TASK_DESTINATION));
  assert.ok(s.includes('EX-1042'));
  for (const label of Object.values(L.ENDING_LABEL)) assert.ok(s.includes(label), label);
  // No internal names in what a visitor reads.
  for (const id of ['handover_area', 'handover_unlisted', 'handover_vehicle', 'dispatch_summary', 'danger_screen', 'customer_received', 'R1', 'R13']) {
    assert.ok(!s.includes(id), id);
  }
});

test('the static fragment keeps the contract', () => {
  assert.match(staticHtml, /^<div class="dm-root" id="dm-towing" data-demo="towing">/);
  assert.ok(!/<(form|script|template|noscript)\b|\shidden\b|style=|\son[a-z]+=|href="#/i.test(staticHtml));
  for (const m of staticHtml.matchAll(/class="([^"]+)"/g)) for (const c of m[1].split(/\s+/)) assert.ok(c.startsWith('dm-'), c);
  for (const m of staticHtml.matchAll(/\sid="([^"]+)"/g)) assert.ok(m[1].startsWith('dm-towing'), m[1]);
  for (const m of staticHtml.matchAll(/aria-hidden="true"/g)) assert.ok(staticHtml.slice(staticHtml.lastIndexOf('<', m.index), m.index).startsWith('<svg'));
  assert.ok(staticText.split(' ').length > 120);
});
