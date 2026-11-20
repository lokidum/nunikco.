# QA report: car-washing (Car detailing, niche)

Tester: independent QA. Preview: http://127.0.0.1:8080/_preview/industries/automotive/car-washing/
Verdict: **fail** (one RULES.md section 3 breach: unsourced regulatory claims), plus should-fix items on the recommender's behaviour.

## 1. Automated checks

| Command | Outcome |
| --- | --- |
| `python3 automation/pages/build_demos.py --only car-washing` | exit 0. Script 16778 of 24576 bytes, stylesheet 8254 of 12288 bytes. No PROBLEM lines. Bundles at `demos/car-washing.min.js` / `.min.css`. |
| `node --test automation/pages/demos/car-washing.test.js` | exit 0. 30 tests, 30 pass. |
| `python3 automation/pages/build.py --only car-washing --out _preview` | exit 0. "built 1 of 1 pages", no PROBLEM lines. |
| `python3 automation/qa/check_site.py --overlay _preview --only car-washing` (and `--warnings`) | exit 0. 0 errors, 0 warnings. Canonical is `https://nunik.co/industries/automotive/car-washing/`. |

Head fields: title 53 chars, description 149 chars, intro 51 words, body 640 words, FAQ answers 51 to 60 words. All in range.

## 2. Browser

All runs under `_preview/_shots/car-washing/test/`. Every run: 0 console errors, 0 uncaught exceptions, 0 network requests from the demo (only favicon requests after load; GTM blocked).

| Run | What it showed |
| --- | --- |
| `std-360-light`, `std-360-dark` | No overflow, 0 small targets, 0 unnamed. Static clipped at 6000 px (element 6927 px). Static reads cleanly: answers, coverage check, four ranked cards with time bars, add-ons, steps 4 to 6, phone with two SMS, job card, failure list. Live: chips column then cards; at 360 the rank 1 card starts about 1400 px below the first control. |
| `std-1280-light`, `std-1280-dark` | Two columns, controls left, cards right. Rank 1 card ringed in accent, pills legible in dark, slot marker visible. Looks finished. |
| `std-320` | No horizontal overflow; chips wrap one per line; cards fit. Static 7671 px tall. |
| `my-nojs`, `my-nojs1280` | Static example complete without JS; nothing hidden (0 hidden with content). Run button inert, as expected. |
| `my-reduced` | exit 0, no differences in end state. FLIP animation is skipped in code when `api.reducedMotion`. |
| `mykb` (keyboard) | Enter starts, focus on the size group; ArrowRight selects Van; Tab/ArrowRight to Neglected; Tab x5 to "Choose Inside and out", Enter sets `aria-pressed=true`; Tab x3 to Confirm, Enter; focus moves to the result (`.dm-cw-done`, ring visible); Tab once to "Show the worked example again", Enter: focus back on "Try it yourself" with ring, `demoRootRestored: true`. No trap. Tab order trail recorded in `mytrail`. |
| Only low-contrast item | The site's own "Worked example" eyebrow (`span.t-accent`), 4.07 dark / 4.21 light, estimated (backdrop filter). Shared chrome, not this page's. |

