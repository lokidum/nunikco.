// Services bottleneck picker: pure logic. No page access, no clock.
// Everything here follows content/services.workflow.json.

export const LABEL = 'What is slowing the business down';

// R1: example scoring chosen for this page, whole numbers 0 to 3.
export const STATEMENTS = [
  { id: 'S1', text: 'People find us but do not enquire', w: { web: 3, automation: 0, brand: 1 } },
  { id: 'S2', text: 'Our website is out of date, or we cannot change it ourselves', w: { web: 3, automation: 0, brand: 0 } },
  { id: 'S3', text: 'We retype the same enquiry into three places', w: { web: 0, automation: 3, brand: 0 } },
  { id: 'S4', text: 'Enquiries sit for hours before anyone replies', w: { web: 0, automation: 3, brand: 0 } },
  { id: 'S5', text: 'Past customers only rebook if someone remembers to chase them', w: { web: 0, automation: 3, brand: 0 } },
  { id: 'S6', text: 'Our logo, colours and fonts look different on the van, the invoice and the site', w: { web: 0, automation: 0, brand: 3 } },
  { id: 'S7', text: 'We look more basic than the work we do', w: { web: 1, automation: 0, brand: 3 } },
  { id: 'S8', text: 'Staff ask a designer every time they need a flyer or a post', w: { web: 0, automation: 0, brand: 3 } },
  { id: 'S9', text: 'We do not show up when people search for what we do', w: { web: 3, automation: 0, brand: 0 } },
  { id: 'S10', text: 'Quotes and bookings arrive by phone, message and email, and some get lost', w: { web: 1, automation: 2, brand: 0 } },
];

export const SERVICES = {
  web: { name: 'Web design', link: '/services/web/' },
  automation: { name: 'Automation', link: '/services/automation/' },
  brand: { name: 'Brand identity', link: '/services/brand/' },
};

// R4: the fixed order that breaks ties.
export const ORDER = ['web', 'automation', 'brand'];

export const DEFAULT_TICKED = ['S1', 'S3'];
export const SAMPLE_TICKED = ['S1', 'S3', 'S6'];

// R7
export const PROMPT = 'Tick at least one statement to see an order.';

export const TIE_NOTE = 'In a tie the usual order is web, then automation, then brand.';

export const points = (n) => n + (n === 1 ? ' point' : ' points');

// Unknown ids are ignored, a repeated id counts once, and the result is in
// statement order whatever order the ids arrive in (R2).
export function normalise(ticked) {
  const set = new Set(Array.isArray(ticked) ? ticked : []);
  return STATEMENTS.filter((s) => set.has(s.id)).map((s) => s.id);
}

export function scores(ticked) {
  const out = { web: 0, automation: 0, brand: 0 };
  for (const id of normalise(ticked)) {
    const s = STATEMENTS.find((x) => x.id === id);
    for (const k of ORDER) out[k] += s.w[k];
  }
  return out;
}

// R3 and R4: highest first, ties in the fixed order.
export function order(sc) {
  return ORDER.slice().sort((a, b) => sc[b] - sc[a] || ORDER.indexOf(a) - ORDER.indexOf(b));
}

function joinQuoted(lines) {
  const parts = lines.map((l) => '"' + l.text + '" (' + points(l.points) + ')');
  if (parts.length < 2) return parts.join('');
  return parts.slice(0, -1).join(', ') + ' and ' + parts[parts.length - 1];
}

// R5, R6 and the tie failure path: one sentence group per service.
export function reason(rank, lines, total, tiedWith) {
  let r = 'Ranked ' + rank + ': ';
  r += lines.length ? 'you ticked ' + joinQuoted(lines) + '. Total ' + total + '.'
    : 'nothing you ticked points to it. Total 0.';
  if (tiedWith.length) {
    r += ' Tied on ' + total + ' with ' + tiedWith.map((k) => SERVICES[k].name).join(' and ') + '. ' + TIE_NOTE;
  }
  return r;
}

export function run(ticked) {
  const ids = normalise(ticked);
  const sc = scores(ids);
  if (!ids.length) return { result: 'empty', ticked: ids, scores: sc, order: [], items: [], prompt: PROMPT };
  const ord = order(sc);
  const items = ord.map((key, i) => {
    const lines = STATEMENTS.filter((s) => ids.includes(s.id) && s.w[key] > 0)
      .map((s) => ({ id: s.id, text: s.text, points: s.w[key] }));
    const tiedWith = ord.filter((k) => k !== key && sc[k] === sc[key]);
    return {
      key, name: SERVICES[key].name, link: SERVICES[key].link, rank: i + 1,
      score: sc[key], lines, tiedWith, reason: reason(i + 1, lines, sc[key], tiedWith),
    };
  });
  return { result: 'ranked', ticked: ids, scores: sc, order: ord, items, prompt: '' };
}

// Plain-words summary of a statement's points, for the checklist.
export function weightText(s) {
  return ORDER.filter((k) => s.w[k] > 0).map((k) => SERVICES[k].name + ' ' + s.w[k]).join(', ');
}

// One sentence for the live region.
export function announceText(r) {
  if (r.result === 'empty') return PROMPT;
  return 'Order: ' + r.items.map((it) => it.name + ' ' + it.score).join(', then ') + '.';
}
