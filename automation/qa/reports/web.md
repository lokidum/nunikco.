# QA report: web (service), /services/web/

Tester: independent QA. Preview: http://127.0.0.1:8080/_preview/services/web/. Scratch output: `_preview/_shots/web/test/`.

Verdict: **pass with fixes**. The demo is solid (all vectors right, keyboard complete, restores, no network, no console errors). One blocker on the page copy (raw Markdown in an FAQ answer, visible and in the FAQ structured data), plus should-fix items on body content rules, sources and phone usability.

## 1. Automated checks

| Command | Outcome |
| --- | --- |
| `python3 automation/pages/build_demos.py --only web` | Exit 0. `web: script 11990 of 24576 bytes, stylesheet 8449 of 12288 bytes`. No PROBLEM lines. |
| `node --test automation/pages/demos/web.test.js` | Exit 0. 26 tests, 26 pass. |
| `python3 automation/pages/build.py --only web --out _preview` | Exit 0. `built 1 of 1 pages`. |
| `python3 automation/qa/check_site.py --overlay _preview --only web` (also with `--warnings`) | Exit 0. 0 errors, 0 warnings. |

Head: title 51 chars, description 149 chars, canonical `https://nunik.co/services/web/`. Intro 50 words. Body 573 words.

## 2. Browser

### Screenshots (each run in its own `--out`)

| Run | Exit | What it showed |
| --- | --- | --- |
| `std-360-light` static + live | 0 | Static reads top to bottom: six steps, chosen values, ledger, month strip, "Not in this total", summary bubble, "Other choices" card, note, button. No overflow, no clipping. Live: chip groups, month bars, number fields, then the ledger far below. |
| `std-360-dark` static + live | 0 | Same, tokens switch correctly. Disabled retainer bar is legible as "off". Ledger readable. |
| `std-1280-light` / `std-1280-dark` | 0 | Two columns: controls left, ledger, "Not in this total" and "Copy the summary" right. Clean, nothing overlaps. |
| `w320` (320 light) | 0 | No horizontal scroll. Month cells are about 14 px wide; "10", "11", "12" touch the cell borders (see finding 4). Ledger labels wrap to 3 or 4 lines but stay readable. |
| `nojs` (360, JS off) | 0 (expected WARN that the button does nothing) | Static example complete and readable on its own. |
| `reduced` (360 light, reduced motion) | 0 | Renders the same; no new-row highlight animation. |
| `ring` (360 dark, monthly card) | 0 | Focus ring in accent clearly drawn around the focused retainer bar; teal "on" cells, labels "4 of 12 months x $300". |
| `hostile/both-err` (1280 light) | n/a | Ledger shows "Error: no total" pill and both error lines; no total. |

Tool checks on every run: 0 controls under 44 px, 0 unnamed, no document or demo overflow, nothing hidden with content (only the two empty `.dm-error` paragraphs). One low-contrast item on every run: the site eyebrow "Worked example" (4.07 dark, 4.21 light, estimated through a backdrop filter). That is site chrome, not this demo. No request from the demo after load on any run; only favicons and a font.

### Keyboard only (`kb`, 360 light): exit 0

Tab order after Enter on "Try it yourself": Site size (focused) > SEO foundation > Logo > hosting month bar (slider) > hosting number field > SEO retainer > (retainer bar and field skipped while None) > Copy the summary > Show the worked example again. Arrow Right picked "Business website"; on the hosting bar Arrow Left then Home set 0 months (ledger "$3,000", hosting line gone, no-hosting prompt shown), End set 12. Retainer Arrow Right picked $300, the retainer bar became a tab stop, End set 12 months: ledger "$7,140" (2,400 + 600 + 540 + 3,600, correct). "Copy the summary" with Enter showed the summary and moved focus to it; Tab reached the reset; Enter restored the example and focus returned to "Try it yourself". `demoRootRestored: true`. Visible ring on every control moved to. No keyboard trap.

