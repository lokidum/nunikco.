// node --test automation/pages/demos/automotive.test.js
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import * as L from './automotive.logic.js';

const read = (p) => readFileSync(fileURLToPath(new URL(p, import.meta.url)), 'utf8');
const spec = JSON.parse(read('../content/automotive.workflow.json'));
const staticHtml = read('../content/automotive.demo.html');
const textOf = (html) => html.replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/&#39;/g, "'").replace(/\s+/g, ' ');
const rule = (n) => spec.rules.find((r) => r.startsWith(n + '.'));
const pick = (r) => ({
  lane: r.lane, niche_page: r.niche_page, override: r.override, required: r.required, optional: r.optional,
  not_asked: r.not_asked, counts: r.counts, message_id: r.message_id,
});

// ── spec contract ───────────────────────────────────────────────────────

test('inputs: options and defaults are word for word', () => {
  const [job, location] = spec.inputs;
  assert.deepEqual(L.JOBS, job.options);
  assert.deepEqual(L.LOCATIONS, location.options);
  assert.equal(L.DEFAULTS.job, job.default);
  assert.equal(L.DEFAULTS.location, location.default);
});

test('lane names match the spec', () => {
  for (const k of L.LANE_KEYS) assert.equal(L.LANE_NAMES[k], spec.lanes[k].name);
});

test('fields: ids and labels in spec order', () => {
  assert.deepEqual(L.FIELDS.map((f) => f.id), spec.fields.map((f) => f.id));
  assert.deepEqual(L.FIELDS.map((f) => f.label), spec.fields.map((f) => f.label));
});

test('R6: move labels are the ones R6 names', () => {
  const r6 = rule('R6');
  for (const f of L.FIELDS.filter((x) => x.move)) assert.ok(r6.includes(f.move), f.move);
  assert.equal(L.FIELDS.filter((x) => x.move).length, 5);
});

test('fields table agrees with the spec field list (vehicle lanes)', () => {
  const word = { r: 'required', o: 'optional', n: 'not asked' };
  for (const k of L.LANE_KEYS) {
    L.laneTable(k, false).forEach((f, i) => assert.ok(spec.fields[i][k].startsWith(word[f.status]), k + ' ' + f.id));
  }
});

test('R3 and job_map: lane, page and job label per job', () => {
  L.JOBS.forEach((job, i) => {
    const m = spec.job_map[job];
    assert.equal(L.PAGES[i], m.niche_page);
    assert.equal(L.JOB_LABELS[i], m.job_label);
    const r = L.run({ job, location: L.LOCATIONS[0] });
    assert.equal(r.niche_page, m.niche_page);
    assert.ok(m.lane.startsWith(r.laneKey), job);
    assert.ok(rule('R3').includes(job + ' links ' + m.niche_page));
  });
});

test('messages: templates are the spec text word for word', () => {
  assert.deepEqual(Object.keys(L.TEMPLATES), spec.messages.map((m) => m.id));
  for (const m of spec.messages) assert.equal(L.TEMPLATES[m.id], m.text, m.id);
});

test('R7: prompt word for word', () => {
  assert.ok(rule('R7').includes("'" + L.PROMPT + "'"));
});

test('R10: targets are the three example targets', () => {
  const r10 = rule('R10').toLowerCase();
  for (const t of Object.values(L.TARGETS)) assert.ok(r10.includes(t.toLowerCase()), t);
});

// ── test vectors ────────────────────────────────────────────────────────

for (const v of spec.test_vectors) {
  test('vector: ' + v.name, () => {
    const r = L.run(v.inputs);
    const want = { ...v.expected };
    const prompt = want.prompt;
    delete want.prompt;
    assert.deepEqual(pick(r), want);
    if (prompt !== undefined) assert.equal(r.prompt, prompt);
    else assert.equal(r.prompt, null);
  });
}

// ── R4 override ─────────────────────────────────────────────────────────

test('R4: every vehicle job moves to dispatch when stuck, with the right note', () => {
  for (const job of L.JOBS.slice(0, 3)) {
    const r = L.run({ job, location: L.LOCATIONS[1] });
    assert.equal(r.lane, 'Urgent dispatch');
    assert.equal(r.override, true);
    assert.equal(r.niche_page, '/industries/automotive/towing/');
    assert.equal(r.original_lane, spec.override_original_lane[job]);
    assert.equal(r.note, 'You said the customer is stuck, so this goes to Urgent dispatch instead of ' + spec.override_original_lane[job] + '.');
    assert.equal(r.message_id, 'acknowledge_dispatch');
  }
});