### Hostile sequences (`hostile/`, 57 steps)
1. Every option at its extreme (Van, Normal, 1.5 h, Drop-off): nothing-fits banner, "Use Up to 3 hours" button, announcement "Recommended: Inside and out. Nothing fits ...". Correct per R14.
2. Pressed the banner fix: time became Up to 3 hours, focus went to "Choose Exterior refresh". Fine.
3. Small, Light, 1.5 h, Drop-off (test vector 2): A, B tier 0, C, D "Needs a longer slot" with **no button and no pointer** to a longer slot (see finding S2).
4. Picked rank 2 (Interior reset), confirm: "This leaves out: Covers the inside only. The outside stays untouched. Built for this level of dirt. Confirm to continue." (see S4). Booked, job card "Car left at the workshop".
5. Changed an early input after booking (condition to Neglected): booked result cleared, pick kept, re-ranked A, B, D, C. No banner. A small neglected car is recommended an Exterior refresh (S1).
6. Mobile, Testfield: all four "Not available", no choose buttons, banner "Testfield is outside the example mobile area. Drop-off would put Exterior refresh first, at about 60 minutes." for a Neglected car (S1). "Switch to drop-off" worked and focus moved to a choose button.
7. Back to Mobile: suburb remembered as Testfield. Fine.
8. Demoburg, open sun, SUV, Heavy, 5 h (test vector 6): request banner, three cards "Request, office confirms", Deep detail last "Not available" with the shade reason. Matches.
9. Toggled both add-ons, confirmed: total 245, state "Requested", but the simulated SMS says "will arrive between the times booked" (S3).
10. Shrank time to 3 h after choosing add-ons totalling 245: add-ons silently dropped, both shown as "does not fit your slot, choose a longer one". No error. (N2)
11. Rapid toggling time 8 h / 1.5 h five times: no errors, final state consistent.
12. Reset mid-flow, Try again: defaults restored (SUV), 4 cards, no stale "Moved" labels. Reset again: `demoRootRestored: true`.
13. Markup injection: **not applicable**, the demo has no text field (every input is a choice group). All visitor-facing text is set through `h()` as text. The one `innerHTML` (`bar()`) takes only numbers from the logic.

### Logic called directly in Node (inputs the tests do not cover)
- Van, Normal, 3 h, Mobile Exampleton: rank 1 Exterior refresh (score 25) "Can be booked", Inside and out tier 1, no banner, add-on Quick interior vacuum offered.
- Van, Neglected, 5 h, Drop-off: rank 1 Inside and out "Built for a lighter state than yours", Deep detail tier 1, no banner.
- Invalid options (`'Bus'`, `''`, `undefined`) throw `RangeError` (unreachable from the UI).
- `total()` with a duplicated add-on name counts it once; `slotFor(481)` is null.
All test vectors in the spec reproduce in the unit tests; the static example matches `sample_run` value by value (one addition, N1).

Interaction check: it is the brief's shape. Four numbered package cards with time bars and slot markers that physically re-order (FLIP) and carry "Moved up from N" labels. The left column is choice chips, but the result is a ranked card stack, not a single result card.

## 3. Contract audit
No fetch, XHR, beacon, storage, cookies, timers before the press, observers, eval, links, `tel:`/`mailto:`. No phone numbers, emails, plates or brands. One `innerHTML` in `car-washing.js` line 11, numbers only (N3). No dashes. No banned words. Static markup: `dm-` classes only, no hidden content, SVG `aria-hidden` only.

## 4. Copy audit
- Swap test: passes. Package scope, pet hair and sand, tap/power/shade, wash water and vehicle size adjustments are specific to detailing. No section reads true for another industry unchanged.
- CTA-removal test: passes. The six-step flow, the "have ready" table and eight questions stand on their own.
- RULES.md 2: no implied clients, no prices in the body, no restated terms. RULES 3: see B1. RULES 4: Australian spelling, no hype, no dashes. RULES 5: title, description, intro, H1 and a heading with "car detailing website design" all fine; links to hub, four siblings, `/services/web/` and a research article.
- Copy and demo describe the same six steps with the same option wording and the same sample values.

## 5. Sources

