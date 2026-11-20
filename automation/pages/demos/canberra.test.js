// node --test automation/pages/demos/canberra.test.js
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import * as L from './canberra.logic.js';

const read = (p) => readFileSync(fileURLToPath(new URL(p, import.meta.url)), 'utf8');
const spec = JSON.parse(read('../content/canberra.workflow.json'));
const html = read('../content/canberra.demo.html');
const run = spec.sample_run;
const decode = (s) => s.replace(/&#39;|&apos;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
const textOf = (s) => decode(s.replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();
const flat = textOf(html);

// The six static stops, each as its own chunk of markup.
const stopChunks = html.split('<li class="dm-cb-stop">').slice(1);

// Press a key at a stop the way the live view does: null means nothing changes.
const press = (stop, key, mods) => {
  const t = L.stopForKey(stop, key, mods);
  return t === null ? stop : t;
};

// ── stops and region order ──────────────────────────────────────────────

test('stops: names, numbers and regions match the spec in region_order', () => {
  assert.equal(L.STOPS.length, 6);
  assert.equal(L.FIRST, 1);
  assert.equal(L.LAST, 6);
  L.STOPS.forEach((s, i) => {
    const want = run.stops[i];
    assert.equal(s.n, want.n);
    assert.equal(s.name, want.name);
    assert.equal(s.region, want.region);
    assert.equal(s.region, spec.region_order[i]);
    assert.ok(s.short.length > 0 && !/[-_]/.test(s.short), 'region name is plain words');
  });
});

test('input: the stop input is an integer from 1 to 6, starting at 1', () => {
  const inp = spec.inputs.find((x) => x.id === 'stop');
  assert.equal(inp.min, L.FIRST);
  assert.equal(inp.max, L.LAST);
  assert.equal(inp.default, L.FIRST);
});

// ── clamp and edges ─────────────────────────────────────────────────────

test('clamp: in range, ends, fractions, strings and junk', () => {
  for (let n = 1; n <= 6; n++) assert.equal(L.clamp(n), n);
  assert.equal(L.clamp(0), 1);
  assert.equal(L.clamp(-5), 1);
  assert.equal(L.clamp(7), 6);
  assert.equal(L.clamp(1e9), 6);
  assert.equal(L.clamp(-Infinity), 1);
  assert.equal(L.clamp(Infinity), 1);
  assert.equal(L.clamp(NaN), 1);
  assert.equal(L.clamp(3.9), 3);
  assert.equal(L.clamp('4'), 4);
  assert.equal(L.clamp(' 5 '), 5);
  assert.equal(L.clamp(''), 1);
  assert.equal(L.clamp('abc'), 1);
  assert.equal(L.clamp(null), 1);
  assert.equal(L.clamp(undefined), 1);
  assert.equal(L.clamp({}), 1);
});

test('next and previous never wrap', () => {
  assert.equal(L.next(1), 2);
  assert.equal(L.next(5), 6);
  assert.equal(L.next(6), 6);
  assert.equal(L.prev(6), 5);
  assert.equal(L.prev(2), 1);
  assert.equal(L.prev(1), 1);
  assert.equal(L.next(99), 6);
  assert.equal(L.prev(-3), 1);
});

// ── test vectors ────────────────────────────────────────────────────────

test('vectors: every key vector in the spec', () => {
  let checked = 0;
  for (const v of spec.test_vectors) {
    if (v.key) {
      assert.equal(press(v.stop, v.key), v.expect.stop, v.name);
      if ('next_disabled' in v.expect) assert.equal(L.view(press(v.stop, v.key)).nextDisabled, v.expect.next_disabled, v.name);
      checked++;
    }
    if (v.keys) {
      let s = v.stop;
      for (const k of v.keys) {
        s = press(s, k);
        assert.equal(s, v.expect['after_' + k], v.name + ' after ' + k);
      }
      checked++;
    }
  }
  assert.equal(checked, 10);
});

test('vector start: stop 1, its line, previous disabled, next enabled', () => {
  const want = spec.test_vectors.find((v) => v.name === 'start').expect;
  const v = L.view(L.FIRST);
  assert.equal(v.stop, want.stop);
  assert.equal(v.line, want.line);
  assert.equal(v.previousDisabled, want.previous_disabled);
  assert.equal(v.nextDisabled, want.next_disabled);
});

test('vector marker click: stop 5 is current and announced', () => {
  const want = spec.test_vectors.find((v) => v.name === 'marker click').expect;
  const v = L.view(5);
  assert.equal(v.stop, want.stop);
  const cur = v.markers.filter((m) => m.current);
  assert.equal(cur.length, 1);
  assert.equal(cur[0].label, want.aria_current);
  assert.equal(v.announce, want.announce);
});

test('vector reset: the view after a reset is stop 1', () => {
  const want = spec.test_vectors.find((v) => v.name === 'reset').expect;
  assert.equal(L.view(L.FIRST).stop, want.stop);
});

// ── L4, L5, L6: view and keys ───────────────────────────────────────────

test('view: line, announcement, buttons and markers for every stop', () => {
  for (let n = 1; n <= 6; n++) {
    const v = L.view(n);
    const name = run.stops[n - 1].name;
    assert.equal(v.line, 'Stop ' + n + ' of 6: ' + name);
    assert.equal(v.announce, 'Stop ' + n + ' of 6: ' + name + '.');
    assert.equal(v.previousDisabled, n === 1);
    assert.equal(v.nextDisabled, n === 6);
    assert.equal(v.markers.length, 6);
    v.markers.forEach((m, i) => {
      assert.equal(m.label, 'Stop ' + (i + 1) + ': ' + run.stops[i].name);
      assert.equal(m.current, i + 1 === n);
    });
  }
  assert.equal(L.view(0).stop, 1);
  assert.equal(L.view(42).stop, 6);
  assert.equal(L.view('x').stop, 1);
});

test('keys: every digit, and keys the demo does not use', () => {
  for (let d = 1; d <= 6; d++) assert.equal(L.stopForKey(3, String(d)), d);
  for (const k of ['0', '7', '8', '9', 'a', 'Enter', ' ', 'Tab', 'Escape', 'PageDown', '10', '', undefined])
    assert.equal(L.stopForKey(3, k), null, String(k));
  assert.equal(L.stopForKey(4, 'ArrowDown', { ctrlKey: true }), null);
  assert.equal(L.stopForKey(4, 'Home', { metaKey: true }), null);
  assert.equal(L.stopForKey(4, '2', { altKey: true }), null);
  assert.equal(L.stopForKey(4, 'ArrowRight', { shiftKey: true }), 5);
  assert.equal(L.stopForKey(6, 'End'), 6);
  assert.equal(L.stopForKey(1, 'Home'), 1);
  assert.equal(L.stopForKey(99, 'ArrowLeft'), 5, 'a bad starting stop is clamped first');
});

// ── S1, S2, L7: the static example is exactly sample_run ─────────────────

test('static: intro, label, endings and note', () => {
  assert.ok(flat.includes(run.tag));
  assert.ok(flat.includes(run.label));
  assert.ok(flat.includes(run.intro));
  assert.ok(flat.includes(run.ends));
  assert.ok(flat.includes(run.note));
  assert.ok(flat.split(/\s+/).length >= 120);
});

// What each stop quotes, as label plus the live strings, each string on its own (S2).
// Stops 1, 2 and 5 are sample_run as written. In stops 3, 4 and 6 sample_run joins several live
// strings into one with words of its own ("Options:", "Then:", "(All optional.)", ": " between
// table cells, comma lists) and leaves out Rams' "Read the case study". The demo quotes each live
// string on its own, with the editorial words moved into the label; these lists are that reading.
// When sample_run is corrected to match, replace them with the spec's own entries.
const one = (st) => st.sees.map((q) => ({ label: q.label, texts: [q.text] }));
const SEES = {
  1: one(run.stops[0]),
  2: one(run.stops[1]),
  3: [
    { label: 'Heading', texts: ['How much does web design cost in Canberra?'] },
    { label: 'The price table', table: true, texts: ['Service', 'Price',
      'Small local business website', 'From $1,250', 'Business website, 6 to 15 pages', '$2,400',
      'SEO, AEO and GEO foundation (bundled with a build)', '$600', 'Logo design', '$650',
      'Hosting and support', '$45 a month', 'SEO retainer', '$300 or $550 a month, 3 month minimum'] },
    { label: 'Line under the table', texts: ['You own the website and the domain once it is paid for, and there is no lock-in contract.'] },
  ],
  4: [
    { label: 'Heading', texts: ['Results from sites we have built.'] },
    { label: 'Line under the heading', texts: ['Both are owner-run driving schools in Adelaide.'] },
    { label: 'Card 1, name', texts: ['Adelaide Confident Driving Academy'] },
    { label: 'Card 1, text', texts: ['A new name, a new domain and a thirteen page site built around a four-step WhatsApp booking. It had more than 150 clicks and 7,400 impressions from Google Search in the 28 days to 19 November 2026 (Search Console).'] },
    { label: 'Card 1, links', texts: ['See the before and after', 'Read the case study'] },
    { label: 'Card 2, name', texts: ['Rams Driving Academy'] },
    { label: 'Card 2, text', texts: ['A single-page booking site with a section for every suburb it covers. The school has grown past 100 Google reviews, and the owner reports about five new paying students a month from the website.'] },
    { label: 'Card 2, links', texts: ['Visit the live site', 'Read the case study'] },
  ],
  5: one(run.stops[4]),
  6: [
    { label: 'Page heading', texts: ['Send the brief.'] },
    { label: 'Line under it', texts: ['Six short screens, about a minute.'] },
    { label: 'Screen 1', texts: ['What do you need a hand with?'] },
    { label: 'Screen 1, the five options', texts: ['A website', 'A brand identity', 'Automation and CRM', 'All of it', 'Not sure yet'] },
    { label: 'Screen 2', texts: ['Who are we talking to?'] },
    { label: 'Screen 3', texts: ['Best number for a quick call?'] },
    { label: 'Screen 4', texts: ['Tell us about the business.'] },
    { label: 'Screen 4, line under it', texts: ['All optional. A website and a location help us do our homework before we reply.'] },
    { label: 'Screen 5', texts: ['What is the one thing you want fixed?'] },
    { label: 'Screen 5, second question', texts: ['When do you want it done?'] },
    { label: 'Screen 5, the three options', texts: ['As soon as possible', 'In the next 1 to 3 months', 'Just exploring'] },
    { label: 'Screen 6', texts: ['Roughly what budget do you have in mind?'] },
    { label: 'Screen 6, the five options', texts: ['Under $2k', '$2k to $5k', '$5k to $15k', '$15k and up', 'Not sure yet'] },
    { label: 'The three buttons', texts: ['Continue', 'Send the brief', 'Skip this'] },
    { label: 'After sending', texts: ['We will be back within one working day with the right questions and a clear next move.'] },
  ],
};

// Each quote row of a stop's markup: its label, whether it is a table, and its strings in order.
const quoteRows = (chunk) =>
  [...chunk.matchAll(/<div class="dm-cb-seen"><dt>([\s\S]*?)<\/dt><dd><blockquote class="dm-cb-q">([\s\S]*?)<\/blockquote><\/dd><\/div>/g)].map((m) => ({
    label: decode(m[1]),
    table: /<table\b/.test(m[2]),
    texts: [...m[2].matchAll(/<(p|th|td)\b[^>]*>([\s\S]*?)<\/\1>/g)].map((x) => decode(x[2].replace(/<wbr>/g, ''))),
  }));

// The pages the stops quote, as the repo has them: the text with tags removed (both with and
// without a space where a tag was, for words split by inline markup), and the raw markup
// (for the address, title and meta description, which sit in the head).
const pageTexts = ['../../../locations/canberra/index.html', '../../../contact/index.html', '../../../book/index.html'].flatMap((p) => {
  const raw = read(p).replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/g, ' ');
  const squash = (t) => decode(t).replace(/\s+/g, ' ');
  return [squash(raw.replace(/<[^>]+>/g, ' ')), squash(raw.replace(/<[^>]+>/g, '')), decode(read(p))];
});

test('static: six stops in order, each with its marker, quotes, note, purpose and check', () => {
  assert.equal(stopChunks.length, 6);
  run.stops.forEach((s, i) => {
    const c = stopChunks[i];
    const h3 = c.match(/<h3[^>]*>([\s\S]*?)<\/h3>/);
    assert.ok(h3, 'stop ' + s.n + ' has an h3');
    assert.equal(textOf(h3[1]), 'Stop ' + s.n + ' ' + s.name);
    assert.match(h3[1], /class="dm-cb-num"/);
    const t = textOf(c);
    const order = ['What the visitor sees', 'What this is for', 'Check it on your own site'].map((k) => t.indexOf(k));
    assert.ok(order.every((x) => x >= 0) && order[0] < order[1] && order[1] < order[2], 'blocks in order, stop ' + s.n);
    const rows = quoteRows(c);
    const want = SEES[s.n].map((q) => ({ label: q.label, table: !!q.table, texts: q.texts }));
    assert.deepEqual(rows, want, 'quotes, stop ' + s.n);
    assert.ok(t.includes(s.decision), 'decision, stop ' + s.n);
    assert.ok(t.includes(s.check), 'check, stop ' + s.n);
    if (s.note) {
      assert.ok(t.includes(s.note), 'note, stop ' + s.n);
      assert.ok(t.indexOf(s.note) > t.indexOf(want.at(-1).texts.at(-1)) && t.indexOf(s.note) < t.indexOf('What this is for'), 'note follows the quotes');
    }
  });
});

test('S2: every quoted string is on the pages as they are in the repo, word for word', () => {
  let n = 0;
  for (const c of stopChunks)
    for (const row of quoteRows(c))
      for (const q of row.texts) {
        assert.ok(pageTexts.some((p) => p.includes(q)), 'not on the pages: ' + q);
        n++;
      }
  assert.ok(n >= 60, 'every string checked, ' + n);
});

test('S2: no quote carries words of the spec instead of the page', () => {
  for (const c of stopChunks)
    for (const row of quoteRows(c))
      for (const q of row.texts) {
        assert.doesNotMatch(q, /\b(Options|Then):|\(All optional\.\)/, q);
        assert.doesNotMatch(q, /^(Continue|See the before and after|Under \$2k|A website), /, 'comma-joined list: ' + q);
      }
});

test('S2 layout: a quote may break anywhere, so a long address cannot overflow its card at 320 px', () => {
  const css = read('./canberra.css');
  assert.match(css, /#dm-canberra \.dm-cb-q\{[^}]*overflow-wrap:anywhere/);
});

test('static: contract rules for the markup', () => {
  assert.doesNotMatch(html, /\shidden[\s>=]/);
  assert.doesNotMatch(html, /display\s*:\s*none/);
  assert.doesNotMatch(html, /aria-hidden/);
  assert.doesNotMatch(html, /<(form|script|template|noscript)\b/);
  assert.doesNotMatch(html, /\sstyle=/);
  assert.doesNotMatch(html, /\son[a-z]+=/);
  assert.doesNotMatch(html, /<a\b/);
  assert.doesNotMatch(html, /[–—]/);
  for (const m of html.matchAll(/class="([^"]+)"/g)) for (const c of m[1].split(/\s+/)) assert.ok(c.startsWith('dm-'), c);
  for (const m of html.matchAll(/\sid="([^"]+)"/g)) assert.ok(m[1].startsWith('dm-canberra'), m[1]);
  assert.match(html, /<button type="button" class="dm-btn dm-run" data-dm-run>Try it yourself<\/button>/);
});

test('words: no terms the spec says to avoid, and no dashes, in markup or logic', () => {
  const logic = read('./canberra.logic.js') + read('./canberra.js');
  for (const w of spec.terminology.avoid) {
    assert.ok(!flat.toLowerCase().includes(w.toLowerCase()), 'markup uses ' + w);
  }
  assert.doesNotMatch(logic, /[–—]/);
});
