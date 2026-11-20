// Trades hub worked example: the lead-leak audit. All the working out is in trades.logic.js.
import { button, choiceGroup, h, mount, pill, replace } from './kit.js';
import * as L from './trades.logic.js';

const TONE = ['fail', 'wait', 'ok'];

mount('trades', (root, api) => {
  const s = { ...L.DEFAULTS };
  const groups = {};
  const stageEls = {};
  const checkEls = {};
  const out = h('div', { class: 'dm-tr-col' });
  const sum = h('p', { class: 'dm-tr-sum' });
  const note = api.stage.querySelector(':scope > .dm-note');

  const pipe = h('div', { class: 'dm-tr-pipe', role: 'group', 'aria-label': 'The four stages and eight checks' },
    h('p', { class: 'dm-tr-end' }, 'First search'),
    L.STAGES.map((st) => {
      const score = h('span', { class: 'dm-pill' });
      const weak = h('span');
      stageEls[st.id] = { box: null, score, weak };
      return (stageEls[st.id].box = h('div', { class: 'dm-tr-stage' },
        h('div', { class: 'dm-tr-head' }, h('h4', null, st.label), ' ', score, ' ', weak),
        h('ul', { class: 'dm-tr-checks' }, st.checks.map((id) => {
          const c = L.CHECKS.find((x) => x.id === id);
          groups[id] = choiceGroup({
            id: api.id(id.toLowerCase()),
            label: c.q,
            options: [L.YES, L.NO],
            value: s[id],
            onChange: (v) => { s[id] = v; update(); },
          });
          return (checkEls[id] = h('li', { class: 'dm-tr-check' }, groups[id].el));
        }))));
    }),
    h('p', { class: 'dm-tr-end' }, 'Invoice'));

  const fill = (v) => () => {
    for (const c of L.CHECKS) { s[c.id] = v ? v[c.id] : null; groups[c.id].set(s[c.id]); }
    update();
  };

  replace(api.stage,
    h('div', { class: 'dm-cols' },
      h('div', { class: 'dm-tr-col' },
        h('h3', null, 'Answer for your own business'),
        h('p', { class: 'dm-tr-lede' }, 'Think of one enquiry that did not become a job. Yes: you already do it. No: you do not, or only when someone remembers. Each No shows as a leak.'),
        h('div', { class: 'dm-tr-tools' },
          button('Clear answers', fill(null), 'ghost'),
          button('Example answers', fill(L.DEFAULTS), 'ghost')),
        sum,
        pipe),
      out),
    note);
  update(true);

  function update(quiet) {
    const r = L.audit(s);
    for (const st of L.STAGES) {
      const e = stageEls[st.id];
      const n = r.scores[st.id];
      const isWeak = r.weakest === st.id;
      e.box.className = 'dm-tr-stage' + (isWeak ? ' dm-tr-weak' : '');
      e.score.className = 'dm-pill dm-pill-' + TONE[n];
      e.score.textContent = n + ' of 2';
      e.weak.className = isWeak ? 'dm-pill dm-pill-fail' : '';
      e.weak.textContent = isWeak ? 'Weakest stage' : '';
    }
    for (const c of L.CHECKS) {
      checkEls[c.id].className = 'dm-tr-check' + (s[c.id] === L.YES ? ' dm-tr-yes' : s[c.id] === L.NO ? ' dm-tr-no' : '');
    }
    replace(sum, h('span', { class: 'dm-label' }, 'Running total'), ' ' + L.summary(r));
    render(r);
    if (!quiet) api.announce(r.complete ? L.summary(r) : r.prompt);
  }

  function render(r) {
    if (!r.complete) {
      replace(out, h('div', { class: 'dm-card dm-tr-result' },
        h('p', { class: 'dm-label' }, 'Result'),
        h('p', { class: 'dm-tr-big' }, r.answered + ' of 8 answered'),
        h('p', null, pill(L.STATE_LABEL.incomplete, 'wait')),
        h('p', { class: 'dm-tr-msg' }, r.prompt)));
      return;
    }
    const gap = r.state === 'gap_found';
    replace(out,
      h('div', { class: 'dm-card dm-tr-result' },
        h('p', { class: 'dm-label' }, 'Result'),
        h('p', { class: 'dm-tr-big' }, r.totalText),
        h('dl', { class: 'dm-dl' },
          row('Answered', '8 of 8'),
          row('Weakest stage', gap ? L.stageLabel(r.weakest) + ', ' + r.scores[r.weakest] + ' of 2' : 'None'),
          row('Status', pill(L.STATE_LABEL[r.state], gap ? 'fail' : 'ok'))),
        h('p', { class: 'dm-tr-msg' }, r.message),
        h(gap ? 'ol' : 'ul', { class: gap ? 'dm-tr-go' : 'dm-tr-all' }, r.links.map((p, i) => h('li', null, gap
          ? h('a', { class: 'dm-tr-link', href: p.path }, h('span', { class: 'dm-tr-trade' }, (r.also ? (i ? 'Then: ' : 'Read first: ') : 'Read next: ') + p.trade), ' ' + p.label)
          : h('a', { href: p.path }, p.trade + ': ' + p.label))))),
      r.todo.length > 0 && h('div', { class: 'dm-card' },
        h('h4', { class: 'dm-card-title' }, 'To-do list: every check answered No'),
        h('ul', { class: 'dm-tr-todo' }, r.todo.map((t) => h('li', null, h('span', { class: 'dm-tr-st' }, t.stage + ':'), ' ' + t.text)))),
      h('p', { class: 'dm-note' }, L.UNDER));
  }

  function row(k, v) {
    return h('div', { class: 'dm-row' }, h('dt', null, k), h('dd', null, v));
  }
});
