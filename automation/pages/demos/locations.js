// Call-window planner: DOM wiring. All the working out is in locations.logic.js.
// The chart and the table are the static example's own nodes, moved into the live view and redrawn,
// so the SVG is never created from script.
import { choiceGroup, field, h, message, mount, pill, replace, todayISO } from './kit.js';
import * as L from './locations.logic.js';

const TONE = { wide: 'ok', narrow: 'wait', very_narrow: 'wait', no_overlap: 'fail' };
const BANDS = ['Studio call hours (example): ', 'Your hours on Canberra time: ', 'Overlap: '];

mount('locations', (root, api) => {
  const st = api.stage;
  const s = { ...L.DEFAULTS, date: todayISO() };
  const chart = st.querySelector('.dm-lc-chart');
  const table = st.querySelector('.dm-lc-table');
  const note = st.querySelector(':scope > .dm-note');
  const left = h('div', { class: 'dm-lc-col' });
  const right = h('div', { class: 'dm-lc-col' });
  const shown = h('div', { class: 'dm-cols' }, left, right);
  const holder = h('div', { class: 'dm-lc-col' });

  const set = (key) => (v) => { s[key] = v; update(); };
  const date = field({
    id: api.id('date'),
    label: 'Date to check',
    type: 'date',
    value: s.date,
    hint: 'Starts at today by your clock.',
    attrs: { min: L.MIN_DATE, max: L.MAX_DATE },
    onInput: set('date'),
  });

  replace(st,
    h('div', { class: 'dm-lc-head' },
      h('h3', null, 'Check your own state'),
      h('p', { class: 'dm-lc-lede' }, 'Change any input and the bands move to the time zones for that date.'),
      h('div', { class: 'dm-lc-controls' },
        choiceGroup({ id: api.id('state'), label: 'Your state or territory', options: L.STATES, value: s.state, onChange: set('state') }).el,
        date.el,
        choiceGroup({ id: api.id('hours'), label: 'Your business hours (example values, you set your own)', options: L.HOURS, value: s.hours, onChange: set('hours') }).el)),
    holder,
    note);
  update(true);

  function update(quiet) {
    const r = L.run(s);
    date.error(r.error ? r.error : '');
    if (r.error) {
      replace(holder, h('div', { class: 'dm-card' }, h('p', null, r.error)));
      if (!quiet) api.announce(r.error);
      return;
    }
    draw(r);
    replace(holder, shown);
    if (!quiet) {
      api.announce(r.gap + ' ' + r.label + (r.overlap ? ', ' + r.rows[2].canberra + ' Canberra time.' : '.'));
    }
  }

  function draw(r) {
    const local = r.city;
    // The band chart: figcaption, axis name, ruler, three bands, ruler, axis name.
    chart.querySelector('figcaption').textContent = 'The Canberra day, midnight to midnight, ' + r.day;
    const rulers = chart.querySelectorAll('.dm-lc-ruler');
    r.ticks.forEach((t, k) => {
      rulers[0].children[k].textContent = t.canberra;
      rulers[1].children[k].textContent = t.local;
    });
    chart.querySelectorAll('.dm-lc-axis-name')[1].textContent = local + ' clock, at the same moments';
    const spans = [r.studio, r.yours, r.overlap || [0, 0]];
    chart.querySelectorAll('.dm-lc-band').forEach((band, k) => {
      const text = band.querySelector('.dm-lc-band-text');
      replace(text, text.firstChild,
        BANDS[k] + (k < 2 || r.overlap ? r.rows[k].canberra : 'none') + (k ? '' : ' Canberra time') + (k == 2 && r.overlap ? ', ' + r.lengthText : ''));
      const a = Math.max(0, spans[k][0]);
      const rect = band.querySelector('.dm-lc-fill');
      rect.setAttribute('x', a);
      rect.setAttribute('width', Math.max(0, Math.min(1440, spans[k][1]) - a));
    });

    // The same bands as a table on both clocks.
    table.querySelectorAll('thead th')[2].textContent = local + ' time';
    table.querySelectorAll('tbody tr').forEach((tr, k) => {
      tr.cells[1].textContent = r.rows[k].canberra;
      tr.cells[2].textContent = r.rows[k].local;
    });

    replace(left,
      h('div', { class: 'dm-card dm-lc-clocks' },
        h('div', { class: 'dm-lc-pair' },
          clock('Canberra', r.canberraOffsetText),
          r.i ? clock(r.city + ', ' + r.name, r.stateOffsetText) : null),
        h('p', { class: 'dm-lc-gap' }, r.gap),
        h('p', { class: 'dm-note' }, r.dst),
        r.weekend && h('p', { class: 'dm-note' }, r.weekend)),
      chart);
    replace(right,
      h('div', { class: 'dm-card dm-lc-result' },
        h('p', { class: 'dm-lc-verdict' }, pill(r.label, TONE[r.state]), ' ', h('span', null, r.overlap ? r.lengthText : 'No call time on this date')),
        r.preview && h('p', { class: 'dm-lc-preview' }, r.preview),
        r.weekend ? h('p', { class: 'dm-lc-gap' }, r.message) : message({
          meta: 'Email (example, simulated), ' + (r.overlap ? 'after a call time is picked' : 'no shared window on the chosen day'),
          text: r.message,
        })),
      table);
  }

  function clock(name, off) {
    return h('div', { class: 'dm-lc-clock' }, h('p', { class: 'dm-label' }, name), h('p', { class: 'dm-lc-off' }, off));
  }
});
