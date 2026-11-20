// Restaurant worked example: DOM wiring. All the counting is in restaurants.logic.js.
import { button, choiceGroup, h, message, mount, phone, pill, replace } from './kit.js';
import * as L from './restaurants.logic.js';

const PARTS = [
  ['entry', 'Getting to the booking screen'], ['allergen', 'Allergen information'], ['party', 'Party size'],
  ['day', 'Day'], ['time', 'Time'], ['details', 'Name and mobile'],
];

mount('restaurants', (root, api) => {
  const s = { ...L.DEFAULTS };
  let at, prog, r;
  const note = api.stage.querySelector(':scope > .dm-note');
  const counter = h('div', { class: 'dm-card dm-rs-counter' });
  const ph = phone({ title: "Diner's phone", label: "The diner's phone (example)" });
  const screen = ph.querySelector('.dm-phone-screen');
  const out = h('div', { class: 'dm-rs-col' });
  const setting = (k) => choiceGroup({ id: api.id(k), label: L.LABELS[k], options: L.OPTIONS[k], value: s[k], onChange: (v) => { s[k] = v; restart(); } }).el;

  replace(api.stage,
    h('div', { class: 'dm-cols' },
      h('div', { class: 'dm-rs-col' }, counter, ph, out),
      h('div', { class: 'dm-rs-col' },
        h('h3', null, 'Walk your own diner'),
        h('p', { class: 'dm-rs-lede' }, 'Tap inside the phone as the diner. Change the venue or the diner below and the walk starts again on the map listing.'),
        ['party_control', 'allergen_info', 'details', 'allergen_question'].map(setting),
        button('Start again on the map listing', () => restart(), 'ghost'))),
    note);

  function restart(quiet) {
    at = 0;
    // The booking screen opens on a party of 2 and tonight (R1).
    s.party = String(L.START_PARTY);
    s.day = L.DAYS[0];
    prog = { allergen: 0, time: false, name: false, mobile: false, final: false };
    render(quiet ? null : 'top');
    if (!quiet) api.announce('Walk restarted on the map listing. Taps so far: 0.');
  }

  // A tap inside the phone: change the choices, then redraw and keep focus near the tap.
  const tap = (k, label, fn, extra) => h('button', {
    type: 'button', class: 'dm-rs-btn', 'data-k': k, ...extra,
    onclick: () => { const next = fn(); render(next || k); },
  }, label);
  const go = () => { at++; prog.allergen = 0; return 'top'; };
  const mark = (key, text, flag) => h('p', { class: 'dm-rs-mark' + (flag ? ' dm-rs-flag' : '') }, h('span', { class: 'dm-rs-key' }, key), text);
  const hours = (t) => mark('Opening hours', t);
  const row = (label, kids) => [h('p', { class: 'dm-label' }, label), h('div', { class: 'dm-rs-btns' }, kids)];

  function render(focusKey) {
    r = L.run(s);
    const sc = r.screens[at];
    const ask = s.allergen_question === 'Diner has an allergen question';
    const link = s.allergen_info === 'Link on the menu screen';
    const title = h('p', { class: 'dm-rs-name', tabindex: '-1', 'data-k': 'top' }, sc.name === L.BOOKING ? 'Book a table' : sc.name === 'Map listing' ? L.VENUE : sc.name);
    let body = [];

    if (sc.name === 'Map listing') {
      body = [hours(L.HOURS + ' (example)'),
        row(L.LABELS.entry, [['Reserve', 0], ['Menu', 1], ['Website', 2]].map(([t, i]) => tap('e' + i, t, () => { s.entry = L.ENTRIES[i]; r = L.run(s); return go(); })))];
    } else if (sc.name === 'Website home page') {
      body = [h('p', { class: 'dm-rs-dish' }, 'Welcome to Example Bistro (example home page).'), h('div', { class: 'dm-rs-btns' }, tap('m', 'Menu', go))];
    } else if (sc.name === 'Menu') {
      const need = ask && link && !prog.allergen;
      body = [h('p', { class: 'dm-rs-dish' }, 'Example dish one'), h('p', { class: 'dm-rs-dish' }, 'Example dish two'),
        allergen(ask ? 1 : 0),
        h('div', { class: 'dm-rs-btns' }, tap('book', 'Book a table', go, { disabled: need })),
        need && h('p', { class: 'dm-hint' }, 'The diner checks the allergen information first.')];
    } else if (sc.name === L.BOOKING) {
      body = booking(ask);
    } else {
      body = done();
    }
    replace(screen, title, body);
    drawCounter();
    drawResult();
    if (focusKey) {
      const el = screen.querySelector('[data-k="' + focusKey + '"]:not(:disabled)') || title;
      el.focus();
      api.announce('Screen: ' + sc.name + '. Taps so far: ' + L.soFar(s, r, at, fields()) + '.'
        + (at === r.screens.length - 1 ? ' ' + L.savedLine(r) + '.' : ''));
    }
  }

  const fields = () => ({ ...prog, fields: (prog.name ? 1 : 0) + (prog.mobile ? 1 : 0) });

  // Allergen information: a link on the menu (n = 1 tap), a three tap detour from the booking screen on route A (n = 3), or a flag.
  function allergen(n) {
    if (s.allergen_info !== 'Link on the menu screen') {
      return mark('Allergen information', 'Not on the website' + (n ? ': ' + L.UNRESOLVED : '') + '.', n > 0);
    }
    if (!n) return mark('Allergen information', 'A link to the kitchen\'s list. ' + L.AUTHORITY);
    if (prog.allergen >= n) return mark('Allergen information', 'Opened. The kitchen keeps this list; the example states no allergen content. ' + L.AUTHORITY);
    const labels = n === 1 ? ['Allergen information'] : ['Menu', 'Allergen information', 'Back to booking'];
    return h('div', { class: 'dm-rs-btns' }, tap('al', labels[prog.allergen], () => { prog.allergen++; return prog.allergen < n ? 'al' : n === 1 ? 'book' : 'p' + s.party; }));
  }

  function booking(ask) {
    const group = L.isGroup(s);
    const p = Number(s.party);
    const left = L.missing(s, r, fields());
    const party = s.party_control === 'Row of size buttons'
      ? row(L.LABELS.party + ', opens on 2', L.PARTIES.map((n) => tap('p' + n, n, () => { s.party = n; }, { 'aria-pressed': String(s.party === n) })))
      : row(L.LABELS.party + ', opens on 2', [
        tap('minus', '-', () => { s.party = String(p - 1); }, { 'aria-label': 'Minus one', disabled: p <= 1 }),
        h('span', { class: 'dm-rs-size' }, 'Party of ' + p),
        tap('plus', '+', () => { s.party = String(p + 1); }, { 'aria-label': 'Plus one', disabled: p >= 8 })]);
    const field = (k, label) => prog[k]
      ? h('p', { class: 'dm-rs-dish' }, label + ': typed (example)')
      : tap(k, label + ': tap to type', () => { prog[k] = true; });
    return [
      hours('Open ' + L.HOURS + ' (example)'),
      r.route === 'A' && ask ? allergen(3) : null,
      party,
      row(L.LABELS.day + ', opens on tonight', L.DAYS.map((d, i) => tap('d' + i, d, () => { s.day = d; }, { 'aria-pressed': String(s.day === d) }))),
      group
        ? h('p', { class: 'dm-rs-mark dm-rs-flag' }, 'A party of ' + p + ' is above the online limit of ' + L.LIMIT + ' (example), so no times are shown. Send a group enquiry instead.')
        : row(L.LABELS.time, L.TIMES.map((t, i) => tap('t' + i, t, () => { s.time = t; prog.time = true; }, { 'aria-pressed': String(prog.time && s.time === t) }))),
      s.details === 'Diner types name and mobile'
        ? h('div', { class: 'dm-rs-btns' }, field('name', 'Name'), field('mobile', 'Mobile'))
        : h('p', { class: 'dm-rs-dish' }, 'Name and mobile: filled by phone autofill'),
      h('div', { class: 'dm-rs-btns' }, tap('fin', group ? 'Send group enquiry' : 'Confirm booking', () => { prog.final = true; return go(); }, { disabled: left.length > 0 })),
      left.length ? h('p', { class: 'dm-hint' }, 'Still to do: ' + left.join(', ') + '.') : null,
    ];
  }

  function done() {
    const group = r.outcome === 'enquiry';
    return [
      h('p', null, group
        ? 'Passed on to the manager: party of ' + s.party + ', ' + s.day + ', name and mobile. A person replies by hand.'
        : 'Booked: table for ' + s.party + ', ' + s.day + ', ' + s.time + '.'),
      r.messages.map((m) => message({ meta: m.channel + ', ' + m.when[0].toLowerCase() + m.when.slice(1), text: m.text })),
    ];
  }

  function drawCounter() {
    const last = r.screens.length - 1;
    replace(counter,
      h('p', { class: 'dm-label' }, 'Tap counter'),
      h('p', { class: 'dm-rs-big' }, (at === last ? 'Total ' : 'So far ') + L.tapWord(L.soFar(s, r, at, fields()))),
      h('ol', { class: 'dm-rs-strip' }, r.screens.map((x, i) => h('li', {
        class: i < at ? 'dm-rs-done' : i === at ? 'dm-rs-now' : null, 'aria-current': i === at && 'step',
      }, x.name + (i < at ? ': ' + (r.screens[i + 1].before) : '')))));
  }

  function drawResult() {
    if (at < r.screens.length - 1) return replace(out);
    const rows = PARTS.map(([k, label]) => [label, r.parts[k]]).concat([[r.outcome === 'enquiry' ? 'Send group enquiry' : 'Confirm booking', 1]]);
    replace(out, h('div', { class: 'dm-card dm-rs-result' },
      h('p', { class: 'dm-label' }, 'Taps from map listing to ' + (r.outcome === 'enquiry' ? 'group enquiry' : 'confirmed table')),
      h('p', { class: 'dm-rs-big' }, L.tapWord(r.total)),
      h('p', null, pill(r.outcome === 'enquiry' ? 'Group enquiry sent' : 'Booking confirmed', r.outcome === 'enquiry' ? 'wait' : 'ok'), ' ',
        r.unresolved ? pill(L.UNRESOLVED, 'fail') : pill('Allergen flag: none')),
      h('dl', { class: 'dm-dl' }, rows.map(([a, b]) => h('div', { class: 'dm-row' }, h('dt', null, a), h('dd', null, String(b))))),
      h('table', { class: 'dm-rs-table' },
        h('thead', null, h('tr', null, h('th', { scope: 'col' }, 'Route'), h('th', { scope: 'col' }, 'Taps'))),
        h('tbody', null, ['A', 'B', 'C'].map((k) => h('tr', { class: k === r.route ? 'dm-rs-you' : null },
          h('th', { scope: 'row' }, L.ROUTES[k].entry),
          h('td', null, r.totals[k] + (k === r.best ? ', fewest' : '') + (k === r.route ? ', this walk' : '')))))),
      h('p', { class: 'dm-rs-saved' }, L.savedLine(r)),
      button('Walk it again', () => restart(), 'ghost')));
  }
  restart(true);
});
