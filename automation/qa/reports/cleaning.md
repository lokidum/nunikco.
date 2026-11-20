# QA report: cleaning (niche)

Page: `/_preview/industries/trades/cleaning/`. Tester did not build it. Date 2026-11-21. Branch `national-rebuild`, nothing committed.

**Verdict: pass with fixes.** Nothing breaks RULES.md or KIT.md. The logic matches all 8 test vectors and the sample run. Every source supports its sentence. There were no console errors and the demo made no network requests. Three live-view usability defects should be fixed before publishing.

## 1. Automated checks

| Command | Outcome |
| --- | --- |
| `python3 automation/pages/build_demos.py --only cleaning` | exit 0. Script 16,802 of 24,576 bytes, stylesheet 8,977 of 12,288 bytes. Bundles land in `/demos/cleaning.min.*` at the repo root. |
| `node --test automation/pages/demos/cleaning.test.js` | exit 0. 28 tests, 28 pass. |
| `python3 automation/pages/build.py --only cleaning --out _preview` | exit 0, "built 1 of 1 pages", no PROBLEM lines. |
| `python3 automation/qa/check_site.py --overlay _preview --only cleaning` (also with `--warnings`) | exit 0. 0 errors, 0 warnings. |

Built page: canonical `https://nunik.co/industries/trades/cleaning/`. Title 55 characters. Description 152 characters. Intro 58 words. Body 540 words. FAQ answers 56 to 62 words. Structured data: FAQPage (4 questions), Service, BreadcrumbList and ProfessionalService.

## 2. Browser runs (shot.mjs, all under `_preview/_shots/cleaning/test/`)

| Run | Exit | What the PNGs showed |
| --- | --- | --- |
| `std-360-light`, `std-360-dark` | 0 | **Static:** reads top to bottom as one column, with no overflow and readable monospace brief. The static element is 7,509 px tall at 360, so the capture clipped at 6,000 px. The tail (the "If the answers are different" card and the actions) was captured separately in `tail/` and `actions/` and reads correctly. **Live:** the 2x2 rail and panel display correctly. On a phone, the brief sits roughly 1,000 px below the controls (see S3). |
| `std-1280-light`, `std-1280-dark` | 0 | **Static:** a clean two-column layout with parts on the left and the brief docket and emails on the right, then the steps and the alternates card. **Live:** the rail tab reads **"Frequenc / y"** because the word is split across two lines (S1). |
| `std-320` | 0 | No horizontal overflow. The "Frequenc y" split also happens here. Static is 8,464 px tall. |
| `nojs` (360, JS off) | 0 | The static example is complete and readable. Run does nothing, which is the expected WARN. |
| `reduced` (360 light, reduced motion) | 0 | Opened. No console errors. Layout is identical to the standard run. |
| `kb` (keyboard only, 360 light) | 0 | Steps: Enter on "Try it yourself"; Tab x4 to the type of clean; ArrowRight to End of lease clean (focus stays on it and the rail grows to 5 tabs); then through Next to Frequency, Access, Add-ons and State; Space toggles an add-on; ArrowLeft picks Queensland. A focus ring is visible on the Queensland radio in `kb-live`. Tab x3 reaches "Show the worked example again", and Enter returns focus to "Try it yourself". `demoRootRestored: true`. There is no keyboard trap. |
| `hostile`, `hostile3` | 0 (after fixing my own step syntax) | See section 3. 0 console errors and 0 requests from the demo in every run. |

Low contrast: the only item reported is the site's "Worked example" eyebrow (`span.t-accent`), at about 4.1 to 1 and estimated through a backdrop filter. It is shared chrome, not this page's demo. Touch targets: 0 of 24 controls are under 44 px.

## 3. Hostile sequences

1. **Run and reset clicked 10 times alternately in one tick.** The demo ends static with one live region. No errors.
2. **Every option at its extreme.** Settings: Commercial, over 1,000 m², 6 or more toilets, five nights, key supplied, alarm disarmed by the customer, paid parking, all 4 add-ons. Result: Photos or visit first and 7 questions, in the R7 order. Notes: commercial schedule. Both the enquiry email ("7 things") and the photos SMS are shown.
3. **Commercial back to Regular home (change an early input after a late one).** Frequency resets to Fortnightly and add-ons drop to "Interior windows". Matches the spec's input note.
4. **Add-on clicked 7 times quickly.** `aria-checked` and the brief agree.
5. **End of lease, NSW on the State part, back to Job, switch to Regular.** The rail drops to 4 parts and the panel is "Part 1 of 4". Switching back to End of lease keeps NSW and adds the NSW question as item 7.
6. **Reset in the middle, then start again.** The demo comes back at the defaults on Part 1, so running it twice works.
7. **Rail tab clicked 20 times in rotation.** The panel ends on the expected part. No errors.
8. **Someone on site with an alarm the customer disarms.** No alarm question, which is correct by R7(b).
9. **Copy with the clipboard rejected (stubbed).** Selects the brief (861 characters) and shows "This browser blocked copying, so the brief is selected. Copy it by hand." That works.
10. **Copy succeeds, then change the alarm.** The button still says **"Copied"** although the brief has changed (S2).
11. **Large home (5 or more, 4 or more, three or more storeys).** Photos or visit first. Questions: dog, parking, photos, height, add-ons. The SMS is shown. The add-on question was renumbered from 3 to 5 and is tinted as "new" although its text did not change (N2).
12. **Markup paste.** The demo has no text input at all (0 `input`, `textarea`, `select` or `contenteditable` elements), so there is nowhere to paste. In Node, `run({service:'<img src=x onerror=alert(1)>'})` falls back to Regular home clean. Every value shown comes from a fixed option list and is written with `h()` as text.

