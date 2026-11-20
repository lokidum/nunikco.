// Hotels worked example: DOM wiring. All the working out is in hotels.logic.js.
// The comparison table is the interaction: its columns change with the search,
// and its Book buttons pick the room that is handed to the booking engine.
import { button, choiceGroup, field, h, message, mount, pill, replace, steps } from './kit.js';
import * as L from './hotels.logic.js';

const TONE = { available: 'ok', sold_out: 'fail', too_small: 'fail', not_step_free: 'fail' };

mount('hotels', (root, api) => {
  const s = { ...L.DEFAULTS };
  let sent = false;
  let done = false;
  const note = api.stage.querySelector(':scope > .dm-note');
  const table = h('div', { class: 'dm-ho-wrap' });
  const out = h('div', { class: 'dm-ho-out', tabindex: '-1' });

  const set = (key, v, focusOut) => { s[key] = v; sent = done = false; update(focusOut); };
  const pick = (key, label, options, cls) => {
    const g = choiceGroup({ id: api.id(key), label, options, value: s[key], onChange: (v) => set(key, v) });
    if (cls) g.el.classList.add(cls);
    return g;
  };
  const date = field({
    id: api.id('in'),
    label: 'Check-in date (example calendar, 1 Mar to 30 Apr 2027)',
    type: 'date',
    value: s.check_in,
    attrs: { min: L.MIN_DATE, max: L.MAX_DATE },
    onInput: (v) => set('check_in', v),
  });
  const nights = pick('nights', 'Nights', L.NIGHTS, 'dm-ho-num');
  const guests = pick('guests', 'Guests (all counted as adults)', L.GUESTS, 'dm-ho-num');
  const access = pick('step_free', 'Step-free access', L.STEP_FREE);

  replace(api.stage,
    h('div', { class: 'dm-ho-head' },
      h('h3', null, 'Search like a guest'),
      h('p', { class: 'dm-ho-lede' }, 'Change the stay, then press Book this room on a column. Sold-out nights in this example: 11 to 15 March.')),
    h('div', { class: 'dm-ho-bar' }, date.el, nights.el, guests.el, access.el),
    table, out, note);
  update(false, true);

  function update(focusOut, quiet) {
    const r = L.run(s);
    date.error(r.state == 'invalid' ? 'Choose a real date from 1 Mar to 30 Apr 2027.' : '');
    replace(table, grid(r));
    replace(out, outcome(r));
    if (focusOut) out.focus();
    if (!quiet) api.announce(say(r));
  }

  function say(r) {
    if (r.state == 'invalid') return r.error + '.';
    if (r.state == 'min_stay') return r.message;
    if (r.state == 'enquiry') return 'No room fits these dates. ' + r.nextLine;
    if (r.state == 'choose') return r.available.length + ' of 3 rooms available. Press Book this room on one.';
    if (r.state == 'handoff') return done ? 'Booking confirmed in the engine (simulated).' : 'Handed to the booking engine: ' + r.picked.room.name + ', total ' + r.picked.total + '.';
    return 'The ' + r.picked.room.name + ' ' + L.STATUS_WHY[r.reason] + '. Still available: ' + r.available.join(', ') + '.';
  }

  // The side-by-side comparison. Rows are the questions, columns the rooms.
  function grid(r) {
    const rooms = r.rooms || L.ROOMS.map((room) => ({ room, status: undefined }));
    const n = r.nights;
    const cls = (x) => 'dm-ho-c' + (x.status && x.status != 'available' ? ' dm-ho-no' : '')
      + (r.picked && r.picked.room == x.room ? ' dm-ho-pick' : '');
    const row = (label, cell, extra) => h('tr', extra, h('th', { scope: 'row' }, label), rooms.map((x) => h('td', { class: cls(x) }, cell(x))));
    const status = (x) => (x.status ? pill(L.STATUS_TEXT[x.status], TONE[x.status])
      : x.status === null ? pill('Needs 2 nights', 'fail') : 'Not checked');
    const book = (x) => {
      const open = x.status == 'available';
      const chosen = open && s.room_pick == x.room.name;
      return h('button', {
        type: 'button',
        class: 'dm-btn dm-ho-book' + (chosen ? '' : ' dm-btn-ghost'),
        'aria-pressed': String(chosen),
        disabled: !open,
        onclick: () => set('room_pick', x.room.name, true),
      }, chosen ? 'Chosen' : open ? 'Book this room' : 'Not bookable', h('span', { class: 'dm-sr' }, ': ' + x.room.name));
    };
    return h('table', { class: 'dm-ho-table' },
      h('caption', { class: 'dm-label' }, r.checkout
        ? 'Example Hotel, ' + r.base.checkin + ' to ' + r.base.checkout + ', ' + r.guests + (r.guests == 1 ? ' guest' : ' guests')
        : 'Example Hotel, no dates yet'),
      h('thead', null, h('tr', null, h('td', { class: 'dm-ho-corner' }, 'Room'),
        rooms.map((x) => h('th', { scope: 'col', class: cls(x) }, x.room.name)))),
      h('tbody', null,
        row('Beds', (x) => x.room.beds),
        row('Sleeps', (x) => String(x.room.sleeps)),
        row('Access', (x) => x.room.access),
        row('Cancellation and payment', (x) => x.room.policy),
        row('Check-in and check-out', () => 'In from 2 pm, out by 10 am'),
        row(n ? 'Total for ' + n + (n == 1 ? ' night' : ' nights') + ', fee included' : 'Total for the stay',
          (x) => (x.total ? [h('p', { class: 'dm-ho-total' }, x.total), h('p', { class: 'dm-ho-break' }, x.breakdown)] : 'Not checked'),
          { class: 'dm-ho-money' }),
        row('For these dates', status),
        row('Book', book)));
  }

  // What happens after the table: the handoff, the enquiry or a plain fix.
  function outcome(r) {
    const card = (title, ...kids) => h('div', { class: 'dm-card' + (r.state == 'handoff' ? ' dm-ho-engine' : '') }, h('h4', { class: 'dm-card-title' }, title), kids);
    if (r.state == 'invalid') return card(r.error, h('p', null, 'Use a real date from 1 Mar to 30 Apr 2027. No rooms are checked until then.'));
    if (r.state == 'min_stay') {
      return card('No room can be booked yet', h('p', null, r.message),
        button('Choose 2 nights', () => { nights.set('2'); set('nights', '2', true); }, 'ghost'));
    }
    if (r.state == 'choose') return card('Choose a room', h('p', null, 'Press Book this room on any available column. The total you see is the total you pay.'));
    if (r.state == 'pick_unavailable') {
      return card('The ' + r.picked.room.name + ' ' + L.STATUS_WHY[r.reason],
        h('p', null, 'Still available for these dates: ' + r.available.join(', ') + '. Press Book this room on one of them.'));
    }
    if (r.state == 'enquiry') {
      const next = r.next;
      return card('Sold out for these dates',
        h('dl', { class: 'dm-dl' },
          [['Dates', r.base.checkin + ' to ' + r.base.checkout], ['Guests', String(r.guests)], ['Step-free access', r.stepFree], ['Next available', r.nextText == 'none' ? 'None in 14 days' : r.nextText]]
            .map(([k, v]) => h('div', { class: 'dm-row' }, h('dt', null, k), h('dd', null, v)))),
        sent
          ? [message({ meta: 'On screen and email, enquiry sent (simulated)', text: r.confirmation }),
            message({ side: 'out', meta: 'Front desk task, at the same moment', text: r.staffTask })]
          : [h('p', null, r.nextLine),
            h('div', { class: 'dm-ho-btns' },
              button('Send enquiry', () => { sent = true; update(true); }),
              next && button('See rooms for ' + L.day(next.date), () => { date.value = next.date; set('check_in', next.date, true); }, 'ghost'))]);
    }
    // handoff
    return card('Handoff to the booking engine (simulated)',
      h('p', { class: 'dm-label' }, 'The link the booking engine would receive'),
      h('p', { class: 'dm-ho-url' }, h('code', null, r.url)),
      message({ meta: 'On screen, after the guest presses Book this room', text: r.notice }),
      done
        ? [steps([
          { title: 'Booking completed in the engine', text: 'The front desk sees the booking in the property management system or engine.', state: 'done' },
          { when: L.day(r.arrivalDate), title: 'Pre-arrival email, 3 days before check-in', state: 'done' },
        ]),
        message({ meta: 'Email from the booking engine', text: r.engine }),
        message({ meta: 'Email, ' + L.day(r.arrivalDate), text: r.arrival })]
        : h('div', { class: 'dm-ho-btns' },
          button('Finish in the booking engine (simulated)', () => { done = true; update(true); }),
          button('Clear the choice', () => set('room_pick', 'None yet', true), 'ghost')));
  }
});
