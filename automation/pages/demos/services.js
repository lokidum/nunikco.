// Services bottleneck picker: DOM wiring. The scoring is in services.logic.js.
// The checklist is built once; the ranked list keeps one row per service and
// moves the rows into the new order, sliding them unless motion is reduced.
import { button, h, mount, replace } from './kit.js';
import * as L from './services.logic.js';

mount('services', (root, api) => {
  const on = new Set(L.DEFAULT_TICKED);
  const note = api.stage.querySelector(':scope > .dm-note');
  const labelId = api.id('label');
  const boxes = [];

  const items = L.STATEMENTS.map((s) => {
    const box = h('input', { type: 'checkbox', class: 'dm-sv-check', id: api.id(s.id), onchange: () => toggle(s.id, box.checked) });
    box.checked = on.has(s.id);
    boxes.push(box);
    return h('li', { class: 'dm-sv-li' },
      h('label', { class: 'dm-sv-item', for: box.id },
        box,
        h('span', { class: 'dm-sv-body' },
          h('span', { class: 'dm-sv-text' }, s.text),
          h('span', { class: 'dm-sv-w' }, L.weightText(s)))));
  });

  const out = h('div', { class: 'dm-sv-col' });
  const rows = {};
  let list = null;

  replace(api.stage,
    h('div', { class: 'dm-sv-head' },
      h('h3', null, 'Tick what sounds like your business'),
      h('p', { class: 'dm-sv-lede' }, 'The order updates as you tick. Two statements start ticked; untick them to start clean.')),
    h('div', { class: 'dm-cols' },
      h('div', { class: 'dm-sv-col' },
        h('p', { class: 'dm-label', id: labelId }, L.LABEL),
        h('ul', { class: 'dm-sv-list', role: 'group', 'aria-labelledby': labelId }, items),
        button('Untick all', () => {
          on.clear();
          boxes.forEach((b) => { b.checked = false; });
          update();
          boxes[0].focus();
        }, 'ghost')),
      out),
    note);
  update(true);

  function toggle(id, checked) {
    if (checked) on.add(id); else on.delete(id);
    update();
  }

  function row(key) {
    const name = L.SERVICES[key].name;
    const el = h('li', { class: 'dm-sv-svc' });
    el.dm = {
      total: h('span', { class: 'dm-sv-total' }),
      pips: h('p', { class: 'dm-sv-pips' }),
      why: h('p', { class: 'dm-sv-why' }),
    };
    replace(el,
      h('p', { class: 'dm-sv-top' }, h('span', { class: 'dm-sv-name' }, name), el.dm.total),
      el.dm.pips, el.dm.why,
      h('p', null, h('a', { class: 'dm-sv-link', href: L.SERVICES[key].link }, 'Read the ' + name + ' page')));
    return el;
  }

  function update(quiet) {
    const r = L.run([...on]);
    items.forEach((li, i) => li.firstChild.classList.toggle('dm-sv-on', boxes[i].checked));
    if (r.result === 'empty') {
      list = null;
      replace(out, h('p', { class: 'dm-label' }, 'The order to tackle them'),
        h('div', { class: 'dm-card dm-sv-empty' }, h('p', null, r.prompt)));
    } else {
      if (!list) {
        list = h('ol', { class: 'dm-sv-rank' });
        L.ORDER.forEach((k) => { rows[k] = row(k); });
        replace(out, h('p', { class: 'dm-label' }, 'The order to tackle them'), list);
      }
      const before = {};
      for (const k of L.ORDER) before[k] = rows[k].getBoundingClientRect().top;
      for (const it of r.items) {
        const d = rows[it.key].dm;
        d.total.textContent = L.points(it.score);
        replace(d.pips, Array.from({ length: it.score }, () => h('span', { class: 'dm-sv-pip' })));
        d.why.textContent = it.reason;
        list.append(rows[it.key]);
      }
      if (!api.reducedMotion) {
        for (const k of L.ORDER) {
          const el = rows[k];
          const dy = before[k] - el.getBoundingClientRect().top;
          if (!before[k] || Math.abs(dy) < 2) continue;
          el.style.transition = 'none';
          el.style.transform = 'translateY(' + dy + 'px)';
          el.getBoundingClientRect();
          el.style.transition = 'transform .35s ease';
          el.style.transform = '';
        }
      }
    }
    if (!quiet) api.announce(L.announceText(r));
  }
});
