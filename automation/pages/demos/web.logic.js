// Website scope and first-year cost: pure functions only.
// Implements rules R1 to R11 of content/web.workflow.json. Every price is a Nunik Co. published price.

export const BUSINESS = 'Example Hardware Supplies';

// Published prices (spec "prices").
export const PRICE = { small: 1250, business: 2400, seo: 600, logo: 650, hosting: 45, low: 300, high: 550 };

// Input options, word for word from the spec. Values are the internal values the logic takes.
export const SIZES = [
  { value: 'small', label: 'Small business website (from $1,250)' },
  { value: 'business', label: 'Business website, 6 to 15 pages ($2,400)' },
];
export const ADD = [
  { value: true, label: 'Add it ($600)' },
  { value: false, label: 'Leave it out' },
];
export const ADD_LOGO = [
  { value: true, label: 'Add it ($650)' },
  { value: false, label: 'Leave it out' },
];
export const RETAINERS = [
  { value: 'none', label: 'None' },
  { value: '300', label: '$300 a month' },
  { value: '550', label: '$550 a month' },
];

export const LABELS = {
  size: 'Site size',
  seo: 'SEO, AEO and GEO foundation (bundled with the build)',
  logo: 'Logo design',
  hosting: 'Months of hosting and support in the first year ($45 a month)',
  retainer: 'SEO retainer',
  retainerMonths: 'Months of retainer in the first year (3 to 12)',
};

export const DEFAULTS = { size: 'small', seo: true, logo: false, hosting_months: 12, retainer: 'none', retainer_months: 3 };

// Messages, word for word from the spec's "messages".
export const ERR_HOSTING = 'Hosting months must be a whole number from 0 to 12.';
export const ERR_RETAINER = 'Retainer months must be a whole number from 3 to 12 (3 month minimum).';
export const NO_HOSTING = 'No hosting chosen: ask where the site will be hosted and what that costs.';
export const SMALL_NOTE = 'The small website price is a starting price. The fixed price is confirmed in writing after a short brief.';
export const GST_TEXT = 'Not registered for GST, so nothing is added on top';
export const EXAMPLE_NOTE = 'Example only. Prices are Nunik Co. published prices. Your quote is confirmed in writing.';
export const NOT_IN_TOTAL = [
  'A domain name registration or renewal fee, if you need one.',
  'Copywriting, photography and video, unless quoted.',
  'Subscriptions to other tools, such as a booking or email service.',
  'Anything we have not published a price for.',
];

// R5: a dollar sign, whole dollars, comma thousands separator.
export function money(n) {
  return '$' + String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}

// R7: a whole number within the range. Strings must be digits only (blank, '2.5', '-1', 'abc' fail).
export function wholeIn(v, min, max) {
  let n = v;
  if (typeof v == 'string') {
    const t = v.trim();
    if (!/^\d+$/.test(t)) return null;
    n = Number(t);
  }
  if (typeof n != 'number' || !Number.isInteger(n) || n < min || n > max) return null;
  return n;
}

// R1 to R9. Returns plain data; never formats markup.
export function run(input) {
  const i = { ...DEFAULTS, ...input };
  const small = i.size !== 'business';
  const from = (n) => (small ? 'From ' : '') + money(n);
  const hosting = wholeIn(i.hosting_months, 0, 12);
  const hasRetainer = i.retainer === '300' || i.retainer === '550';
  const rMonths = hasRetainer ? wholeIn(i.retainer_months, 3, 12) : 0;
  const errors = {
    hosting: hosting == null ? ERR_HOSTING : '',
    retainer: hasRetainer && rMonths == null ? ERR_RETAINER : '',
  };
  const error = errors.hosting || errors.retainer || null;
  if (error) return { state: 'error', error, errors, small, total: null, items: [] };

  const rate = hasRetainer ? PRICE[i.retainer === '550' ? 'high' : 'low'] : 0;
  const amounts = {
    site: small ? PRICE.small : PRICE.business,
    seo: i.seo ? PRICE.seo : 0,
    logo: i.logo ? PRICE.logo : 0,
    hosting: hosting * PRICE.hosting,
    retainer: rMonths * rate,
  };
  // R6: order site, SEO foundation, logo, hosting, retainer; only the ones that apply.
  const items = [
    { key: 'site', kind: 'once', label: small ? 'Small business website' : 'Business website, 6 to 15 pages', amount: amounts.site, display: from(amounts.site) },
  ];
  if (i.seo) items.push({ key: 'seo', kind: 'once', label: 'SEO, AEO and GEO foundation', amount: amounts.seo, display: money(amounts.seo) });
  if (i.logo) items.push({ key: 'logo', kind: 'once', label: 'Logo design', amount: amounts.logo, display: money(amounts.logo) });
  if (hosting > 0) {
    items.push({ key: 'hosting', kind: 'month', label: 'Hosting and support, ' + hosting + ' months x $45', months: hosting, amount: amounts.hosting, display: money(amounts.hosting) });
  }
  if (hasRetainer) {
    items.push({ key: 'retainer', kind: 'month', label: 'SEO retainer, ' + rMonths + ' months x ' + money(rate), months: rMonths, amount: amounts.retainer, display: money(amounts.retainer) });
  }
  const once = amounts.site + amounts.seo + amounts.logo;
  const monthly = amounts.hosting + amounts.retainer;
  const total = once + monthly;
  const r = {
    state: 'itemised',
    error: null,
    errors,
    small,
    ...amounts,
    hostingMonths: hosting,
    retainerMonths: rMonths,
    retainerRate: rate,
    items,
    once,
    monthly,
    total,
    onceDisplay: from(once),
    monthlyDisplay: money(monthly),
    totalDisplay: from(total),
    noHosting: hosting === 0 ? NO_HOSTING : '',
    smallNote: small ? SMALL_NOTE : '',
  };
  r.summary = summaryText(r);
  return r;
}

// Message "summary": line items joined with semicolons.
export function summaryText(r) {
  return (BUSINESS + ', first-year scope. ' + r.items.map((x) => x.label + ': ' + x.display).join('; ')
    + '. Once-off: ' + r.onceDisplay + '. Monthly costs: ' + r.monthlyDisplay
    + '. GST: $0. First-year total: ' + r.totalDisplay + '. ' + r.smallNote).trim();
}

// Which months of the first year each monthly item covers (counted from month 1), for the year strip.
export function yearStrip(r) {
  const row = (n) => Array.from({ length: 12 }, (_, k) => k < n);
  return { hosting: row(r.hostingMonths || 0), retainer: row(r.retainerMonths || 0) };
}