### Hostile sequences (`hostile`, 1280 light)

| # | Sequence | Result |
| --- | --- | --- |
| 1 | Hosting months 13 | Error text exactly as spec, no total, "Copy the summary" disabled, bar reads "Not a valid number". Correct. |
| 2 | Hosting blank | Same error, no total. Correct. |
| 3 | Hosting 2.5 | Same error. Correct. |
| 4 | Hosting -1 | Same error. Correct. |
| 5 | Typed `<img src=x onerror=alert(1)>` into the hosting field | Number field kept only `-1e1`; error shown; 0 `img` elements in the demo; nothing rendered as markup. There is no free-text field in this demo; all visitor input is written through the kit's text-only `h()`. |
| 6 | Mouse click month 5 on hosting bar | Field 5, total From $2,075. Correct (1250 + 600 + 225). The builder said mouse clicks were untested: they work. |
| 7 | Click month 1 twice | 0 months, hosting line dropped, monthly $0, total From $1,850, no-hosting prompt. Correct. |
| 8 | Click month 9 on the disabled retainer bar | No change (stays 3). Correct. |
| 9 | Retainer $550, months 2 | Retainer error, no total. Then hosting 99: both errors listed, both fields flagged. Click retainer month 1: clamps to 3. |
| 10 | Reset mid-error, then run again | Static restored; second run starts from the defaults (12 months, From $2,390, retainer field disabled). |
| 11 | 50 rapid clicks on month 7 plus 40 rapid clicks across every radio | Stable, consistent ledger ($4,365 = 2,400 + 315 + 1,650). |
| 12 | Copy the summary, then make hosting invalid | Summary area changes to "Fix the months above to see the summary." Correct. |
| 13 | Late input then early input (hosting 0, then size back to small) | Ledger and summary re-total correctly (From $2,900). |
| 14 | Reset, run, reset in a row | Focus ends on "Try it yourself"; root restored. |

Console: 0 errors, 0 uncaught exceptions. One browser warning ("The specified value "abc" cannot be parsed") came from the test tool setting a number input to "abc", not from the demo. Network: 0 requests from the demo.

### Spec comparison

- Static vs `sample_run`: size, SEO, logo, hosting 12, retainer None all match; line items, once-off From $1,850, monthly $540, GST $0 with the spec wording, total From $2,390 and the small-site note match word for word. Retainer months shows "Not used (no retainer)" instead of 3 (allowed by R7, noted). Alternates ($3,650 / $1,440 / $5,090, the 13-month error) are in the "Other choices" card.
- All ten `test_vectors` pass in the unit tests and the ones driven in the browser gave the same totals.
- Logic called directly with untested inputs: `'012'` accepted as 12; `'+5'`, `true`, `[5]`, full-width digits rejected; `'3.0'` for retainer months rejected; `size:'bogus'` treated as small; `seo:'false'` (string) treated as added; `retainer: 300` (number) treated as None. None of these are reachable from the UI (choice values are fixed booleans and strings), so they are notes only.
- Interaction: an itemised ledger beside month-bar planners, as the brief names. Not a chip column above a result card.

## 3. Contract audit

Read `web.js`, `web.logic.js`, `web.css`, `web.demo.html`. No `innerHTML`, `fetch`, XHR, storage, cookies, timers, observers, `eval`, `location`, `window.open`, links, `tel:` or clipboard (Copy is simulated, as R11 asks). Nothing runs before the button press. All classes `dm-`, ids `dm-web...`, CSS scoped to `#dm-web`, colours from tokens (`#fff` only on `--accent`). No phone numbers, emails, plates or real brands; business is "Example Hardware Supplies". No dashes. No facts outside the spec. Static markup has no `hidden`, `aria-hidden`, form or inline style. Reduced motion handled by the kit.

## 4. Copy audit

