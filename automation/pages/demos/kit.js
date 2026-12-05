// Nunik Co. demo kit: shared primitives for the worked examples.
// The API is documented in KIT.md (section "Kit API reference").
// Rules for this file: named exports only, nothing runs at import time,
// no network, no storage, no dependency on the page's own scripts.

const RUN = '[data-dm-run]';
const BACK = 'Show the worked example again';

// The controller whose code is running now. Set while init, a guarded handler
// or an api.later callback runs, so h() can guard the handlers it attaches.
let current = null;
let count = 0;

export const prefersReducedMotion = () => typeof matchMedia == 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

function guard(fn, ctl) {
  return function (e) {
    const prev = current;
    current = ctl;
    try {
      return fn.call(this, e);
    } catch (err) {
      if (!ctl) throw err;
      ctl.fail(err);
    } finally {
      current = prev;
    }
  };
}

// ── mounting ────────────────────────────────────────────────────────────

export function mount(slug, init) {
  const root = document.getElementById('dm-' + slug);
  if (!root) return null;
  const cursor = document.getElementById('custom-cursor');
  let snap = null;
  let cls;
  let live = false;
  let timers = [];
  let undo = [];
  let region;
  let pending;

  function announce(text) {
    if (!region) {
      region = h('div', { class: 'dm-sr', role: 'status', 'aria-live': 'polite' });
      root.after(region);
    }
    clearTimeout(pending);
    region.textContent = '';
    pending = setTimeout(() => { region.textContent = text; }, 80);
  }

  function restore() {
    timers.forEach(clearTimeout);
    timers = [];
    undo.splice(0).forEach((f) => { try { f(); } catch (e) { /* keep restoring */ } });
    root.innerHTML = snap;
    root.className = cls;
    live = false;
    if (cursor) cursor.classList.remove('hovering');
    const run = root.querySelector(RUN);
    if (run) run.focus();
  }

  function reset() {
    restore();
    announce('The worked example is shown again.');
  }

  function fail(err) {
    console.error('dm-' + slug, err);
    if (live) restore();
  }

  const ctl = { fail };
  const api = {
    root,
    slug,
    stage: null,
    reducedMotion: false,
    announce,
    reset,
    fail,
    id: (name) => 'dm-' + slug + '-' + name,
    later(fn, ms) {
      const t = setTimeout(guard(fn, ctl), ms);
      timers.push(t);
      return t;
    },
    on(target, type, fn, opts) {
      const g = guard(fn, ctl);
      target.addEventListener(type, g, opts);
      undo.push(() => target.removeEventListener(type, g, opts));
      return g;
    },
    onReset(fn) { undo.push(fn); },
  };

  function start() {
    if (snap === null) {
      snap = root.innerHTML;
      cls = root.className;
    }
    live = true;
    root.classList.add('dm-live');
    api.stage = root.querySelector('.dm-stage');
    api.reducedMotion = prefersReducedMotion();
    const back = button(BACK, reset, 'ghost');
    back.setAttribute('data-dm-reset', '');
    root.querySelector(RUN).replaceWith(back);
    const prev = current;
    current = ctl;
    try {
      init(root, api);
    } catch (err) {
      return fail(err);
    } finally {
      current = prev;
    }
    const a = document.activeElement;
    if (a === root || !root.contains(a)) (api.stage.querySelector('input,select,textarea,button:not([tabindex="-1"])') || back).focus();
    announce('Interactive version ready.');
  }

  root.addEventListener('click', (e) => {
    if (!live && e.target.closest(RUN)) start();
  });
  // Keep the site's cursor dot growing over controls created after page load.
  if (cursor) {
    root.addEventListener('mouseover', (e) => cursor.classList.toggle('hovering', !!e.target.closest('a,button,input,select,textarea,label')));
    root.addEventListener('mouseleave', () => cursor.classList.remove('hovering'));
  }
  return { root, start, reset, announce };
}

// ── simple pattern (dm-s) ────────────────────────────────────────────────
// The server HTML already shows the default choice and its result, so there is no
// "Try it yourself" press. mountSimple only wires the choice buttons that are there:
//   div[role=radiogroup][data-dm-key=<input>] > button.dm-s-opt[role=radio][data-dm-value]
//   any element [data-dm-out=<name>]: its text is set from render(state)[name]
// render(state) is the page's pure logic; `say` in its result is announced.

const GROUP = '[data-dm-key]';