### Logic called directly in Node, with inputs the tests do not cover

- All 8 `test_vectors` match on size, frequency, status, questions, add-ons and brief. The 3 `alternates` statuses match.
- These all fall back without throwing: `null`, `undefined`, `[]`, a string `addons`, lower-case `'commercial clean'`, End of lease with no state or with `'Tasmania'`, and prototype keys (`__proto__`, `constructor`, `toString`).
- A home with the commercial `area` set, or a commercial clean with home fields set: the irrelevant fields are ignored.
- End of lease with 4 or more bathrooms and 3 or more storeys gives Photos or visit first, with photos, height, report, dates and state questions.
- `messages()` with 0 questions gives "confirm 0 things" and "need to confirm: .". The live view never shows these (it guards on count), so this is only a note (N4).

The interaction matches the brief: a part rail with question counts per part, a single panel, and a dashed brief docket with a three-segment status meter, line marking and Copy. It is not a column of chips above a result card.

## 4. Contract audit (KIT.md)

- No `fetch`, storage, `eval`, `innerHTML`, timers, observers, `window.`, `location`, `tel:`, `sms:`, `mailto:` or links in `cleaning.js`, `cleaning.logic.js` or `cleaning.demo.html`.
- Clipboard is used only through `copyText`. `getSelection` and `createRange` are used only in the DOM file for the fallback.
- All classes start with `dm-` and all ids start with `dm-cleaning`. No `hidden`, inline styles or `<form>`.
- No phone numbers, emails, plates or brands. The names are "Example Cleaning Co." and "Sam".
- No dashes anywhere. CSS uses tokens only, plus `#fff` on `--accent`.
- `pre.dm-cl-brief` has `tabindex="0"` and `aria-label="Quote brief"`. `aria-label` is not allowed on a generic-role `pre`, and the brief does not scroll, so it is an extra tab stop with no purpose (N5).

## 5. Copy audit

- **Swap test:** passes. The workflow, table and FAQ depend on storeys, alarms, keys, end of lease condition reports and state tenancy rules. The build note ("Whether it connects to your job software depends on what that software allows. We check before we quote.") is the one passage that would read true for any trade (N6).
- **CTA-removal test:** passes. The owner leaves with the six-step workflow, a per-type checklist and six provider questions.
- **RULES.md sections 2 to 5:**
  - No implied clients, no prices in the body, no hype words or banned phrases, no review content.
  - State rules are always attributed to Victoria, Queensland or NSW, with "for other states, ask the tenancy authority".
  - The primary query is in the intro and in the H2 "Cleaning business website design: what we build around the scope brief". The intro answers the buyer decision in its first sentence.
  - Related links pass the checker.
- **Minor copy and demo mismatches:**
  - Body step 1 says "If they leave part-way, the office sees only what they entered". The spec and the static demo say "only the type of clean and any contact details already given are kept" (N3).
  - In the static example, the Frequency part says "A regular clean adds the two notes for the quote". The notes depend on the type of clean (R8), not the frequency (N3).

## 6. Sources

| URL | Sentence(s) | Status |
| --- | --- | --- |
| consumer.vic.gov.au .../guideline-2--cleanliness.docx | Victoria professional cleaning clause after 29 March 2021 (workflow, body, FAQ) | Supported. The source reads "For residential rental agreements entered into after 29 March 2021, professional cleaning can only be required in accordance with the professional cleaning clause prescribed by regulation 12". |
| same | "average standards in the community, not spotless or pristine" (FAQ) | Supported, word for word in substance. |
| same | judged against the condition report from the start (FAQ) | Supported ("Referring to the incoming condition report and any photos or videos"). |
| same | "cleaning to a professional standard is higher than reasonably clean" | Supported, but the sentence does not appear on the page or in the demo. The source entry has no page sentence (N7). |
| rta.qld.gov.au .../carpet-cleaning-and-pest-control | QLD: cannot require a specific carpet cleaning service or a set fee (workflow, body, FAQ) | Supported ("use a specific carpet cleaning service", "pay a set fee for carpet cleaning"). |
| rta.qld.gov.au .../Exit-condition-report (redirects to a lower-case path) | Exit report compared with entry report (FAQ) | Supported. |
| nsw.gov.au .../rental-property-condition-reports | NSW exit report "by the agent and tenant in each other's presence" (workflow, body, demo) | Supported, with a narrowing. The source says "landlord or agent and tenant" and allows it to be done without the other party if they were given a reasonable opportunity to attend (N1). |

