// Pest control worked example: DOM wiring. All the working out is in pest-control.logic.js.
import { button, choiceGroup, field, h, message, mount, phone, pill, replace, steps, summary, todayISO } from './kit.js';
import * as L from './pest-control.logic.js';

const TONE = { booked: 'ok', reminded: 'wait', rescheduled: 'wait', lapsed: 'fail', opted_out: 'fail' };

mount('pest-control', (root, api) => {
  const s = { ...L.DEFAULTS };
  let more = [];
  const today = todayISO();
  const out = h('div', { class: 'dm-pc-col' });
  const note = api.stage.querySelector(':scope > .dm-note');

  const set = (key) => (v) => { s[key] = v; more = []; update(); };
  const pick = (key, label, options) => choiceGroup({ id: api.id(key), label, options, value: s[key], onChange: set(key) });
  const reply = pick('reply', 'What the customer does', L.REPLIES);
  const replyHint = h('p', { class: 'dm-hint' });
  const last = field({
    id: api.id('last'),
    label: 'Date of last treatment',
    type: 'date',
    value: s.last,
    attrs: { min: L.MIN_DATE, max: L.MAX_DATE },
    onInput: set('last'),
  });

  replace(api.stage,
    h('div', { class: 'dm-cols' },
      h('div', { class: 'dm-pc-col' },
        h('h3', null, 'Try your own customer'),
        h('p', { class: 'dm-pc-lede' }, 'Change any input to work every date and text out again.'),
        pick('pest', 'Pest treated', L.PESTS).el,
        pick('property', 'Property type', L.PROPERTIES).el,
        last.el,
        pick('interval', 'Service interval (example values, the business sets its own)', L.INTERVALS).el,
        pick('consent', 'Customer agreed to text reminders when booking', L.CONSENTS).el,
        reply.el,
        replyHint),
      out),
    note);
  update(true);

  function update(quiet, focusNext) {
    const noConsent = s.consent !== 'Agreed';
    reply.disable(noConsent);
    replyHint.textContent = noConsent ? 'Ignored: with no consent there is no text to reply to.' : '';
    const r = L.run(s, more);
    last.error(r.error);
    if (r.error) {
      replace(out, h('div', { class: 'dm-card' }, h('p', null, r.error)));
      if (!quiet) api.announce(r.error);
      return;
    }
    render(r, focusNext);
    if (focusNext) (out.querySelector('.dm-pc-next button') || out.firstChild).focus();
    if (!quiet) {
      api.announce('Next due date ' + L.day(r.sched.due) + '. State: ' + L.stateLabel(r.state) + '.'
        + (r.chosen ? ' Booked for ' + L.slotText(r.chosen) + '.' : ''));
    }
  }

  function render(r, followUp) {
    const past = r.sched.due < today ? L.stateOn(r.sched, today) : null;
    const kids = [
      h('div', { class: 'dm-card dm-pc-result', tabindex: '-1' },
        h('p', { class: 'dm-label' }, 'Next due date'),
        h('p', { class: 'dm-pc-big' }, L.day(r.sched.due)),
        h('p', { class: 'dm-pc-state' }, 'State: ', pill(L.stateLabel(r.state), TONE[r.state])),
        h('p', { class: 'dm-note' }, 'The reminder goes to ' + r.recipient + '.'),
        r.certificate && h('p', { class: 'dm-note' }, 'Property record: ' + r.certificate),
        past ? h('p', { class: 'dm-note' }, 'This due date has passed. With no reply, the loop would be ' + past + ' today.') : null),
      phone({ title: 'Example Pest Control', label: r.name + "'s phone (example)" }, r.messages.map(message)),
    ];
    if (r.state === 'rescheduled') {
      const id = api.id('next');
      kids.push(h('div', { class: 'dm-pc-next', role: 'group', 'aria-labelledby': id },
        h('p', { id, class: 'dm-label' }, 'Then ' + r.name + ' replies'),
        r.options.map((o, i) => button((i + 1) + ': ' + L.slotText(o), () => { more = more.concat(i + 1); update(false, true); }, 'ghost')),
        button('4: another week', () => { more = more.concat(4); update(false, true); }, 'ghost')));
    }
    kids.push(steps(r.events));
    if (r.tasks.length) {
      kids.push(summary({
        title: 'Office tasks',
        rows: r.tasks.map((t) => [t.date ? L.day(t.date) : 'When the booking is made', t.text]),
      }));
    }
    replace(out, kids);
    // The phone is rebuilt at the top, so the reminder text shows first. Only after a
    // follow-up reply button does it scroll to the newest message, the one just added.
    if (followUp) {
      const screen = out.querySelector('.dm-phone-screen');
      screen.scrollTop = screen.scrollHeight;
    }
  }
});