export function mountSimple(slug, render) {
  const root = document.getElementById('dm-' + slug);
  if (!root) return null;
  const region = h('div', { class: 'dm-sr', role: 'status', 'aria-live': 'polite' });
  root.after(region);
  const opts = (g) => [...g.querySelectorAll('[data-dm-value]')];
  const state = () => {
    const s = {};
    root.querySelectorAll(GROUP).forEach((g) => {
      const b = opts(g).find((x) => x.getAttribute('aria-checked') == 'true');
      if (b) s[g.dataset.dmKey] = b.dataset.dmValue;
    });
    return s;
  };
  const check = (g, b) => opts(g).forEach((x) => {
    x.setAttribute('aria-checked', x == b);
    x.tabIndex = x == b ? 0 : -1;
  });
  function pick(b) {
    const g = b.closest(GROUP);
    const before = opts(g).find((x) => x.getAttribute('aria-checked') == 'true');
    check(g, b);
    try {
      const r = render(state());
      root.querySelectorAll('[data-dm-out]').forEach((el) => {
        const v = r[el.dataset.dmOut];
        if (v != null) el.textContent = v;
      });
      if (r.say) {
        region.textContent = '';
        setTimeout(() => { region.textContent = r.say; }, 80);
      }
    } catch (err) {
      // Keep the page as it was: the old choice and the result that goes with it.
      console.error('dm-' + slug, err);
      if (before) check(g, before);
    }
  }
  root.addEventListener('click', (e) => {
    const b = e.target.closest('[data-dm-value]');
    if (b && root.contains(b)) pick(b);
  });
  root.addEventListener('keydown', (e) => {
    const b = e.target.closest('[data-dm-value]');
    if (!b) return;
    const all = opts(b.closest(GROUP));
    const i = all.indexOf(b);
    const n = all.length;
    const to = { ArrowRight: i + 1, ArrowDown: i + 1, ArrowLeft: i - 1, ArrowUp: i - 1, Home: 0, End: n - 1 }[e.key];
    if (to == null) return;
    e.preventDefault();
    const next = all[(to + n) % n];
    next.focus();
    pick(next);
  });
  return { root, state };
}

// ── DOM helpers ─────────────────────────────────────────────────────────

export function append(el, kids) {
  for (const k of kids) {
    if (Array.isArray(k)) append(el, k);
    else if (k != null && k !== false && k !== true) el.append(k);
  }
  return el;
}

export function h(tag, props, ...kids) {
  const el = document.createElement(tag);
  for (const k in props) {
    const v = props[k];
    if (v == null || v === false) continue;
    if (k == 'class') el.className = v;
    else if (k == 'text') el.textContent = v;
    else if (k == 'value' || k == 'disabled') el[k] = v;
    else if (typeof v == 'function') el.addEventListener(k.slice(2).toLowerCase(), guard(v, current));
    else el.setAttribute(k, v === true ? '' : v);
  }
  return append(el, kids);
}

export const replace = (el, ...kids) => append(el, kids, el.replaceChildren());

export const uid = (prefix) => (prefix || 'dm-uid') + '-' + ++count;

// ── building blocks ─────────────────────────────────────────────────────

export const button = (label, onClick, variant) =>
  h('button', { type: 'button', class: 'dm-btn' + (variant ? ' dm-btn-' + variant : ''), onclick: onClick }, label);

export function field(o) {
  const id = o.id || uid('dm-field');
  const err = h('p', { id: id + '-error', class: 'dm-error' });
  const input = h('input', { id, type: o.type || 'text', class: 'dm-input', ...o.attrs });
  if (o.value != null) input.value = o.value;
  input.setAttribute('aria-describedby', (o.hint ? id + '-hint ' : '') + id + '-error');
  if (o.onInput) input.addEventListener('input', guard(() => o.onInput(input.value), current));
  return {
    el: h('div', { class: 'dm-field' },
      h('label', { for: id, class: 'dm-label' }, o.label),
      o.hint && h('p', { id: id + '-hint', class: 'dm-hint' }, o.hint),
      input, err),
    input,
    get value() { return input.value; },
    set value(v) { input.value = v; },
    error(msg) {
      err.textContent = msg || '';
      if (msg) input.setAttribute('aria-invalid', 'true');
      else input.removeAttribute('aria-invalid');
    },
  };
}

export function choiceGroup(o) {
  const id = o.id || uid('dm-choice');
  const opts = o.options.map((x) => (typeof x == 'object' ? x : { value: x, label: x }));
  let value = o.value;
  const btns = opts.map((x, i) => h('button', { type: 'button', role: 'radio', class: 'dm-choice', onclick: () => pick(i) },
    h('span', { class: 'dm-choice-label' }, x.label),
    x.hint && h('span', { class: 'dm-choice-hint' }, x.hint)));
  const group = h('div', { id, role: 'radiogroup', class: 'dm-choices', 'aria-labelledby': id + '-label' }, btns);
  const sync = () => {
    let i = opts.findIndex((x) => x.value === value);
    btns.forEach((b, j) => {
      b.setAttribute('aria-checked', i == j);
      b.tabIndex = i == j || (i < 0 && !j) ? 0 : -1;
    });
  };
  function pick(i, focus) {
    value = opts[i].value;
    sync();
    if (focus) btns[i].focus();
    if (o.onChange) o.onChange(value);
  }
  group.addEventListener('keydown', guard((e) => {
    const i = btns.indexOf(e.target);
    const n = btns.length;
    const to = { ArrowRight: i + 1, ArrowDown: i + 1, ArrowLeft: i - 1, ArrowUp: i - 1, Home: 0, End: n - 1 }[e.key];
    if (i < 0 || to == null) return;
    e.preventDefault();
    pick((to + n) % n, true);
  }, current));
  sync();
  return {
    el: h('div', { class: 'dm-field' }, h('p', { id: id + '-label', class: 'dm-label' }, o.label), group),
    group,
    get value() { return value; },
    set(v) { value = v; sync(); },
    disable(flag) {
      btns.forEach((b) => { b.disabled = !!flag; });
      group.setAttribute('aria-disabled', !!flag);
    },
  };
}

