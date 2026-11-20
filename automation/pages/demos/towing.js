// Towing worked example: DOM wiring. The flow itself is in towing.logic.js.
import { button, choiceGroup, h, message, mount, phone, pill, replace } from './kit.js';
import * as L from './towing.logic.js';

const Q = L.QUESTIONS;
const STEP = ['Question 1, always first', 'Question 2', 'Question 3', 'Question 4'];
const EXIT = {
  safety: 'Can end here: not safe or someone hurt, a suburb outside the area, or a suburb that is not listed.',
  vehicle: 'Can end here: a truck or bus, which Example Towing does not tow.',
};
const TONE = { danger: 'fail', handover_area: 'fail', handover_unlisted: 'wait', handover_vehicle: 'fail', dispatch_summary: 'ok' };

/** The short check shown next to an answer: what the office learns from it. */
function check(id, v) {
  if (id === 'suburb') {
    const c = L.coverage(v);
    return c.status === 'in' ? pill('In area, ' + c.ring + ' ring', 'ok') : pill(c.status === 'out' ? 'Outside the area' : 'Not listed', 'fail');
  }
  if (id === 'safety') return v === L.DANGER ? pill('Call 000', 'fail') : v === L.LIVE_ROAD ? pill('Priority raised', 'wait') : pill('Normal priority', 'ok');
  if (id === 'vehicle') return L.EQUIPMENT[v] ? pill(L.EQUIPMENT[v], 'ok') : pill('Not towed', 'fail');
  return v === 'Not sure yet' ? pill('Office task added', 'wait') : pill('No office task', 'ok');
}