- **Swap test.** Not industry or city specific by design (a service page). The scoping method and the calculator are specific to this studio's published prices. The FAQ answers on domain, copy and photos and launch-day checks, and the "Seven written answers" list, would read true on any web designer's page. Acceptable for a service page, noted.
- **CTA-removal test.** Passes: an owner leaves with the actions > pages > size method, a first-year cost table and seven questions to put to any provider.
- **RULES 2 to 5.** No implied clients for other industries; client wording for both driving schools matches RULES section 2 exactly. No hype words, no dashes, no promises ("Nobody can honestly promise a ranking"), no review gating. Prices are the published ones. Problems: the body restates the founder, both clients, every price and the GST line (finding 2); the FAQ has a raw Markdown link and a short answer (finding 1); two unsourced generalisations (finding 7).
- **Search basics.** Primary query "small business website design" is in the intro and in the heading "What small business website design costs in the first year, line by line". Intro answers the size question first, cost in sentence two. Headings are page-specific. Links: parent hub, two sibling services with reasons, a research article. The old page's Next.js, React and load-time claims are gone, as the brief asked.
- **Copy vs demo.** Same steps, same terms (once-off, monthly, fixed price in writing, starting price), same example values. The body's step list has five steps and the demo six (the body folds "read the total" and "send the brief" into "get one fixed price"); consistent in substance.

## 5. Sources

| # | Sentence | URL | Status | Note |
| --- | --- | --- | --- | --- |
| 1 | Small business website from $1,250; business website of 6 to 15 pages $2,400. | https://nunik.co/locations/canberra/#pricing | supported | Price table lists "Small business website From $1,250" and "Business website, 6 to 15 pages $2,400". |
| 2 | SEO, AEO and GEO foundation $600 when bundled with a build; hosting and support $45 a month. | same | supported | "SEO, AEO and GEO foundation (bundled with a build) $600", "Hosting and support $45 a month". |
| 3 | Logo design $650; SEO retainer $300 or $550 a month with a 3 month minimum. | https://nunik.co/research/how-much-does-a-website-cost-australia/ | supported | Table on that page: "Logo design $650 ... SEO retainer $300 or $550 a month, 3 month minimum". |
| 4 | Nunik Co. is not registered for GST, so nothing is added on top. | Canberra page | supported | FAQ: "Nunik Co. is not registered for GST, so there is no GST added". Entry says `where: faq`; it is actually in the intro and body. |
| 5 | You own the site and the domain once it is paid for, and there is no lock-in contract. | Canberra page | supported | Page says so. But this sentence is **not on the web page** at all (terms_block is false; the body only asks it as a question). Stale entry. |
| 6 | Adelaide Confident Driving Academy: more than 150 clicks and 7,400 impressions ... (Search Console). | https://www.adelaideconfidentdriving.com/ | not supported | The client site shows lessons, "5.0 from 72 Google reviews"; no Search Console figures, and no "Nunik Co." credit found in the page text. Wording is the owner-supplied fixed wording from RULES section 2, so the claim is allowed; the source entry points at a page that cannot support it. |
| 7 | Rams Driving Academy: more than 100 Google reviews. | https://ramsdrivingacademy.com/ | supported | "Rated 5.0 from 116 Google reviews as at 12 November 2026"; footer "Website by Nunik Co." |

