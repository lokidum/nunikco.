// Electrical worked example: DOM wiring. All the routing and hours rules are in electrical.logic.js.
import { button, choiceGroup, h, message, mount, phone, pill, replace, summary } from './kit.js';
import * as L from './electrical.logic.js';

const KEYS = { A: ['a_danger', 'a_extent'], B: ['b_job', 'b_photo'], C: ['c_type', 'c_when'] };
const OPTS = { branch: L.BRANCHES, time: L.TIMES, oncall: L.YES_NO, a_danger: L.YES_NO, a_extent: L.EXTENTS, b_job: L.B_JOBS, b_photo: L.YES_NO, c_type: L.C_TYPES, c_when: L.C_WHENS };

mount('electrical', (root, api) => {
  const s = { ...L.DEFAULTS };
  let miss = false, ext = null;
  const st = api.stage;
  // Reused from the static example: the danger line, the router board (its SVG wires) and the notes.
  const danger = st.querySelector('.dm-el-danger');
  const board = st.querySelector('.dm-el-board');
  const notes = st.querySelectorAll(':scope > .dm-note');
  const doors = board.querySelectorAll('.dm-el-door');
  const terms = board.querySelectorAll('.dm-el-term');
  const wires = board.querySelectorAll('[data-w]');

  const set = (k) => (v) => {
    s[k] = v; miss = false;
    if (k == 'branch') questions();
    update();
  };
  const pick = (k) => choiceGroup({ id: api.id(k), label: L.Q[k], options: OPTS[k], value: s[k], onChange: set(k) });

  const qs = h('div', { class: 'dm-el-qs' });
  const extHint = h('p', { class: 'dm-hint' });
  const out = h('div', { class: 'dm-el-col', 'aria-label': 'Result', role: 'region' });

  // The week chart doubles as the day picker: one radio per day row.
  const pin = h('span', { class: 'dm-el-pin' });
  const nx = h('span', { class: 'dm-el-nx' });
  const key = h('p', { class: 'dm-el-key' });
  // The route again, right under the day rows and above the time, so a phone visitor sees it change.
  const now = h('p', { class: 'dm-el-now' });
  const dayId = api.id('day');
  const days = L.DAYS.map((d, i) => h('button', {
    type: 'button', role: 'radio', class: 'dm-el-day',
    'aria-label': L.DAY_NAMES[i] + ', ' + L.hoursFor(d),
    onclick: () => chooseDay(i),
    onkeydown: (e) => {
      const n = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key];
      const to = n ? (i + n + 7) % 7 : e.key == 'Home' ? 0 : e.key == 'End' ? 6 : -1;
      if (to < 0) return;
      e.preventDefault();
      chooseDay(to);
      days[to].focus();
    },
  }, h('span', { class: 'dm-el-dn' }, d),
  h('span', { class: 'dm-el-bar' }, i < 6 && h('span', { class: 'dm-el-open ' + (i < 5 ? 'dm-el-wd' : 'dm-el-sa') })),
  h('span', { class: 'dm-el-hrs' }, i < 6 ? L.hoursFor(d) : 'Closed')));
  function chooseDay(i) { if (s.day != L.DAYS[i]) set('day')(L.DAYS[i]); }

  replace(st,
    danger,
    h('div', { class: 'dm-cols' },
      h('div', { class: 'dm-el-col' },
        h('h3', null, 'Send your own request through'),
        pick('branch').el,
        qs,
        h('div', { class: 'dm-el-week' },
          h('p', { class: 'dm-label', id: dayId }, L.Q.day),
          h('div', { class: 'dm-el-days', role: 'radiogroup', 'aria-labelledby': dayId }, days),
          key, now),
        pick('time').el,
        pick('oncall').el),
      out),
    [...notes]);
  questions();
  update(true);

  function questions() {
    const k = 'ABC'[L.BRANCHES.indexOf(s.branch)];
    const groups = KEYS[k].map((q) => pick(q));
    ext = k == 'A' ? groups[1] : null;
    replace(qs, groups.map((g) => g.el), ext && extHint);
  }

  function update(quiet, focusSel) {
    const r = L.run(s);
    if (ext) {
      const off = s.a_danger == 'Yes';
      ext.disable(off);
      extHint.textContent = off ? 'Not asked: a danger answer stops the form here.' : '';
    }
    // Week chart: selected day, arrival pin and next opening marker.
    const t = L.TIMES.indexOf(s.time);
    days.forEach((b, i) => {
      const on = L.DAYS[i] == s.day;
      b.setAttribute('aria-checked', on);
      b.tabIndex = on ? 0 : -1;
      b.classList.toggle('dm-el-sel', on);
    });
    pin.className = 'dm-el-pin dm-el-t' + t;
    days[L.DAYS.indexOf(s.day)].querySelector('.dm-el-bar').append(pin);
    if (r.next) {
      const [nd, nt] = [r.next.slice(0, 3), r.next.slice(4)];
      nx.className = 'dm-el-nx dm-el-t' + L.TIMES.indexOf(nt);
      days[L.DAYS.indexOf(nd)].querySelector('.dm-el-bar').append(nx);
    } else nx.remove();
    replace(key, h('span', { class: 'dm-el-kp' }, 'Arrived ' + s.day + ' ' + s.time + (r.inHours ? ', in service hours' : ', after hours')),
      r.next && h('span', { class: 'dm-el-kn' }, 'Next opening ' + r.next));

    now.textContent = r.error || 'Route: ' + L.ROUTE_LABEL[r.route] + '. ' + (r.contact ? 'Contact line: ' + r.contact : 'No job created') + '.';
    if (r.error) {
      replace(out, h('div', { class: 'dm-card' }, h('p', null, r.error)));
      if (!quiet) api.announce(r.error);
      return;
    }
    render(r);
    if (focusSel) out.querySelector(focusSel).focus();
    if (!quiet) api.announce('Route: ' + L.ROUTE_LABEL[r.route] + '. ' + (r.contact ? r.contact + '.' : 'No job created.') + (miss ? ' Job waiting, missed-call text sent.' : ''));
  }

  function render(r) {
    const b = L.BRANCHES.indexOf(s.branch), ri = L.ROUTES.indexOf(r.route);
    const w = 'abc'[b] + (ri + 1);
    doors.forEach((d, i) => d.classList.toggle('dm-el-on', i == b));
    terms.forEach((d, i) => d.classList.toggle('dm-el-on', i == ri));
    wires.forEach((p) => {
      p.classList.toggle('dm-el-on', p.dataset.w == w);
      // The lit wire is drawn last so it sits on top.
      if (p.dataset.w == w) p.parentNode.append(p);
    });
    const when = s.day + ' ' + s.time;
    const msgs = r.messages.map((m, i) => ({
      text: m.text,
      meta: m.channel == 'SMS' ? (i ? 'SMS, sent with it' : 'SMS, ' + when + ' (would be sent)') : 'On screen, ' + when,
    }));
    if (miss) msgs.push({ text: L.MESSAGES.missed_call, meta: 'SMS, after two tries (would be sent)' });
    const card = r.card && r.card.slice();
    if (card && miss) card.push(['State', pill('Waiting', 'wait')]);

    replace(out,
      board,
      h('div', { class: 'dm-card dm-el-route', tabindex: '-1' },
        h('p', { class: 'dm-label' }, 'Route'),
        h('p', { class: 'dm-el-big' }, L.ROUTE_LABEL[r.route]),
        r.contact && h('p', { class: 'dm-el-contact' }, r.contact),
        h('p', { class: 'dm-note' }, 'In service hours: ' + (r.inHours ? 'Yes' : 'No') + ' (' + r.reason + '). Received ' + r.received + '.'),
        h('p', { class: 'dm-el-state' }, card ? pill(miss ? 'Waiting' : 'Job card created', miss ? 'wait' : 'ok') : pill('No job created', 'fail'))),
      phone({ title: L.BUSINESS, label: "Customer's phone (example)" }, msgs.map(message)),
      card
        ? summary({ title: 'Job card the office sees', rows: card })
        : h('div', { class: 'dm-card' }, h('h4', { class: 'dm-card-title' }, 'No job card'), h('p', { class: 'dm-note' }, 'Nothing is created or queued for the office.')),
      r.canMiss && h('div', { class: 'dm-el-miss' },
        button(miss ? 'The customer answers after all' : 'Simulate: no answer after two tries', () => { miss = !miss; update(false, '.dm-el-miss button'); }, 'ghost')));
    const screen = out.querySelector('.dm-phone-screen');
    screen.scrollTop = screen.scrollHeight;
  }
});
