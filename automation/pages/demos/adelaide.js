// Adelaide worked example: DOM wiring. All the working out is in adelaide.logic.js.
// The message is built from four colour-keyed parts; focusing a control lights up the part it feeds.
import { button, choiceGroup, field, h, message, mount, pill, replace } from './kit.js';
import * as L from './adelaide.logic.js';

const TONE = { composing: 'wait', opened: 'wait', sent: 'ok', not_sent: 'fail' };

mount('adelaide', (root, api) => {
  const s = { ...L.DEFAULTS };
  let actions = [];
  const keep = (sel) => api.stage.querySelector(sel);
  // Lines that are the same in static and live are moved from the snapshot.
  const note = keep(':scope > .dm-note');
  const linkCode = keep('.dm-ad-code');
  const key = keep('.dm-ad-key');
  const whyCar = keep('.dm-ad-col .dm-field:nth-of-type(2) .dm-hint');
  const pkgHint = keep('.dm-ad-col .dm-field .dm-hint');

  const set = (k) => (v) => { s[k] = v; actions = []; update(k); };
  const pick = (k, label, options, cls) => {
    const g = choiceGroup({ id: api.id(k), label, options, value: s[k], onChange: set(k) });
    g.el.dataset.feeds = k === 'day' ? '3' : '2';
    if (cls) g.group.classList.add(cls);
    return g;
  };
  const pkg = pick('pkg', '1. Lesson package', L.PACKAGES.map((p) => ({
    value: p.value, label: p.label, hint: p.lessons + (p.lessons > 1 ? ' lessons, $' : ' lesson, $') + p.price })), 'dm-ad-pk');
  const name = field({ id: api.id('name'), label: 'First name (optional)', value: s.name,
    attrs: { maxlength: String(L.NAME_MAX), autocomplete: 'off', spellcheck: 'false' }, onInput: set('name') });
  name.el.dataset.feeds = '1';

  const msg = h('p', { class: 'dm-ad-msg', id: api.id('msg') });
  const len = h('p', { class: 'dm-ad-len' });
  const enc = h('code', { class: 'dm-ad-code' });
  const box = h('div', { class: 'dm-card dm-ad-box' },
    h('p', { class: 'dm-label' }, '5. Read, then send: the message in the WhatsApp text box'), msg, len, key);
  const openBtn = button('Open WhatsApp', () => { actions = ['open']; render(true); });
  const hand = h('div', { class: 'dm-ad-col' });

  replace(api.stage,
    h('div', { class: 'dm-cols' },
      h('div', { class: 'dm-ad-col' },
        h('h3', null, 'Compose your own message'),
        h('p', { class: 'dm-ad-lede' }, 'Change any choice and watch the message rebuild. The coloured part shows what each choice writes.'),
        h('div', { class: 'dm-field' }, pkg.el, pkgHint),
        h('div', { class: 'dm-field' }, pick('trans', '2. Car type', L.CARS, 'dm-ad-seg').el, whyCar),
        pick('suburb', '3. Pick-up suburb', L.SUBURBS).el,
        pick('day', '4. When are you free?', L.DAYS).el,
        name.el),
      h('div', { class: 'dm-ad-col' },
        box,
        h('div', { class: 'dm-ad-link' },
          h('p', { class: 'dm-label' }, 'The link the button would use'), linkCode,
          h('p', { class: 'dm-label' }, 'Encoded message'), enc),
        openBtn,
        hand)),
    note);

  // Light up the part of the message that the focused control writes.
  api.on(root, 'focusin', (e) => {
    const f = e.target.closest && e.target.closest('[data-feeds]');
    box.dataset.hl = f ? f.dataset.feeds : '';
  });
  update();

  function update(changed) {
    const r = L.compose(s, actions);
    replace(msg, r.parts.map((p, i) => [i ? ' ' : null, h('span', { class: 'dm-ad-part', 'data-part': String(i + 1) }, p.text)]));
    len.textContent = r.length + ' characters';
    enc.textContent = r.encoded;
    if (changed) {
      box.dataset.hl = changed === 'name' ? '1' : changed === 'day' ? '3' : '2';
      render(false);
      api.announce('Message updated, ' + r.length + ' characters' + (changed === 'name' && !r.name ? ', greeting is Hi there.' : '.'));
    }
  }

  function render(focus) {
    const r = L.compose(s, actions);
    if (r.state === 'composing') { replace(hand); return; }
    const kids = [];
    const out = r.state === 'opened' ? [] : [message({ side: r.state === 'sent' ? 'out' : 'system',
      meta: 'You press Send (simulated)', text: r.state === 'sent' ? r.message : L.CLOSED_NOTE })];
    if (r.state === 'sent') out.push(message({ side: 'system', text: L.SENT_NOTE }),
      message({ meta: 'The school replies (example times)', text: r.reply }));
    const screen = h('div', { class: 'dm-phone-screen', 'data-lenis-prevent': true }, out);
    if (r.state === 'opened') {
      const ta = h('textarea', { class: 'dm-input dm-ad-ta', readonly: true, rows: '6', id: api.id('ta'), 'aria-describedby': api.id('tanote') });
      ta.value = r.message;
      screen.append(
        h('label', { class: 'dm-label', for: api.id('ta') }, 'Text box (read only here)'), ta,
        h('p', { class: 'dm-hint', id: api.id('tanote') }, 'In WhatsApp you can edit this before sending.'),
        h('div', { class: 'dm-ad-btns' },
          button('Send (simulated)', () => act('send')),
          button('Close without sending', () => act('close'), 'ghost')));
    }
    kids.push(h('div', { class: 'dm-phone', role: 'group', 'aria-label': 'Your phone (example)' },
      h('p', { class: 'dm-phone-bar' }, 'WhatsApp, ' + L.SCHOOL), screen));
    const card = h('div', { class: 'dm-card dm-ad-school', tabindex: '-1' },
      h('h4', { class: 'dm-card-title' }, '6. Reply with two times: what the school sees'),
      h('p', { class: 'dm-ad-state' }, 'State: ', pill(L.STATE_LABEL[r.state], TONE[r.state])),
      r.state === 'sent'
        ? [h('p', { class: 'dm-note' }, 'The office checklist:'), h('ul', { class: 'dm-ad-check' }, r.checklist.map((t) => h('li', null, t)))]
        : h('p', { class: 'dm-note' }, r.state === 'opened' ? 'Nothing yet. The school hears nothing until you press send.' : 'Keep a call button or a short enquiry form beside the WhatsApp one for visitors who never press send.'));
    kids.push(card);
    replace(hand, kids);
    screen.scrollTop = screen.scrollHeight;
    if (focus) (r.state === 'opened' ? hand.querySelector('.dm-ad-btns .dm-btn') : card).focus();
    api.announce(r.state === 'opened' ? 'Chat open with the message in the text box. Nothing is sent yet.'
      : r.state === 'sent' ? L.SENT_NOTE + ' The school replied.' : L.CLOSED_NOTE);
  }

  function act(a) { actions = actions.concat(a); render(true); }
});
