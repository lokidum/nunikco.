// Cleaning worked example: DOM wiring. All the working out is in cleaning.logic.js.
// The visitor works through the parts on a rail; every answer rewrites one brief, and the
// brief lines raised by the open part are marked, so each answer can be traced to its line.
import { button, choiceGroup, copyText, h, message, mount, replace } from './kit.js';
import * as L from './cleaning.logic.js';

mount('cleaning', (root, api) => {
  let s = { ...L.DEFAULTS, addons: L.DEFAULTS.addons.slice() };
  let part = 'job';
  let seen = null;
  let copied = null; // the exact brief text last copied, so the button never claims a stale copy
  const note = api.stage.querySelector(':scope > .dm-note');
  const headId = api.id('part');
  const rail = h('div', { class: 'dm-cl-rail', role: 'group', 'aria-label': 'Parts of the scope' });
  const panel = h('div', { class: 'dm-cl-panel', role: 'group', id: api.id('panel'), 'aria-labelledby': headId });
  const out = h('div', { class: 'dm-cl-col' });
  // Under 900 px the brief sits below the panel, so the panel carries a short status line and a way to it.
  const mini = h('div', { class: 'dm-cl-mini' });

  replace(api.stage,
    h('div', { class: 'dm-cl-head' },
      h('h3', null, 'Build your own scope'),
      h('p', { class: 'dm-cl-lede' }, 'Work through the parts in order. Every answer rewrites the brief, and the lines that come from the open part are marked.')),
    h('div', { class: 'dm-cols' }, h('div', { class: 'dm-cl-col' }, rail, panel), out),
    note);
  const svc = () => L.serviceIndex(s.service);
  drawPanel();
  update(true);

  function pick(key, label, options, hint) {
    const g = choiceGroup({ id: api.id(key), label, options, value: s[key], onChange: (v) => { s[key] = v; update(); } });
    return [g.el, hint && h('p', { class: 'dm-hint' }, hint)];
  }

  function addons() {
    const id = api.id('addons');
    return h('div', { class: 'dm-field' },
      h('p', { class: 'dm-label', id }, 'Add-ons (tick any, or none)'),
      h('div', { class: 'dm-choices', role: 'group', 'aria-labelledby': id },
        L.ADDONS[svc()].map((a) => h('button', {
          type: 'button', role: 'checkbox', class: 'dm-choice dm-cl-check', 'aria-checked': String(s.addons.includes(a)),
          onclick: (e) => {
            const on = !s.addons.includes(a);
            s.addons = L.ADDONS[svc()].filter((x) => (x == a ? on : s.addons.includes(x)));
            e.currentTarget.setAttribute('aria-checked', String(on));
            update();
          },
        }, a))),
      h('p', { class: 'dm-hint' }, 'Example list for this type of clean. The business sets its own.'));
  }

  function drawPanel(focus) {
    const parts = L.partsFor(s.service);
    const at = parts.findIndex((p) => p.id == part);
    const next = parts[at + 1];
    const i = svc();
    const body = {
      job: () => [
        choiceGroup({
          id: api.id('service'), label: 'Type of clean', options: L.SERVICES, value: s.service,
          onChange: (v) => { s = L.changeService(s, v); drawPanel('service'); update(); },
        }).el,
        i == 2
          ? [pick('area', 'Floor area', L.AREAS), pick('toilets', 'Toilets', L.TOILETS, 'Example limit: over 1000 square metres means a floor plan and a site visit first.')]
          : [pick('bedrooms', 'Bedrooms', L.BEDROOMS), pick('bathrooms', 'Bathrooms', L.BATHROOMS),
            pick('storeys', 'Storeys', L.STOREYS, 'Example limit: 5 or more bedrooms or 4 or more bathrooms means photos or a visit first.')],
      ],
      freq: () => pick('frequency', 'How often', L.FREQUENCIES[i], i == 1 ? 'An end of lease clean is one-off.' : 'Example choices. The business sets its own.'),
      access: () => [pick('key', 'How the team gets in', L.KEYS), pick('alarm', 'Alarm', L.ALARMS),
        i != 2 && pick('pets', 'Pets', L.PETS), pick('parking', 'Parking', L.PARKING)],
      addons,
      state: () => pick('state', 'State of the rental', L.STATES, L.STATE_CAVEAT),
    }[part]();
    replace(panel,
      h('h4', { id: headId }, 'Part ' + (at + 1) + ' of ' + parts.length + ': ' + parts[at].name),
      body,
      mini,
      next && button('Next: ' + next.name, () => go(next.id, true), 'ghost'));
    if (focus == 'service') panel.querySelector('[aria-checked=true]').focus();
    if (focus === true) panel.querySelector('[tabindex="0"], .dm-cl-check').focus();
  }

  function go(id, focusPanel) {
    part = id;
    drawPanel(focusPanel);
    update(true);
    if (!focusPanel) rail.querySelector('[data-part=' + id + ']').focus();
    api.announce(panel.firstChild.textContent + '.');
  }

  function update(quiet) {
    const r = L.run(s);
    const count = L.countByPart(r);
    replace(rail, L.partsFor(s.service).map((p, n) => h('button', {
      type: 'button', class: 'dm-cl-tab', 'data-part': p.id, 'aria-current': p.id == part && 'step', 'aria-controls': panel.id,
      onclick: () => go(p.id),
    }, h('span', { class: 'dm-cl-num' }, n + 1), ' ', h('span', { class: 'dm-cl-name' }, p.name), h('span', { class: 'dm-sr' }, ', '),
    h('span', { class: 'dm-cl-count' }, count[p.id] ? count[p.id] + ' to ask' : 'clear'))));

    const brief = h('pre', { class: 'dm-cl-brief', id: api.id('brief'), tabindex: '0', 'aria-label': 'Quote brief' },
      r.lines.map((l) => h('span', {
        class: 'dm-cl-line' + (l.part && l.part == part ? ' dm-cl-hot' : '') + (seen && !seen.includes(l.text) ? ' dm-cl-new' : ''),
      }, l.text)));
    seen = r.lines.map((l) => l.text);
    const hint = h('p', { class: 'dm-hint', 'aria-live': 'polite' });
    const copy = button(L.copyLabel(copied, r.brief), () => copyText(r.brief).then((ok) => {
      if (ok) {
        copied = r.brief;
        copy.textContent = 'Copied';
        api.announce('Brief copied.');
        return;
      }
      const range = document.createRange();
      range.selectNodeContents(brief);
      getSelection().removeAllRanges();
      getSelection().addRange(range);
      hint.textContent = 'This browser blocked copying, so the brief is selected. Copy it by hand.';
    }));
    const m = L.messages(r, 'Sam');
    replace(out,
      h('div', { class: 'dm-card dm-cl-out', tabindex: '-1' },
        h('h4', { class: 'dm-card-title' }, 'The brief the office quotes from'),
        h('ol', { class: 'dm-cl-meter', 'aria-label': 'Status' }, L.STATUSES.map((t) => h('li', {
          class: 'dm-cl-seg' + (t == r.status ? ' dm-cl-on' : ''), 'aria-current': t == r.status && 'true',
        }, t))),
        brief,
        h('div', { class: 'dm-cl-copy' }, copy, hint),
        h('p', { class: 'dm-note' }, 'Marked lines come from the open part. A tinted line is new since your last answer.')),
      h('div', { class: 'dm-thread', role: 'group', 'aria-label': 'What Sam is sent (example)' },
        h('p', { class: 'dm-label' }, 'What Sam is sent'),
        r.questions.length
          ? message({ meta: 'Email, as soon as the form is finished', text: m.enquiry_received })
          : message({ side: 'system', text: 'Nothing to confirm: the office can quote from the brief.' }),
        r.status == L.STATUSES[2] && message({ meta: 'SMS, because the status is Photos or visit first', text: m.photos_request })));
    replace(mini, h('p', { class: 'dm-cl-mini-text' }, L.briefSummary(r)), button('See the brief', () => {
      const card = out.firstChild;
      card.scrollIntoView({ block: 'start', behavior: api.reducedMotion ? 'auto' : 'smooth' });
      card.focus({ preventScroll: true });
    }, 'ghost'));
    if (!quiet) {
      const n = r.questions.length;
      api.announce('Status: ' + r.status + '. ' + (n ? n + (n == 1 ? ' question' : ' questions') + ' to ask.' : 'Nothing outstanding.'));
    }
  }
});
