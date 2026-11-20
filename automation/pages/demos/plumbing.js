// Plumbing worked example: DOM wiring. The phone page reorders its blocks; all rules are in plumbing.logic.js.
import { choiceGroup, h, message, mount, replace } from './kit.js';
import * as L from './plumbing.logic.js';

mount('plumbing', (root, api) => {
  const s = { ...L.DEFAULTS };
  let prev = null;
  let slotBtns = [];
  const note = api.stage.querySelector(':scope > .dm-note');
  const page = h('ol', { class: 'dm-pl-page' });
  const gone = h('p', { class: 'dm-note' });
  const out = h('div', { class: 'dm-card dm-pl-res', tabindex: '-1' });
  const pick = (key, label, options) => choiceGroup({
    id: api.id(key), label, options, value: s[key],
    onChange: (v) => { s[key] = v; update(); },
  });

  replace(api.stage,
    h('div', { class: 'dm-cols' },
      h('div', { class: 'dm-pl-col' },
        h('h3', null, 'Set the visitor and the office'),
        h('p', { class: 'dm-pl-lede' }, 'Pick a suburb, a time and a crew status, then a job. The phone page reorders itself.'),
        pick('suburb', 'Suburb (made-up)', L.SUBURBS).el,
        pick('time', 'When the visitor arrives (example clock)', L.TIMES).el,
        pick('crew', 'Crew status the business has set', L.CREWS).el),
      h('div', { class: 'dm-pl-col' },
        pick('job', 'What is the job', L.JOBS).el,
        h('div', { class: 'dm-phone', role: 'group', 'aria-label': 'Example Plumbing Co mobile page' },
          h('p', { class: 'dm-phone-bar' }, 'Example Plumbing Co'), page),
        gone,
        out)),
    note);
  update(true);

  function update(quiet) {
    const r = L.layout(s);
    const before = {};
    for (const el of page.children) before[el.dataset.b] = el.getBoundingClientRect().top;
    const mv = L.moves(prev, r.order);
    slotBtns = [];
    replace(page, r.order.map((b, i) => block(b, r, i + 1, prev ? mv[b] : 0)));
    if (!api.reducedMotion && prev) slide(before);
    prev = r.order;
    const miss = L.missing(r.order).map((b) => L.NAMES[b]);
    gone.textContent = miss.length ? 'Left off this page: ' + miss.join(', ') + '.' : 'Every block is on the page; only the order changes.';
    result(null);
    if (!quiet) api.announce('Top to bottom: ' + r.order.map((b) => L.NAMES[b]).join(', ') + '.');
  }

  // Slide each block from where it was to where it is now.
  function slide(before) {
    const moved = [];
    for (const el of page.children) {
      const was = before[el.dataset.b];
      if (was === undefined) { el.classList.add('dm-pl-in'); continue; }
      const dy = was - el.getBoundingClientRect().top;
      if (Math.abs(dy) > 1) { el.style.transform = 'translateY(' + dy + 'px)'; moved.push(el); }
    }
    if (!moved.length) return;
    void page.offsetHeight;
    for (const el of moved) { el.classList.add('dm-pl-slide'); el.style.transform = ''; }
  }

  // A tap button; its handler gets the button, so the result can sit right under it.
  function tap(label, a, cls) {
    const btn = h('button', { type: 'button', class: 'dm-pl-tap ' + cls, onclick: () => act(a, btn) }, label);
    return btn;
  }

  function block(b, r, n, move) {
    const tag = move === null ? 'New here' : move > 0 ? 'Up ' + move : move < 0 ? 'Down ' + -move : '';
    const kids = [h('p', { class: 'dm-pl-name' }, n + ' ' + L.NAMES[b], tag && h('span', { class: 'dm-pl-move' }, tag))];
    if (b === 'banner') kids.push(h('p', { class: 'dm-pl-strong' }, r.banner));
    if (b === 'call') kids.push(tap(r.call_label, { type: 'call' }, 'dm-pl-call'), h('p', { class: 'dm-pl-small' }, L.NUMBER));
    if (b === 'area') kids.push(h('p', null, r.area));
    if (b === 'slots') {
      kids.push(h('h4', { class: 'dm-pl-h' }, r.slots_heading));
      if (r.slots.length) {
        kids.push(h('ul', { class: 'dm-pl-slots' }, r.slots.map((t) => {
          const btn = tap(t, { type: 'slot', slot: t }, 'dm-pl-slot');
          btn.setAttribute('aria-pressed', 'false');
          slotBtns.push(btn);
          return h('li', null, btn);
        })));
      }
      if (r.slot_note) kids.push(h('p', { class: 'dm-pl-small' }, r.slot_note));
    }
    if (b === 'form') {
      kids.push(h('ul', { class: 'dm-pl-fields' }, r.form.fields.map((f) => h('li', null, f))),
        tap(r.form.button, { type: 'form' }, 'dm-pl-send'));
    }
    if (b === 'licence') kids.push(h('p', { class: 'dm-pl-small' }, L.LICENCE));
    return h('li', { class: 'dm-pl-block' + (b === 'banner' ? ' dm-pl-banner' : ''), 'data-b': b }, kids);
  }

  function act(a, btn) {
    const r = L.act(s, a);
    for (const x of slotBtns) {
      const on = x === btn;
      x.setAttribute('aria-pressed', String(on));
      const sel = x.querySelector('.dm-pl-sel');
      if (on && !sel) x.append(h('span', { class: 'dm-pl-sel' }, L.SIM.slot));
      if (!on && sel) sel.remove();
    }
    result(r, btn.closest('.dm-pl-block'));
    if (r) api.announce(r.line + (r.sms ? ' A text goes to the visitor.' : ''));
  }

  // With a result, the card moves to the end of the tapped block, so on a phone the line and the
  // text appear where the visitor tapped; without one it goes back under the phone.
  function result(r, at) {
    if (!r || !at) {
      gone.after(out);
      replace(out, h('p', { class: 'dm-label' }, 'What happens next'),
        h('p', { class: 'dm-note' }, prev && prev[0] === 'area' ? 'Nothing to tap: the page sends this visitor elsewhere.' : 'Tap a time, the call button or the form button inside the phone.'));
      return;
    }
    replace(out, h('p', { class: 'dm-label' }, 'What happens next'),
      h('p', { class: 'dm-pl-strong' }, r.line),
      r.sms && h('div', { class: 'dm-thread' }, message({ meta: 'SMS to the visitor (example)', text: r.sms })));
    at.append(out);
    out.scrollIntoView({ block: 'nearest', behavior: api.reducedMotion ? 'auto' : 'smooth' });
  }
});
