# QA report: services (Bottleneck picker)

Page: http://127.0.0.1:8080/_preview/services/ (kind: services list). Tested 2026-11-21 on branch national-rebuild. I wrote only this report and scratch files under `_preview/_shots/services/test/`.

Verdict: **pass with fixes**. No blockers. Three should-fix items and four notes.

## 1. Automated checks

| Command | Outcome |
| --- | --- |
| `python3 automation/pages/build_demos.py --only services` | exit 0. Script 7466 of 24576 bytes, stylesheet 10189 of 12288 bytes. No PROBLEM lines. Bundles land in `demos/services.min.js` / `.min.css` at the repo root. |
| `node --test automation/pages/demos/services.test.js` | exit 0. 16 tests, 16 pass. |
| `python3 automation/pages/build.py --only services --out _preview` | exit 0, "built 1 of 1 pages". |
| `python3 automation/qa/check_site.py --overlay _preview --only services` (also with `--warnings`) | exit 0, 0 errors, 0 warnings. |

Head checks on the built page: title "Web Design, Branding & Automation Services \| Nunik Co." (54 chars), description 135 chars, canonical `https://nunik.co/services/`, one H1 from the brief, no em or en dashes, schema CollectionPage + ProfessionalService + BreadcrumbList. Intro 51 words. Body 613 words.

## 2. Browser runs (shot.mjs, each in its own `--out`)

| Run | Result |
| --- | --- |
| std-360-light, std-360-dark, std-1280-light, std-1280-dark (static then live) | All exit 0. No console errors, no overflow, 0 small targets (0/4 static, 0/15 live), 0 unnamed, 0 hidden with content, 0 requests from the demo. |
| std-320 light | exit 0, same clean checks. |
| res-320-dark (result column only, live then after "Untick all") | Ranked cards readable at 238 px column width; empty state shows only "Tick at least one statement to see an order." with no scores and no links. |
| nojs (360) | exit 0. Static example complete; run button inert (expected WARN). |
| reduced (360 light, reduced motion) | exit 0, clean. FLIP slide code is skipped when `api.reducedMotion`. |
| kb3 (keyboard only, 360 light) | exit 0, 28 steps, 0 failed. `demoRootRestored: true`, focus ends on "Try it yourself" with a visible ring. |
| ring (360 dark, list only) | Focus ring on a checkbox row: 2 px solid accent outline, offset 2 px, drawn on the label via `:has(:focus-visible)`. |
| hostile (360 light) | exit 0, 22 steps, 0 failed, 0 console errors, 0 requests from the demo. |

The only low-contrast flag in every run is the site's own "Worked example" eyebrow outside the demo root (ratio 4.07 dark, 4.21 light, estimated because of a backdrop filter). Not this demo's to fix.

What the PNGs show:
- Static 360 light: one column, ten checklist rows with "Ticked" tags on S1, S3, S6, ranked cards Brand identity 4, Web design 3, Automation 3, points table that collapses to stacked rows under 600 px, the "If the ticks are different" card, then the button. Long (4749 px) but nothing clipped or cramped.
- Static 1280 dark: two columns, checklist left, ranked cards right, table and alternatives full width. Clean.
- Live 1280 light: heading "Tick what sounds like your business", S1 and S3 ticked, order Web design 3 > Automation 3 > Brand identity 1, "Untick all" below the list, reset button in the footer. Clean.
- Live 360 dark / 320: readable, pips and totals wrap correctly.
- Fixed "Book a call" button and the cursor dot are hidden by the tool, so overlap with them was not checked.

### Keyboard

Enter on "Try it yourself" goes live and focuses S1. Space toggles a box. Tab order: S1 to S10, "Untick all", the three result links (only when something is ticked), "Show the worked example again". "Untick all" (Enter) clears every box, shows the prompt, removes the links and moves focus back to S1. From S1, 11 Tabs reach the reset button in the empty state; Enter restores the example and focuses "Try it yourself". Pressing it again re-runs `init` with the defaults S1 and S3. No trap.

### Hostile sequences (results read from the page after each)

| # | Sequence | Result |
| --- | --- | --- |
| H1 | Tick all ten | Web design 11 > Automation 11 > Brand identity 10, tie text shown. Matches the spec vector. |
| H2 | Untick all | Prompt only, 0 links, nothing ticked. |
| H3 | Untick all three more times while empty | Unchanged, no errors. |
| H4 | Click S1 51 times in one tick | Ends ticked (odd count): Web 3 > Brand 1 > Automation 0. After 500 ms every card's inline `transform` is empty (no stuck animation). |
| H5 | Tick S10 (late), then untick S1 (early) | Automation 2 > Web design 1 > Brand identity 0. Correct. |
| H6 | Fire two `change` events on S6 without ticking it | No change; the handler reads `checked`, so phantom events do nothing. |
| H7 | Tick S7 then reset in the same tick (mid-animation) | Static example back, root not live, no errors. |
| H8 | Run again after reset | Defaults S1, S3 again. |
| H9 | Reset, then look for a second reset | Only "Try it yourself" present. |
| H10 | Untick S3 and S1, tick S5 (two services at 0) | Automation 3 > Web design 0 > Brand identity 0, both zero cards say "nothing you ticked points to it. Total 0. Tied on 0 with ...". |
| H11 | Click the label text, not the box | Toggles the box. |
| H12 | Zero-score pips | 0 pips rendered, row keeps its height. |
| Markup paste | No text field exists in the demo, so nothing can be pasted. In Node, `run(['<img src=x onerror=alert(1)>', 'S2'])` ignores the unknown id (web 3). The DOM writes only via `textContent` and `h()`. |

