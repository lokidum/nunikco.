// Perth worked example: DOM wiring. All the working out is in perth.logic.js.
import { choiceGroup, field, h, mount, pill, replace } from './kit.js';
import * as L from './perth.logic.js';

const pt = L.dialPoint;
const attrs = (el, o) => { for (const k in o) el.setAttribute(k, o[k]); };

mount('perth', (root, api) => {
  const s = { ...L.DEFAULTS };
  const stage = api.stage;
  const dial = stage.querySelector('.dm-pe-dial');
  const key = stage.querySelector('.dm-pe-key');
  const note = stage.querySelector(':scope > .dm-note');
  const hand = dial.querySelector('.dm-pe-hand');
  const pick = dial.querySelector('.dm-pe-pick');
  const hub = dial.querySelector('.dm-pe-hub');
  const inner = dial.querySelectorAll('.dm-pe-hours-in text');

  const set = (k) => (v) => { s[k] = v; update(); };
  const pills = {};
  const items = L.CHECKLIST.map((c) => {
    const g = choiceGroup({ id: api.id(c.id), label: c.label, options: c.options, value: s[c.id], onChange: set(c.id) });
    g.el.querySelector('.dm-label').append(pills[c.id] = pill(''));
    return h('li', { class: 'dm-pe-item' }, g.el, c.id == 'drawing' && (pills.hint = h('p', { class: 'dm-hint' })));
  });
  const date = field({ id: api.id('date'), label: 'Date the buyer submits', type: 'date', value: s.submitted_date,
    attrs: { min: L.MIN_DATE, max: L.MAX_DATE }, onInput: set('submitted_date') });
  const time = field({ id: api.id('time'), label: 'Time the buyer submits', type: 'time', value: s.submitted_time,
    hint: "In the buyer's own time zone.", onInput: set('submitted_time') });

  const gate = h('div', { class: 'dm-pe-gate', role: 'group', 'aria-label': 'Where the request goes' },
    h('p', { class: 'dm-pe-lane dm-pe-lane-held' }, 'Held list'),
    h('p', { class: 'dm-pe-bar' }, 'Gate'),
    h('p', { class: 'dm-pe-lane dm-pe-lane-work' }, "Sam's work list"),
    h('p', { class: 'dm-pe-token' }, "Jordan's request"));
  const verdict = h('p', { class: 'dm-pe-verdict' });
  const line = h('p', { class: 'dm-pe-verdict dm-pe-line' });
  const info = h('div', { class: 'dm-pe-info' });
  const after = h('div', { class: 'dm-pe-col' });

  replace(stage,
    h('div', { class: 'dm-pe-head' },
      h('h3', null, 'Try your own request'),
      h('p', { class: 'dm-pe-lede' }, 'Change what the buyer filled in, where they are and when they send it. The gate and the clock work it out again.')),
    h('div', { class: 'dm-cols' },
      h('div', { class: 'dm-pe-col' },
        h('div', { class: 'dm-card dm-pe-form' },
          h('h4', { class: 'dm-card-title' }, "The form's checklist"),
          h('ol', { class: 'dm-pe-check' }, items)),
        line,
        h('div', { class: 'dm-card' },
          h('h4', { class: 'dm-card-title' }, 'Sending it'),
          choiceGroup({ id: api.id('zone'), label: 'Where the buyer is', options: L.ZONES, value: s.requester_zone, onChange: set('requester_zone') }).el,
          date.el, time.el)),
      h('div', { class: 'dm-pe-col dm-pe-right' },
        h('div', { class: 'dm-pe-col dm-pe-top' }, gate, verdict),
        h('div', { class: 'dm-card dm-pe-clock' },
          h('h4', { class: 'dm-card-title' }, 'Who picks it up, and when'),
          dial, key, info,
          h('p', { class: 'dm-note' }, L.NO_HOLIDAYS)),
        after)),
    note);
  update(true);

  function update(quiet) {
    const r = L.run(s);
    const need = L.drawingNeeded(s);
    for (const c of L.CHECKLIST) {
      const miss = L.isMissing(c.id, s);
      const optional = c.id == 'drawing' && !need;
      pills[c.id].textContent = optional ? 'Not needed' : miss ? 'Missing' : 'In';
      pills[c.id].className = 'dm-pill' + (optional ? '' : miss ? ' dm-pill-fail' : ' dm-pill-ok');
    }
    pills.hint.textContent = need ? '' : 'Only needed for a job made to a drawing or spec. Attaching is simulated.';
    date.error(s.submitted_date && !L.validDate(s.submitted_date) ? 'Use a real date from 1 Jan 2026 to 31 Dec 2030.' : '');

    const held = r.gate == 'held';
    gate.className = 'dm-pe-gate ' + (held ? 'dm-pe-hold' : 'dm-pe-pass');
    replace(verdict, pill(held ? 'Held' : 'Complete', held ? 'fail' : 'ok'),
      held ? ' ' + r.missing.length + (r.missing.length == 1 ? ' item is' : ' items are') + " missing, so the request stays on the held list. Sam never sees it."
        : " Nothing is missing, so the request passes the gate to Sam's work list.");
    replace(line, pill(held ? 'Held' : 'Complete', held ? 'fail' : 'ok'), ' ' + L.gateLine(r.missing));

    const c = r.clock;
    dial.classList.toggle('dm-pe-off', !c);
    if (c) {
      attrs(hand, { x2: pt(c.perthMinutes / 60, 64)[0], y2: pt(c.perthMinutes / 60, 64)[1] });
      const [x, y] = pt(c.pickupMinutes / 60, 92);
      attrs(pick, { cx: x, cy: y });
      dial.insertBefore(hand, hub);
      dial.insertBefore(pick, hub);
      const ip = L.innerLabelPoints(c.gapHours);
      inner.forEach((t, i) => attrs(t, { x: ip[i][0], y: ip[i][1] }));
      dial.setAttribute('aria-label', '24 hour dial. Outer ring Perth time, inner ring Canberra time, ' + c.gapHours
        + ' hours ahead. Sent ' + c.sentPerth + '. Picked up ' + c.pickupPerth + '.');
      replace(info,
        h('dl', { class: 'dm-dl' }, [
          ['Sent, Canberra', c.sentCanberra], ['Sent, Perth', c.sentPerth], ['Estimator desk', c.deskState],
          ['Pickup, Perth', c.pickupPerth], ['Pickup, Canberra', c.pickupCanberra],
        ].map(([k, v]) => h('div', { class: 'dm-row' }, h('dt', null, k), h('dd', null, v)))),
        h('p', null, c.gap),
        h('p', { class: 'dm-pe-sentence' }, c.sentence));
    } else {
      hand.remove();
      pick.remove();
      dial.setAttribute('aria-label', '24 hour dial, no times shown. ' + r.clockText);
      replace(info, h('p', { class: 'dm-pe-sentence' }, r.clockText + (held ? '' : '.')));
    }

    const m = r.messages[0];
    if (held) {
      replace(after,
        h('ul', { class: 'dm-pe-miss', 'aria-label': 'Missing' }, r.missing.map((x) => h('li', null, x))),
        h('div', { class: 'dm-thread' },
          h('div', { class: 'dm-msg dm-msg-in' }, h('p', { class: 'dm-msg-meta' }, 'On screen, after pressing send'), h('p', { class: 'dm-msg-text' }, m.text))),
        h('p', { class: 'dm-note' }, (r.reminder.ms ? 'One reminder on ' + L.at(L.PERTH, r.reminder.ms) + ', ' : 'One reminder the next weekday at 8:00 am Perth time, ')
          + 'then closed after 5 weekdays if still held (example values).'));
    } else {
      replace(after,
        h('div', { class: 'dm-thread' },
          h('div', { class: 'dm-msg dm-msg-in' },
            h('p', { class: 'dm-msg-meta' }, m.id == 'confirmation_phone' ? 'Phone call to Jordan (described, not placed)' : 'Email to Jordan'),
            h('p', { class: 'dm-msg-text' }, m.text))),
        h('div', { class: 'dm-card' }, h('h4', { class: 'dm-card-title' }, "Sam's task list"), h('p', null, r.task)));
    }

    if (!quiet) {
      api.announce(held ? 'Held. Missing: ' + L.joinList(r.missing) + '.' : 'Complete. ' + (c ? c.sentence : L.CLOCK_NO_TIME + '.'));
    }
  }
});