export const message = (o) => (o.side == 'system'
  ? h('p', { class: 'dm-msg-sys' }, o.text)
  : h('div', { class: 'dm-msg dm-msg-' + (o.side || 'in') }, o.meta && h('p', { class: 'dm-msg-meta' }, o.meta), h('p', { class: 'dm-msg-text' }, o.text)));

export const steps = (items) => h('ol', { class: 'dm-steps' }, items.map((x) => h('li', {
  class: 'dm-step' + (x.state ? ' dm-step-' + x.state : ''),
  'aria-current': x.state == 'now' && 'step',
},
x.when && h('p', { class: 'dm-step-when' }, x.when),
h('p', { class: 'dm-step-title' }, x.title),
x.text && h('p', { class: 'dm-step-text' }, x.text))));

export const summary = (o) => h('div', { class: 'dm-card' },
  o.title && h('h' + (o.level || 4), { class: 'dm-card-title' }, o.title),
  h('dl', { class: 'dm-dl' }, o.rows.map(([k, v]) => h('div', { class: 'dm-row' }, h('dt', null, k), h('dd', null, v)))),
  o.note && h('p', { class: 'dm-note' }, o.note));

export const pill = (text, tone) => h('span', { class: 'dm-pill' + (tone ? ' dm-pill-' + tone : '') }, text);

export const phone = (o, ...kids) => h('div', { class: 'dm-phone', role: 'group', 'aria-label': o.label || 'Phone preview' },
  h('p', { class: 'dm-phone-bar' }, o.title || 'Messages'),
  h('div', { class: 'dm-phone-screen', 'data-lenis-prevent': true }, kids));

export function copyText(text) {
  try {
    return navigator.clipboard.writeText(text).then(() => true, () => false);
  } catch (e) {
    return Promise.resolve(false);
  }
}

// ── dates (pure; ISO "YYYY-MM-DD" strings, no time zones) ───────────────

// Array literals, not .split(): a call would stop esbuild dropping these from bundles that use no dates.
const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const pad = (n) => (n < 10 ? '0' : '') + n;
const iso = (y, m, d) => y + '-' + pad(m) + '-' + pad(d);

export const daysInMonth = (y, m) => new Date(Date.UTC(y, m, 0)).getUTCDate();

export function parseISODate(s) {
  const m = /^(\d{4})-(\d\d)-(\d\d)$/.exec(s);
  return m && m[2] > 0 && m[2] < 13 && m[3] > 0 && m[3] <= daysInMonth(+m[1], +m[2]) ? { y: +m[1], m: +m[2], d: +m[3] } : null;
}

export const isValidISODate = (s) => !!parseISODate(s);

function ms(s) {
  const p = parseISODate(s);
  if (!p) throw new RangeError('Not a date: ' + s);
  return Date.UTC(p.y, p.m - 1, p.d);
}

const utc = (t) => new Date(t);

export function addDays(s, n) {
  const d = utc(ms(s) + n * 864e5);
  return iso(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate());
}

export function addMonths(s, n) {
  const p = parseISODate(s);
  if (!p) throw new RangeError('Not a date: ' + s);
  const t = p.y * 12 + p.m - 1 + n;
  const y = Math.floor(t / 12);
  const m = t - y * 12 + 1;
  return iso(y, m, Math.min(p.d, daysInMonth(y, m)));
}

export const daysBetween = (a, b) => Math.round((ms(b) - ms(a)) / 864e5);

export const weekday = (s) => utc(ms(s)).getUTCDay();

export function formatDate(s, o = {}) {
  const p = parseISODate(s);
  if (!p) return '';
  const cut = (w) => (o.short ? w.slice(0, 3) : w);
  return [o.weekday !== false && cut(DAYS[weekday(s)]), p.d, cut(MONTHS[p.m - 1]), o.year !== false && p.y].filter((x) => x).join(' ');
}

export function todayISO(now) {
  const d = now || new Date();
  return iso(d.getFullYear(), d.getMonth() + 1, d.getDate());
}
