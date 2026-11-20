// Canberra worked example: pure logic. No DOM here.
// The quoted text of every stop lives once, in content/canberra.demo.html. The live view
// moves those same nodes into its panel, so the panel text is the static text by construction.

// Stop names, word for word from sample_run.stops, with the region each sits in (region_order)
// and the short region name the phone outline shows in small text.
export const STOPS = [
  { n: 1, name: 'The search result', region: 'search-result', short: 'Search result' },
  { n: 2, name: 'The first screen of the page', region: 'hero', short: 'First screen' },
  { n: 3, name: 'The prices', region: 'price-table', short: 'Prices' },
  { n: 4, name: 'The proof', region: 'proof-cards', short: 'Proof' },
  { n: 5, name: 'The booking calendar', region: 'calendar', short: 'Booking calendar' },
  { n: 6, name: 'The brief, for people who would rather write', region: 'form', short: 'Brief' },
];

export const FIRST = 1;
export const LAST = 6;

// Any value to a stop number from 1 to 6. Not a number gives stop 1; fractions drop; ends clamp.
export function clamp(n) {
  const x = typeof n == 'number' ? n : typeof n == 'string' && n.trim() !== '' ? Number(n) : NaN;
  if (!Number.isFinite(x)) return FIRST;
  return Math.min(LAST, Math.max(FIRST, Math.trunc(x)));
}

export const next = (n) => clamp(clamp(n) + 1);
export const prev = (n) => clamp(clamp(n) - 1);
export const nameOf = (n) => STOPS[clamp(n) - 1].name;

// L5: the stop after a key press. Keys the demo does not use, and any key held with
// Ctrl, Alt or Cmd, return null so the browser keeps its own behaviour.
export function stopForKey(n, key, mods) {
  if (mods && (mods.ctrlKey || mods.altKey || mods.metaKey)) return null;
  const s = clamp(n);
  if (key == 'ArrowRight' || key == 'ArrowDown') return next(s);
  if (key == 'ArrowLeft' || key == 'ArrowUp') return prev(s);
  if (key == 'Home') return FIRST;
  if (key == 'End') return LAST;
  if (/^[1-6]$/.test(key)) return Number(key);
  return null;
}

// What the live view shows for a stop (L3, L4, L6).
export function view(n) {
  const s = clamp(n);
  const line = 'Stop ' + s + ' of ' + LAST + ': ' + nameOf(s);
  return {
    stop: s,
    line,
    announce: line + '.',
    previousDisabled: s == FIRST,
    nextDisabled: s == LAST,
    markers: STOPS.map((x) => ({ n: x.n, label: 'Stop ' + x.n + ': ' + x.name, short: x.short, current: x.n == s })),
  };
}
