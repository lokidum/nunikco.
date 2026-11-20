// Car detailing worked example: DOM wiring. All the working out is in car-washing.logic.js.
import { button, choiceGroup, h, message, mount, phone, pill, replace, summary } from './kit.js';
import * as L from './car-washing.logic.js';

const TONE = { ok: 'ok', request: 'wait', blocked_area: 'fail', blocked_site: 'fail' };
const TAG_TONE = { 'Can be booked': 'ok', 'Request, office confirms': 'wait', 'Needs a longer slot': 'wait', 'Not available': 'fail' };

function bar(m, slot) {
  // Numbers only, no visitor text: the SVG is parsed from a trusted string.
  const box = h('div', { class: 'dm-cw-barbox' });
  box.innerHTML = '<svg class="dm-cw-bar" viewBox="0 0 480 12" preserveAspectRatio="none" aria-hidden="true" focusable="false">'
    + '<rect class="dm-cw-track" width="480" height="12"/><rect class="dm-cw-fill' + (m > slot ? ' dm-cw-over' : '') + '" width="' + Math.min(m, 480)
    + '" height="12"/><rect class="dm-cw-slot" x="' + (slot - 2) + '" width="4" height="12"/></svg>';
  return box;
}

mount('car-washing', (root, api) => {
  const s = { ...L.DEFAULTS };
  let pick = null;
  let chosen = [];
  let done = false;
  let prev = null;
  let shownService = null;
  let prevTop = null;
  const note = api.stage.querySelector(':scope > .dm-note');

  const set = (k, v) => { s[k] = v; done = false; update(); };
  const group = (k, label, options) => choiceGroup({ id: api.id(k), label, options, value: s[k], onChange: (v) => set(k, v) });
  const gTime = group('time', 'Time available', L.TIMES);
  const gService = group('service', 'Mobile or drop-off', L.SERVICES);
  const gSub = group('suburb', 'Suburb (mobile only)', L.SUBURBS);
  const gSite = group('site', 'What the crew has on site (mobile only)', L.SITES);
  const mob = h('div', { class: 'dm-cw-col' });
  const check = h('div', { class: 'dm-card' });
  const top = h('div', { class: 'dm-cw-col' });
  const list = h('ol', { class: 'dm-cw-list', 'aria-label': 'Packages, best match first' });
  const after = h('div', { class: 'dm-cw-col' });
  // Narrow screens: the cards sit far below the answers, so the pick is repeated right under them.
  const head = h('p', { class: 'dm-cw-head1' });
  const listLabel = h('p', { class: 'dm-label' });

  replace(api.stage,
    h('div', { class: 'dm-cols' },
      h('div', { class: 'dm-cw-col' },
        h('h3', null, 'Describe a car'),
        h('p', { class: 'dm-cw-lede' }, 'Change any answer and the cards re-rank at once.'),
        group('size', 'Vehicle size', L.SIZES).el,
        group('condition', 'Condition', L.CONDITIONS).el,
        h('p', { class: 'dm-hint' }, 'Not sure? Pick the heavier description. The crew checks on arrival.'),
        gTime.el, head, gService.el, mob),
      h('div', { class: 'dm-cw-col' },
        listLabel,
        h('p', { class: 'dm-cw-key' }, 'Each bar is the package time for this vehicle. The upright line is your slot.'),
        top, list, after)),
    note);
  update(true);

  function setInput(k, v, g) { g.set(v); set(k, v); }

  function update(quiet) {
    const r = L.rank(s);
    const b = L.banner(s, r);
    const a = L.addons(r);
    const first = r.cards[0];
    const mis = L.mismatch(r);
    const best = mis || (first.tier === 0 ? first : null);
    const card = r.cards.find((c) => c.key === pick);
    if (!card || card.tier) pick = null;
    if (pick && pick !== first.key) chosen = [];
    chosen = chosen.filter((n) => a.list.some((x) => x.name === n && x.fits));
    const ae = document.activeElement;
    const had = after.contains(ae) || top.contains(ae) || list.contains(ae) ? ae.id || '-' : '';

    // Step 3: suburb and site appear only for mobile. Rebuilt only when the service changes, so focus stays.
    if (shownService !== s.service) {
      shownService = s.service;
      if (s.service === 'Mobile') replace(mob, gSub.el, gSite.el, check);
      else replace(mob);
    }
    replace(check,
      h('h4', { class: 'dm-card-title' }, 'Coverage check'),
      h('p', null, pill(L.STATUS_TEXT[r.status], TONE[r.status])));

    // Banner with the way out.
    const longer = mis ? L.slotFor(mis.minutes) : first.tier === 1 && L.longerSlot(s.time);
    replace(top, b && h('div', { class: 'dm-card dm-cw-banner' },
      h('p', null, b),
      r.status.startsWith('blocked') ? button('Switch to drop-off', () => setInput('service', 'Drop-off', gService), 'ghost')
        : longer ? button('Use ' + longer, () => setInput('time', longer, gTime), 'ghost') : null));
    const fix = top.querySelector('button');
    if (fix) fix.id = api.id('fix');

    // Cards, with the old positions kept so the move can be animated.
    const before = {};
    for (const li of list.children) before[li.dataset.key] = li.getBoundingClientRect().top;
    replace(list, r.cards.map((c) => {
      const was = prev && prev[c.key];
      const ok = c.tier === 0;
      const slot = c.tier === 1 && L.slotFor(c.minutes);
      return h('li', { class: 'dm-cw-card' + (best && best.key === c.key ? ' dm-cw-top' : '') + (c.tier === 2 ? ' dm-cw-off' : ''), 'data-key': c.key },
        h('div', { class: 'dm-cw-head' },
          h('p', { class: 'dm-cw-rank' }, h('span', { class: 'dm-sr' }, 'Rank '), c.rank),
          h('div', { class: 'dm-cw-name' }, h('h4', null, c.name), h('p', { class: 'dm-cw-min' }, c.minutes + ' minutes')),
          pill(c.tag, TAG_TONE[c.tag])),
        was && was !== c.rank ? h('p', { class: 'dm-cw-moved' }, (was > c.rank ? 'Moved up from ' : 'Moved down from ') + was) : null,
        bar(c.minutes, r.slot),
        h('p', { class: 'dm-cw-covers' }, c.covers),
        h('ul', { class: 'dm-cw-why' }, c.reasons.map((t) => h('li', null, t))),
        ok ? h('button', {
          type: 'button', id: api.id('choose-' + c.key), class: 'dm-btn' + (pick === c.key ? '' : ' dm-btn-ghost'),
          'aria-pressed': String(pick === c.key), onclick: () => { pick = c.key; done = false; update(true); },
        }, pick === c.key ? 'Chosen: ' + c.name : 'Choose ' + c.name)
          : slot ? h('button', { type: 'button', id: api.id('slot-' + c.key), class: 'dm-btn dm-btn-ghost', onclick: () => setInput('time', slot, gTime) }, 'Use ' + slot) : null);
    }));
    if (!api.reducedMotion) {
      for (const li of list.children) {
        const dy = before[li.dataset.key] - li.getBoundingClientRect().top;
        if (dy && li.animate) li.animate([{ transform: 'translateY(' + dy + 'px)' }, { transform: 'none' }], { duration: 320, easing: 'ease-out' });
      }
    }
    const order = r.cards.map((c) => c.key).join('');
    const moved = prev && order !== Object.keys(prev).sort((x, y) => prev[x] - prev[y]).join('');
    prev = Object.fromEntries(r.cards.map((c) => [c.key, c.rank]));
    listLabel.textContent = mis ? 'Packages that fit your slot first' : 'Packages, best match first';
    const hl = L.headline(s, r);
    head.textContent = hl + (prevTop && prevTop !== hl ? ' Changed just now.' : '');
    prevTop = hl;

    // Step 4: add-ons for card 1, the pick, and the confirmation.
    const kids = [];
    if (a.list.length || a.line) {
      kids.push(h('div', { class: 'dm-card' },
        h('h4', { class: 'dm-card-title' }, 'Add-ons for ' + first.name),
        a.line && h('p', null, a.line),
        a.list.map((x, i) => x.fits
          ? h('button', {
            type: 'button', id: api.id('add-' + i), class: 'dm-choice dm-cw-add', 'aria-pressed': String(chosen.includes(x.name)),
            onclick: () => { chosen = chosen.includes(x.name) ? chosen.filter((n) => n !== x.name) : chosen.concat(x.name); pick = first.key; done = false; update(true); },
          }, x.name + ', +' + x.extra + ' minutes, fits')
          : h('div', { class: 'dm-cw-col' },
            h('p', null, x.name + ', +' + x.extra + ' minutes, ' + L.NO_FIT),
            L.slotFor(first.minutes + x.extra) && button('Use ' + L.slotFor(first.minutes + x.extra), () => setInput('time', L.slotFor(first.minutes + x.extra), gTime), 'ghost'))),
        a.together && h('p', null, 'All together: ' + a.together.minutes + ' minutes'),
        a.together && a.together.over && h('p', { class: 'dm-note' }, L.OVER_SLOT)));
    }
    if (pick) {
      const c = r.cards.find((x) => x.key === pick);
      const t = L.total(c, chosen, r.slot);
      const out = L.leavesOut(c, first);
      kids.push(h('div', { class: 'dm-card dm-cw-pick', tabindex: '-1', id: api.id('pick') },
        h('h4', { class: 'dm-card-title' }, 'Your pick: ' + c.name),
        h('dl', { class: 'dm-dl' }, [['Add-ons', chosen.join(', ') || 'None'], ['Total', t.minutes + ' minutes'], ['Calendar block', t.minutes + ' of ' + r.slot + ' minutes']]
          .map(([k, v]) => h('div', { class: 'dm-row' }, h('dt', null, k), h('dd', null, v)))),
        out && h('p', { class: 'dm-cw-warn' }, out),
        !t.fits && h('p', { class: 'dm-cw-warn' }, L.OVER_SLOT),
        done ? null : h('button', { type: 'button', id: api.id('confirm'), class: 'dm-btn', disabled: !t.fits, onclick: () => { done = true; update(true); api.announce('Example booking confirmed. Nothing was sent.'); } },
          out ? 'Confirm this package anyway' : 'Confirm the example booking')));
      if (done) kids.push(result(c, t.minutes, r));
    }
    if (s.service === 'Mobile') kids.push(h('p', { class: 'dm-cw-water' }, L.WASH_WATER));
    replace(after, kids);

    const back = had && had !== '-' && document.getElementById(had);
    if (back) back.focus();
    else if (had) (done ? after.querySelector('.dm-cw-done') : after.querySelector('.dm-cw-pick') || list.querySelector('button') || list).focus();
    if (!quiet && (moved || b)) api.announce('Recommended: ' + first.name + '.' + (b ? ' ' + b : ''));
    else if (!quiet) api.announce('Recommended: ' + first.name + '. Times updated.');
  }

  function result(c, minutes, r) {
    const mobile = s.service === 'Mobile';
    return h('div', { class: 'dm-cw-col dm-cw-done', tabindex: '-1' },
      h('div', { class: 'dm-card' },
        h('p', null, 'State: ', pill(r.status === 'request' ? 'Requested' : 'Booked', r.status === 'request' ? 'wait' : 'ok')),
        h('p', null, L.bookingText(c, minutes, s.service)),
        r.status === 'request' && h('p', { class: 'dm-note' }, L.REQUEST_TEXT)),
      mobile && phone({ title: 'Example Detailing Co.', label: "Sam's phone (example)" }, r.status === 'request'
        ? message({ meta: 'SMS (simulated), request received', text: L.requestAckText(c) })
        : message({ meta: 'SMS (simulated), after booking', text: L.prepText(c) })),
      summary({
        title: 'Job card the crew sees',
        rows: [['Vehicle size', s.size], ['Stated condition', s.condition], ['Package', c.name], ['Add-ons', chosen.join(', ') || 'None'],
          ['Total minutes', String(minutes)], ['Mobile or drop-off', mobile ? 'Mobile, ' + s.suburb : 'Drop-off'], ['Access notes', mobile ? s.site : 'Car left at the workshop']],
      }));
  }
});
