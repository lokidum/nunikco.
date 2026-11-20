// Scratch and dent worked example: DOM wiring. All the working out is in scratch-and-dent.logic.js.
// The car diagram is taken from the static example (round 1) and its markers become buttons.
import { choiceGroup, h, message, mount, phone, pill, replace, summary } from './kit.js';
import * as L from './scratch-and-dent.logic.js';

const TONE = { got: 'ok', extra: 'ok', open: 'wait', redo: 'fail' };
const nums = (ns) => (ns.length ? ns.join(', ') : 'None');

mount('scratch-and-dent', (root, api) => {
  const s = { ...L.DEFAULTS, done: L.DEFAULTS.done.slice() };
  const stage = api.stage;
  const note = stage.querySelector(':scope > .dm-note');
  const car = stage.querySelector('.dm-sd-car');
  const box = car.querySelector('.dm-sd-box');
  const cap = car.querySelector('figcaption');
  const rays = box.querySelectorAll('.dm-sd-rays line');
  box.querySelectorAll('.dm-sd-mk').forEach((m) => m.remove());

  const toggle = (n) => {
    s.done = s.done.includes(n) ? s.done.filter((x) => x !== n) : s.done.concat(n);
    update();
  };
  const marks = L.POSITIONS.map((n) => {
    const dot = h('span', { class: 'dm-sd-dot' });
    const b = h('button', { type: 'button', class: 'dm-sd-mk', onclick: () => toggle(n) }, dot);
    box.append(b);
    return { b, dot };
  });
  const marksId = api.id('marks');
  box.setAttribute('role', 'group');
  box.setAttribute('aria-labelledby', marksId);

  const set = (k) => (v) => { s[k] = v; update(); };
  const pick = (k, label, options) => choiceGroup({ id: api.id(k), label, options, value: s[k], onChange: set(k) }).el;

  const meter = h('div', { class: 'dm-sd-meter', role: 'meter', 'aria-label': 'Photo set complete', 'aria-valuemin': '0', 'aria-valuemax': '100' });
  const pct = h('p', { class: 'dm-sd-pct' });
  const capLine = h('p', { class: 'dm-sd-cap' });
  const list = h('ol', { class: 'dm-sd-list', 'aria-label': 'Photo checklist' });
  const office = h('div', { class: 'dm-sd-col' });
  const holder = h('div', { class: 'dm-sd-col' });
  const thread = h('div', { class: 'dm-sd-col' });
  const ready = h('div', { class: 'dm-card dm-sd-ready' },
    h('h4', { class: 'dm-card-title' }, 'Once the set is complete'),
    pick('review', 'Staff review once the set is complete', L.REVIEWS),
    pick('visit', 'Visit type', L.VISITS),
    pick('slot', 'Customer reply to the offered times', L.SLOTS),
    pick('payment', 'How the customer will pay', L.PAYMENTS));
  const waiting = h('p', { class: 'dm-note' },
    'Staff review, the visit, the reply to the times and payment open once every required photo is in and sharp.');
  let wasReady = null;

  replace(stage,
    h('div', { class: 'dm-cols' },
      h('div', { class: 'dm-sd-col' },
        h('h3', null, 'Try your own enquiry'),
        h('p', { class: 'dm-sd-lede' }, 'Pick the damage and the panel, then press a number on the car to mark that photo as received. Press it again to unmark it.'),
        pick('damage', 'Damage', L.DAMAGES),
        pick('panel', 'Panel', L.PANELS),
        h('p', { class: 'dm-label', id: marksId }, 'Photo positions received and marked usable'),
        car,
        h('div', { class: 'dm-sd-meter-row' }, meter, pct),
        capLine,
        pick('quality', 'How the photos came out', L.QUALITIES),
        list),
      h('div', { class: 'dm-sd-col' }, office, holder, thread)),
    note);
  update(true);

  function update(quiet) {
    const r = L.run(s);
    const panel = r.input.panel;
    const A = L.ANCHORS[panel].A;
    const ps = L.positions(r);
    box.setAttribute('class', 'dm-sd-box dm-sd-' + L.PANEL_CLASS[panel]);
    cap.textContent = 'Top view, front of the car at the top. The ' + panel.toLowerCase() + ' is lit. Dashed numbers are optional for this damage.';
    ps.forEach((p, i) => {
      const { b, dot } = marks[i];
      const [x, y] = L.markerPos(panel, p.n);
      b.className = 'dm-sd-mk dm-sd-m' + p.n + ' dm-sd-' + p.state;
      b.setAttribute('aria-pressed', String(p.marked));
      b.setAttribute('aria-label', 'Position ' + p.n + ', ' + p.short.toLowerCase() + (p.required ? '' : ', optional') + ': ' + p.label);
      dot.textContent = p.marked ? '' : String(p.n);
      rays[i].setAttribute('x1', x);
      rays[i].setAttribute('y1', y);
      rays[i].setAttribute('x2', A[0]);
      rays[i].setAttribute('y2', A[1]);
    });

    const got = r.required.length - r.missing.length;
    replace(meter, r.required.map((n) => h('span', { class: 'dm-sd-seg' + (r.done.includes(n) ? ' dm-sd-on' : '') })));
    meter.setAttribute('aria-valuenow', r.percent);
    meter.setAttribute('aria-valuetext', r.percent + ' percent');
    pct.textContent = r.percent + ' percent';
    replace(capLine, got + ' of ' + r.required.length + ' required photos. ', pill(L.STATUS_LABEL[r.final_state], L.STATUS_TONE[r.final_state]));
    replace(list, ps.map((p) => h('li', { class: 'dm-sd-' + p.state },
      h('span', { class: 'dm-sd-n' }, String(p.n)),
      h('span', { class: 'dm-sd-what' }, p.short),
      pill(p.text, TONE[p.state]))));

    const isReady = r.status === 'ready';
    const rows = [
      ['Required positions', nums(r.required)],
      ['Received and usable', nums(r.done)],
      ['Still to send', nums(r.missing)],
      ['Retake', nums(r.retake)],
    ];
    if (isReady) {
      rows.push(['Staff review', L.REVIEW_LABEL[r.review_path]]);
      rows.push(r.task ? ['Office task', r.task] : ['Booking', L.SLOT_TEXT[r.input.slot] + ', ' + r.input.visit.toLowerCase()]);
    }
    replace(office, summary({ title: 'What the office sees', rows, note: 'No price is set by the system.' }));
    if (isReady !== wasReady) {
      replace(holder, isReady ? ready : waiting);
      wasReady = isReady;
    }
    replace(thread, phone({ title: 'Example Dent Repair', label: "Jess's phone (example)" }, L.thread(r).map(message)));
    const screen = thread.querySelector('.dm-phone-screen');
    screen.scrollTop = screen.scrollHeight;
    if (!quiet) api.announce(L.sentence(r));
  }
});
