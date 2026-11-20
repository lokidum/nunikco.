// Enquiry-to-CRM pipeline worked example: DOM wiring. All the working out is in automation.logic.js.
import { button, choiceGroup, h, message, mount, pill, replace } from './kit.js';
import * as L from './automation.logic.js';

const STEP_MS = 650;
const blank = (v) => (v && v.trim() ? v : '(blank)');

mount('automation', (root, api) => {
  const s = { ...L.DEFAULTS };
  let k = 0;
  let sel = 0;
  let gen = 0;
  let r;
  const note = api.stage.querySelector(':scope > .dm-note');

  const pick = (key, options) => choiceGroup({
    id: api.id(key), label: L.LABELS[key], options, value: s[key],
    onChange: (v) => { s[key] = v; update('set'); },
  });

  const lanes = L.ENQUIRIES.map((q, i) => {
    const hid = api.id('l' + (i + 1));
    const stops = L.STAGES.map((_, j) => h('li', { class: 'dm-au-stop' }, h('span', { class: 'dm-au-n' }, String(j + 1)), h('span', { class: 'dm-sr' })));
    const lane = {
      q, stops,
      status: h('span', { class: 'dm-au-status' }),
      raw: h('p', { class: 'dm-au-raw' }),
      card: h('p', { class: 'dm-au-card dm-au-p0' }, q.id),
      latest: h('p', { class: 'dm-au-latest' }),
    };
    lane.el = h('div', { class: 'dm-au-lane', role: 'group', 'aria-labelledby': hid },
      h('div', { class: 'dm-au-head' }, h('h4', { id: hid }, q.id + ': ' + q.name), lane.status),
      lane.raw,
      h('div', { class: 'dm-au-rail' }, h('ol', { class: 'dm-au-track' }, stops), lane.card),
      lane.latest);
    return lane;
  });

  const now = h('p', { class: 'dm-label dm-au-now' });
  const logList = h('div', { class: 'dm-au-logbox' });
  const crm = h('div', { class: 'dm-au-crmbox' });
  const logPick = choiceGroup({
    id: api.id('log'), label: 'Show the event log for',
    options: L.ENQUIRIES.map((q, i) => ({ value: i, label: q.id })), value: 0,
    onChange: (v) => { sel = v; update(); },
  });

  replace(api.stage,
    h('div', { class: 'dm-au-intro' },
      h('h3', null, 'Change the settings, then run the pipeline'),
      h('p', { class: 'dm-au-lede' }, 'The same three made-up enquiries for Example Home Services. Pick the settings, press Run the pipeline or Step, and watch where each one ends.')),
    h('div', { class: 'dm-card dm-au-set' },
      pick('match_rule', L.MATCH_RULES).el,
      pick('approval_policy', L.POLICIES).el,
      pick('decision', L.DECISIONS).el,
      pick('e1_consent', L.CONSENTS).el),
    h('div', { class: 'dm-card dm-au-board' },
      h('div', { class: 'dm-au-ctl' },
        button('Run the pipeline', play),
        button('Step', () => { gen++; k = k >= 6 ? 0 : k + 1; update('step'); }, 'ghost'),
        button('Start again', () => { gen++; k = 0; update('step'); }, 'ghost'),
        now),
      h('ol', { class: 'dm-au-legend' }, L.STAGES.map((st) => h('li', null, st))),
      h('p', { class: 'dm-note dm-au-key' }, 'Filled dot: the enquiry stopped there and passed. Ring: it passed without stopping. Exclamation mark: flagged for a person. Plain number: not reached yet.'),
      lanes.map((x) => x.el)),
    h('div', { class: 'dm-cols' },
      h('div', { class: 'dm-card' }, h('h4', { class: 'dm-card-title' }, 'Event log'), logPick.el, logList),
      h('div', { class: 'dm-card' }, h('h4', { class: 'dm-card-title' }, 'The CRM'), crm)),
    note);
  update();

  function play() {
    const g = ++gen;
    if (k >= 6) k = 0;
    if (api.reducedMotion) { k = 6; update('step'); return; }
    const tick = () => {
      if (g !== gen) return;
      k++;
      update('step');
      if (k < 6) api.later(tick, STEP_MS);
    };
    tick();
  }

  function update(why) {
    r = L.run(s);
    now.textContent = k === 0 ? 'Stage 0 of 6: waiting to be captured' : k === 6 ? 'Finished: all six stages run' : 'Stage ' + k + ' of 6: ' + L.STAGES[k - 1];
    r.lanes.forEach((lane, i) => drawLane(lanes[i], lane));
    drawLog();
    drawCrm();
    if (why) api.announce(say(why));
  }

  function drawLane(x, lane) {
    const at = L.laneAt(lane, k);
    replace(x.status, pill(at.status, at.tone));
    const q = x.q;
    x.raw.textContent = 'As received: email ' + blank(q.email) + ', phone ' + blank(q.phone) + ', request ' + (q.request ? '"' + q.request + '"' : '(blank)') + ', OK to text: ' + lane.consent + '.';
    at.stops.forEach((st, j) => {
      x.stops[j].className = 'dm-au-stop dm-au-' + st;
      x.stops[j].lastChild.textContent = L.STAGES[j] + ': ' + L.STOP_WORDS[st];
    });
    x.card.className = 'dm-au-card dm-au-p' + at.pos + (lane.held && at.pos === 5 && k >= 5 ? ' dm-au-held' : '');
    x.latest.textContent = at.latest || 'Waiting in the inbox.';
  }

  function drawLog() {
    const at = L.laneAt(r.lanes[sel], k);
    replace(logList,
      at.log.length
        ? h('ol', { class: 'dm-au-log' }, at.log.map((x) => h('li', null, h('span', { class: 'dm-au-st' }, L.STAGES[x.stage - 1]), ' ' + x.text)))
        : h('p', { class: 'dm-note' }, 'Nothing has happened yet. Press Run the pipeline or Step.'),
      k > 0 && h('p', { class: 'dm-au-check' }, pill(at.status, at.tone)));
  }

  function drawCrm() {
    const after = L.countsAt(r, k);
    const done = k === 6;
    replace(crm,
      h('table', { class: 'dm-au-crm' },
        h('thead', null, h('tr', null, h('th', { scope: 'col' }, 'Record'), h('th', { scope: 'col' }, 'Before'), h('th', { scope: 'col' }, done ? 'After' : 'Now'))),
        h('tbody', null, L.COUNT_LABELS.map(([key, label]) => h('tr', null,
          h('th', { scope: 'row' }, label),
          h('td', null, String(L.CRM_START.counts[key])),
          h('td', { class: after[key] !== L.CRM_START.counts[key] ? 'dm-au-up' : null }, String(after[key])))))),
      h('p', { class: 'dm-label' }, 'Result check (what the example knows, the automation cannot see)'),
      h('p', { class: 'dm-au-check' }, done ? pill(r.check, r.duplicate ? 'fail' : 'ok') : h('span', { class: 'dm-note' }, 'Shown when the run finishes.')),
      done && r.messages.length
        ? h('div', { class: 'dm-thread' }, r.messages.map((m) => message({
          side: m.kind === 'sms' ? 'out' : 'in',
          meta: m.kind === 'sms' ? 'SMS to ' + m.to + ', would be queued' : 'Task for the office, from ' + L.ENQUIRIES[m.lane].id,
          text: m.text,
        })))
        : null);
  }

  function say(why) {
    if (k < 6) return why === 'set' ? 'Setting changed. Press Run the pipeline to see the result.' : now.textContent + '.';
    return L.finishedSummary(r);
  }
});