### Spec comparison

- Static vs `sample_run`: ticks S1, S3, S6; scores web 3, automation 3, brand 4; order brand, web, automation. All match, and each reason sentence equals `run()` output (checked by the unit test and by eye).
- Every `test_vector` passes in the unit tests. I also worked by hand and ran in Node: S4+S8 (automation 3 = brand 3 > web 0), S6+S7+S8 (brand 9, web 1, auto 0), S2+S9+S1 (web 9, brand 1), S10+S7 (brand 3 > web 2 = auto 2), S5+S10 (auto 5, web 1), S1 x3 (counts once), S7 alone. All correct.
- Interaction: a real multi-select checklist on the left with ranked, numbered, re-ordering service cards on the right. It is the shape the brief names, not choice chips over a card.

## 3. Contract audit

Grep of `services.js`, `services.logic.js` and `services.demo.html` for `innerHTML`, `fetch`, `XMLHttpRequest`, storage, cookies, timers, observers, `eval`, `window.`, `location`, `open(`, `tel:`, `mailto`, `http`: no matches. Nothing runs before the button press (`mount` only). The only links are the three internal service pages, which R5 requires. No phone numbers, emails, plates or brands; the business is "Example Plumbing Co". The JS sets inline `transform`/`transition` for the slide in live mode only; it is cleared after the animation and reset restores the snapshot. Every class has the `dm-` prefix and a rule.

## 4. Copy audit

- Swap test: this is the cross-industry services hub, so the body is meant to read true for any trade or city. The demo's statements mention a van and an invoice, which reads as trades, but the "Example Plumbing Co" label could be swapped for any business and still read true. For this page kind that is acceptable, not a defect.
- CTA-removal test: passes. Without the CTAs an owner still has the symptom table, what will not be fixed, the have-ready list per service, the tie order and when to break it, and three questions for any provider.
- RULES 2 to 5: no implied clients, no invented stats, no state rules, no advice, no banned or hype words (the only hits are in the spec's `avoid` list), no dashes, no review content, no prices or restated terms in the body. The primary query is in the intro and in the H2 "What web design, branding and automation services each fix". The intro answers the decision in its first sentence. No FAQ is expected for this kind (it uses `children_heading`).
- Copy and demo match: the body table's symptoms are the ten statements, the tie order and its reason match R4.

## 5. Sources

`services.sources.json` is `[]`. The page states no industry facts that need a source: the weights are labelled example scoring, and the remaining claims ("Without domain access the site cannot go live on your address", "A site built without a target action ends up as a brochure") are general reasoning, not statistics or regulations. Nothing to fetch.

## Findings

1. **should-fix, demo** (`automation/pages/content/services.demo.html`, "If the ticks are different" card): "A service scores nothing. It is still listed, last, with its link". That is wrong when two services score 0. Spec vector S3+S5 gives Automation 6, **Web design 0 in second place**, Brand identity 0 third (reproduced live in H10). Correct: "It is still listed, below every service that scored, with its link, and its reason says nothing you ticked points to it. Total 0."
2. **should-fix, copy** (`automation/pages/content/services.body.html`, third section): the heading "Why web goes first in a tie, and three reasons to skip it" promises three reasons to skip web, but the section gives two (enquiries already being lost, so automation; the logo holding you back, so brand). The third sentence, "A website still comes first for most owners who are not yet getting enquiries", is a reason *not* to skip. Correct: "two reasons to skip it", or add a real third reason.
3. **should-fix, spec** (`automation/pages/content/services.workflow.json`): step 1 `customer_sees` says "Ten labelled checkboxes, none ticked, and the prompt in R7", but `inputs[0].default` is `["S1","S3"]`. The builder followed the default (live view opens with S1 and S3 ticked and says "Two statements start ticked; untick them to start clean"). That is reasonable, but the spec contradicts itself. Correct: change step 1 to "Ten labelled checkboxes with S1 and S3 ticked, and the ranked result", or set the default to `[]`.
4. **note, demo** (`services.demo.html`): "The same statement ticked twice. It counts once." A visitor cannot tick a checkbox twice, so this reads as an internal test note. Correct: drop the bullet; the spec rule stays in the logic and tests.
5. **note, copy** (`automation/pages/content/services.json`): the description promises "who owns what afterwards", but the body only gives questions to ask about logins and files. It never says who owns what. RULES section 2 keeps ownership terms out of the body, so the fix is to reword the description, for example "...what to have ready and what to ask about logins and files."
6. **note, demo** (`automation/pages/demos/services.css`): on a ticked row the focus outline uses the same accent colour as the ticked border, so focus shows as a slightly thicker double border (see `ring/ring-360-dark.png`, S3). It is visible but subtle. You could use `outline-offset: 3px` or a `--text` coloured outline on ticked rows.
7. **note, copy** (`services.json` related): "The [Canberra page](/locations/canberra/) lists the published prices in one place." RULES section 2 names `/locations/canberra/#pricing`. The page also leans on Canberra on a page meant to read nationwide. You could link the research cost article only, or point straight to the anchor.

## Not tested

- The FLIP slide animation as it plays (screenshots show final states only).
- A real screen reader. The live region text was checked: "Order: Automation 3, then Brand identity 3, then Web design 0."
- Overlap with the fixed "Book a call" button and the cursor dot, which the shot tool hides.
- Forced-colours / Windows high-contrast mode, where the redrawn `appearance: none` checkbox depends on pseudo-element borders.
