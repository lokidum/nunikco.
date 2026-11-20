// Start-here chooser: pure rules for the home page worked example (content/home.workflow.json).
// No page access here. The path text itself lives in the static markup, which the live view reuses.

// The three paths, in the order the spec fixes (build, fix, automate).
export const TABS = ['build', 'fix', 'automate'];

export const LABELS = {
  build: 'Build something new',
  fix: 'Fix what you have',
  automate: 'Automate the busywork',
};

// Sign ids per path, three each (spec input "signs").
export const SIGNS = {
  build: ['build_1', 'build_2', 'build_3'],
  fix: ['fix_1', 'fix_2', 'fix_3'],
  automate: ['automate_1', 'automate_2', 'automate_3'],
};

export const DEFAULT_TAB = 'build';
export const NONE_SUMMARY = 'Tick the signs that sound like you. The closest path will show here.';

// L3: which tab a key selects. Returns null for any key the tablist ignores
// (Enter and Space are left to the button's own click).
export function nextTab(current, key) {
  const i = TABS.indexOf(current);
  if (i < 0) return null;
  const n = TABS.length;
  switch (key) {
    case 'ArrowRight':
    case 'ArrowDown':
      return TABS[(i + 1) % n];
    case 'ArrowLeft':
    case 'ArrowUp':
      return TABS[(i + n - 1) % n];
    case 'Home':
      return TABS[0];
    case 'End':
      return TABS[n - 1];
    default:
      return null;
  }
}

// Which path a sign id belongs to, or null for an unknown id.
export function pathOf(sign) {
  for (const t of TABS) if (SIGNS[t].includes(sign)) return t;
  return null;
}

// Ticked sign ids (any iterable) to a count per path. Unknown ids and repeats are ignored.
export function countTicks(ticked) {
  const counts = { build: 0, fix: 0, automate: 0 };
  const seen = new Set();
  for (const s of ticked || []) {
    const t = pathOf(s);
    if (t && !seen.has(s)) {
      seen.add(s);
      counts[t] += 1;
    }
  }
  return counts;
}

// A count as a whole number from 0 to 3; anything else (missing, negative, text) is 0 or clamped.
function clean(n) {
  const v = Math.floor(Number(n));
  if (!Number.isFinite(v) || v < 0) return 0;
  return Math.min(v, 3);
}

// 'A', 'A and B', 'A, B and C' (no comma before 'and').
export function joinLabels(labels) {
  if (labels.length < 2) return labels.join('');
  return labels.slice(0, -1).join(', ') + ' and ' + labels[labels.length - 1];
}

// L5 and L6: the closest path and the summary line.
export function closest(counts) {
  const c = {};
  for (const t of TABS) c[t] = clean(counts && counts[t]);
  const top = Math.max(...TABS.map((t) => c[t]));
  if (top === 0) return { kind: 'none', closest: null, count: 0, summary: NONE_SUMMARY };
  const best = TABS.filter((t) => c[t] === top);
  if (best.length === 1) {
    return {
      kind: 'clear',
      closest: best[0],
      count: top,
      summary: 'Closest path: ' + LABELS[best[0]] + '. ' + top + ' of 3 signs ticked.',
    };
  }
  return {
    kind: 'tie',
    closest: null,
    count: top,
    summary: 'More than one path fits: ' + joinLabels(best.map((t) => LABELS[t]))
      + '. Start with the one that is costing you enquiries today.',
  };
}

// L7: what is announced when the selected tab changes.
export function showing(tab) {
  return 'Showing: ' + LABELS[tab];
}
