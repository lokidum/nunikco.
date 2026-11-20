// Industries router worked example: DOM wiring. Every route and reason lives in industries.logic.js.
import { button, choiceGroup, h, mount, replace } from './kit.js';
import * as L from './industries.logic.js';

const GROUPS = [['urgent', 'Urgent call'], ['reservation', 'Reservation'], ['quote', 'Quote request'], ['hub', 'Something else: a hub']];

mount('industries', (root, api) => {
  let s = { q1: null, q2: null, q3: null };
  // One question node per question; a node is rebuilt only when its options change.
  const nodes = {};
  const tree = h('ol', { class: 'dm-in-tree', 'aria-label': 'Your answers so far' });
  const count = h('span', { class: 'dm-in-count' });
  const tiles = {};
  const board = h('div', { class: 'dm-card dm-in-board' },
    h('h4', { class: 'dm-card-title' }, 'Pages still possible: ', count),
    h('p', { class: 'dm-note' }, 'Every answer rules pages out. Struck through: ruled out. Filled: the page to read first.'),
    GROUPS.map(([g, name]) => h('div', { class: 'dm-in-group' },
      h('p', { class: 'dm-label' }, name),
      h('ul', { class: 'dm-in-tiles' }, L.allPages().filter((p) => p.group === g).map((p) => {
        tiles[p.path] = { li: h('li', { class: 'dm-in-tile' }, p.label, h('span', { class: 'dm-sr' })) };
        return tiles[p.path].li;
      })))));
  const note = api.stage.querySelector(':scope > .dm-note');

  replace(api.stage,
    h('div', { class: 'dm-cols' },
      h('div', { class: 'dm-in-col' },
        h('h3', null, 'Answer about your own business'),
        h('p', { class: 'dm-in-lede' }, 'Pick the answer that fits most new customers. Change any answer and the later ones clear.'),
        tree),
      h('div', { class: 'dm-in-col' }, board)),
    note);
  update(true);

  function ask(key, n, label, options) {
    const g = choiceGroup({ id: api.id(key), label, options, value: s[key], onChange: (v) => { s = L.choose(s, key, v); update(); } });
    return h('li', { class: 'dm-in-node' }, h('p', { class: 'dm-label' }, 'Question ' + n + ' of up to 3'), g.el);
  }

  function update(quiet, focus) {
    const r = L.run(s);
    s = r.answers;
    // Question 1 is always asked; 2 once 1 is answered; 3 only after "Something else".
    nodes.q1 = nodes.q1 || ask('q1', 1, L.Q1_LABEL, L.Q1);
    if (nodes.k2 !== s.q1) nodes.q2 = s.q1 && ask('q2', 2, L.Q2_LABEL[s.q1], L.Q2[s.q1]);
    nodes.k2 = s.q1;
    if (s.q2 !== 'other') nodes.q3 = null;
    else nodes.q3 = nodes.q3 || ask('q3', 3, L.Q3_LABEL, L.Q3);
    const end = r.result
      ? h('li', { class: 'dm-in-node dm-in-end' },
        h('div', { class: 'dm-card dm-in-result', tabindex: '-1' },
          h('p', { class: 'dm-label' }, 'Read this page first, after ' + r.questions_asked + ' questions'),
          h('p', { class: 'dm-in-big' }, h('a', { class: 'dm-in-link', href: r.result.page }, r.result.label)),
          h('p', null, r.result.reason),
          h('p', { class: 'dm-note' }, r.note),
          button('Start again', restart, 'ghost')))
      : h('li', { class: 'dm-in-node dm-in-wait' },
        h('p', { class: 'dm-in-prompt' }, r.prompt),
        s.q1 && button('Start again', restart, 'ghost'));
    // Nodes that already exist stay in place, not rebuilt, so focus stays on the answer just chosen.
    const want = [nodes.q1, nodes.q2, nodes.q3, end].filter(Boolean);
    [...tree.children].forEach((li) => want.includes(li) || li.remove());
    want.forEach((li, i) => tree.children[i] === li || tree.insertBefore(li, tree.children[i] || null));
    tree.querySelectorAll('.dm-in-node').forEach((li) => {
      const done = !!li.querySelector('[aria-checked="true"]');
      li.classList.toggle('dm-in-done', done);
    });

    const left = r.reachable;
    count.textContent = left.length + ' of 18';
    for (const [path, t] of Object.entries(tiles)) {
      const hit = !!r.result && r.result.page === path;
      const gone = !left.includes(path);
      t.li.className = 'dm-in-tile' + (hit ? ' dm-in-hit' : gone ? ' dm-in-gone' : '');
      t.li.lastChild.textContent = hit ? ' (the page to read first)' : gone ? ' (ruled out)' : '';
    }
    if (focus) (tree.querySelector('[role=radio]') || tree).focus();
    if (quiet) return;
    api.announce(r.result
      ? 'Read ' + r.result.label + ' first, after ' + r.questions_asked + ' questions.'
      : (r.asking === 'q1' ? '' : 'Question ' + (r.asking === 'q2' ? 2 : 3) + ' is open. ') + left.length + ' pages still possible. ' + r.prompt + '.');
  }

  function restart() {
    s = { q1: null, q2: null, q3: null };
    nodes.q1 = nodes.q2 = nodes.q3 = null;
    nodes.k2 = undefined;
    update(false, true);
  }
});
