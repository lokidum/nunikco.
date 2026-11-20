// Massage studio worked example: DOM wiring. All the matching is in massage-parlours.logic.js.
import { button, choiceGroup, h, mount, replace } from './kit.js';
import * as L from './massage-parlours.logic.js';

const SR = { pass: 'passes', fail: 'removed here', off: 'not set', skip: 'not reached' };

mount('massage-parlours', (root, api) => {
  const s = { ...L.DEFAULTS };
  let booked = null;
  // Lines that read the same in both versions are moved from the static example.
  const menuNote = api.stage.querySelector('.dm-mp-menu');
  const health = api.stage.querySelector('.dm-mp-health');
  const key = api.stage.querySelector('.dm-mp-key');

  const change = (k, v) => { s[k] = v; booked = null; update(); };
  const opts = (labels, ids) => labels.map((label, i) => ({ value: ids[i], label }));
  const goal = choiceGroup({ id: api.id('goal'), label: L.LABELS.goal, options: opts(L.GOALS, L.GOAL_IDS), value: s.goal, onChange: (v) => change('goal', v) });
  const dur = choiceGroup({ id: api.id('duration'), label: L.LABELS.duration, options: opts(L.DURATIONS, L.DURATION_IDS), value: s.duration, onChange: (v) => change('duration', v) });
  const toggles = L.TOGGLES.map(([k, label]) => h('button', {
    type: 'button', role: 'switch', class: 'dm-mp-tog', 'data-k': k, onclick: () => change(k, !s[k]),
  }, label));
  const accessId = api.id('access');

  const count = h('p', { class: 'dm-mp-count', tabindex: '-1' });
  const empty = h('div', { class: 'dm-mp-slot' });
  // One row per treatment, kept for the whole session so a change of state can be seen.
  const rows = L.MENU.map(() => h('li', { class: 'dm-mp-item' }));

  replace(api.stage,
    menuNote,
    h('div', { class: 'dm-cols' },
      h('div', { class: 'dm-mp-col' },
        h('h3', null, 'Try your own choices'),
        h('p', { class: 'dm-mp-lede' }, 'Change any answer and the seven example treatments are checked again.'),
        goal.el,
        dur.el,
        h('div', { class: 'dm-field' },
          h('p', { id: accessId, class: 'dm-label' }, 'Access needs (tick any)'),
          h('div', { class: 'dm-mp-togs', role: 'group', 'aria-labelledby': accessId }, toggles)),
        health),
      h('div', { class: 'dm-mp-col' },
        h('div', { class: 'dm-mp-result' }, h('p', { class: 'dm-label' }, 'Result'), count, key),
        empty,
        h('ol', { class: 'dm-mp-list' }, rows))));
  update(true);

  function gates(g) {
    return h('span', { class: 'dm-mp-gates' }, g.map((x, i) => h('span', { class: 'dm-mp-g dm-mp-g-' + x }, String(i + 1),
      h('span', { class: 'dm-sr' }, ' ' + L.FILTER_NAMES[L.ORDER[i]] + ': ' + SR[x] + '.'))));
  }

  function row(x, li) {
    li.className = 'dm-mp-item ' + (x.stays ? 'dm-mp-stay' : 'dm-mp-out');
    const head = h('div', { class: 'dm-mp-head' },
      h('h4', { class: 'dm-mp-name' }, x.name),
      h('p', { class: 'dm-mp-mark' }, h('span', { class: 'dm-pill ' + (x.stays ? 'dm-pill-ok' : 'dm-pill-fail') }, x.stays ? 'Stays' : 'Removed'), gates(x.gates)));
    if (!x.stays) return replace(li, head, h('p', { class: 'dm-mp-reason' }, x.reason));
    const isBooked = booked === x.id;
    return replace(li, head,
      h('p', { class: 'dm-mp-sum' }, x.summary),
      h('p', { class: 'dm-mp-len' }, x.lengthsLine),
      h('ul', { class: 'dm-mp-why' }, x.reasons.map((t) => h('li', null, t))),
      isBooked
        ? h('div', { class: 'dm-mp-hand', tabindex: '-1' }, h('p', { class: 'dm-label' }, 'Book this pressed'), h('p', null, x.handoff))
        : h('button', { type: 'button', class: 'dm-btn dm-btn-ghost', 'aria-label': 'Book this: ' + x.name, onclick: () => book(x) }, 'Book this'));
  }

  function book(x) {
    booked = x.id;
    update(true);
    const hand = root.querySelector('.dm-mp-hand');
    if (hand) hand.focus();
    api.announce(x.handoff);
  }

  function loosen(k) {
    const off = k === 'goal' || k === 'duration' ? 'any' : false;
    if (k === 'goal') goal.set(off);
    if (k === 'duration') dur.set(off);
    change(k, off);
    count.focus();
  }

  function update(quiet) {
    for (const t of toggles) t.setAttribute('aria-checked', String(s[t.getAttribute('data-k')]));
    const r = L.match(s);
    count.textContent = r.summary;
    r.rows.forEach((x, i) => row(x, rows[i]));
    replace(empty, r.n ? null : h('div', { class: 'dm-mp-empty' },
      h('p', null, r.message),
      r.suggestions.length ? h('div', { class: 'dm-mp-loosen' }, r.suggestions.map((x) => button(x.text, () => loosen(x.key), 'ghost'))) : null));
    if (!quiet) api.announce(r.summary + (r.n ? '' : ' ' + r.message));
  }
});
