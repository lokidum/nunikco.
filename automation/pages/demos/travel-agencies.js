// Travel agency worked example: DOM wiring. All the working out is in travel-agencies.logic.js.
import { button, choiceGroup, copyText, field, h, message, mount, pill, replace } from './kit.js';
import * as L from './travel-agencies.logic.js';

const MARK = { done: 'Done', current: 'Current', pending: 'Not yet' };
const ICON = { up: '↑', down: '↓', remove: '×' };

mount('travel-agencies', (root, api) => {
  const s = { ...L.DEFAULTS, stops: L.DEFAULTS.stops.slice() };
  let place = 'Tokyo';
  let r;
  const note = api.stage.querySelector(':scope > .dm-note');

  // ── left: the list builder ──
  const route = h('ol', { class: 'dm-ta-route', 'aria-label': 'Trip stops, in order' });
  const tot = h('p', { class: 'dm-note' });
  const places = choiceGroup({ id: api.id('place'), label: 'Place', options: L.PLACES, value: place, onChange: (v) => { place = v; } });
  const nights = field({ id: api.id('nights'), label: 'Nights', type: 'number', value: '3', attrs: { min: 1, max: 30, step: 1, inputmode: 'numeric' }, onInput: () => nights.error('') });
  const addNote = h('p', { class: 'dm-error', role: 'status' });
  const addBtn = button('Add stop', add);
  const adults = counter('adults', 'Adults', 9);
  const children = counter('children', 'Children', 8);
  const dep = field({
    id: api.id('departure'), label: 'Preferred departure date', type: 'date', value: s.departure,
    attrs: { min: L.MIN_DATE, max: L.MAX_DATE }, onInput: (v) => { s.departure = v; update(); },
  });
  const pick = (key, label, options) => choiceGroup({ id: api.id(key), label, options, value: s[key], onChange: (v) => { s[key] = v; update(); } });

  // ── right: tracker, open items, emails, brief ──
  const status = choiceGroup({
    id: api.id('status'), label: 'Lead status set by the consultant',
    options: L.STATUSES.map((value, i) => ({ value, label: L.STATUS_LABELS[i] })),
    value: s.status, onChange: (v) => { s.status = v; update(); },
  });
  status.group.classList.add('dm-ta-track');
  const marks = [...status.group.children].map((b) => {
    b.classList.add('dm-ta-node');
    return b.appendChild(h('span', { class: 'dm-ta-mark' }));
  });
  const reply = pick('reply', 'Traveller reply after options sent', L.REPLIES);
  const replyHint = h('p', { class: 'dm-hint' });
  const statusTitle = h('h4', { class: 'dm-card-title' });
  const warn = h('p', { class: 'dm-ta-warn', role: 'alert' });
  const items = h('div', { class: 'dm-card' });
  const mail = h('div', { class: 'dm-thread' });
  const brief = h('pre', { class: 'dm-ta-brief', tabindex: '0', 'aria-label': 'Brief text' });
  const copyNote = h('p', { class: 'dm-note', role: 'status' });

  replace(api.stage,
    h('div', { class: 'dm-cols' },
      h('div', { class: 'dm-ta-col' },
        h('h3', null, 'Build your own brief'),
        route,
        tot,
        h('div', { class: 'dm-card dm-ta-add' },
          h('h4', { class: 'dm-card-title' }, 'Add a stop'),
          places.el,
          h('div', { class: 'dm-ta-addrow' }, nights.el, addBtn),
          addNote),
        h('div', { class: 'dm-ta-pair' }, adults.el, children.el),
        dep.el,
        pick('flexibility', 'Date flexibility', L.FLEX).el,
        pick('budget', 'Budget band for the whole group (example bands, the business sets its own)', L.BUDGETS).el),
      h('div', { class: 'dm-ta-col' },
        h('div', { class: 'dm-card' },
          statusTitle, status.el, warn, reply.el, replyHint,
          h('p', { class: 'dm-note' }, 'Booked is set after booking in the consultant\'s own system. Nothing here is held, priced or reserved.')),
        items,
        h('div', { class: 'dm-card' },
          h('h4', { class: 'dm-card-title' }, 'Email Sam would get now'),
          h('p', { class: 'dm-note' }, 'A preview only. Nothing is sent.'),
          mail),
        h('div', { class: 'dm-card' },
          h('h4', { class: 'dm-card-title' }, 'The brief the consultant gets'),
          brief,
          h('div', { class: 'dm-ta-copy' }, button('Copy the brief', copy, 'ghost'), copyNote)))),
    note);
  update(true);
  // The kit would focus the first button, which is the disabled "move stop 1 up".
  (route.querySelector('button:not(:disabled)') || addBtn).focus();

  function counter(key, label, max) {
    const id = api.id(key);
    const out = h('span', { class: 'dm-ta-val' });
    const step = (d) => () => {
      s[key] = Math.min(max, Math.max(0, s[key] + d));
      update();
      if (document.activeElement.disabled) (d < 0 ? more : less).focus();
    };
    const less = h('button', { type: 'button', class: 'dm-ta-icon', 'aria-label': 'Fewer ' + key, onclick: step(-1) }, '−');
    const more = h('button', { type: 'button', class: 'dm-ta-icon', 'aria-label': 'More ' + key, onclick: step(1) }, '+');
    return {
      el: h('div', { class: 'dm-field' }, h('p', { class: 'dm-label', id }, label),
        h('div', { class: 'dm-ta-counter', role: 'group', 'aria-labelledby': id }, less, out, more)),
      sync() { out.textContent = s[key]; less.disabled = s[key] <= 0; more.disabled = s[key] >= max; },
    };
  }

  function add() {
    const raw = nights.value.trim();
    const got = L.addStop(s.stops, { place, nights: raw === '' ? null : Number(raw) });
    nights.error(got.message == L.NIGHTS_MSG ? got.message : '');
    addNote.textContent = got.message == L.FULL_MSG ? got.message : '';
    if (got.message) return api.announce(got.message + '. The list has not changed.');
    s.stops = got.list;
    update(true);
    api.announce('Added ' + place + ', ' + L.nightsText(+raw) + ', as stop ' + s.stops.length + '. ' + summaryLine());
  }

  function act(kind, i) {
    const name = s.stops[i].place;
    let to = i;
    if (kind == 'remove') s.stops = L.removeStop(s.stops, i);
    else { s.stops = L.moveStop(s.stops, i, kind); to = kind == 'up' ? i - 1 : i + 1; }
    update(true);
    const rows = route.querySelectorAll('.dm-ta-ctl');
    const row = rows[Math.min(to, rows.length - 1)];
    const btns = row ? [...row.children] : [];
    const want = btns[{ up: 0, down: 1, remove: 2 }[kind]];
    (want && !want.disabled ? want : btns.find((b) => !b.disabled) || addBtn).focus();
    api.announce((kind == 'remove' ? 'Removed ' + name + '. ' : name + ' is now stop ' + (to + 1) + '. ') + summaryLine());
  }

  function summaryLine() {
    return s.stops.length + (s.stops.length == 1 ? ' stop, ' : ' stops, ') + L.nightsText(r.total_nights)
      + '. Status: ' + L.STATUS_LABELS[L.STATUSES.indexOf(r.effective_status)] + '. '
      + (r.ready ? 'Brief ready.' : r.gaps.length + (r.gaps.length == 1 ? ' gap.' : ' gaps.'));
  }

  function update(quiet) {
    r = L.evaluate(s);
    adults.sync();
    children.sync();
    dep.error(r.dateOk ? '' : 'Dates appear once a valid departure date is entered.');
    if (s.stops.length < L.MAX_STOPS) addNote.textContent = '';

    // The list, with arrival dates.
    replace(route, s.stops.length ? s.stops.map((x, i) => h('li', { class: 'dm-ta-stop' },
      h('span', { class: 'dm-ta-num' }, i + 1),
      h('span', { class: 'dm-ta-what' },
        h('span', { class: 'dm-ta-place' }, x.place),
        h('span', { class: 'dm-ta-sub' }, L.nightsText(x.nights) + (r.dateOk ? ', arrive ' + L.dayNoYear(r.arrivals[i]).replace(/ /g, '\u00a0') : ''))),
      h('span', { class: 'dm-ta-ctl' },
        ['up', 'down', 'remove'].map((k) => h('button', {
          type: 'button', class: 'dm-ta-icon',
          'aria-label': (k == 'remove' ? 'Remove stop ' : 'Move stop ') + (i + 1) + ', ' + x.place + (k == 'remove' ? '' : ', ' + k),
          disabled: (k == 'up' && !i) || (k == 'down' && i == s.stops.length - 1),
          onclick: () => act(k, i),
        }, ICON[k])))))
      : h('li', { class: 'dm-ta-empty' }, 'No stops yet. Add one below.'));

    // Tracker.
    const label = L.STATUS_LABELS[L.STATUSES.indexOf(r.effective_status)];
    statusTitle.textContent = 'Lead status: ' + label;
    [...status.group.children].forEach((b, i) => { b.dataset.mark = r.tracker[i]; marks[i].textContent = MARK[r.tracker[i]]; });
    warn.textContent = r.status_warning || '';
    const sent = r.effective_status == 'options_sent';
    reply.disable(!sent);
    replyHint.textContent = sent ? '' : 'Only counts once the status is Options sent.';

    // Gaps, open items and the office task.
    replace(items,
      h('h4', { class: 'dm-card-title' }, 'Gaps and open items'),
      h('p', null, r.ready ? pill('Brief ready: no gaps', 'ok') : pill('Blocking gaps: ' + r.gaps.length, 'fail')),
      (r.gaps.length || r.notes.length) && h('ul', { class: 'dm-ta-items' },
        r.gaps.map((g) => h('li', { class: 'dm-ta-gap' }, g)), r.notes.map((n) => h('li', null, n))),
      h('p', { class: 'dm-note' }, 'Office task: ' + (r.office_task || 'none') + '.'));
    tot.textContent = 'Total: ' + L.nightsText(r.total_nights) + (r.return_if_leaving_on_given_date ? ', back ' + r.return_if_leaving_on_given_date + ' if leaving on the given date' : '') + '. ' + (r.leave ? r.leave + '.' : '');

    replace(mail, L.emails(s, r).map((m) => message({ meta: 'Email to Sam', text: m.text })));
    brief.textContent = L.briefText(s, r);
    copyNote.textContent = '';
    if (!quiet) api.announce(summaryLine());
  }

  function copy() {
    copyText(brief.textContent).then((ok) => {
      copyNote.textContent = ok ? 'Brief copied.' : 'Copy did not work here. Select the text and copy it.';
      api.announce(copyNote.textContent);
    });
  }
});
