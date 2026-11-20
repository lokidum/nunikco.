// Website scope and first-year cost: DOM wiring. All the working out is in web.logic.js.
// The live view is a price sheet: once-off choices, then the monthly items plotted on a
// twelve-month year you can click or arrow through, beside a ledger that re-totals.
import { button, choiceGroup, field, h, message, mount, pill, replace } from './kit.js';
import * as L from './web.logic.js';

mount('web', (root, api) => {
  const s = { ...L.DEFAULTS };
  let shown = ['site', 'seo', 'hosting'];
  let showSummary = false;
  const nit = api.stage.querySelector('.dm-wb-nit');
  const note = api.stage.querySelector(':scope > .dm-note');
  const sheet = h('div', { class: 'dm-card dm-wb-sheet', tabindex: '-1' });
  const said = h('div', { class: 'dm-thread', tabindex: '-1' });
  // A one-line running total at the foot of each control card, so a change is visible next to
  // the control that made it (on a phone the ledger sits well below the controls).
  const runs = [0, 1].map(() => h('p', { class: 'dm-wb-run' }));

  const pick = (key, options) => choiceGroup({
    id: api.id(key), label: L.LABELS[key], options, value: s[key],
    onChange: (v) => { s[key] = v; update(); },
  });

  // One monthly item: a twelve-month bar that works as a slider, plus a typed box for the same number.
  function months(key, name, min, max, hint, cls) {
    let off = false;
    const set = (n) => { s[key] = f.value = Math.min(max, Math.max(min, n)); update(); };
    const now = () => L.wholeIn(s[key], min, max);
    const f = field({
      id: api.id(key), label: L.LABELS[key === 'hosting_months' ? 'hosting' : 'retainerMonths'], type: 'number', value: s[key], hint,
      attrs: { min, max, step: 1, inputmode: 'numeric' },
      onInput: (v) => { s[key] = v; update(); },
    });
    const nameId = api.id(key + '-name');
    const count = h('span', { class: 'dm-wb-ycount' });
    const cells = Array.from({ length: 12 }, (_, k) => h('span', { class: 'dm-wb-cell', 'data-m': k + 1 }, String(k + 1)));
    const bar = h('div', {
      class: 'dm-wb-ybar ' + cls, role: 'slider', tabindex: '0', 'aria-labelledby': nameId,
      'aria-valuemin': min, 'aria-valuemax': max,
      onclick: (e) => {
        const c = e.target.closest('[data-m]');
        if (off || !c) return;
        const m = +c.getAttribute('data-m');
        // Clicking the only lit month of hosting clears it back to none.
        set(m === now() && m === 1 && !min ? 0 : m);
      },
      onkeydown: (e) => {
        if (off) return;
        const n = now() ?? L.DEFAULTS[key];
        const to = { ArrowRight: n + 1, ArrowUp: n + 1, ArrowLeft: n - 1, ArrowDown: n - 1, PageUp: n + 3, PageDown: n - 3, Home: min, End: max }[e.key];
        if (to == null) return;
        e.preventDefault();
        set(to);
      },
    }, cells);
    const el = h('div', { class: 'dm-wb-plan' },
      h('p', { class: 'dm-wb-yname', id: nameId }, name, ' ', count),
      bar,
      h('p', { class: 'dm-wb-yscale' }, h('span', null, 'Month 1'), h('span', null, 'Month 12')),
      f.el);
    return {
      el,
      error: f.error,
      paint(n, rate) {
        const ok = n != null;
        cells.forEach((c, k) => c.classList.toggle('dm-wb-on', ok && !off && k < n));
        const txt = off ? 'Not used' : !ok ? 'Not a valid number' : n + ' of 12 months' + (rate ? ' x ' + L.money(rate) : '');
        count.textContent = txt;
        bar.setAttribute('aria-valuetext', txt);
        bar.setAttribute('aria-valuenow', ok ? n : min);
      },
      disable(flag) {
        off = flag;
        f.el.querySelector('input').disabled = flag;
        bar.tabIndex = flag ? -1 : 0;
        bar.setAttribute('aria-disabled', flag);
        bar.classList.toggle('dm-wb-off', flag);
      },
    };
  }

  const hosting = months('hosting_months', 'Hosting and support', 0, 12, 'Click a month or use the arrow keys on the bar, or type a number.', 'dm-wb-host');
  const rMonths = months('retainer_months', 'SEO retainer', 3, 12, '3 month minimum. Only used when a retainer is chosen.', 'dm-wb-ret');
  const copy = button('Copy the summary', () => {
    showSummary = true;
    renderSummary(L.run(s));
    said.focus();
    api.announce('Summary shown below. Nothing was copied or sent.');
  }, 'ghost');

  replace(api.stage,
    h('div', { class: 'dm-cols' },
      h('div', { class: 'dm-wb-col' },
        h('h3', null, 'Price your own scope'),
        h('p', { class: 'dm-wb-lede' }, 'Every change re-totals the ledger from published prices.'),
        h('div', { class: 'dm-card' },
          h('h4', { class: 'dm-card-title' }, 'Once-off'),
          pick('size', L.SIZES).el,
          pick('seo', L.ADD).el,
          pick('logo', L.ADD_LOGO).el,
          runs[0]),
        h('div', { class: 'dm-card' },
          h('h4', { class: 'dm-card-title' }, 'Monthly, across the first year'),
          hosting.el,
          pick('retainer', L.RETAINERS).el,
          rMonths.el,
          runs[1])),
      h('div', { class: 'dm-wb-col' }, sheet, nit, copy, said)),
    note);
  update(true);

  function update(quiet) {
    rMonths.disable(s.retainer === 'none');
    const r = L.run(s);
    hosting.error(r.errors.hosting);
    rMonths.error(r.errors.retainer);
    hosting.paint(r.error ? L.wholeIn(s.hosting_months, 0, 12) : r.hostingMonths);
    rMonths.paint(L.wholeIn(s.retainer_months, 3, 12), s.retainer === 'none' ? 0 : L.PRICE[s.retainer === '550' ? 'high' : 'low']);
    copy.disabled = !!r.error;
    runs.forEach((p) => replace(p, 'First-year total: ', h('strong', null, r.error ? 'no total, fix the months' : r.totalDisplay)));
    renderSheet(r);
    renderSummary(r);
    if (!quiet) api.announce(r.error || ('First-year total ' + r.totalDisplay + '.' + (r.noHosting ? ' ' + r.noHosting : '')));
  }

  function renderSheet(r) {
    const label = h('p', { class: 'dm-label' }, L.BUSINESS + ', first-year cost');
    if (r.error) {
      replace(sheet, label,
        h('p', { class: 'dm-wb-state' }, 'Status: ', pill('Error: no total', 'fail')),
        [r.errors.hosting, r.errors.retainer].filter(Boolean).map((e) => h('p', { class: 'dm-wb-err' }, e)));
      return;
    }
    const row = (x) => h('tr', { class: shown.includes(x.key) ? null : 'dm-wb-new' },
      h('th', { scope: 'row' }, x.label), h('td', null, x.display));
    const sub = (t, v) => h('tr', { class: 'dm-wb-sub' }, h('th', { scope: 'row' }, t), h('td', null, v));
    const sec = (t) => h('tr', { class: 'dm-wb-sec' }, h('th', { scope: 'rowgroup', colspan: '2' }, t));
    replace(sheet, label,
      h('table', { class: 'dm-wb-ledger' },
        h('caption', { class: 'dm-sr' }, L.BUSINESS + ', first-year cost'),
        h('tbody', null, sec('Once-off'), r.items.filter((x) => x.kind === 'once').map(row), sub('Once-off subtotal', r.onceDisplay)),
        h('tbody', null, sec('Monthly'), r.items.filter((x) => x.kind === 'month').map(row), sub('Monthly subtotal', r.monthlyDisplay)),
        h('tbody', null,
          h('tr', { class: 'dm-wb-gst' }, h('th', { scope: 'row' }, 'GST ', h('span', { class: 'dm-wb-why' }, L.GST_TEXT)), h('td', null, '$0')),
          h('tr', { class: 'dm-wb-total' }, h('th', { scope: 'row' }, 'First-year total'), h('td', null, r.totalDisplay)))),
      h('p', { class: 'dm-wb-state' }, 'Status: ', pill('Itemised', 'ok')),
      r.noHosting && h('p', { class: 'dm-wb-err' }, r.noHosting),
      r.smallNote && h('p', { class: 'dm-note' }, r.smallNote));
    shown = r.items.map((x) => x.key);
  }

  function renderSummary(r) {
    if (!showSummary) return replace(said);
    replace(said, r.error
      ? h('p', { class: 'dm-wb-err' }, 'Fix the months above to see the summary.')
      : message({ side: 'out', meta: 'Summary, on screen (nothing is sent)', text: r.summary }),
    h('p', { class: 'dm-note' }, 'Nothing was copied or sent. Select the text to copy it yourself.'));
  }
});
