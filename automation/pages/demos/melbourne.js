// Melbourne worked example: DOM wiring for the fully-booked fallback. The working out is in melbourne.logic.js.
import { choiceGroup, h, message, mount, phone, pill, replace } from './kit.js';
import * as L from './melbourne.logic.js';

const plural = (n, one, many) => n + ' ' + (n === 1 ? one : many);
const facts = (sl) => plural(sl.seats, 'seat', 'seats') + ', ' + plural(sl.wheel, 'wheelchair table', 'wheelchair tables') + ', ' + sl.list.length + ' waiting';
const STATE = {
  booked: (r) => ['Booked, ' + r.booked, 'ok'],
  waitlisted: (r) => ['On the waitlist, number ' + r.list.position, 'wait'],
  offered: () => ['Offered the table, held 10 minutes', 'ok'],
  walk_in: () => ['Walking in', 'wait'],
  left: () => ['Left without booking'],
  invalid: () => ['Unavailable', 'fail'],
};

mount('melbourne', (root, api) => {
  const s = { ...L.DEFAULTS };
  const note = api.stage.querySelector(':scope > .dm-note');
  const pick = (key, label, options) => choiceGroup({
    id: api.id(key), label, options, value: s[key],
    onChange: (v) => { s[key] = v; update(key); },
  });

  // The evening board: one radio row per time, built once so focus stays put.
  const tags = [];
  const rows = L.SLOTS.map((sl, i) => {
    tags.push(h('span', { class: 'dm-pill' }));
    return h('button', { type: 'button', role: 'radio', class: 'dm-mb-slot', onclick: () => choose(i), onkeydown: key },
      h('span', { class: 'dm-mb-time' }, sl.time), tags[i],
      h('span', { class: 'dm-mb-meter' }, h('span', { class: 'dm-mb-bar dm-mb-b' + sl.seats })),
      h('span', { class: 'dm-mb-facts' }, facts(sl)));
  });
  function choose(i, focus) {
    s.time = L.SLOTS[i].time;
    if (focus) rows[i].focus();
    update('time');
  }
  function key(e) {
    const i = rows.indexOf(e.currentTarget);
    const n = rows.length;
    const to = { ArrowDown: i + 1, ArrowRight: i + 1, ArrowUp: i - 1, ArrowLeft: i - 1, Home: 0, End: n - 1 }[e.key];
    if (to == null) return;
    e.preventDefault();
    choose((to + n) % n, true);
  }

  const party = pick('party', 'Party size', L.PARTIES.map((p) => ({ value: p, label: String(p) })));
  const access = pick('access', 'Access need', L.ACCESS);
  const flex = pick('flexibility', 'How flexible are you on time', L.FLEX);
  const choice = pick('choice', 'What the customer does next', L.CHOICES.map((c) => ({ value: c, label: c, hint: '-' })));
  const choiceHints = choice.group.querySelectorAll('.dm-choice-hint');
  choice.el.classList.add('dm-mb-next');
  party.el.classList.add('dm-mb-party');
  const rel = pick('release', 'Something opens up at the requested time', L.RELEASES);
  const relHint = h('p', { class: 'dm-hint' });
  const result = h('div', { class: 'dm-mb-col' });
  const queue = h('div', { class: 'dm-card' });
  const screen = h('div', { class: 'dm-mb-col' });
  const boardLabel = api.id('board');

  replace(api.stage,
    h('div', { class: 'dm-cols' },
      h('div', { class: 'dm-mb-col' },
        h('h3', null, 'Run your own Friday evening'),
        h('p', { class: 'dm-mb-lede' }, 'Pick a time on the board, change the party and the need, and watch which rows still fit.'),
        h('div', { class: 'dm-field' },
          h('p', { class: 'dm-label', id: boardLabel }, 'Requested time (Friday)'),
          h('div', { class: 'dm-mb-board', role: 'radiogroup', 'aria-labelledby': boardLabel }, rows),
          h('p', { class: 'dm-hint' }, 'The bar is the free seats out of 8. Rows with a solid edge are inside the customer\'s window.')),
        party.el, access.el, flex.el),
      h('div', { class: 'dm-mb-col' }, result, choice.el, rel.el, relHint, queue, screen)),
    note);
  update();

  function update(changed) {
    const r = L.run(s);
    const full = r.status === 'fully_booked';
    const radius = L.radiusFor(s.flexibility);
    const at = r.slot.minutes;

    // Board rows: checked state, the window edge and a tag saying why each time does or does not fit.
    L.SLOTS.forEach((sl, i) => {
      const me = sl === r.slot;
      const b = rows[i];
      b.setAttribute('aria-checked', me);
      b.tabIndex = me ? 0 : -1;
      b.className = 'dm-mb-slot' + (Math.abs(sl.minutes - at) <= radius ? ' dm-mb-in' : '');
      let t = [];
      if (me) t = full ? ['Requested, full', 'fail'] : ['Requested, fits', 'ok'];
      else if (full && sl === r.earlier) t = ['Earlier option', 'ok'];
      else if (full && sl === r.later) t = ['Later option', 'ok'];
      else if (full && sl === r.firstLaterAny) t = ['First later opening', 'wait'];
      else if (L.fits(sl, s.party, s.access)) t = [full ? 'Fits, outside window' : 'Fits'];
      else t = [sl.seats < s.party ? (sl.seats ? 'Too few seats' : 'No seats') : 'No wheelchair table'];
      tags[i].className = 'dm-pill' + (t[1] ? ' dm-pill-' + t[1] : '');
      tags[i].textContent = t[0];
      b.setAttribute('aria-label', sl.time + ', ' + t[0] + ', ' + facts(sl));
    });

    // R3: nothing to choose when the time has room. R10: release only once on the list.
    choice.disable(!full);
    const joined = r.state === 'waitlisted' || r.state === 'offered';
    rel.disable(!joined);
    relHint.textContent = joined ? '' : 'Used once the customer is on the waitlist: it stands for a cancellation.';
    const hints = full
      ? [r.earlier ? r.earlier.time : 'None fits', r.later ? r.later.time : 'None in the window',
        r.list.open ? 'Number ' + r.list.position : 'List full', 'Door list ' + L.DOOR_OPENS, 'Nothing is sent']
      : ['', '', '', '', ''];
    choiceHints.forEach((el, i) => { el.textContent = hints[i]; });

    const [label, tone] = STATE[r.state](r);
    const pills = h('p', { class: 'dm-mb-state' }, 'State: ', pill(label, tone));
    const details = r.accessLines.length ? [h('p', { class: 'dm-label' }, 'Access details, before anyone asks'),
      h('ul', { class: 'dm-mb-list' }, r.accessLines.map((x) => h('li', null, x)))] : null;
    if (!full) {
      replace(result, h('div', { class: 'dm-card dm-mb-out' },
        h('p', { class: 'dm-label' }, 'What the customer sees'),
        h('h4', null, r.time + ' has a table for a party of ' + r.party + '.'),
        h('p', null, 'A plain confirmation: no waitlist, no walk-in text and no other times.'),
        details, pills));
      replace(queue, h('p', { class: 'dm-label' }, 'Host\'s list for ' + r.time), h('p', null, 'A booking, not a list entry. The host sees the party size and access need on it.'));
    } else {
      replace(result, h('div', { class: 'dm-card dm-mb-out' },
        h('p', { class: 'dm-label' }, 'What the customer sees'),
        h('h4', null, r.lines.heading),
        h('dl', { class: 'dm-dl' },
          h('div', { class: 'dm-row' }, h('dt', null, 'Earlier'), h('dd', null, r.earlier ? r.earlier.time + ' (' + facts(r.earlier).replace(/, \d+ waiting$/, '') + ')' : 'None in your window')),
          h('div', { class: 'dm-row' }, h('dt', null, 'Later'), h('dd', null, r.later ? r.later.time + ' (' + facts(r.later).replace(/, \d+ waiting$/, '') + ')' : 'None in your window')),
          h('div', { class: 'dm-row' }, h('dt', null, 'Waitlist'), h('dd', null, r.lines.list))),
        r.lines.later && h('p', null, r.lines.later),
        h('p', { class: 'dm-label' }, 'If you just come in'),
        r.lines.walkIn.map((x) => h('p', null, x)),
        details, pills,
        r.reason && h('p', { class: 'dm-mb-reason' }, s.choice + ': ' + r.reason + ' Nothing is booked.')));
      renderQueue(r, changed === 'release');
    }

    const msgs = r.messages.map((text) => message({ text, meta: 'SMS' }));
    if (!msgs.length) msgs.push(message({ side: 'system', text: r.state === 'walk_in' ? 'Walking in sends no text.' : 'Nothing is booked, so nothing is sent.' }));
    replace(screen, phone({ title: L.VENUE, label: 'Customer\'s phone (example)' }, msgs));
    const sc = screen.querySelector('.dm-phone-screen');
    sc.scrollTop = sc.scrollHeight;

    if (changed) api.announce(full ? r.lines.heading + ' ' + label + '.' : r.time + ' has a table. Booked.');
  }

  // The host's list for the requested time. Rows keep a key so a release visibly moves them.
  function renderQueue(r, animate) {
    const joined = r.after;
    const walking = r.state === 'walk_in' && r.list.open;
    const entries = joined ? joined.queue : r.slot.list.concat(walking ? [{ size: r.party, need: r.access === L.WHEELCHAIR ? 'wheelchair' : 'none', you: true }] : []);
    const offered = joined && joined.offered;
    const tok = (e, n) => h('li', { class: 'dm-mb-tok' + (e.need === 'wheelchair' ? ' dm-mb-w' : '') + (e.you ? ' dm-mb-you' : ''), 'data-k': e.you ? 'you' : 'q' + entries.indexOf(e) },
      h('span', { class: 'dm-mb-pos' }, n),
      h('span', { class: 'dm-mb-who' }, (e.you ? 'You, party of ' : 'Party of ') + e.size),
      e.need === 'wheelchair' && h('span', { class: 'dm-mb-need' }, 'Wheelchair space'));
    const rest = entries.filter((e) => e !== offered);
    let line = 'Nobody else is waiting for this time.';
    if (joined) {
      if (s.release === L.RELEASES[0]) line = 'Nothing released yet. You are number ' + joined.position + '.';
      else if (!offered) line = 'Nobody on the list can take this table, so nobody is offered it. You stay at number ' + joined.position + '.';
      else if (offered.you) line = 'The released table is offered to you and held for 10 minutes. If you do not reply, it passes to the next fitting party.';
      else line = 'The released table goes to entry ' + joined.offeredIndex + ', held for 10 minutes. You move to number ' + joined.position + '.';
    } else if (!r.list.open) line = 'The list is full at ' + L.LIST_CAP + ' parties, the example cap.';
    else if (entries.length) line = walking ? 'Walking in puts you at the end of the same list.' : 'You are not on the list.';

    const before = {};
    const move = animate && !api.reducedMotion;
    if (move) queue.querySelectorAll('[data-k]').forEach((el) => { before[el.dataset.k] = el.getBoundingClientRect(); });
    const id = api.id('queue');
    replace(queue,
      offered && [h('p', { class: 'dm-label' }, 'Offered the released table'), h('ol', { class: 'dm-mb-queue dm-mb-offer' }, tok(offered, 'Offer'))],
      h('p', { class: 'dm-label', id }, 'Host\'s list for ' + r.time),
      rest.length ? h('ol', { class: 'dm-mb-queue', 'aria-labelledby': id }, rest.map((e, n) => tok(e, n + 1))) : null,
      h('p', { class: 'dm-mb-release' }, line));
    if (!move) return;
    queue.querySelectorAll('[data-k]').forEach((el) => {
      const b = before[el.dataset.k];
      if (!b) return;
      const a = el.getBoundingClientRect();
      if (!(b.left - a.left) && !(b.top - a.top)) return;
      el.style.transition = 'none';
      el.style.transform = 'translate(' + (b.left - a.left) + 'px,' + (b.top - a.top) + 'px)';
      el.getBoundingClientRect();
      el.style.transition = 'transform .45s ease';
      el.style.transform = '';
    });
  }
});
