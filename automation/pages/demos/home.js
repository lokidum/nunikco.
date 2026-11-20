// Start-here chooser: DOM wiring. The rules are in home.logic.js.
// Live mode reuses the static path articles as tab panels, so their text (and links) stay word for word.
import { h, mount } from './kit.js';
import * as L from './home.logic.js';

mount('home', (root, api) => {
  const stage = api.stage;
  const ticked = new Set();
  const tabs = {};
  const panels = {};
  const dots = {};
  let sel = L.DEFAULT_TAB;
  let said = L.NONE_SUMMARY;

  const sum = h('p', { class: 'dm-hm-sum', id: api.id('sum') }, said);
  const list = h('div', { class: 'dm-hm-tabs', role: 'tablist', 'aria-label': 'Path' });

  L.TABS.forEach((k, i) => {
    const panel = stage.querySelector('#dm-home-' + k);
    panels[k] = panel;
    dots[k] = [0, 1, 2].map(() => h('span', { class: 'dm-hm-dot' }));
    const tab = h('button', {
      type: 'button',
      role: 'tab',
      class: 'dm-hm-tab',
      id: api.id('tab-' + k),
      'aria-controls': panel.id,
      onclick: () => select(k),
      onkeydown: (e) => {
        const next = L.nextTab(sel, e.key);
        if (next === null) return;
        e.preventDefault();
        select(next);
        tabs[next].focus();
      },
    },
    h('span', { class: 'dm-hm-num', 'aria-hidden': 'true' }, '0' + (i + 1)),
    h('span', { class: 'dm-hm-name' }, L.LABELS[k]),
    h('span', { class: 'dm-hm-meter' },
      h('span', { class: 'dm-hm-dots', 'aria-hidden': 'true' }, dots[k]),
      h('span', { class: 'dm-hm-badge' }, 'Closest')));
    tabs[k] = tab;
    list.append(tab);

    panel.setAttribute('role', 'tabpanel');
    panel.setAttribute('aria-labelledby', tab.id);

    // Each sign becomes a labelled checkbox, same text.
    panel.querySelectorAll('.dm-hm-sign').forEach((li, j) => {
      const sign = L.SIGNS[k][j];
      const id = api.id('sign-' + sign);
      const box = h('input', {
        type: 'checkbox',
        class: 'dm-hm-box',
        id,
        onchange: (e) => {
          if (e.target.checked) ticked.add(sign);
          else ticked.delete(sign);
          update();
        },
      });
      li.replaceChildren(h('label', { class: 'dm-hm-check', for: id }, box, h('span', { class: 'dm-hm-signtext' }, li.textContent)));
    });
  });

  const paths = stage.querySelector('.dm-hm-paths');
  paths.before(sum, list);
  // The static note on how the line reads is replaced by the live line itself.
  const rule = stage.querySelector('.dm-hm-rule');
  if (rule) rule.remove();

  function select(k) {
    const changed = k !== sel;
    sel = k;
    for (const t of L.TABS) {
      const on = t === k;
      tabs[t].setAttribute('aria-selected', on ? 'true' : 'false');
      tabs[t].tabIndex = on ? 0 : -1;
      panels[t].hidden = !on;
    }
    if (changed) api.announce(L.showing(k));
  }

  function update() {
    const counts = L.countTicks(ticked);
    const r = L.closest(counts);
    for (const t of L.TABS) {
      dots[t].forEach((d, i) => d.classList.toggle('dm-hm-on', i < counts[t]));
      tabs[t].classList.toggle('dm-hm-best', r.closest === t);
    }
    if (r.summary !== said) {
      said = r.summary;
      sum.textContent = said;
      api.announce(said);
    }
  }

  select(sel);
  tabs[sel].focus();
});
