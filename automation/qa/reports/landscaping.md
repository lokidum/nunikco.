# QA report: landscaping (niche)

Page: `http://127.0.0.1:8080/_preview/industries/trades/landscaping/`
Verdict: **pass with fixes**. No blockers. The automated checks, the keyboard path, restore, the no-JS read and every spec vector pass. What needs fixing: the live reply bubble cuts text off mid-line, two FAQ generalisations have no source, two small body copy errors, and an accessible-name problem on the reply text.

## 1. Automated checks

| Command | Outcome |
| --- | --- |
| `python3 automation/pages/build_demos.py --only landscaping` | exit 0. Script 14,496 of 24,576 bytes, stylesheet 9,411 of 12,288 bytes. No PROBLEM lines. Bundles are written to `demos/landscaping.min.js` and `.min.css` at the repo root. |
| `node --test automation/pages/demos/landscaping.test.js` | exit 0. 29 tests, 29 pass. |
| `python3 automation/pages/build.py --only landscaping --out _preview` | exit 0. "built 1 of 1 pages", no PROBLEM lines. |
| `python3 automation/qa/check_site.py --overlay _preview --only landscaping` (also with `--warnings`) | exit 0. 0 errors, 0 warnings. |

Canonical in the built page: `https://nunik.co/industries/trades/landscaping/`.
Title 57 characters, description 138 characters, intro 55 words, body 545 words, build_note 51 words, FAQ answers 52 to 60 words. All are within FORMAT.md limits.

## 2. Browser runs (all under `_preview/_shots/landscaping/test/`)

| Run | Exit | What the PNGs show |
| --- | --- | --- |
| `std-360-light`, `std-360-dark` | 0 | Static: one column. Ruled worksheet lines with bars and "N of max", then the verdict card (score, cut-off scale, legend, outcome and pill, reasons, outcome line), the full reply bubble, the 7-step card timeline, the alternates card and the example-values note. No overflow, no clipping. Text is readable in both themes. Live: each line is a 2-column grid of radio chips with its bar and reason. The verdict card and reply come after all five groups. The reply bubble is cut off mid-line by its 13rem scroll box (see findings). |
| `std-1280-light`, `std-1280-dark` | 0 | Static: worksheet on the left, verdict and reply on the right, then timeline and alternates full width. Clean. Live: the reply bubble is cut off after "6) Is the person accepting". There is no visible scroll cue (macOS overlay scrollbars). |
| `std-320-light` | 0 | No overflow. The only warning is that the 6,406 px static capture was clipped at the tool's 6,000 px limit (a capture limit, not a page fault). |
| `nojs` (360, dark) | 0 (expected WARN about the run button) | The static example reads completely top to bottom: inputs, points, reasons, verdict, full reply, all 7 steps with failure paths, alternates, note. Nothing is hidden (0 hidden with content). |
| `reduced` (360, light, reduced motion) | 0 | Same as the standard run, with no motion issues. |
| `kb` (keyboard only, 360 light) | 0 | See below. `demoRootRestored: true`. |
| `hostile` | 0 | 27 steps, 0 failed, 0 console errors, 0 requests from the demo. |

The only low-contrast item in every run is the shared section eyebrow "Worked example" (4.07 dark, 4.21 light, estimated because of the backdrop filter). It is site chrome, not this page's.

The fixed "Book a call" button and the cursor dot are hidden by the tool, so I did not test overlap with them.

### Keyboard path
1. Focus "Try it yourself" and press Enter. Focus lands on the checked budget chip "$5,000 to $15,000".
2. ArrowLeft selects "$2,000 to $5,000". The verdict reads "Score: 66 of 100 ... Last change: Budget -21. Score 87 to 66." The budget line shows the "Budget -21" badge and accent rule.
3. Tab order: Timing, Project type, Access, Slope (one stop per group), then the reply text (named "Reply text, scrolls"), then "Send the reply (on screen only)".
4. Enter. Focus moves to "No reply after 5 days (example)". Space. Focus moves to the thread, the pill shows "Parked", and the system lines appear.
5. Tab twice reaches "Show the worked example again". Enter returns focus to "Try it yourself".

