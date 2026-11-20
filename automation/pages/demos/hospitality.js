// Hospitality worked example: the booking-path matrix. DOM wiring only; the working out is in hospitality.logic.js.
import { button, choiceGroup, h, message, mount, replace, steps } from './kit.js';
import * as L from './hospitality.logic.js';

mount('hospitality', (root, api) => {
  const s = { ...L.DEFAULTS };
  const stage = api.stage;
  const keep = (q) => stage.querySelector(q);
  const legend = keep('.dm-hp-col > .dm-note');
  const fixed = keep(':scope > .dm-hp-fixed');
  const note = keep(':scope > .dm-note');
  const out = h('div', { class: 'dm-hp-col' });
  const slot = h('div', { class: 'dm-hp-slot' });
  const btns = {};
  const heads = {};
  let focusKey = 'diner|map';

  const appt = choiceGroup({
    id: api.id('appt'),
    label: L.LABELS.appointment_type,
    options: L.APPT_TYPES,
    value: s.appointment_type,
    onChange: (v) => { s.appointment_type = v; update(); },
  });

  const head = (id, label, scope) => (heads[id] = h('th', { scope, class: 'dm-hp-head' }, label));
  const cell = (c) => {
    const pips = [];
    for (let i = 0; i < c.count; i++) pips.push(h('span', { class: i < c.count - c.extra ? 'dm-hp-pip' : 'dm-hp-pip dm-hp-pip-x' }));
    const b = h('button', {
      type: 'button',
      class: 'dm-hp-box',
      'aria-pressed': 'false',
      tabindex: '-1',
      onclick: () => pick(c.key),
      onkeydown: (e) => key(e, c.key),
    },
    h('span', { class: 'dm-sr' }, c.row.label + ', ' + c.col.label + ': '),
    h('span', { class: 'dm-hp-n' }, c.count + ' steps'),
    h('span', { class: 'dm-sr' }, L.extraName(c.extra)),
    h('span', { class: 'dm-hp-pips' }, pips),
    h('span', { class: 'dm-sr' }),
    h('span', { class: 'dm-hp-mark' }));
    b.shortest = c.shortest;
    btns[c.key] = b;
    return h('td', { class: 'dm-hp-cell', 'data-cell': c.key }, b);
  };

  const matrix = h('table', { class: 'dm-hp-matrix' },
    h('caption', { class: 'dm-hp-cap' }, 'Steps to a confirmed booking. Rows: who is booking. Columns: how they arrive.'),
    h('thead', null, h('tr', null, h('td', { class: 'dm-hp-corner' }), L.COLS.map((c) => head(c.id, c.label, 'col')))),
    h('tbody', null, L.grid().map((row) => h('tr', null, head(row[0].row.id, row[0].row.label, 'row'), row.map(cell)))));

  replace(stage,
    h('div', { class: 'dm-cols' },
      h('div', { class: 'dm-hp-col' },
        h('h3', null, 'Pick any cell'),
        h('p', { class: 'dm-hp-lede' }, 'Press a cell to see that path. Arrow keys move round the matrix.'),
        matrix,
        legend,
        slot,
        h('div', { class: 'dm-hp-tools' }, button('Clear the choice', clear, 'ghost'))),
      out),
    fixed,
    note);
  update(true);

  function key(e, k) {
    const dir = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right', Home: 'home', End: 'end' }[e.key];
    if (!dir) return;
    e.preventDefault();
    const next = L.move(k, dir);
    pick(next);
    btns[next].focus();
  }

  function pick(k) {
    const [r, c] = k.split('|');
    s.customer = L.rowOf(r).label;
    s.arrival = L.colOf(c).label;
    focusKey = k;
    update();
  }

  function clear() {
    s.customer = s.arrival = null;
    update();
    btns[focusKey].focus();
  }

  function update(quiet) {
    const r = L.run(s);
    for (const [k, b] of Object.entries(btns)) {
      const on = k === r.cell;
      b.setAttribute('aria-pressed', String(on));
      b.tabIndex = k === focusKey ? 0 : -1;
      b.parentNode.classList.toggle('dm-hp-pick', on);
      const mark = on ? 'Chosen' : b.shortest ? 'Shortest' : '';
      b.lastChild.textContent = mark;
      // Separator read before the mark, so the name is "5 steps, Chosen", not "5 stepsChosen".
      b.lastChild.previousSibling.textContent = mark ? ', ' : '';
    }
    for (const [id, th] of Object.entries(heads)) th.classList.toggle('dm-hp-on', !!r.cell && (r.row.id === id || r.col.id === id));
    if (r.row && r.row.id === 'appointment') {
      if (!slot.firstChild) replace(slot, appt.el);
    } else replace(slot);

    if (!r.cell) {
      replace(out, h('div', { class: 'dm-card dm-hp-result' }, h('p', { class: 'dm-hp-empty' }, r.message)));
      if (!quiet) api.announce(r.message);
      return;
    }
    const fact = (dt, ...dd) => h('div', null, h('dt', null, dt), h('dd', null, dd));
    replace(out, h('div', { class: 'dm-card dm-hp-result' },
      h('p', { class: 'dm-label' }, 'Chosen cell'),
      h('h4', null, L.describeCell(r.cell)),
      h('dl', { class: 'dm-hp-facts' }, fact('Entry point', r.entry)),
      steps(r.steps.map((title) => ({ title }))),
      h('p', { class: 'dm-hp-count' }, h('strong', null, r.step_count + ' steps'), ' ', h('span', { class: 'dm-hp-cmp' }, r.comparison)),
      h('dl', { class: 'dm-hp-facts' },
        fact('What staff see', r.staff_see),
        fact('When it goes wrong', r.failure_path),
        fact('What the owner sets up', r.owner_sets_up),
        fact('Page to read next', h('a', { class: 'dm-hp-link', href: r.page.href }, r.page.label), ' (' + r.page.name + ')')),
      h('p', { class: 'dm-label' }, 'The confirmation ' + r.first_name + ' gets'),
      h('div', { class: 'dm-thread' }, message(r.confirmation))));
    if (!quiet) api.announce(L.describeCell(r.cell) + ': ' + r.step_count + ' steps. ' + r.comparison + ' Read ' + r.page.label + '.');
  }
});
