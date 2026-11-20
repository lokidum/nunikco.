// Removalist worked example: DOM wiring. All the working out is in removalists.logic.js.
// Controls are built once (so focus stays put); only the tallies and the summary are redrawn.
import { button, choiceGroup, copyText, field, h, message, mount, pill, replace } from './kit.js';
import * as L from './removalists.logic.js';

const TONE_HINT = { '': 'No flag', note: 'Note', check: 'Check' };
const PILL = { incomplete: 'fail', ready: 'ok', confirm: 'wait', photos: 'wait' };
const ZONES = [['0 checks', 'Ready to quote'], ['1 or 2', 'Confirm first'], ['3 or more', 'Photos first']];
const ZONE_OF = { ready: 0, confirm: 1, photos: 2 };

mount('removalists', (root, api) => {
  const s = structuredClone(L.DEFAULTS);
  const note = api.stage.querySelector(':scope > .dm-note');
  const out = h('div', { class: 'dm-rm-col' });
  const tally = h('p', { class: 'dm-rm-tally' });
  const nums = {};
  const ends = {};
  let seen = null;

  // Rooms: one tile per category with minus and plus.
  const roomTile = (r) => {
    const id = api.id('room-' + r.id);
    const n = h('span', { class: 'dm-rm-n', id: id + '-n' });
    const press = (d) => () => {
      const before = s.rooms[r.id];
      s.rooms[r.id] = L.stepCount(before, d);
      update(s.rooms[r.id] == before ? r.label + ' stays at ' + before + '. ' : r.label + ': ' + s.rooms[r.id] + '. ');
    };
    nums[r.id] = { n, minus: null, plus: null };
    nums[r.id].minus = h('button', { type: 'button', class: 'dm-rm-step', 'aria-label': 'One fewer: ' + r.label, 'aria-describedby': id + '-n', onclick: press(-1) }, '−');
    nums[r.id].plus = h('button', { type: 'button', class: 'dm-rm-step', 'aria-label': 'One more: ' + r.label, 'aria-describedby': id + '-n', onclick: press(1) }, '+');
    return h('div', { class: 'dm-rm-room', role: 'group', 'aria-labelledby': id },
      h('p', { class: 'dm-rm-rname', id }, r.label),
      h('div', { class: 'dm-rm-count' }, nums[r.id].minus, n, nums[r.id].plus));
  };
  const total = h('span', { class: 'dm-rm-n' });

  // Bulky items: toggle buttons, output follows option order (R7).
  const bulky = L.BULKY.map((b) => h('button', {
    type: 'button',
    class: 'dm-rm-item',
    'aria-pressed': String(s.bulky.includes(b)),
    onclick: (e) => {
      const on = !s.bulky.includes(b);
      s.bulky = on ? s.bulky.concat(b) : s.bulky.filter((x) => x != b);
      e.currentTarget.setAttribute('aria-pressed', String(on));
      update(b + (on ? ' ticked. ' : ' unticked. '));
    },
  }, b));

  // Each end of the move: access and parking, each option tagged with the flag it raises.
  const endCard = (e) => {
    const pick = (kind, opts, tones, label) => choiceGroup({
      id: api.id(e.key + '-' + kind),
      label,
      options: opts.map((o, i) => ({ value: o, label: o, hint: TONE_HINT[tones[i]] })),
      value: s[e.key + '_' + kind],
      onChange: (v) => { s[e.key + '_' + kind] = v; update(e.label + ': ' + v + '. '); },
    }).el;
    ends[e.key] = h('span', { class: 'dm-rm-endtally' });
    return h('div', { class: 'dm-rm-end' },
      h('div', { class: 'dm-rm-endhead' }, h('h4', null, e.label), ends[e.key]),
      pick('level', L.LEVELS, L.LEVEL_TONE, e.label + ': access to the home'),
      pick('parking', L.PARKING, L.PARKING_TONE, e.label + ': truck parking'));
  };

  const date = field({
    id: api.id('date'),
    label: 'Move date',
    type: 'date',
    value: s.move_date,
    attrs: { min: L.MIN_DATE, max: L.MAX_DATE },
    onInput: (v) => { s.move_date = v; update(''); },
  });
  const pick = (key, label, options) => choiceGroup({
    id: api.id(key), label, options, value: s[key], onChange: (v) => { s[key] = v; update(label + ': ' + v + '. '); },
  }).el;
  const bulkyLabel = api.id('bulky');

  replace(api.stage,
    h('div', { class: 'dm-rm-head' },
      h('h3', null, 'Build a brief of your own'),
      h('p', { class: 'dm-rm-lede' }, 'Change any count, tick or answer. The flags and the summary are worked out again as you go.'),
      tally),
    h('div', { class: 'dm-cols' },
      h('div', { class: 'dm-rm-col' },
        h('p', { class: 'dm-label' }, 'Rooms'),
        h('div', { class: 'dm-rm-rooms' }, L.ROOMS.map(roomTile),
          h('div', { class: 'dm-rm-room dm-rm-total' }, h('p', { class: 'dm-rm-rname' }, 'Total rooms'), h('div', { class: 'dm-rm-count' }, total))),
        h('p', { class: 'dm-label', id: bulkyLabel }, 'Bulky items'),
        h('div', { class: 'dm-rm-bulky', role: 'group', 'aria-labelledby': bulkyLabel }, bulky),
        h('div', { class: 'dm-rm-route' }, endCard(L.ENDS[0]), h('p', { class: 'dm-rm-truck' }, 'Example Removals truck'), endCard(L.ENDS[1])),
        date.el,
        pick('flex', 'How far the date can move', L.FLEX),
        pick('tied', 'Date tied to a settlement or lease end', L.TIED)),
      out),
    note);
  update('', true);

  function update(lead, quiet) {
    for (const r of L.ROOMS) {
      const v = s.rooms[r.id];
      nums[r.id].n.textContent = v;
      nums[r.id].minus.setAttribute('aria-disabled', String(v <= 0));
      nums[r.id].plus.setAttribute('aria-disabled', String(v >= L.MAX_ROOMS));
    }
    total.textContent = L.totalRooms(s.rooms);
    for (const e of L.ENDS) {
      const f = ['level', 'parking'].map((k) => L.accessFlag(e.key, k, s[e.key + '_' + k])).filter(Boolean);
      const c = f.filter((x) => x.severity == 'check').length;
      ends[e.key].textContent = L.countLine(c, f.length - c);
    }
    const r = L.run(s);
    date.error(L.validDate(s.move_date) ? '' : L.MISSING_DATE);
    tally.textContent = r.tier == 'incomplete'
      ? 'Brief incomplete: ' + r.missing.length + ' thing' + (r.missing.length == 1 ? '' : 's') + ' missing.'
      : L.countLine(r.check_count, r.note_count) + '. ' + r.verdict + '.';
    render(r);
    if (!quiet) api.announce(lead + tally.textContent);
  }

  function render(r) {
    const head = [h('p', { class: 'dm-label' }, 'Move summary for the estimator'), h('p', { class: 'dm-rm-verdict' }, r.verdict)];
    if (r.tier == 'incomplete') {
      seen = null;
      replace(out, h('div', { class: 'dm-card dm-rm-sheet' }, head,
        h('p', { class: 'dm-rm-state' }, pill('Brief incomplete', PILL.incomplete)),
        h('ul', { class: 'dm-rm-missing' }, r.missing.map((m) => h('li', null, m))),
        h('p', { class: 'dm-note' }, 'The customer sees what is missing. The brief is not sent, and no flags or message are made.')));
      return;
    }
    const was = seen;
    seen = new Set(r.flags.map((f) => f.text));
    const zone = ZONE_OF[r.tier];
    const status = h('p', { class: 'dm-note', role: 'status' });
    replace(out,
      h('div', { class: 'dm-card dm-rm-sheet' }, head,
        h('ol', { class: 'dm-rm-gauge' }, ZONES.map(([n, t], i) => h('li', {
          class: 'dm-rm-zone' + (i == zone ? ' dm-rm-on' : ''),
          'aria-current': i == zone && 'true',
        }, h('span', { class: 'dm-rm-zn' }, n), ' ' + t))),
        h('p', { class: 'dm-rm-state' }, pill(L.STATE_LABELS[r.state], PILL[r.tier]), ' ',
          h('span', null, L.countLine(r.check_count, r.note_count))),
        h('dl', { class: 'dm-dl' }, [
          ['Rooms', r.rooms_line], ['Total rooms', r.total_rooms],
          ['Bulky items', r.bulky.length ? r.bulky.join(', ') : 'None listed'], ['Move date', r.move_date_display],
        ].map(([k, v]) => h('div', { class: 'dm-row' }, h('dt', null, k), h('dd', null, v)))),
        h('p', { class: 'dm-label' }, 'Flags, in order'),
        r.flags.length
          ? h('ul', { class: 'dm-rm-flags' }, r.flags.map((f) => h('li', {
            class: 'dm-rm-flag' + (f.severity == 'check' ? ' dm-rm-flag-check' : '') + (was && !was.has(f.text) ? ' dm-rm-new' : ''),
          }, h('span', { class: 'dm-rm-sev' }, f.severity == 'check' ? 'Check' : 'Note'), ' ' + f.text)))
          : h('p', { class: 'dm-note' }, 'No flags: nothing to check or note.')),
      h('div', { class: 'dm-thread' }, message({ meta: 'Email to ' + L.FIRST_NAME + ', would be sent', text: r.message })),
      h('div', { class: 'dm-rm-copy' },
        button('Copy the summary', () => copyText(L.summaryText(r)).then((ok) => {
          status.textContent = ok ? 'Summary copied.' : 'Copying did not work here. Select the text and copy it.';
        }), 'ghost'),
        status));
  }
});