A visible 2 px accent ring showed at every shot (kb-live, kb-sent, kb-parked, kb-restored). There was no keyboard trap. End on a group jumps to "Not sure".

## 3. Hostile sequences (in the browser; console and network checked after each)

| # | Sequence | Result |
| --- | --- | --- |
| 1 | Budget, access and slope set to Not sure, timing No date | 35, Not yet. Flag "Ask before anything else: Budget, Access, Slope not known yet." Three "not known yet, ask" tags. Matches the all_unknown vector. |
| 2 | Worst case: redesign, steps, steep, no date, under $2,000 | 17, Not yet, 3 eyes-on-site reasons. Correct. |
| 3 | Best case: paving, open, flat, 1 to 3 months, over $40,000 | 100, Photo quote, "Nothing on this enquiry." The marker is clamped to x=98. Correct. |
| 4 | 60 rapid alternating budget clicks | Ends at 100. No error and no duplicate DOM. |
| 5 | Re-click the already selected option | "Last change: no points moved. Score stays 100." |
| 6 | Paving to Retaining wall (no points move, but the outcome flips to Site visit) | "Last change: no points moved", while the outcome changed from Photo quote to Site visit (note below). |
| 7 | 20 synthetic clicks on Send | One state change only (the button is replaced). Then two clicks on No reply give Parked. |
| 8 | Change an early input (timing) after Parked | Flow resets to the Send button and the pill returns to "Visit offered". Correct. |
| 9 | Turf and lawn with a site visit | 6 questions, no type question (spec gap, see findings). |
| 10 | Not yet, then Send, then No reply | "Card: Not yet", then Parked. Correct. |
| 11 | Reset in mid-flow, then run again three times | Each restart is clean at 87. One `.dm-sr` live region. Ids keep the `dm-landscaping-` prefix. |
| 12 | Paste `<img src=x onerror=alert(1)>` | There is no text field in the demo, so nothing can be pasted. All output goes through `h()` and `textContent`. In Node, `fill()` with markup in the name prints it as literal text. |

## 4. Logic called directly in Node (inputs the tests do not cover)

- `run({budget:'not sure'})` (wrong case) gives an error. `run('string')` gives an error. `project_type:'__proto__'` and `budget:'toString'` give errors. Good.
- Extra keys are ignored. A frozen input object works.
- `budgetPoints('Over $40,000','Nonexistent')` returns 0 (NaN gap), but `run()` guards this through `check()`.
- `fill()` with an empty question list gives "Please reply with: . A range ...". This is unreachable, because every outcome has at least 2 questions.
- `fill()` uses `String.replace` with the name as replacement. A name containing `$&` would be mangled. This is unreachable, because the name is a constant.
- Turf and lawn with access and slope Not sure, Within 4 weeks, under $2,000: 75, Site visit, askFirst true. The card is both "ask before anything else" and Site visit, which agrees with the spec as written.

## 5. Spec compared with the static example

- Every `sample_run` value appears in the static example: the inputs, the points (35, 25, 15, 9, 3), the score 87, both visit reasons, the outcome and outcome line, all 7 questions and the filled site_visit message. The bars (100, 100, 100, 60, 30 percent) match.
- The tyre_kicker alternate shows reason lines 1, 2 and 6, the outcome line and the full not_yet reply. The score-51 alternate shows only the summary and its outcome line.
- All 8 test vectors and 4 alternates pass in the unit tests, and I checked 4 of them live in the browser.
- One small mismatch: the static scale marker is at `x="86"`, but the live code puts it at `x=score` (87). The marker is off by one point in the static drawing.
- The builder's listed spec gaps are accurate (I checked the `?.` drop, the missing type questions and the "2 or more Not sure" reading).