test('R4: breakdown when stuck stays dispatch with no override', () => {
  const r = L.run({ job: L.JOBS[4], location: L.LOCATIONS[1] });
  assert.equal(r.override, false);
  assert.equal(r.note, null);
  assert.equal(r.lane, 'Urgent dispatch');
});

test('sample run alternates', () => {
  const a = spec.sample_run.alternates;
  const stuck = L.run(a.stuck_on_road.inputs);
  assert.equal(stuck.lane, a.stuck_on_road.lane);
  assert.equal(stuck.override, a.stuck_on_road.override);
  assert.equal(stuck.niche_page, a.stuck_on_road.niche_page);
  const move = L.run(a.move.inputs);
  assert.equal(move.lane, a.move.lane);
  assert.deepEqual(move.counts, a.move.counts);
  assert.equal(move.niche_page, a.move.niche_page);
  assert.equal(L.run(a.no_job.inputs).lane, a.no_job.lane);
});

// ── messages filled ─────────────────────────────────────────────────────

test('filled messages per lane', () => {
  const r = L.run(L.DEFAULTS);
  assert.equal(r.message, spec.messages[1].text.replace('{first_name}', 'Jordan').replace('{job_label}', 'dent or paint repair'));
  assert.ok(L.run({ job: L.JOBS[0], location: L.LOCATIONS[0] }).message.startsWith('Hi Jordan, thanks for booking a service or repair with'));
  assert.ok(L.run({ job: L.JOBS[1], location: L.LOCATIONS[0] }).message.includes('booking a wash or detail with'));
  assert.ok(L.run({ job: L.JOBS[3], location: L.LOCATIONS[0] }).message.startsWith('Hi Jordan, thanks for your move enquiry.'));
  for (const job of L.JOBS) {
    for (const location of L.LOCATIONS) assert.doesNotMatch(L.run({ job, location }).message, /[{}]/);
  }
});

// ── edges ───────────────────────────────────────────────────────────────

test('edge: missing, invalid and odd inputs route nowhere', () => {
  for (const input of [undefined, null, {}, { job: null }, { job: 3 }, { job: ' Home or office move' },
    { job: 'home or office move' }, { job: 'Something else' }, { job: 'x'.repeat(10000) }, { job: ['Home or office move'] }]) {
    const r = L.run(input);
    assert.equal(r.lane, null);
    assert.deepEqual(r.counts, { required: 0, optional: 0, not_asked: 0 });
    assert.equal(r.prompt, L.PROMPT);
    assert.equal(r.message, null);
  }
});

test('edge: an unknown or missing location counts as safe', () => {
  for (const location of [undefined, '', 'Somewhere', null]) {
    const r = L.run({ job: L.JOBS[0], location });
    assert.equal(r.lane, 'Booked service');
    assert.equal(r.override, false);
  }
});

test('counts always add up to nine fields', () => {
  for (const job of L.JOBS) {
    for (const location of L.LOCATIONS) {
      const c = L.run({ job, location }).counts;
      assert.equal(c.required + c.optional + c.not_asked, 9);
    }
  }
});

test('laneTable: move only changes the photo lane', () => {
  assert.deepEqual(L.laneTable('booked', true), L.laneTable('booked', false));
  assert.deepEqual(L.laneTable('dispatch', true), L.laneTable('dispatch', false));
  assert.equal(L.laneTable('photo', true)[3].label, 'Size of the move and big items');
  assert.equal(L.laneTable('photo', true)[1].status, 'n');
  assert.deepEqual(L.laneTable('nope', false), []);
});

test('compareField', () => {
  assert.deepEqual(L.compareField('rego', false).map((x) => x.status), ['r', 'o', 'n']);
  assert.deepEqual(L.compareField('vehicle', true).map((x) => x.status), ['r', 'n', 'r']);
  assert.equal(L.compareField('nope', false), null);
});

// ── static example agrees with the logic ────────────────────────────────

