// Canberra worked example: DOM wiring. The stop rules are in canberra.logic.js; the stop text is
// the static example's own markup, moved into the panel, so it can never drift from it.
import { button, h, mount, replace } from './kit.js';
import * as L from './canberra.logic.js';

mount('canberra', (root, api) => {
  let stop = L.FIRST;
  // The six static stops, in order. Each is moved whole into the panel when selected.
  const items = [...api.stage.querySelectorAll('.dm-cb-stop')];
  // Each quote's live strings, kept apart (a table quote gives one line per row), so the peek
  // never joins two strings of the page with words or punctuation of its own.
  const strings = (els) => els.map((x) => x.textContent.trim());
  const quotes = items.map((li) => [...li.querySelectorAll('.dm-cb-q')].flatMap((q) => {
    const rows = [...q.querySelectorAll('tbody tr')];
    return rows.length ? rows.map((r) => strings([...r.cells])) : [strings([...q.querySelectorAll('p')])];
  }));

  const lineId = api.id('line');
  const line = h('p', { id: lineId, class: 'dm-cb-now' });
  const prevBtn = button('Previous stop', () => go(L.prev(stop)), 'ghost');
  const nextBtn = button('Next stop', () => go(L.next(stop)));
  const panel = h('ol', { class: 'dm-cb-stops dm-cb-one', 'aria-labelledby': lineId });

  const regions = L.view(L.FIRST).markers.map((x, i) => {
    const peek = h('div', { class: 'dm-cb-peek', 'aria-hidden': 'true' });
    const mark = h('button', { type: 'button', class: 'dm-cb-mark', 'aria-label': x.label, onclick: () => go(x.n) },
      h('span', { class: 'dm-cb-num' }, String(x.n)),
      h('span', { class: 'dm-cb-rname' }, x.short));
    return { li: h('li', { class: 'dm-cb-region dm-cb-r-' + L.STOPS[i].region }, mark, peek), mark, peek };
  });

  replace(api.stage,
    h('div', { class: 'dm-cb-top' }, line, h('div', { class: 'dm-cb-nav' }, prevBtn, nextBtn)),
    h('div', { class: 'dm-cols' },
      h('div', { class: 'dm-cb-phone', role: 'group', 'aria-label': 'Outline of the page on a phone, top to bottom. Each marker opens its stop.' },
        h('span', { class: 'dm-cb-speaker', 'aria-hidden': 'true' }),
        h('ol', { class: 'dm-cb-map' }, regions.map((r) => r.li))),
      panel));

  // L5: keys anywhere inside the demo. Unused keys fall through untouched.
  api.on(root, 'keydown', (e) => {
    const t = L.stopForKey(stop, e.key, e);
    if (t === null) return;
    e.preventDefault();
    go(t);
  });

  render();
  nextBtn.focus();

  function go(n) {
    if (n === stop) return;
    const a = document.activeElement;
    const onMark = regions.findIndex((r) => r.mark === a) >= 0;
    stop = n;
    render();
    if (onMark) regions[stop - 1].mark.focus();
    else if (a && a.disabled) (a === nextBtn ? prevBtn : nextBtn).focus();
    api.announce(L.view(stop).announce);
  }

  function render() {
    const v = L.view(stop);
    line.textContent = v.line;
    prevBtn.disabled = v.previousDisabled;
    nextBtn.disabled = v.nextDisabled;
    v.markers.forEach((m, i) => {
      const r = regions[i];
      r.li.classList.toggle('dm-cb-sel', m.current);
      if (m.current) r.mark.setAttribute('aria-current', 'step');
      else r.mark.removeAttribute('aria-current');
      replace(r.peek, m.current ? quotes[i].map((q) => h('p', null, q.map((t) => h('span', null, t)))) : null);
    });
    replace(panel, items[stop - 1]);
  }
});
