// Brisbane worked example: DOM wiring for the disrupted-day schedule board.
// All the working out is in brisbane.logic.js.
import { choiceGroup, h, mount, pill, replace } from './kit.js';
import * as L from './brisbane.logic.js';

mount('brisbane', (root, api) => {
  const s = { ...L.DEFAULTS };
  const stage = api.stage;
  // Lines that read the same live and static: moved from the snapshot, not retyped.
  const replyNote = stage.querySelector('.dm-bz-side > .dm-note');
  const decision = stage.querySelector('.dm-bz-head > .dm-bz-line');
  const tail = stage.querySelector(':scope > .dm-bz-line');

  const pick = (key, label, options) => choiceGroup({
    id: api.id(key), label, options, value: s[key],
    onChange: (v) => { s[key] = v; update(); },
  }).el;

  const sw = h('button', { type: 'button', role: 'switch', id: api.id('status'), class: 'dm-bz-switch', onclick: toggle },
    h('span', { class: 'dm-bz-knob' }), 'Mark this day as disrupted');
  const title = h('h4');
  const status = h('span');
  const lanes = h('div', { class: 'dm-bz-lanes' });
  const out = h('div', { class: 'dm-bz-out' });

  replace(stage,
    h('div', { class: 'dm-card dm-bz-controls' },
      h('h3', null, 'Try a different day'),
      h('div', { class: 'dm-bz-pickers' },
        pick('day', 'Day (example dates)', L.DAYS.map((d) => ({ value: d, label: L.dayLabel(d) + ' ' + d.slice(0, 4) }))),
        pick('extent', 'How long it lasts', L.EXTENTS),
        pick('technician_b', 'Technician B', L.TECH_B),
        pick('reason', 'Reason used in the message', L.REASONS),
        pick('load', 'How full the next three working days already are (example)', L.LOADS))),
    h('div', { class: 'dm-bz-board' },
      h('div', { class: 'dm-bz-dayhead' }, title, status),
      h('div', { class: 'dm-bz-status' }, h('p', { class: 'dm-label' }, 'Day status'), sw),
      decision,
      lanes),
    out,
    tail);
  update(true);

  // Marking the day: affected cards are marked first, then they slide to their new places.
  function toggle() {
    s.day_status = s.day_status == 'Disrupted' ? 'Normal' : 'Disrupted';
    if (s.day_status == 'Disrupted' && !api.reducedMotion) {
      const r = L.run(s);
      const hit = new Set(r.placed.map((j) => j.id));
      lanes.querySelectorAll('[data-job]').forEach((e) => { if (hit.has(e.dataset.job)) e.classList.add('dm-bz-hit'); });
      sw.setAttribute('aria-checked', 'true');
      api.later(() => update(), 500);
    } else update();
  }

  function update(quiet) {
    const r = L.run(s);
    const first = {};
    if (!quiet && !api.reducedMotion) stage.querySelectorAll('[data-job]').forEach((e) => { first[e.dataset.job] = e.getBoundingClientRect(); });
    render(r);
    for (const e of stage.querySelectorAll('[data-job]')) {
      const f = first[e.dataset.job];
      if (!f || !e.animate) continue;
      const l = e.getBoundingClientRect();
      const dx = f.left - l.left;
      const dy = f.top - l.top;
      if (dx || dy) e.animate([{ transform: 'translate(' + dx + 'px,' + dy + 'px)' }, { transform: 'none' }], { duration: 450, easing: 'cubic-bezier(.2,.7,.2,1)' });
    }
    if (quiet) return;
    api.announce(r.disrupted
      ? r.oldDay + ' marked disrupted. ' + r.placed.length + ' jobs affected, ' + (r.placed.length - r.tray.length) + ' placed, '
        + r.tray.length + ' in the phone call tray, ' + r.messages.length + ' messages drafted.'
      : r.oldDay + ' is a normal day. Nothing moves and no messages are drafted.');
  }

  function render(r) {
    const on = r.disrupted;
    sw.setAttribute('aria-checked', on);
    title.textContent = L.dayLabel(r.s.day) + ' ' + r.s.day.slice(0, 4) + ': the day marked';
    replace(status, pill(on ? 'Disrupted' : 'Normal', on ? 'fail' : 'ok'));

    replace(lanes, L.TECHS.map((t) => h('div', { class: 'dm-bz-lane' },
      h('p', { class: 'dm-label' }, L.laneLabel(t, r)),
      h('ul', { class: 'dm-bz-jobs' }, r.jobs.filter((j) => j.tech == t).map((j) => h('li', {
        class: 'dm-bz-job' + (j.affected ? ' dm-bz-gone' : ''),
        'data-job': j.affected ? null : j.id,
      },
      h('p', { class: 'dm-bz-time' }, L.clock(j.start) + ', ' + j.hours + ' h, ' + j.type),
      h('p', { class: 'dm-bz-name' }, j.name + ', ' + j.suburb),
      h('p', { class: 'dm-bz-svc' }, j.service),
      on && h('p', { class: 'dm-bz-fate' }, ...fate(j))))))));

    const chip = (j, extra) => h('p', { class: 'dm-bz-chip' + (j.consent && j.newTech ? '' : ' dm-bz-chip-call'), 'data-job': j.id },
      j.name + ', ' + j.hours + '\u00a0h, ' + j.window + (j.consent ? '' : ' (office phones)') + (extra || ''));
    const tasks = r.tasks.map((t) => h('li', null, t.task));

    replace(out,
      h('div', { class: 'dm-bz-next' },
        h('h4', null, 'The next three working days'),
        r.skipped.map((x) => h('p', { class: 'dm-note' }, L.dayLabel(x.date) + ' is skipped: ' + x.why + ', an example public holiday.')),
        legend(),
        h('ol', { class: 'dm-bz-days' }, r.days.map((d, n) => h('li', { class: 'dm-bz-day' },
          h('p', { class: 'dm-label' }, 'Working day ' + (n + 1) + ': ' + r.dayLabels[n]),
          h('div', { class: 'dm-bz-cells' }, L.TECHS.map((t) => {
            const booked = L.HOURS_PER_DAY - r.before[n][t];
            const spare = r.after[n][t];
            const moved = L.HOURS_PER_DAY - booked - spare;
            const segs = [...'b'.repeat(booked) + 'm'.repeat(moved) + 's'.repeat(spare)];
            return h('div', { class: 'dm-bz-cell' },
              h('p', { class: 'dm-bz-tech' }, 'Tech ' + t),
              h('span', { class: 'dm-bz-bar', role: 'img', 'aria-label': booked + ' hours already booked, ' + moved + ' moved in, ' + spare + ' spare, of 6' },
                segs.map((c) => h('i', { class: 'dm-bz-seg dm-bz-seg-' + c }))),
              h('p', { class: 'dm-bz-spare' }, spare + '\u00a0h spare' + (moved ? ', ' + moved + '\u00a0h moved in' : '')),
              r.placed.filter((j) => j.dayIndex == n && j.newTech == t).map((j) => chip(j)));
          })))))),
      on && h('div', { class: 'dm-bz-tray' },
        h('p', { class: 'dm-label' }, 'Needs a phone call'),
        r.tray.length ? r.tray.map((j) => chip(j, ', ' + j.suburb)) : h('p', { class: 'dm-note' }, 'Empty: every affected job found a day.')),
      on ? h('div', { class: 'dm-cols' },
        h('div', { class: 'dm-bz-msgs' },
          h('h4', null, 'Drafted messages (' + r.messages.length + '), one per customer with text consent'),
          r.messages.length
            ? h('ol', { class: 'dm-thread' }, r.messages.map((m) => h('li', { class: 'dm-msg dm-msg-in' },
              h('p', { class: 'dm-msg-meta' }, 'SMS to ' + m.name + ', would be sent'),
              h('p', { class: 'dm-msg-text' }, m.text))))
            : h('p', { class: 'dm-note' }, 'None.')),
        h('div', { class: 'dm-bz-side' },
          h('div', { class: 'dm-card' },
            h('h4', { class: 'dm-card-title' }, 'Office tasks'),
            tasks.length ? h('ul', { class: 'dm-bz-tasks' }, tasks) : h('p', { class: 'dm-note' }, 'None.')),
          replyNote))
        : h('p', { class: 'dm-note' }, 'Normal day: nothing moves, no messages are drafted and the office gets no tasks.'));
  }

  function fate(j) {
    const f = L.fateOf(j);
    return [pill(f.label, f.tone), f.text];
  }
});

// The key for the spare-hours bars. Same markup in the static example.
function legend() {
  const key = (c, text) => h('span', { class: 'dm-bz-key' }, h('i', { class: 'dm-bz-seg dm-bz-seg-' + c }), text);
  return h('p', { class: 'dm-bz-legend' }, key('b', 'already booked'), key('m', 'moved in'), key('s', 'spare'));
}