Claims with no source entry: "Your own phone photos of real jobs often beat stock" (FAQ); "A plumber needs the call button first. A restaurant needs a table request. A scratch and dent repairer needs a photo quote." (body); "Nobody can honestly promise a ranking." (body, defensible, could cite Google's guidance that no one can guarantee a ranking).

## Findings

1. **Blocker, copy, `automation/pages/content/web.json` (faq[4]).** The answer "The published price list sits on the [Canberra page](/locations/canberra/#pricing), and the calculator above totals it..." renders the Markdown literally on the page (`_preview/services/web/index.html` line 349) and in the FAQPage JSON-LD. FAQ answers are plain text (FORMAT.md). It is also 36 words, under the 40 to 90 required. Correct: plain text such as "The published price list is on the Canberra page under Pricing..." (the page already links it in Related), 40 to 90 words, and drop "the calculator above", which makes no sense in a search result snippet.
2. **Should-fix, copy, `web.body.html` section 4 ("What we build" / "How a site hands enquiries on, and the two driving schools") and section 2.** FORMAT.md: do not write a "what we build" or prices section and do not restate prices, GST, ownership, lock-in, the founder or which clients Nunik Co. has anywhere in the body. Section 4 names the founder, "You deal with him", and both clients with their figures; section 2's table and "Nunik Co. is not registered for GST, so nothing is added on top" repeat the intro and the demo a third time. Because `web.json` sets `"terms_block": false` (the only page that does), the standard terms paragraph is gone, so the page never states "You own the site and the domain once it is paid for, and there is no lock-in contract", which a web buyer needs. Correct: remove section 4, add `build_heading` and `build_note` and drop `terms_block: false` so the build adds the standard terms; keep the cost table only if the owner accepts it as the buyer-decision exception, otherwise move its content to the demo.
3. **Should-fix, sources, `web.sources.json`.** Entry 6 (Adelaide clicks) cites the client's own site, which does not show those figures; mark it as owner-supplied Search Console data with the RULES section 2 reference, or link a dated export. Entry 5 claims a sentence that is not on the page; remove it or restore the sentence (finding 2). Entry 4 says `where: faq` but it is in the intro and body.
4. **Should-fix, demo, `demos/web.css` (`.dm-wb-ybar`, `.dm-wb-cell`).** At 320 px each month cell is 14 px wide (measured), and "10", "11", "12" touch the cell borders (`w320/live-320-light.png`); at 360 they are about 18 px. Tapping a specific month is fiddly. The number field is an equivalent control, so it is not an access failure, but it looks cramped. Correct: under about 400 px, show only every third label or no numbers inside the cells, or two rows of six.
5. **Should-fix, demo, `demos/web.js` layout at phone width.** In live mode at 360 px the ledger with the total starts about 1,000 px below the first control (`std-360-dark/live-360-dark.png`), so changing a size, extra or month gives no visible feedback without scrolling (only the live-region announcement). Correct: a one-line running "First-year total: From $2,390" under the controls on narrow screens, or put the ledger before the monthly card on one column.
6. **Note, demo, `demos/web.js` hosting bar.** Setting hosting to 0 with the mouse needs a second click on month 1; the hint "Click a month or use the arrow keys on the bar, or type a number." does not say so. Add "Click month 1 again for none."
7. **Note, copy, `web.json` faq[2] and `web.body.html` section 1.** "Your own phone photos of real jobs often beat stock" and the plumber, restaurant and scratch and dent "needs ... first" lines are unsourced generalisations. Rewrite as examples ("for example, a plumber might put the call button first") or as questions.
8. **Note, demo, live labels.** The retainer appears as the choice label "SEO retainer" and again as the bar heading "SEO retainer" directly under it; the hosting bar heading and its field label also repeat. Consider "Retainer months" for the bar heading.
9. **Note, demo, `web.logic.js`.** `wholeIn` rejects "3.0"; `run` treats any truthy `seo`/`logo` (including the string "false") as added and a numeric `retainer: 300` as None. Not reachable from the UI; harden if the logic is reused.
10. **Note, demo, static example.** "Months of retainer: Not used (no retainer)" differs from `sample_run.inputs.retainer_months` 3; consistent with R7.
11. **Note, shared.** Site eyebrow "Worked example" measures 4.07 (dark) and 4.21 (light) against 4.5, estimated through a backdrop filter. Shared chrome, not this page's files.

## Not tested

- Real touch tapping on a phone (emulated mouse only).
- The fixed "Book a call" button and cursor dot overlap (hidden by the tool).
- Screen-reader output beyond the accessibility-tree name checks.