**Claims without a source entry** (generalisations rather than hard facts, listed for completeness):
- Body table: "The site often has restricted access and fixed after-hours windows."
- FAQ 1: "Often yes".

## Findings

**Should-fix**

- **S1** `automation/pages/demos/cleaning.css`, rule `.dm-cl-tab`. At 1280 (rail column about 500 px, so 4 tabs of about 115 px) and at 320, the tab label "Frequency" is broken mid-word into "Frequenc" and "y" (`std-1280-*/live-*.png`, `std-320/live-320-light.png`, `hostile/h-large-home-1280-dark.png`). This happens on the default desktop view. Correct: the word stays whole. For example, give the name its own non-breaking span with `min-width:max-content`, lower the number and gap sizes, or let the rail use `minmax(7.5rem,1fr)` so it wraps to 2 columns instead.
- **S2** `automation/pages/demos/cleaning.js`, `copied` flag in `update()`. Steps: press Copy the brief (clipboard allowed), then change any answer. The button still reads "Copied" while the brief is different from what was copied (`hostile/h-large-home-1280-dark.png`: "Copied" over a changed brief). The button then claims the current brief is on the clipboard when it is not. Correct: reset `copied` when `r.brief` changes, or show "Copied" only until the next change.
- **S3** `automation/pages/demos/cleaning.js` and `cleaning.css` (live layout under 900 px). At 360 the brief docket starts about 1,000 px below the answer panel (`std-360-dark/live-360-dark-p0/p1.png`). The page's main interaction ("Every answer rewrites the brief, and the lines that come from the open part are marked") cannot be seen while answering on a phone. Correct: on narrow screens, make the change visible next to the controls. For example, put a compact status meter and question count above the panel, or add a "See the brief" button that scrolls to the docket.

**Notes**

- **N1** `cleaning.body.html`, `cleaning.workflow.json` (`eol_state.NSW`), `cleaning.demo.html`. "In NSW it should be done by the agent and tenant in each other's presence." The source says "landlord or agent and tenant" and allows an absent party who had a reasonable opportunity to attend. Consider "by the landlord or agent and the tenant together". This is acceptable as written because "should" matches the source.
- **N2** `cleaning.js` (`seen`). The new-line tint compares full line text, so a question that is only renumbered is tinted as new (hostile sequence 11: "5. Ask whether each add-on..." tinted). Compare on the text without the number.
- **N3** Copy and demo wording:
  - `cleaning.body.html` step 1 ("the office sees only what they entered") versus the spec's step 1 failure path ("only the type of clean and any contact details already given are kept").
  - `cleaning.demo.html` Frequency part "A regular clean adds the two notes for the quote". R8 ties the notes to the type, so the line belongs under Job.
- **N4** `cleaning.logic.js` `messages()` gives "confirm 0 things" and "confirm: ." when there are no questions. The live view guards against this. The function could return null for those messages instead.
- **N5** `cleaning.js`: `pre.dm-cl-brief` with `tabindex="0"` and `aria-label` is an extra, purposeless tab stop, and the label is prohibited on a generic role. Drop both, or wrap the brief in a `role="region"` with the label.
- **N6** `cleaning.json` `build_note`: the second and third sentences would read true for any trade. They could name a cleaning job record (key, alarm and pets fields).
- **N7** `cleaning.sources.json` holds an entry ("cleaning to a professional standard is higher than reasonably clean") whose sentence is not on the page.
- **N8** The static example is 7,509 px tall at 360 and 8,464 px at 320. "Try it yourself" sits after all of it. This is allowed by the KIT (full static), but the five questions appear twice in a row (brief, then the follow-up email). Consider shortening the follow-up email to its first sentence plus "(the five questions above)".
- **N9** The KIT Pitfalls section's 15/8 KB guidance is exceeded (16.8/9.0 KB). The enforced 24/12 KB limits are met.
- **N10** The site eyebrow "Worked example" measures about 4.1 to 1 (estimated). It is shared chrome, not this page's.

## Builder's claims checked

- 1280 after the rail CSS tweak: **not fine**, see S1.
- The bottom of the static example at 360: now seen by eye in `tail/` and `actions/`. It is fine.
- Copy in a real browser: success and the blocked fallback both work, but the label persists (S2).
- Reduced motion: PNGs opened and fine.
- The spec gaps the builder listed are disclosed and reasonable. The omission of `questions_follow_up` in live is consistent with R1.

## Not tested

- Screen reader output was not listened to.
- Overlap with the fixed "Book a call" button in a real browser (the tool hides fixed chrome).
- Clipboard on real Safari or Firefox.