mount('towing', (root, api) => {
  const ans = {};
  let open = 'suburb';
  let pending = L.DEFAULTS.suburb;
  const map = api.stage.querySelector('.dm-tw-map');
  const note = api.stage.querySelector(':scope > .dm-note');
  const flow = h('ol', { class: 'dm-tw-flow', 'aria-label': 'The questions, in the order they are asked' });
  const side = h('div', { class: 'dm-tw-col' });

  replace(api.stage,
    h('div', { class: 'dm-cols' },
      h('div', { class: 'dm-tw-col' },
        h('h3', null, 'Answer as the caller'),
        h('p', { class: 'dm-tw-lede' }, 'Pick an answer and confirm it. Any answer can end the flow, and the office screen fills in as you go.'),
        flow),
      side),
    note);
  render();

  function mark(v) {
    for (const g of map.querySelectorAll('.dm-tw-sub')) g.classList.toggle('dm-tw-on', g.getAttribute('data-sub') === v);
  }

  function confirm() {
    ans[open] = pending;
    const r = L.run(ans);
    open = r.ending ? null : r.next;
    pending = open && (ans[open] || L.DEFAULTS[open]);
    render(true);
    api.announce(r.ending
      ? 'Ended: ' + L.ENDING_LABEL[r.ending] + '. ' + (r.job ? 'Job ' + L.REF + ' created.' : 'No job created.')
      : 'Next question: ' + Q.find((q) => q.id === open).label);
  }

  function change(id) {
    open = id;
    pending = ans[id];
    render(true);
    api.announce('Change your answer: ' + Q.find((q) => q.id === id).label);
  }

  function restart() {
    for (const k in ans) delete ans[k];
    open = 'suburb';
    pending = L.DEFAULTS.suburb;
    render(true);
    api.announce('New caller. First question: Where are you?');
  }

  function render(moveFocus) {
    const at = open ? Q.findIndex((q) => q.id === open) : Q.length;
    const part = {};
    for (const q of Q.slice(0, at)) part[q.id] = ans[q.id];
    const r = L.run(part);
    const items = [];
    Q.forEach((q, i) => {
      const head = [h('p', { class: 'dm-label' }, STEP[i])];
      if (q.id === open) {
        mark(q.id === 'suburb' ? pending : '');
        const g = choiceGroup({
          id: api.id(q.id),
          label: q.label,
          options: L.OPTIONS[q.id],
          value: pending,
          onChange: (v) => { pending = v; if (q.id === 'suburb') mark(v); },
        });
        items.push(h('li', { class: 'dm-tw-gate dm-tw-now', 'aria-current': 'step' }, head, g.el,
          q.id === 'suburb' && map, EXIT[q.id] && h('p', { class: 'dm-tw-exit' }, EXIT[q.id]),
          h('p', { class: 'dm-tw-go' }, button('Confirm answer', confirm))));
      } else if (i < at && r.asked.includes(q.id)) {
        items.push(h('li', { class: 'dm-tw-gate dm-tw-done' }, head,
          h('p', { class: 'dm-tw-q' }, q.label),
          h('p', { class: 'dm-tw-a' }, ans[q.id], ' ', check(q.id, ans[q.id])),
          h('p', { class: 'dm-tw-go' }, h('button', {
            type: 'button', class: 'dm-btn dm-btn-ghost', 'aria-label': 'Change the answer to: ' + q.label, onclick: () => change(q.id),
          }, 'Change'))));
      } else {
        items.push(h('li', { class: 'dm-tw-gate dm-tw-later' + (r.ending ? ' dm-tw-skip' : '') }, head,
          h('p', { class: 'dm-tw-q' }, q.label),
          h('p', { class: 'dm-tw-exit' }, r.ending ? 'Not asked: the flow ended above.' : 'Asked once the question above is answered.')));
      }
      if (r.ending && r.asked[r.asked.length - 1] === q.id) items.push(end(r));
    });
    replace(flow, items);
    replace(side, board(r), sms(r), r.job && driver());
    if (moveFocus) {
      const t = flow.querySelector('.dm-tw-now [aria-checked=true]') || flow.querySelector('.dm-tw-end');
      if (t) t.focus();
    }
  }

  function end(r) {
    const job = r.job;
    const screen = r.messages.find((m) => m.channel.startsWith('On screen'));
    return h('li', { class: 'dm-tw-end ' + (job ? 'dm-tw-end-ok' : 'dm-tw-end-stop'), tabindex: '-1' },
      h('p', { class: 'dm-label' }, 'Where the enquiry ended'),
      h('p', { class: 'dm-tw-q' }, L.ENDING_LABEL[r.ending], ' ', pill(job ? 'Job created' : 'No job created', TONE[r.ending])),
      screen && message({ meta: 'On the caller\'s screen', text: screen.text }),
      job && h('p', null, 'Job ' + L.REF + ' is created. The caller gets a text, the office gets the summary and the driver gets the note.'),
      r.tasks.map((t) => h('p', { class: 'dm-tw-a' }, 'Office task: ' + t)),
      h('p', { class: 'dm-tw-go' }, button('Start a new caller', restart, 'ghost')));
  }

  function board(r) {
    const b = r.board;
    const wait = r.ending ? 'Not asked' : 'Waiting';
    const val = (v) => h('dd', v ? null : { class: 'dm-tw-wait' }, v || wait);
    const row = (label, v) => h('div', { class: 'dm-row' }, h('dt', null, label), val(v));
    // Priority and arrival range belong to a job, so an ending without one leaves them unset.
    const jobRow = (label, v) => h('div', { class: 'dm-row' }, h('dt', null, label),
      r.ending && !r.job ? h('dd', { class: 'dm-tw-wait' }, 'Not set, no job created') : val(v));
    const line = r.messages.find((m) => m.id === 'office_summary');
    return h('div', { class: 'dm-card dm-tw-board' },
      h('h4', { class: 'dm-card-title' }, 'Office screen'),
      h('dl', { class: 'dm-dl' },
        row('Job reference', r.job ? L.REF : r.ending ? 'None, no job created' : 'Created at the end'),
        row('Suburb', b.suburb_line),
        jobRow('Priority', b.priority),
        row('Equipment', b.equipment),
        row('Destination', b.destination_line),
        jobRow('Arrival range', b.arrival_range && b.arrival_range + L.ETA_NOTE),
        row('Office tasks', r.tasks.join('; ') || (r.ending ? 'None' : ''))),
      line && [h('p', { class: 'dm-label' }, 'The summary line'), h('p', { class: 'dm-tw-line' }, line.text)]);
  }

  function sms(r) {
    const m = r.messages.find((x) => x.channel.endsWith('SMS'));
    return m && phone({ title: L.BUSINESS, label: 'The caller\'s phone (example)' },
      message({ meta: 'SMS, would be sent straight away', text: m.text }));
  }

  function driver() {
    return h('div', { class: 'dm-card dm-tw-driver' },
      h('h4', { class: 'dm-card-title' }, 'Driver screen'),
      h('p', { class: 'dm-label' }, 'Driver note'),
      h('p', null, L.MESSAGES.driver_note),
      h('p', { class: 'dm-note' }, L.OTHER_STATES));
  }
});
