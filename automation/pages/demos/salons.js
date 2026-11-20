// Salon worked example: DOM wiring. All the working out is in salons.logic.js.
import { button, choiceGroup, h, message, mount, replace } from './kit.js';
import * as L from './salons.logic.js';

const KIND = { booked: 'bk', offered: 'of', too_short: 'ts', new: 'nw', developing: 'dv' };
const WORD = { booked: 'Booked', too_short: 'Too short', new: 'New booking', developing: 'Develop\u00ading' };
const COLOUR = 'Full head colour';

mount('salons', (root, api) => {
  const s = { ...L.DEFAULTS };
  let pick = null;
  let tapText = '';
  const note = api.stage.querySelector(':scope > .dm-note');
  const set = (k) => (v) => { s[k] = v; pick = null; tapText = ''; update(); };
  const group = (k, label, options) => choiceGroup({ id: api.id(k), label, options, value: s[k], onChange: set(k) });

  const svc = group('service', 'Service (example durations, the salon sets its own)',
    L.SERVICES.map((v) => ({ value: v, label: v, hint: L.MINUTES[v] + ' minutes' })));
  const hist = group('colour_history', 'Colour with this salon before?', L.HISTORIES);
  const proc = group('processing', 'While the colour develops, the stylist is', L.PROCESSING);
  const sty = group('stylist', 'Stylist', L.STYLISTS);
  const histHint = h('p', { class: 'dm-hint' });
  const procHint = h('p', { class: 'dm-hint' });
  const sum = h('div', { class: 'dm-card dm-sa-sum' });
  const table = h('table', { class: 'dm-sa-grid' });
  const conf = h('div', { class: 'dm-card dm-sa-conf', tabindex: '-1' });
  const key = api.stage.querySelector('.dm-sa-key');

  replace(api.stage,
    h('div', { class: 'dm-sa-lay' },
      h('div', { class: 'dm-sa-side' },
        h('h3', null, 'Try another booking'),
        h('p', { class: 'dm-sa-lede' }, 'Change any choice and the grid checks every start time again.'),
        svc.el, hist.el, histHint, proc.el, procHint, sty.el,
        h('div', { class: 'dm-card dm-sa-tap' },
          h('h4', { class: 'dm-card-title' }, 'Returning client'),
          h('p', null, "Jess's last visit: cut and blow-dry with Bea at 10:30."),
          button('Rebook as last time', tap)),
        sum),
      h('div', { class: 'dm-sa-gridwrap' }, table, key),
      conf),
    note);
  update(true);

  function update(quiet) {
    const r = L.run(s);
    const colour = s.service === COLOUR;
    hist.disable(!colour);
    histHint.textContent = colour ? '' : 'Only matters for a full head colour.';
    proc.disable(r.effective !== COLOUR);
    procHint.textContent = r.effective === COLOUR ? '' : 'Only matters for a full head colour.';

    const none = L.noneText(s.stylist, r.effective, r.earliest_other_stylist);
    replace(sum,
      h('p', { class: 'dm-label' }, 'Start times offered'),
      h('p', { class: 'dm-sa-big' }, r.offered_count + (r.offered_count == 1 ? ' start time' : ' start times')),
      r.consultInstead && h('p', { class: 'dm-sa-alert' }, L.CONSULT_INSTEAD),
      r.earliest ? h('p', null, 'Earliest: ', h('strong', null, r.earliest)) : h('p', { class: 'dm-sa-alert' }, none));

    drawGrid(r);
    drawConf(r);
    if (!quiet) {
      api.announce((r.consultInstead ? 'Consultation first. ' : '')
        + (r.earliest ? r.offered_count + (r.offered_count == 1 ? ' start time' : ' start times') + ' offered. Earliest ' + r.earliest + '.' : none));
    }
    return r;
  }

  function drawGrid(r) {
    const m = L.marks(pick, r.developing, r.minutes);
    const starts = {};
    for (const n of L.NAMES) {
      for (const g of L.groups(r.cols[n], pick && pick.name == n ? m : null)) (starts[g.from] = starts[g.from] || {})[n] = g;
    }
    const can = (n) => r.selectable.includes(n);
    const rows = [];
    for (let i = 0; i < L.SLOTS; i++) {
      const t = L.hhmm(i * L.STEP);
      rows.push(h('tr', null, h('th', { scope: 'row', class: 'dm-sa-t' }, t), L.NAMES.map((n) => {
        const g = (starts[i] || {})[n];
        if (!g) return null;
        const on = pick && pick.name == n && pick.slot == i;
        const cls = 'dm-sa-c dm-sa-' + KIND[g.kind] + (g.mark ? ' dm-sa-' + g.mark : '') + (can(n) ? '' : ' dm-sa-dim') + (on ? ' dm-sa-pick' : '');
        let kid;
        if (g.kind != 'offered') kid = h('span', { class: 'dm-sa-cell' }, WORD[g.kind]);
        else if (can(n)) kid = h('button', { type: 'button', class: 'dm-sa-btn', 'aria-pressed': on ? 'true' : 'false', 'aria-label': t + ' with ' + n, onclick: () => choose(n, i) }, t);
        else kid = h('span', { class: 'dm-sa-cell' }, t);
        return h('td', { class: cls, rowspan: g.len > 1 ? g.len : null }, kid);
      })));
    }
    replace(table,
      h('caption', { class: 'dm-sa-cap' }, 'Saturday at Example Hair Studio, 09:00 to 17:00, which start times fit ' + r.effective.toLowerCase()),
      h('thead', null, h('tr', null,
        h('th', { scope: 'col', class: 'dm-sa-t' }, h('span', { class: 'dm-sr' }, 'Start')),
        L.NAMES.map((n) => h('th', { scope: 'col', class: can(n) ? null : 'dm-sa-dim' }, n,
          h('span', { class: 'dm-sa-n' }, can(n) ? r.cells[n].offered + ' offered' : 'not chosen'))))),
      h('tbody', null, rows));
  }

  function drawConf(r) {
    if (!pick) {
      replace(conf, h('h4', { class: 'dm-card-title' }, 'Confirmation'), h('p', { class: 'dm-note' }, 'Tap an offered start time in the grid to see the confirmation.'));
      return;
    }
    const c = L.confirm(r, pick.name, pick.slot);
    replace(conf,
      h('h4', { class: 'dm-card-title' }, tapText ? 'Rebooked in one tap' : 'Jess taps ' + c.start + ' with ' + c.name),
      tapText && h('p', { class: 'dm-sa-alert' }, tapText),
      h('dl', { class: 'dm-dl' }, [['Start', c.start], ['End', c.end], ['Service', c.service], ['Stylist', c.name]]
        .map(([a, b]) => h('div', { class: 'dm-row' }, h('dt', null, a), h('dd', null, b)))),
      c.devText && h('p', { class: 'dm-sa-alert' }, c.devText),
      h('div', { class: 'dm-thread' }, message({ meta: 'SMS (simulated), what would be sent', text: c.text })),
      h('p', { class: 'dm-note' }, c.name + "'s column now shows the booking. Nothing is sent."),
      button('Choose another time', () => table.querySelector('[aria-pressed=true]').focus(), 'ghost'));
  }

  function choose(name, slot) {
    pick = { name, slot };
    tapText = '';
    const r = update(true);
    conf.focus();
    const c = L.confirm(r, name, slot);
    api.announce('Confirmation: ' + c.service.toLowerCase() + ' with ' + name + ', ' + c.start + ' to ' + c.end + '.');
  }

  function tap() {
    const t = L.rebook();
    s.stylist = t.stylist;
    sty.set(t.stylist);
    pick = null;
    tapText = '';
    if (t.status == 'show_grid') {
      update();
      return;
    }
    s.service = t.service;
    svc.set(t.service);
    pick = { name: t.stylist, slot: t.slot };
    tapText = t.text;
    update(true);
    conf.focus();
    api.announce(t.text);
  }
});
