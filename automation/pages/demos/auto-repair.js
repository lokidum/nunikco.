// Mechanic worked example: DOM wiring. The working out is all in auto-repair.logic.js.
// The visitor steps the booking along its state track, one event at a time.
import { button, choiceGroup, field, h, message, mount, pill, replace } from './kit.js';
import * as L from './auto-repair.logic.js';

const TONE = { customer_confirmed: 'ok', confirmed: 'ok', requested: 'wait', reminded: 'wait', offered_alternative: 'wait', rebook_requested: 'wait' };
const SPUR = { offered_alternative: 1, rebook_requested: 1 };

mount('auto-repair', (root, api) => {
  const s = { ...L.DEFAULTS };
  let r = null;
  let pos = 0;
  const note = api.stage.querySelector(':scope > .dm-note');
  const card = h('div', { class: 'dm-card dm-ar-result', tabindex: '-1' });
  const track = h('div', { class: 'dm-ar-trackwrap' });
  const where = h('p', { class: 'dm-ar-where' });
  const back = button('Back', () => move(-1), 'ghost');
  const next = button('Next event', () => move(1));

  const set = (key) => (v) => { s[key] = v; update(); };
  const text = (key, label, type, attrs) => field({ id: api.id(key), label, type, value: s[key], attrs, onInput: set(key) });
  const pick = (key, label, options) => choiceGroup({ id: api.id(key), label, options, value: s[key], onChange: set(key) });
  const fields = {
    make: text('make', 'Make', 'text', { maxlength: '40', autocomplete: 'off' }),
    model: text('model', 'Model', 'text', { maxlength: '40', autocomplete: 'off' }),
    year: text('year', 'Year', 'number', { min: '1980', max: '2027', step: '1', inputmode: 'numeric' }),
    preferred_day: text('preferred_day', 'Preferred day', 'date', { min: L.MIN_DAY, max: L.MAX_DAY }),
  };
  const reply = pick('reply', 'What the customer does with the day-before text', L.REPLIES);
  const replyHint = h('p', { class: 'dm-hint' });

  replace(api.stage,
    h('div', { class: 'dm-cols' },
      h('div', { class: 'dm-ar-col' },
        h('h3', null, 'Try your own booking'),
        h('p', { class: 'dm-ar-lede' }, 'The request arrives on Mon 8 Mar 2027. Change anything, then step the booking along its track.'),
        h('div', { class: 'dm-ar-pair' }, fields.make.el, fields.model.el),
        fields.year.el,
        pick('issue', 'What the vehicle needs', L.ISSUES).el,
        fields.preferred_day.el,
        pick('handover', 'Drop off or wait', L.HANDOVERS).el,
        pick('diary', "Workshop diary on that day (the workshop's side, example)", L.DIARY).el,
        reply.el,
        replyHint),
      h('div', { class: 'dm-ar-col' },
        card,
        h('div', { class: 'dm-ar-clock', role: 'group', 'aria-label': 'Move the booking along' }, back, where, next),
        track)),
    note);
  update(true);

  function move(d) {
    pos = Math.max(0, Math.min(r.events.length - 1, pos + d));
    render();
    const e = r.events[pos];
    api.announce('Event ' + (pos + 1) + ' of ' + r.events.length + ', ' + e.when + ': ' + e.title + '. State ' + e.state.replace(/_/g, ' ') + '.');
    // Keep focus on a usable button when one end is reached.
    if (document.activeElement && document.activeElement.disabled) (d > 0 ? back : next).focus();
  }

  function update(quiet) {
    r = L.run(s);
    const bad = r.valid ? [] : L.errorFields(r.error, s);
    for (const k in fields) fields[k].error(bad.includes(k) ? r.error : '');
    if (!r.valid) {
      back.disabled = next.disabled = true;
      where.textContent = 'No timeline';
      replace(card, h('p', { class: 'dm-label' }, 'Request not sent'), h('p', null, r.error));
      replace(track, h('p', { class: 'dm-note' }, 'Nothing is submitted, so the booking has no state yet.'));
      if (!quiet) api.announce(r.error);
      return;
    }
    reply.disable(!r.replyApplies);
    replyHint.textContent = r.replyApplies ? '' : 'No effect: an offered day has no day-before text until the customer accepts.';
    // A change shows where the booking ends up; Back steps through it.
    pos = quiet ? 0 : r.events.length - 1;
    render();
    if (!quiet) api.announce('The booking ends in state ' + r.state.replace(/_/g, ' ') + '. ' + (r.booked ? 'Booked for ' + r.booked : 'Offered ' + r.alternative) + '.');
  }

  function render() {
    const e = r.events[pos];
    const n = r.events.length;
    back.disabled = pos == 0;
    next.disabled = pos == n - 1;
    where.textContent = 'Event ' + (pos + 1) + ' of ' + n;
    replace(card,
      h('p', { class: 'dm-label' }, 'Where the booking is now'),
      h('p', { class: 'dm-ar-big' }, e.when),
      h('p', { class: 'dm-ar-pills' }, 'State: ', pill(e.state, TONE[e.state])),
      h('dl', { class: 'dm-dl' }, [
        ['Vehicle', r.vehicle],
        ['Booked as', r.bookedAs],
        ['Handover', r.handoverText],
        // R5: a request is not a booking, so nothing is booked or scheduled until a later state.
        ...(e.state == 'requested' ? [['Preferred day', r.preferred], ['Day-before text', L.NOT_SCHEDULED]]
          : [r.booked ? ['Booked day', r.booked] : ['Offered instead', r.alternative],
            ['Day-before text', r.dayBefore || 'None until the customer accepts']]),
      ].map(([k, v]) => h('div', { class: 'dm-row' }, h('dt', null, k), h('dd', null, v)))));

    const reached = r.events.slice(0, pos + 1);
    replace(track, h('ol', { class: 'dm-ar-track', 'aria-label': "The booking's state track" }, L.STATES.map((st) => {
      const mine = reached.filter((x) => x.state == st);
      const onPath = r.path.includes(st);
      const now = e.state == st;
      const cls = 'dm-ar-stop' + (SPUR[st] ? ' dm-ar-spur' : '') + (mine.length ? ' dm-ar-on' : onPath ? ' dm-ar-next' : ' dm-ar-off') + (now ? ' dm-ar-now' : '');
      const kids = [h('p', { class: 'dm-ar-state' }, st)];
      if (!mine.length) kids.push(h('p', { class: 'dm-step-text' }, (onPath ? 'Next on this path. ' : 'Not on this path. ') + L.STATE_NOTES[st] + '.'));
      for (const x of mine) {
        kids.push(h('p', { class: 'dm-step-when' }, x.when), h('p', { class: 'dm-step-title' }, x.title));
        if (x != e) continue;
        kids.push(h('div', { class: 'dm-ar-token' },
          h('p', { class: 'dm-step-text' }, x.text),
          x.msgs.map(message),
          h('p', { class: 'dm-ar-staff' }, h('strong', null, 'Workshop sees: '), x.staff),
          x.task && h('p', { class: 'dm-ar-staff' }, h('strong', null, 'Office task: '), x.task)));
      }
      return h('li', { class: cls, 'aria-current': now && 'step' }, kids);
    })));
  }
});
