// Sydney worked example: DOM wiring for the routing table. All the working out is in sydney.logic.js.
import { choiceGroup, field, h, message, mount, pill, replace } from './kit.js';
import * as L from './sydney.logic.js';

const TONE = { routed: 'ok', out_of_area: 'fail', duplicate: 'wait', needs_review: 'wait' };
const ghost = (label, k, onclick, extra) => h('button', { type: 'button', class: 'dm-btn dm-btn-ghost', 'data-k': k, onclick, ...extra }, label);

mount('sydney', (root, api) => {
  const s = { areas: L.AREAS, win: L.DEFAULT_WINDOW, sel: null, pick: 6, focus: null };
  const note = api.stage.querySelector(':scope > .dm-note');
  const tbl = h('div', { class: 'dm-sy-tablewrap' });
  const warn = h('div', { class: 'dm-sy-warns' });
  const addBtns = h('div', { class: 'dm-sy-addbtns', role: 'group', 'aria-label': 'Add the suburb to a row' });
  const board = h('div', { class: 'dm-sy-board' });
  const total = h('p', { class: 'dm-sy-total' });
  const detail = h('div', { class: 'dm-card dm-sy-detail' });
  const add = field({
    id: api.id('add'),
    label: 'Suburb to add',
    hint: 'Type a suburb, then pick the row it goes in. Try Newcastle, or Parramatta in a second row.',
    attrs: { maxlength: '60', autocomplete: 'off' },
    onInput: () => add.error(''),
  });
  const win = choiceGroup({
    id: api.id('win'),
    label: 'Duplicate window in hours (example value, the business sets its own)',
    options: L.WINDOWS.map((w) => ({ value: w, label: w + ' hours' })),
    value: s.win,
    onChange: (v) => { s.win = v; update(); },
  });

  replace(api.stage,
    h('div', { class: 'dm-sy-head' },
      h('h3', null, 'Try your own routing table'),
      h('p', { class: 'dm-sy-lede' }, 'Choose a suburb to move it to another row or remove it, add one, or move a row up. All seven enquiries are worked out again at once.')),
    h('div', { class: 'dm-cols' },
      h('div', { class: 'dm-sy-col' }, tbl, warn, add.el, addBtns, win.el),
      h('div', { class: 'dm-sy-col' },
        h('p', { class: 'dm-label' }, 'Where the seven enquiries go'),
        board,
        detail,
        h('div', { class: 'dm-card' }, h('p', { class: 'dm-label' }, 'Summary'), total))),
    note);
  update(true);

  function edit(areas, focus) {
    s.areas = areas;
    s.sel = null;
    s.focus = focus;
    update();
  }

  function addTo(r) {
    const res = L.addSuburb(s.areas, r, add.value);
    add.error(res.error);
    if (res.error) { api.announce(res.error); return; }
    const name = res.areas[r].suburbs[res.areas[r].suburbs.length - 1];
    add.value = '';
    edit(res.areas, 'add:' + s.areas[r].area);
    api.announce(name + ' added to ' + s.areas[r].area + '. ' + L.run({ areas: s.areas, windowHours: s.win }).summary + '.');
  }

  function update(quiet) {
    const a = document.activeElement;
    const had = a && root.contains(a) && a.closest('[data-k]');
    const want = s.focus || (had && had.getAttribute('data-k'));
    s.focus = null;
    const before = rects();
    const out = L.run({ areas: s.areas, windowHours: s.win });
    renderTable();
    replace(warn, out.warnings.length
      ? out.warnings.map((w) => h('p', { class: 'dm-sy-warn' }, pill('Warning', 'fail'), ' ', w))
      : h('p', { class: 'dm-note' }, 'No warnings: no suburb is in two rows and no row is empty.'));
    replace(addBtns, s.areas.map((x, r) => ghost('Add to ' + x.area, 'add:' + x.area, () => addTo(r))));
    renderBoard(out);
    total.textContent = out.summary;
    renderDetail(out);
    flip(before);
    if (want) {
      const el = [...root.querySelectorAll('[data-k]')].find((x) => x.getAttribute('data-k') === want);
      if (el) el.focus();
    }
    if (!quiet && !s.sel) api.announce(out.summary + '.');
  }

  function renderTable() {
    replace(tbl, h('table', { class: 'dm-sy-table' },
      h('caption', { class: 'dm-label' }, 'Routing table, checked from the top row down (example values)'),
      h('tbody', null, s.areas.map((x, r) => h('tr', { class: 'dm-sy-tr', 'data-f': 'row:' + x.area },
        h('th', { scope: 'row', class: 'dm-sy-area' },
          h('span', { class: 'dm-sy-order' }, r + 1), ' ' + x.area + ' ', h('span', { class: 'dm-sy-team' }, x.team),
          r > 0 && ghost('Move up', 'up:' + x.area, () => edit(L.moveRowUp(s.areas, r), r > 1 ? 'up:' + x.area : 'up:' + s.areas[0].area), { 'aria-label': 'Move up: ' + x.area + ' row' })),
        h('td', null,
          h('ul', { class: 'dm-sy-chips' }, x.suburbs.length
            ? x.suburbs.map((sub, i) => {
              const on = s.sel && s.sel.row === r && s.sel.i === i;
              return h('li', { class: 'dm-sy-chip' + (on ? ' dm-sy-chip-on' : '') },
                h('button', { type: 'button', class: 'dm-sy-chipbtn', 'data-k': 'chip:' + x.area + ':' + sub.toLowerCase(), 'aria-expanded': String(!!on), onclick: () => pickChip(r, i) }, sub));
            })
            : h('li', { class: 'dm-sy-empty' }, 'No suburbs')),
          s.sel && s.sel.row === r && actions(r, s.sel.i)))))));
  }

  function pickChip(r, i) {
    const open = s.sel && s.sel.row === r && s.sel.i === i;
    s.sel = open ? null : { row: r, i };
    const sub = s.areas[r].suburbs[i];
    s.focus = open ? 'chip:' + s.areas[r].area + ':' + sub.toLowerCase() : 'act:first';
    update(true);
    api.announce(open ? sub + ' closed.' : 'Choose what to do with ' + sub + '.');
  }

  function actions(r, i) {
    const sub = s.areas[r].suburbs[i];
    const id = api.id('act');
    const back = 'chip:' + s.areas[r].area + ':' + sub.toLowerCase();
    const moves = s.areas.map((x, t) => t !== r && ghost('Move to ' + x.area, 'mv:' + x.area, () => {
      edit(L.moveSuburb(s.areas, r, i, t), 'chip:' + x.area + ':' + sub.toLowerCase());
    })).filter(Boolean);
    moves[0].setAttribute('data-k', 'act:first');
    return h('div', { class: 'dm-sy-act', role: 'group', 'aria-labelledby': id },
      h('p', { id, class: 'dm-label' }, sub + ', now in ' + s.areas[r].area),
      moves,
      ghost('Remove', 'rm', () => {
        const rest = L.removeSuburb(s.areas, r, i);
        const next = rest[r].suburbs[Math.min(i, rest[r].suburbs.length - 1)];
        edit(rest, next ? 'chip:' + rest[r].area + ':' + next.toLowerCase() : 'add:' + rest[r].area);
      }),
      ghost('Leave it', 'keep', () => { s.sel = null; s.focus = back; update(true); }));
  }

  function renderBoard(out) {
    const lanes = s.areas.map((x, r) => ({ title: x.team, items: out.results.filter((e) => e.state === 'routed' && e.row === r) }));
    lanes.push({ title: 'Out of area list', office: true, items: out.results.filter((e) => e.state === 'out_of_area') });
    lanes.push({ title: 'Office: repeats and checks', office: true, items: out.results.filter((e) => e.state === 'duplicate' || e.state === 'needs_review') });
    replace(board, lanes.map((l) => h('div', { class: 'dm-sy-lane' + (l.office ? ' dm-sy-lane-office' : '') },
      h('p', { class: 'dm-sy-lane-head' }, l.title, ' ', h('span', { class: 'dm-sy-count' }, l.items.length)),
      h('ul', { class: 'dm-sy-tokens' }, l.items.length
        ? l.items.map((e) => h('li', { class: 'dm-sy-token' + (e.n === s.pick ? ' dm-sy-token-on' : ''), 'data-f': 'tok:' + e.n },
          h('button', { type: 'button', class: 'dm-sy-tokbtn', 'data-k': 'tok:' + e.n, 'aria-pressed': String(e.n === s.pick), onclick: () => pickToken(e.n) },
            h('span', { class: 'dm-sy-n' }, e.n), ' ' + e.name + ', ' + (e.state === 'duplicate' ? 'repeat of ' + e.original : e.suburb))))
        : h('li', { class: 'dm-sy-empty' }, 'Nothing here')))));
  }

  // On one column the detail card sits under the lanes: if it is off screen, bring its top into view.
  function pickToken(n) {
    s.pick = n;
    update(true);
    api.announce('Showing enquiry ' + n + '.');
    const b = detail.getBoundingClientRect();
    const vh = root.ownerDocument.documentElement.clientHeight;
    if (b.top > vh - 120 || b.bottom < 0) detail.scrollIntoView({ block: 'start', behavior: api.reducedMotion ? 'auto' : 'smooth' });
  }

  function renderDetail(out) {
    const e = out.results.find((x) => x.n === s.pick) || out.results[0];
    replace(detail,
      h('h4', { class: 'dm-card-title' }, 'Enquiry ' + e.n + ': ' + e.name + ', ' + e.job),
      h('dl', { class: 'dm-dl' },
        [['Received', e.when], ['Suburb on the form', e.tidied ? '"' + e.suburbRaw + '", tidied to ' + e.suburb : e.suburbRaw], ['Contact ref', e.contact_ref], ['Result', pill(L.STATE_LABEL[e.state], TONE[e.state])]]
          .map(([k, v]) => h('div', { class: 'dm-row' }, h('dt', null, k), h('dd', null, v)))),
      h('p', { class: 'dm-sy-why' }, L.why(e, s.win)),
      h('div', { class: 'dm-thread' }, e.messages.map((m) => message(m.side === 'system' ? { side: 'system', text: L.CHANNEL[m.key] + ': ' + m.text } : m))));
  }

  // Rows and enquiry cards glide to their new place after each change.
  function rects() {
    const m = {};
    root.querySelectorAll('[data-f]').forEach((el) => { m[el.getAttribute('data-f')] = el.getBoundingClientRect(); });
    return m;
  }
  function flip(before) {
    if (api.reducedMotion) return;
    root.querySelectorAll('[data-f]').forEach((el) => {
      const b = before[el.getAttribute('data-f')];
      if (!b || !el.animate) return;
      const n = el.getBoundingClientRect();
      const dx = b.left - n.left;
      const dy = b.top - n.top;
      if (Math.abs(dx) < 1 && Math.abs(dy) < 1) return;
      el.animate([{ transform: 'translate(' + dx + 'px,' + dy + 'px)' }, { transform: 'none' }], { duration: 320, easing: 'ease-out' });
    });
  }
});