| Sentence | URL | Status |
| --- | --- | --- |
| Victoria's EPA tells operators who cannot take vehicles off site to use a mobile wash mat to collect wastewater. (body, FAQ) | epa.vic.gov.au/prevent-stormwater-pollution-auto-industry | supported: "If you cannot take vehicles and equipment off site, use a mobile wash mat to collect wastewater." Page addresses workshops, detailers, sales yards. |
| The ACCC says services must be fit for any stated purpose, which includes when the customer buys on your advice. | accc.gov.au/.../consumer-rights-and-guarantees | supported (applies when the consumer buys based on the business's advice). |
| The ACCC says services must be supplied within a reasonable time if no time frame is agreed. | same | supported, verbatim. |

Claims with no source entry:
- FAQ: "Wash-water rules sit with each state's environment regulator and with councils."
- Body table: "Other states differ, so ask your regulator and council."
- Demo (R19, static and live): "Wash-water rules vary by state and council."

## Findings

**B1 blocker (copy/sources).** `car-washing.json` FAQ 3 states "Wash-water rules sit with each state's environment regulator and with councils" and `car-washing.body.html` table row says "Other states differ". Both are factual claims about regulation with no entry in `car-washing.sources.json` (RULES.md 3). Fix: source them (for example a second state's EPA page and a council page) or rewrite as questions: "Ask your state's environment regulator and your council what applies to wash water." The demo line "Wash-water rules vary by state and council" needs the same treatment or a softer "may vary".

**S1 should-fix (spec/demo).** The ranking puts time fit ahead of match (R11), so the recommender itself recommends the wrong package for the car, which is the exact problem the page sells against. Repro: Van, Normal, Up to 3 hours, Mobile: rank 1 "Exterior refresh", tagged "Can be booked", with the line "Covers the outside only. The inside stays untouched.", no banner. Same with Small, Neglected, 1.5 h (Exterior refresh first) and in the Testfield banner "Drop-off would put Exterior refresh first" for a Neglected car. Correct: when the best-scoring package is tier 1, show a banner such as "The package built for this car, {name}, needs about {m} minutes. Choose a longer slot." with the longer-slot button, or do not mark a poorly matched card "Recommended". Needs a spec change (writer) before the demo changes.

**S2 should-fix (demo).** Tier 1 cards have no button and nothing points to a longer slot unless every card is tier 1. Repro: Small, Light, 1.5 h, Drop-off: Inside and out and Deep detail show only the pill "Needs a longer slot". The builder's report says "Tier 1 cards point to the longer-slot button instead"; that is only true in the nothing-fits case. Fix: give each tier 1 card a "Use {slot}" ghost button (L.slotFor already exists).

**S3 should-fix (demo/spec).** For an edge-of-area request the result shows "State: Requested" and the request line, yet the simulated SMS says "Example Detailing Co. will arrive between the times booked for your Inside and out." Repro: Demoburg, any tier 0 pick, confirm. Correct: no prep SMS until the office confirms, or a request-acknowledgement text instead.

**S4 should-fix (spec copy).** R17 joins the coverage and depth lines after "This leaves out:", which produces sentences that leave nothing out. Repro: default inputs, choose Deep detail: "This leaves out: Covers the inside and outside. More thorough than your car needs. Confirm to continue." Also Light, pick Interior reset: "... Built for this level of dirt." Correct: list only the negative lines (outside or inside untouched, lighter state), and for a more thorough package say "This takes {n} minutes more than the recommended package" instead.

**S5 should-fix (demo, 360 px).** At 360 px the live controls take about 1400 px before the first card, so a visitor changing the vehicle size never sees the re-rank or the "Moved up" labels; only the screen reader hears "Recommended: X". The brief's named interaction is "watch the packages re-rank". Fix: show a one-line "Recommended: {name}, {m} minutes" summary directly under the controls on narrow screens, or place the cards before the mobile-only suburb and site groups.

**N1 note.** Static add-ons line reads "All together: 245 minutes, within the 300 minute slot." The spec and live show "All together: 245 minutes". Harmless, but static and live differ.

**N2 note.** Shrinking the slot after choosing add-ons drops them silently from the pick. An announcement ("Add-ons removed: they no longer fit the slot") would help.

**N3 note.** `car-washing.js` `bar()` uses `innerHTML` with numbers from the logic only. Safe today; keep it numbers-only.

**N4 note.** The site eyebrow "Worked example" measures 4.07 to 1 (dark) and 4.21 to 1 (light), estimated. Shared chrome, not this page's file.

## Not tested
- The FLIP animation itself (screenshots show end states only).
- Real screen reader output; only the live region text was read.
- Static 360 px capture is clipped at 6000 px; the tail was checked at 1280 px and in the 320 px slices.
