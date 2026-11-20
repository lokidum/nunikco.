// Brand handover kit worked example: DOM wiring. All the working out is in brand.logic.js.
// A tab list switches the inspector between the five parts of the kit; each panel shows
// the asset (wordmark, colour pair, type specimen, template, checklist) and its rule.
import { choiceGroup, field, h, mount, pill, replace, summary } from './kit.js';
import * as L from './brand.logic.js';

const TONE = {
  Allowed: 'ok', 'Not allowed': 'fail', 'OK for screen': 'ok',
  'Allowed within limits': 'ok', Locked: 'fail', 'Not in this template': 'wait',
};
const lc = (x) => x.toLowerCase();
// The part of the template each edit touches, in the order of L.EDITS.
const ZONES = ['Main line', 'Photo', 'Background colour', 'Typefaces', 'Logo'];
const ZONE_ORDER = [4, 1, 0, 3, 2];

mount('brand', (root, api) => {
  const s = { ...L.DEFAULTS, received: L.DEFAULTS.received.slice() };
  const st = api.stage;
  // Reuse the static wordmark and swatch: inline SVG cannot be built without its namespace URL.
  const mark = st.querySelector('.dm-br-mark');
  const swatch = st.querySelector('.dm-br-sw');
  const note = st.querySelector(':scope > .dm-note');
  const boxes = mark.querySelectorAll('.dm-br-box');

  const tabs = L.PARTS.map((p, i) => h('button', {
    type: 'button', role: 'tab', id: api.id('tab' + i), class: 'dm-br-tab',
    'aria-controls': api.id('panel'), onclick: () => go(i),
  }, h('span', { class: 'dm-br-n' }, String(i + 1)), ' ' + p));
  const list = h('div', { role: 'tablist', class: 'dm-br-tabs', 'aria-labelledby': api.id('parts'), onkeydown: key }, tabs);
  const panel = h('div', { role: 'tabpanel', id: api.id('panel'), class: 'dm-br-panel' });

  replace(st,
    h('div', { class: 'dm-br-head' },
      h('p', { class: 'dm-label', id: api.id('parts') }, 'Part of the kit'),
      list),
    panel,
    note);

  function key(e) {
    const i = tabs.indexOf(e.target);
    const n = tabs.length;
    const to = { ArrowRight: i + 1, ArrowDown: i + 1, ArrowLeft: i - 1, ArrowUp: i - 1, Home: 0, End: n - 1 }[e.key];
    if (i < 0 || to == null) return;
    e.preventDefault();
    go((to + n) % n);
    tabs[(to + n) % n].focus();
  }

  function go(i, quiet) {
    s.part = L.PARTS[i];
    tabs.forEach((t, j) => {
      t.setAttribute('aria-selected', i === j);
      t.tabIndex = i === j ? 0 : -1;
    });
    panel.setAttribute('aria-labelledby', tabs[i].id);
    const out = h('div', { class: 'dm-br-col' });
    const [controls, update] = PANELS[i](out);
    replace(panel, h('div', { class: 'dm-cols' }, h('div', { class: 'dm-br-col' }, controls), out));
    update(quiet);
  }

  const say = (quiet, text) => { if (!quiet) api.announce(text); };
  const pick = (k, label, options, upd) => choiceGroup({
    id: api.id(k), label, options, value: s[k],
    onChange: (v) => { s[k] = v; upd(); },
  });
  const num = (k, label, max, hint, upd) => field({
    id: api.id(k), label, type: 'number', value: String(s[k]), hint,
    attrs: { min: 1, max, step: 1, inputmode: 'numeric' },
    onInput: (v) => { s[k] = v; upd(); },
  });
  const verdict = (label, big, pills, msgs) => h('div', { class: 'dm-card dm-br-out' },
    h('p', { class: 'dm-label' }, label),
    h('p', { class: 'dm-br-big' }, big),
    pills && h('p', { class: 'dm-br-pills' }, pills),
    msgs.map((m) => h('p', { class: 'dm-br-msg' }, m)));
  const invalid = (msg) => h('div', { class: 'dm-card dm-br-out' }, h('p', { class: 'dm-br-msg' }, msg));
  // Colour swatches on the colour choices, so the names are not the only cue.
  const swatches = (g) => g.group.querySelectorAll('.dm-choice').forEach((b) => {
    b.classList.add('dm-br-dot', 'dm-br-bg-' + lc(b.textContent));
  });

  const PANELS = [
    // Logo
    (out) => {
      const ground = pick('logo_ground', 'Logo placed on', L.GROUNDS, upd);
      const width = num('logo_width_px', 'Logo width in pixels (screen)', 2000, 'Minimum width (example): 96 px', upd);
      swatches(ground);
      function upd(quiet) {
        const r = L.logo(s.logo_ground, s.logo_width_px);
        width.error(r.invalid ? r.messages[0] : '');
        if (r.invalid) {
          replace(out, invalid(r.messages[0]));
          return say(quiet, r.messages[0]);
        }
        // Clear space in wordmark units: the wordmark is 700 units wide.
        const c = r.width_ok ? (r.clear_space_px * 700) / r.width : 0;
        // Below the minimum there is no clear space, so no dashed box either.
        mark.classList.toggle('dm-br-nobox', !r.width_ok);
        mark.setAttribute('viewBox', [180 - c, 465 - c, 700 + 2 * c, 145 + 2 * c].join(' '));
        boxes[0].setAttribute('x', 180 - c);
        boxes[0].setAttribute('y', 465 - c);
        boxes[0].setAttribute('width', 700 + 2 * c);
        boxes[0].setAttribute('height', 145 + 2 * c);
        mark.setAttribute('aria-label', 'Nunik Co. wordmark, ' + r.version + ' version, ' + r.width + ' px wide'
          + (r.width_ok ? ', with its clear space drawn as a dashed box' : ''));
        const logoBox = h('div', { class: 'dm-br-logo' }, mark);
        logoBox.style.width = L.logoBoxPx(r) + 'px';
        const cap = h('figcaption', { class: 'dm-br-cap' });
        // Verdict first, so on a phone it sits right under the controls that change it.
        replace(out,
          verdict('Version to use', r.version,
            pill(r.width_ok ? 'Width allowed' : 'Too small', r.width_ok ? 'ok' : 'fail'), r.messages),
          h('figure', { class: 'dm-br-fig dm-br-bg-' + lc(r.ground) + ' dm-br-fg-' + lc(r.wordmark_colour) + ' dm-br-ac-' + lc(r.accent_colour) },
            logoBox, cap));
        // The box is capped at the column width: caption from the width actually drawn.
        cap.textContent = L.logoCaption(r, logoBox.getBoundingClientRect().width);
        say(quiet, r.messages.join(' '));
      }
      return [[ground.el, width.el], upd];
    },
    // Colour
    (out) => {
      const fg = pick('text_colour', 'Text colour', L.PALETTE, upd);
      const bg = pick('background_colour', 'Background colour', L.PALETTE, upd);
      const size = pick('text_size', 'Text size', L.SIZES, upd);
      swatches(fg);
      swatches(bg);
      function upd(quiet) {
        const t = s.text_colour, b = s.background_colour;
        const r = L.colour(t, b, s.text_size);
        swatch.setAttribute('class', 'dm-br-sw dm-br-bg-' + lc(b) + ' dm-br-fg-' + lc(t));
        swatch.setAttribute('aria-label', t + ' text on a ' + b + ' background, at body size and at large size');
        const row = (c, what) => h('tr', null,
          h('th', { scope: 'row' }, c + ' (' + what + ') ', h('span', { class: 'dm-br-role' }, L.COLOURS[c].role)),
          h('td', null, L.COLOURS[c].hex), h('td', null, L.COLOURS[c].rgb));
        replace(out,
          verdict('Contrast ratio', r.ratio,
            [pill('Needs ' + r.threshold), ' ', pill(r.verdict, TONE[r.verdict])], [r.message]),
          h('figure', { class: 'dm-br-fig' },
            swatch,
            h('table', { class: 'dm-br-table' },
              h('caption', { class: 'dm-label' }, 'Values in the kit'),
              h('thead', null, h('tr', null, ['Colour and role', 'Hex', 'RGB'].map((x) => h('th', { scope: 'col' }, x)))),
              h('tbody', null, t === b ? row(t, 'text and background') : [row(t, 'text'), row(b, 'background')]))));
        say(quiet, r.message);
      }
      return [[fg.el, bg.el, size.el], upd];
    },
    // Type
    (out) => {
      const role = pick('type_role', 'Where the text is used', L.ROLES, upd);
      const px = num('type_px', 'Size in pixels (screen)', 200, null, upd);
      function upd(quiet) {
        const r = L.type(s.type_role, s.type_px);
        px.error(r.invalid ? r.message : '');
        if (r.invalid) {
          replace(out, invalid(r.message));
          return say(quiet, r.message);
        }
        const spec = h('p', { class: 'dm-br-spec dm-br-t-' + lc(r.role.split(' ').pop()) },
          r.px > 32 ? (r.px > 80 ? 'Aa' : 'Aa Bb') : 'Example ' + lc(r.role) + ' in ' + r.font + ' at ' + r.px + ' px.');
        spec.style.fontSize = r.px + 'px';
        spec.style.lineHeight = r.line_height_px + 'px';
        spec.style.setProperty('--dm-br-lh', r.line_height_px + 'px');
        const rows = [['Font', r.font]];
        if (r.case) rows.push(['Case', r.case]);
        if (r.use) rows.push(['Use', r.use]);
        rows.push(['Line height', r.line_height + ', ' + r.line_height_px + ' px at ' + r.px + ' px'],
          ['Minimum (example)', r.minimum_px + ' px'], ['Status', pill(r.ok ? 'OK for screen' : 'Below the minimum', r.ok ? 'ok' : 'fail')]);
        replace(out,
          summary({ title: r.role, rows }),
          h('p', { class: 'dm-br-msg' }, r.message),
          h('figure', { class: 'dm-br-fig dm-br-scroll', 'data-lenis-prevent': true }, spec));
        say(quiet, r.message);
      }
      return [[role.el, px.el], upd];
    },
    // Templates
    (out) => {
      const tpl = pick('template', 'Template', L.TEMPLATE_NAMES, upd);
      const edit = pick('edit', 'What a team member wants to change', L.EDITS, upd);
      function upd(quiet) {
        const r = L.template(s.template, s.edit);
        const hit = L.EDITS.indexOf(s.edit);
        const zones = ZONE_ORDER.map((z) => {
          const v = L.template(s.template, L.EDITS[z]).verdict;
          if (v === 'Not in this template') return null;
          return h('div', { class: 'dm-br-zone' + (z === hit ? ' dm-br-hit' : '') },
            h('span', { class: 'dm-br-zn' }, ZONES[z] + (z === 0 ? ', ' + r.limit_characters + ' characters' : '')), ' ',
            pill(v, TONE[v]));
        });
        replace(out,
          verdict('Verdict', r.verdict, null, [r.message]),
          h('figure', { class: 'dm-br-fig' },
            h('div', { class: 'dm-br-tpl dm-br-tpl-' + lc(s.template.split(' ')[0]) }, zones),
            h('figcaption', { class: 'dm-br-cap' }, 'The ' + lc(s.template) + ' template with each part marked.'
              + (r.verdict === 'Not in this template' ? ' It has no photo area.' : ' The highlighted part is the change asked for.'))));
        say(quiet, r.message);
      }
      return [[tpl.el, edit.el], upd];
    },
    // Sign-off
    (out) => {
      const id = api.id('items');
      const boxesIn = L.ITEMS.map((it) => {
        const box = h('input', {
          type: 'checkbox', id: api.id(it.id), class: 'dm-br-check',
          onchange: () => {
            s.received = L.ITEMS.filter((x, j) => boxesIn[j].checked).map((x) => x.id);
            upd();
          },
        });
        box.checked = s.received.includes(it.id);
        return box;
      });
      const group = h('div', { class: 'dm-field', role: 'group', 'aria-labelledby': id },
        h('p', { class: 'dm-label', id }, 'Items received at handover'),
        h('ul', { class: 'dm-br-items' }, L.ITEMS.map((it, j) => h('li', null,
          h('label', { class: 'dm-br-tick', for: boxesIn[j].id }, boxesIn[j], it.label)))));
      function upd(quiet) {
        const r = L.signoff(s.received);
        replace(out, verdict('Handover check', r.ready ? 'All received' : r.count_missing + ' missing',
          pill(r.ready ? 'Ready' : 'Not ready', r.ready ? 'ok' : 'fail'), [r.message]));
        say(quiet, r.message);
      }
      return [group, upd];
    },
  ];
  go(L.PARTS.indexOf(s.part), true);
});
