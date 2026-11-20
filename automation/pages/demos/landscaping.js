// Landscaping worked example: DOM wiring for the project-fit worksheet. All the scoring is in landscaping.logic.js.
import { button, choiceGroup, h, message, mount, pill, replace } from './kit.js';
import * as L from './landscaping.logic.js';

const LABELS = {
  budget: 'Budget band (example bands, the business sets its own)',
  timing: 'When do they want it done',
  type: 'Project type',
  access: 'Site access',
  slope: 'Slope',
};
const OPTIONS = { budget: L.BUDGETS, timing: L.TIMINGS, type: L.TYPES, access: L.ACCESS, slope: L.SLOPES };
const TONE = { visit_offered: 'ok', photo_asked: 'wait', parked: 'fail' };

mount('landscaping', (root, api) => {
  const s = { ...L.DEFAULTS };
  const st = api.stage;
  // Reuse the static drawings: building SVG in script would need the namespace URL.
  const barTpl = st.querySelector('.dm-ls-bar');
  const scaleTpl = st.querySelector('.dm-ls-scale');
  const legendTpl = st.querySelector('.dm-ls-legend');
  const note = st.querySelector(':scope > .dm-note');
  let prev = null;
  let last = null;
  let flow = 'ready';

  const lines = L.FACTORS.map((f) => {
    const bar = barTpl.cloneNode(true);
    const pts = h('span', { class: 'dm-ls-pts' });
    const delta = h('span', { class: 'dm-ls-delta' });
    const unk = h('span', { class: 'dm-ls-unk' });
    const why = h('p', { class: 'dm-ls-why' });
    const group = choiceGroup({
      id: api.id(f.key),
      label: LABELS[f.key],
      options: OPTIONS[f.key],
      value: s[f.input],
      onChange: (v) => { s[f.input] = v; flow = 'ready'; update(); },
    });
    const li = h('li', { class: 'dm-ls-line' }, group.el, h('p', { class: 'dm-ls-meter' }, bar, pts, delta, unk), why);
    return { f, li, bar, pts, delta, unk, why };
  });
  const runLine = h('p', { class: 'dm-ls-run' });
  const out = h('div', { class: 'dm-ls-col' });

  replace(st,
    h('div', { class: 'dm-cols' },
      h('div', { class: 'dm-ls-col' },
        h('h3', null, 'Score an enquiry of your own'),
        runLine,
        h('ol', { class: 'dm-ls-sheet', 'aria-label': 'Worksheet' }, lines.map((l) => l.li))),
      out),
    note);
  update(true);

  function update(quiet, focusSel) {
    const r = L.run(s);
    // Only a changed answer moves points; the reply buttons keep the last change shown.
    if (!focusSel) {
      const mv = L.moves(prev, r.points);
      if (prev) last = { mv, from: L.total(prev), to: r.score };
      prev = r.points;
    }
    const mv = last ? last.mv : [];
    for (const l of lines) {
      const k = l.f.key;
      const m = mv.find((x) => x.key === k);
      l.bar.lastElementChild.setAttribute('width', String((r.points[k] / l.f.max) * 100));
      l.pts.textContent = r.points[k] + ' of ' + l.f.max;
      l.delta.textContent = m ? l.f.label + ' ' + L.signed(m.delta) : '';
      l.unk.textContent = s[l.f.input] === 'Not sure' ? 'not known yet, ask' : '';
      l.why.textContent = r.reasonLines[L.FACTORS.indexOf(l.f)];
      l.li.classList.toggle('dm-ls-moved', !!m);
    }
    runLine.textContent = 'Running score: ' + r.score + ' of 100, ' + r.outcomeName + '.';
    render(r);
    if (focusSel) out.querySelector(focusSel).focus();
    if (focusSel) api.announce(out.querySelector('.dm-thread').lastElementChild.textContent);
    else if (!quiet) {
      api.announce('Score ' + r.score + ' of 100: ' + r.outcomeName + '.'
        + (mv.length ? ' ' + mv.map((x) => x.label + ' ' + L.signed(x.delta)).join(', ') + '.' : ''));
    }
  }

  function render(r) {
    const scale = scaleTpl.cloneNode(true);
    scale.lastElementChild.setAttribute('x', String(Math.min(r.score, 98)));
    const state = flow === 'parked' ? 'parked' : r.state;
    const moved = last && (last.mv.length
      ? 'Last change: ' + last.mv.map((x) => x.label + ' ' + L.signed(x.delta)).join(', ') + '. Score ' + last.from + ' to ' + last.to + '.'
      : 'Last change: no points moved. Score stays ' + last.to + '.');

    const thread = h('div', { class: 'dm-thread', tabindex: '-1' },
      message({ side: 'system', text: 'Reply to ' + L.FIRST_NAME + ', shown here only: it would be sent' }),
      message({ side: 'out', meta: 'Email or SMS from ' + L.BUSINESS, text: r.message }));
    let next;
    if (flow === 'ready') {
      next = button('Send the reply (on screen only)', () => { flow = 'sent'; update(false, '.dm-ls-next .dm-btn'); });
    } else if (flow === 'sent') {
      thread.append(message({ side: 'system', text: 'Would be sent now. Card: ' + L.STATE_LABEL[r.state] + '.' }));
      next = button('No reply after 5 days (example)', () => { flow = 'parked'; update(false, '.dm-thread'); }, 'ghost');
    } else {
      thread.append(message({ side: 'system', text: 'Would be sent now. Card: ' + L.STATE_LABEL[r.state] + '.' }),
        message({ side: 'system', text: 'No reply in ' + L.PARK_DAYS + ' days. Card parked: no more automatic messages, and it stays on the list the owner reviews.' }));
    }

    replace(out,
      h('div', { class: 'dm-card dm-ls-verdict' },
        h('p', { class: 'dm-label' }, 'Score, example weights'),
        h('p', { class: 'dm-ls-score' }, r.reasonLines[5]),
        scale,
        legendTpl.cloneNode(true),
        h('p', { class: 'dm-ls-outcome' }, r.outcomeName, ' ', pill(L.STATE_LABEL[state], TONE[state])),
        r.askFirst && h('p', { class: 'dm-ls-flag' }, 'Ask before anything else: ' + r.unknowns.join(', ') + ' not known yet.'),
        h('p', { class: 'dm-label' }, 'Needs eyes on site'),
        r.visitReasons.length
          ? h('ul', { class: 'dm-ls-reasons' }, r.visitReasons.map((x) => h('li', null, x)))
          : h('p', { class: 'dm-ls-why' }, 'Nothing on this enquiry.'),
        h('p', { class: 'dm-ls-line-out' }, r.outcomeLine),
        moved && h('p', { class: 'dm-ls-why' }, moved)),
      thread,
      next && h('div', { class: 'dm-ls-next' }, next));
  }
});