The interaction is the one the brief names (a weighted fit worksheet that explains each reason). The ruled lines with bars, point badges, the cut-off scale and the "Last change" line make it more than a chip column above a card. At 360 px, though, the live view does read as five chip groups with the verdict about 1,500 px below.

## 6. Contract audit (KIT.md)

Searched `landscaping.js`, `landscaping.logic.js` and `landscaping.demo.html` for: innerHTML, eval, fetch, XHR, sendBeacon, storage, cookies, setTimeout, setInterval, observers, addEventListener, location, window.open, href, tel:, mailto: and http. None found.
- Nothing runs before the button press.
- No links out. No phone numbers, emails, plates or brands. The names are "Example Landscapes", "Jordan" and "Exampleton".
- No en or em dashes in any of the page's files.
- Every class starts with `dm-`.
- The static example uses no facts outside the spec.

## 7. Copy audit

- **Primary phrase.** "landscaping website design" is in the intro and in the build heading. The H1 comes from the brief. The intro's first sentence answers the buyer decision.
- **Headings** are specific to this page.
- **Banned words.** No hype words, no 24/7, no guarantees and no implied clients.
- **Prices.** The build adds the standard prices paragraph once. The body does not restate prices, GST, ownership or lock-in.
- **Copy and demo agree.** Same 7 steps, same weights (35, 25, 15, 15, 10), same 14 and 0 budget rule, same cut-offs (40 and 55), same 5-day park.
- **State rules** are named by state (QLD, NSW), and ABLIS is linked as the national starting point.
- **Swap test.** The workflow section and the "Before you drive out" table are landscaping-specific: underground services, retaining walls, slope, wheelbarrow access. The "Questions for any provider or software" list would read true for cleaning or electrical with no change.
- **CTA-removal test.** Passes. With the calls to action removed, an owner still leaves with the weights, the cut-offs, the reply questions and a checklist.
- **"tyre-kicker" in the intro.** The spec avoids it only in customer-facing text, and the intro is written to the owner, so this is acceptable.

## 8. Sources

| Sentence | URL | Status |
| --- | --- | --- |
| BYDA is free; plans come from asset owners | https://www.byda.com.au/faqs/ | supported ("It is FREE to lodge a BYDA enquiry"; plans "sent out by the asset owners") |
| Plans indicative only; not approval to dig | same | supported |
| Plans expire; date varies by owner | same | supported |
| QLD structural landscaping licence covers retaining walls only up to the height not needing engineering certification under a local law | https://www.qbcc.qld.gov.au/node/1056 | supported (scope: "retaining walls of a height that do not require an engineering certification under a local law") |
| NSW home building law caps deposit at 10 percent | https://www.nsw.gov.au/housing-and-construction/building-or-renovating-a-home/preparing/contracts | supported. The page does not say whether landscaping is covered, and the copy rightly tells owners to ask. |
| ABLIS finds which licences you need | https://ablis.business.gov.au/ | supported |

Factual claims on the page with no source entry:
- FAQ 2: "Many owners look at those on site and use photos only to confirm budget and timing before the drive."
- FAQ 1: "someone with no date and a budget far below the job is rarely ready".
- Table: "Height and approval rules differ by state and council" (a general hedge, low risk).

## 9. Findings

1. **should-fix: the live reply text is clipped mid-line with no visible scroll cue.**
   - File: `automation/pages/demos/landscaping.css`, line 47: `#dm-landscaping.dm-live .dm-msg-out .dm-msg-text{max-height:13rem;overflow-y:auto}`.
   - Steps: press Try it yourself. At 1280 the reply stops at "6) Is the person accepting". At 360, set budget, access and slope to Not sure and timing to No date: even the short not-yet reply stops at "as soon as we hear".
   - Correct: show the whole reply (drop the max-height, as the static example does). Or add a visible fade or "scroll for more" cue and a height that never cuts a short message.