test('static example: sample run inputs, result, reading and the message shown', () => {
  const t = textOf(staticHtml);
  const r = L.run(spec.sample_run.inputs);
  for (const s of [spec.sample_run.business, spec.sample_run.vehicle, spec.sample_run.inputs.job, spec.sample_run.inputs.location,
    spec.sample_run.reading, r.lane, r.page_name, L.PROMPT]) assert.ok(t.includes(s), s);
  assert.equal(r.message_id, spec.sample_run.message_shown);
  assert.ok(t.includes(r.message), 'message shown');
  assert.ok(t.includes(L.run(spec.sample_run.alternates.stuck_on_road.inputs).note));
  for (const target of Object.values(L.TARGETS)) assert.ok(t.includes(target), target);
});

test('static example: each alternate names its lane, counts and page in one line', () => {
  const items = [...staticHtml.split('dm-am-alt')[1].split('</ul>')[0].matchAll(/<li>([\s\S]*?)<\/li>/g)].map((m) => m[1]);
  const fmt = (c, first) => first ? c.required + ' required, ' + c.optional + ' optional, ' + c.not_asked + ' not asked'
    : c.required + ', ' + c.optional + ' and ' + c.not_asked;
  const cases = [
    { job: L.JOBS[0], location: L.LOCATIONS[1] }, { job: L.JOBS[4], location: L.LOCATIONS[0] },
    { job: L.JOBS[0], location: L.LOCATIONS[0] }, { job: L.JOBS[3], location: L.LOCATIONS[0] },
  ];
  cases.forEach((input, i) => {
    const r = L.run(input);
    const li = textOf(items[i]);
    assert.ok(li.includes(r.lane + ', ' + fmt(r.counts, i === 0)), r.lane + ' ' + li);
    assert.ok(items[i].includes('<a class="dm-am-link" href="' + r.niche_page + '">' + r.page_name + '</a>'), r.page_name);
  });
  assert.ok(items[2].includes('href="' + L.PAGES[1] + '">' + L.PAGE_NAMES[1] + '</a>'), 'wash page');
  assert.ok(textOf(items[4]).includes(L.PROMPT));
  // One line each: no repeated full message quotes.
  assert.doesNotMatch(items.join(' '), /Hi Jordan/);
});

test('static example: every page name is an internal link to its niche page, never a # link', () => {
  const links = [...staticHtml.matchAll(/<a\b[^>]*href="([^"]*)"[^>]*>([^<]*)<\/a>/g)];
  assert.ok(links.length >= 6);
  for (const [, href, text] of links) {
    assert.match(href, /^\/industries\/automotive\/[a-z-]+\/$/);
    assert.equal(L.PAGE_NAMES[L.PAGES.indexOf(href)], text, href);
  }
  const r = L.run(spec.sample_run.inputs);
  assert.ok(staticHtml.includes('<dt>Page to read next</dt><dd><a class="dm-am-link" href="' + r.niche_page + '">' + r.page_name + '</a></dd>'));
});

test('run: page name and niche page always belong together', () => {
  for (const job of L.JOBS) {
    for (const location of L.LOCATIONS) {
      const r = L.run({ job, location });
      assert.match(r.niche_page, /^\/industries\/automotive\/[a-z-]+\/$/);
      assert.equal(L.PAGES.indexOf(r.niche_page), L.PAGE_NAMES.indexOf(r.page_name));
    }
  }
});

test('static example stays phone length (under 750 words)', () => {
  assert.ok(textOf(staticHtml).trim().split(' ').length < 750);
});

test('static example: the comparison shows every lane field status', () => {
  for (const k of L.LANE_KEYS) {
    const lane = staticHtml.split('data-lane="' + k + '"')[1].split('</section>')[0];
    const rows = [...lane.matchAll(/<li class="dm-am-f[^"]*">\s*<span class="dm-am-fl">([^<]+)<\/span>\s*<span class="dm-am-st[^"]*">([^<]+)<\/span>/g)];
    assert.deepEqual(rows.map((m) => [m[1].replace(/&amp;/g, '&'), m[2]]), L.laneTable(k, false).map((f) => [f.label, L.STATUS[f.status]]), k);
  }
});

test('no dashes that fail the build', () => {
  assert.doesNotMatch(staticHtml + read('./automotive.logic.js') + read('./automotive.js'), /[–—]/);
});
