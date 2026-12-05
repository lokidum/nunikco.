// Website worked example, simple pattern: pick how many pages, the extras and hosting;
// see which size fits, the first-year total and what to do next.
// Pure functions only. Follows rules R1 to R5 and R8 of content/web.workflow.json.
// Every figure is a published Nunik Co. price (the spec's `prices`), nothing else.

export const PRICES = { small: 1250, business: 2400, seo: 600, logo: 650, hosting: 45 };
export const HOSTING_MONTHS = 12;

// The three questions. The values are also the button labels.
export const PAGES = ['Up to 5', '6 to 15', 'Over 15'];
export const EXTRAS = ['None', 'SEO', 'SEO and logo'];
export const HOSTING = ['12 months', 'None'];
export const DEFAULTS = { pages: 'Up to 5', extras: 'SEO', hosting: '12 months' };

/** R5: "$10,790". */
export const money = (n) => '$' + String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ',');

/** R1 to R4: the sums for one choice. `size` is null when the page count is over 15. */
export function totals(input) {
  const size = input.pages == PAGES[0] ? 'small' : input.pages == PAGES[1] ? 'business' : null;
  const seo = input.extras != EXTRAS[0] ? PRICES.seo : 0;
  const logo = input.extras == EXTRAS[2] ? PRICES.logo : 0;
  const hosting = input.hosting == HOSTING[0] ? PRICES.hosting * HOSTING_MONTHS : 0;
  if (!size) return { size, seo, logo, hosting, onceOff: null, total: null };
  const onceOff = PRICES[size] + seo + logo;
  return { size, seo, logo, hosting, onceOff, total: onceOff + hosting, from: size == 'small' };
}

/**
 * The whole result for one choice of inputs (the DEFAULTS shape), as plain sentences.
 * Each key except `say` fills the element with the same data-dm-out name in the demo.
 */
export function result(raw) {
  const input = {
    pages: PAGES.includes(raw.pages) ? raw.pages : DEFAULTS.pages,
    extras: EXTRAS.includes(raw.extras) ? raw.extras : DEFAULTS.extras,
    hosting: HOSTING.includes(raw.hosting) ? raw.hosting : DEFAULTS.hosting,
  };
  const t = totals(input);
  const r = {};
  r.site = {
    small: input.pages + ' pages: the small business website, from ' + money(PRICES.small) + '.',
    business: input.pages + ' pages: the business website, ' + money(PRICES.business) + '.',
  }[t.size] || 'Over 15 pages: not covered by the published prices.';

  const added = [];
  if (t.seo) added.push('the SEO foundation (' + money(t.seo) + ')');
  if (t.logo) added.push('a logo (' + money(t.logo) + ')');
  if (t.hosting) added.push(HOSTING_MONTHS + ' months of hosting and support at ' + money(PRICES.hosting) + ' a month (' + money(t.hosting) + ')');
  r.extras = added.length
    ? 'Added: ' + (added.length > 1 ? added.slice(0, -1).join(', ') + ' and ' + added.at(-1) : added[0]) + '.'
    : 'No extras and no hosting.';

  const hostAsk = t.hosting ? '' : ' Also ask where the site will be hosted and what that costs.';
  if (!t.size) {
    r.outcome = 'A written quote, not a set price';
    r.detail = 'Sites over 15 pages are quoted separately, so there is no first-year total here.';
    r.next = 'Ask for a separate written quote.' + hostAsk;
  } else {
    const pre = t.from ? 'From ' : '';
    r.outcome = pre + money(t.total) + ' for the first year';
    r.detail = (t.hosting ? money(t.onceOff) + ' once-off plus ' + money(t.hosting) + ' for hosting.' : 'All of it is once-off.')
      + ' No GST is added, as Nunik Co. is not registered for GST.';
    r.next = (t.from ? 'Send a short brief. The fixed price is confirmed in writing.' : 'Send a short brief and get the price in writing before paying a deposit.') + hostAsk;
  }
  r.say = r.site + ' ' + r.outcome + '. Next: ' + r.next;
  return r;
}