2. **should-fix: the focusable reply text replaces its own content with an aria-label.**
   - File: `landscaping.js`, lines 97 to 99: `body.setAttribute('aria-label', 'Reply text, scrolls')` on a `<p>`.
   - Chrome exposes the paragraph's name as "Reply text, scrolls", so a screen reader user tabbing to it hears that rather than the message. ARIA also prohibits naming the paragraph role.
   - Correct: remove the aria-label (and the tabindex once finding 1 removes the scroll box). If a scroller remains, wrap it in a `div` with `role="region"` and `aria-label="Reply text"`.
3. **should-fix: two FAQ statements about industry practice have no source.**
   - File: `landscaping.json`, faq[1]: "Many owners look at those on site and use photos only to confirm budget and timing before the drive."
   - Also faq[0]: "someone with no date and a budget far below the job is rarely ready."
   - Correct: rewrite both as advice, not observed fact. For example: "Look at those on site, and use photos to confirm budget and timing before the drive." And: "someone with no date and a budget far below the job may not be ready yet."
4. **should-fix: the cut-offs are not labelled as examples in the body (R1).**
   - File: `landscaping.body.html`, step 4: "Under 40 is not yet. ... Those score 55 or more for a site visit, or 40 to 54 for a photo quote first."
   - The intro line labels only "The weights below are examples".
   - Correct: "Under 40 (an example cut-off) is not yet ...", or "The weights and cut-offs below are examples: set your own."
5. **should-fix: the body table gets the count wrong.**
   - File: `landscaping.body.html`, row "Your five minimum budget bands by project type".
   - There are six project types and five bands, so "five minimum budget bands" is wrong.
   - Correct: "Your minimum budget band for each project type".
6. **should-fix (spec): Turf and lawn and Full garden redesign have no project-type question.**
   - File: `landscaping.workflow.json`, R9 and `TYPE_Q` in `landscaping.logic.js`. R9 promises "the one project-type question" for every outcome, but those two types get none, so their site-visit reply has 6 questions.
   - A full redesign is the type that most needs a scope question.
   - Correct: the writer adds a type question for both types to the spec and to `TYPE_Q`, plus a test vector.
7. **note: the table header promises regulator facts, but two rows are owner practice.**
   - File: `landscaping.body.html`. The header "What a regulator or service says" sits over the rows "Your own practice: ..." and "Your own numbers ...".
   - Correct: a neutral header such as "Where the answer comes from".
8. **note: the outcome label and the pill repeat each other.**
   - On a Not yet result the outcome reads "Not yet" followed by a pill that also says "Not yet" (`landscaping.js` line 117).
   - Correct: give the not_yet state a different pill label, such as "Questions sent", or omit the pill when it repeats the outcome.
9. **note: "Last change" says nothing moved when the outcome did change.**
   - Steps: from Paving or patio, open, flat, 1 to 3 months, over $40,000, pick Retaining wall. The line reads "Last change: no points moved. Score stays 100.", while the outcome flips from Photo quote to Site visit (the eyes-on-site rule).
   - Correct: mention the outcome change, for example "Outcome now Site visit: a retaining wall is always looked at on site."
10. **note: the static scale marker is one point off.**
    - File: `landscaping.demo.html`, `<rect class="dm-ls-mark" x="86">`. The live code draws it at x=87 for the same score.
    - Correct: `x="87"`.
11. **note: the provider-questions list fails the swap test.**
    - File: `landscaping.body.html`, "Questions for any provider or software". The seven questions are generic to any trade.
    - Correct: tie one or two of them to landscaping, for example: does the form ask slope and access, and can it ask for photos of the route from the street.
12. **note: on phones the verdict sits far below the first control.**
    - At 360 px the verdict card is about 1,500 px below the budget control. The "Running score" line at the top and the per-line badges soften this.
    - Correct (optional): repeat the running score line just above the verdict card, or make it sticky-free but nearer the lower groups.
13. **note: the zone colours on the cut-off scale are very faint.**
    - The 40 to 54 zone (`--accent-glow`) is barely visible in light mode. The scale is decorative and the legend carries the meaning.
