// Automotive worked example: DOM wiring. All the working out is in automotive.logic.js.
import { button, choiceGroup, h, message, mount, phone, pill, replace } from './kit.js';
import * as L from './automotive.logic.js';

const CLS = { r: 'dm-am-r', o: 'dm-am-o', n: 'dm-am-n' };
const FORM = { booked: 'Booked service form', photo: 'Photo quote form', dispatch: 'Urgent dispatch form' };

mount('automotive', (root, api) => {
  const s = { ...L.DEFAULTS };
  let cmp = 2;
  const note = api.stage.querySelector(':scope > .dm-note');
  const out = h('div', { class: 'dm-am-col' });
  const set = (key) => (v) => { s[key] = v; update(); };
  const job = choiceGroup({ id: api.id('job'), label: 'What the customer wants', options: L.JOBS, value: s.job, onChange: set('job') });
  const loc = choiceGroup({ id: api.id('loc'), label: 'Where the customer is right now', options: L.LOCATIONS, value: s.location, onChange: set('location') });
  const locHint = h('p', { class: 'dm-hint' });
  const clear = button('Clear the job', () => { s.job = ''; job.set(''); update(); }, 'ghost');

  // The three lanes, built once so the highlight can move between them.
  const lanes = L.LANE_KEYS.map((key) => {
    const rows = L.FIELDS.map(() => {
      const label = h('span', { class: 'dm-am-fl' });
      const status = h('span', { class: 'dm-am-st' });
      return { li: h('li', { class: 'dm-am-f' }, label, ' ', status), label, status };
    });
    const mark = h('p', { class: 'dm-am-mark' });
    const title = h('h4', { id: api.id(key) }, L.LANE_NAMES[key]);
    const sec = h('section', { class: 'dm-am-lane', 'aria-labelledby': api.id(key) },
      h('div', { class: 'dm-am-head' }, title, h('p', { class: 'dm-am-for' }, root.querySelector('[data-lane=' + key + '] .dm-am-for').textContent), mark),
      h('ul', { class: 'dm-am-fields' }, rows.map((r) => r.li)),
      h('p', { class: 'dm-am-target' }, 'Example target: ' + L.TARGETS[key]));
    return { key, sec, rows, mark, title };
  });

  const readout = h('p', { class: 'dm-am-cmp-text' });
  const cmpLabel = h('p', { class: 'dm-label', id: api.id('cmp') });
  const step = (d) => () => { cmp = (cmp + d + 9) % 9; paint(); api.announce(readout.textContent); };

  replace(api.stage,
    h('div', { class: 'dm-cols' },
      h('div', { class: 'dm-am-col' },
        h('h3', null, 'Try your own enquiry'),
        h('p', { class: 'dm-am-lede' }, 'Pick what a made-up customer wants and where they are. The lane, its fields and the first reply follow.'),
        job.el, clear, loc.el, locHint),
      out),
    h('div', { class: 'dm-am-cmp', role: 'group', 'aria-labelledby': api.id('cmp') },
      cmpLabel, readout,
      h('div', { class: 'dm-am-cmp-btns' },
        button('Previous field', step(-1), 'ghost'), button('Next field', step(1), 'ghost'))),
    h('div', { class: 'dm-am-lanes', role: 'group', 'aria-label': 'The three intake lanes compared field by field' }, lanes.map((l) => l.sec)),
    note);
  update(true);

  function paint() {
    const r = L.run(s);
    const f = L.compareField(L.FIELDS[cmp].id, r.move);
    cmpLabel.textContent = 'Compare field ' + (cmp + 1) + ' of 9';
    readout.textContent = L.labelOf(L.FIELDS[cmp].id) + '. ' + f.map((x) => (r.move && x.lane === 'photo' ? L.MOVE_LANE : L.LANE_NAMES[x.lane]) + ': ' + L.STATUS[x.status].toLowerCase()).join('. ') + '.'
      + (cmp === 2 ? ' Dispatch asks at the yard, not on the form.' : '');
    lanes.forEach((l) => l.rows.forEach((row, i) => row.li.classList.toggle('dm-am-hit', i === cmp)));
  }

  function update(quiet) {
    const r = L.run(s);
    const fixed = r.move || s.job === L.JOBS[4];
    loc.disable(fixed);
    locHint.textContent = r.move ? 'Ignored for a move: a move is not a vehicle.'
      : fixed ? 'Already urgent dispatch, so this does not change the lane.' : '';

    lanes.forEach((l) => {
      const on = l.key === r.laneKey;
      l.sec.classList.toggle('dm-am-on', on);
      l.title.textContent = on && r.move ? L.MOVE_LANE : L.LANE_NAMES[l.key];
      L.laneTable(l.key, r.move).forEach((f, i) => {
        const row = l.rows[i];
        row.label.textContent = f.label;
        row.status.textContent = L.STATUS[f.status];
        row.status.className = 'dm-am-st ' + CLS[f.status];
      });
      replace(l.mark, on ? pill('Chosen lane: ' + L.FIRST_NAME + "'s enquiry", 'ok')
        : l.key === r.original_key ? pill('Moved out: customer is stuck', 'wait')
          : pill(r.lane ? 'Not this job' : 'No job chosen'));
    });

    const c = r.counts;
    replace(out,
      h('div', { class: 'dm-card dm-am-result' },
        h('p', { class: 'dm-label' }, 'Lane for this job'),
        h('p', { class: 'dm-am-big' }, r.lane || 'No lane yet'),
        r.move && h('p', null, 'A moving and logistics branch, not a vehicle job.'),
        r.note && h('p', { class: 'dm-am-override' }, r.note),
        r.prompt && h('p', null, r.prompt),
        h('ul', { class: 'dm-am-counts' },
          h('li', null, h('strong', null, c.required), ' required'),
          h('li', null, h('strong', null, c.optional), ' optional'),
          h('li', null, h('strong', null, c.not_asked), ' not asked')),
        r.lane && h('dl', { class: 'dm-dl' },
          h('div', { class: 'dm-row' }, h('dt', null, 'Page to read next'), h('dd', null, h('a', { class: 'dm-am-link', href: r.niche_page }, r.page_name))),
          h('div', { class: 'dm-row' }, h('dt', null, 'Example target'), h('dd', null, r.target)))),
      r.lane && phone({ title: L.BUSINESS, label: L.FIRST_NAME + "'s phone (example)" },
        message({ side: 'system', text: FORM[r.laneKey] + ' sent (simulated)' }),
        message({ meta: 'SMS, would be sent straight away', text: r.message })));
    paint();
    if (!quiet) {
      api.announce(r.lane ? (r.note ? r.note + ' ' : '') + r.lane + ': ' + c.required + ' required, ' + c.optional + ' optional, '
        + c.not_asked + ' not asked.' : r.prompt);
    }
  }
});
