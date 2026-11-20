# QA report: hospitality (hub)

Preview: http://127.0.0.1:8080/_preview/industries/hospitality/
Tester scratch: `_preview/_shots/hospitality/test/mine/` (an older set of files from an earlier run sits beside it in `test/`; I did not rely on those).

Verdict: **pass with fixes**. No blockers. Four layout and copy problems to fix, all small.

## 1. Commands

| Command | Outcome |
| --- | --- |
| `python3 automation/pages/build_demos.py --only hospitality` | Exit 0. Script 17113 of 24576 bytes, stylesheet 9070 of 12288 bytes. No PROBLEM lines. |
| `node --test automation/pages/demos/hospitality.test.js` | 33 tests, 33 pass, 0 fail. |
| `python3 automation/pages/build.py --only hospitality --out _preview` | Exit 0, "built 1 of 1 pages". |
| `python3 automation/qa/check_site.py --overlay _preview --only hospitality` | Exit 0, "0 errors, 0 warnings". |

Built page: canonical `https://nunik.co/industries/hospitality/`, no FAQPage schema (correct for a hub), the unpublished GBP checklist link renders as a plain `span.ra-xref`, and all five niche pages exist in the preview and live trees.

## 2. Browser runs (shot.mjs)

| Run | Exit | What I saw |
| --- | --- | --- |
| std 360 light, static + live | 0 | Static reads top to bottom. Matrix fits with no horizontal scroll. "Appointment client" row header runs into the first cell's dots (see F1). |
| std 360 dark, static + live | 0 | Same as light. Tokens switch correctly. Pips, the Chosen and Shortest marks and the accent-glow headers are all legible. |
| std 1280 light static | 0 | Two columns, matrix left and result right. Alternates card is two columns and the travel line is full width. Clean. |
| std 1280 dark live | 0 | Clean. "Pick any cell" heading, highlighted MAP LISTING and Diner headers, Clear the choice button, result card in R3 order and travel line below. |
| std 1280 light live | 0 | Report clean (no overflow, no small targets). I did not open the PNG. |
| 320 light, static + live (and matrix-only captures at 320 light and dark) | 0 | Column headers break mid-word ("MAP LISTIN G", "SOCIAL PROFIL E", "REPEAT CUSTOM ER"). "SHORTEST" touches the cell border. "Appointment" overlaps the dots (F1, F2). |
| No JS, 360 | 0 | Expected WARN only (run button inert). The static example is complete: chosen values, the full matrix, the diner|map path, the confirmation, the travel line, two alternate cells with confirmations, the empty state and the disclaimer. Nothing is hidden. |
| Reduced motion, 360 light | 0 | No issues. |
| Keyboard, 360 light (`mine/kb.json`) | 0 | Enter starts it with focus on diner|map (aria-pressed true). ArrowDown x2 reaches appointment|map and the appointment-type radiogroup appears. End moves to appointment|repeat. Tab reaches the radiogroup, and ArrowRight switches the link to /massage-parlours/. Tab order after that: Clear the choice, result link, travel link, Show the worked example again. Clear empties the result to the R6 sentence, removes the radiogroup and returns focus to the last cell. Reset returns focus to Try it yourself. `demoRootRestored: true`. 0 console errors, 0 demo requests. |
| Focus ring, 360 dark (`mine/ring`) | 0 | Keyboard focus on a cell gives a 2 px solid accent outline, which is visible in the PNG. |

The only low-contrast item on every run is the section eyebrow "Worked example" (estimated 4.07, behind a backdrop filter). That is site chrome outside the demo and not this page's to fix.

## 3. Hostile sequences (`mine/hostile.json`, 360 dark, exit 0, 0 console errors, 0 network requests from the demo)

1. 40 rapid clicks on diner|social: one result card, correct heading.
2. Clicked all nine cells in turn. Each one showed the spec step count, comparison and page, with exactly one aria-pressed cell (table below).
3. appointment|social, then switched to "Treatment chosen by need": the link went to /massage-parlours/ and the confirmation became the 60-minute massage for Ana.
4. Changed an early input after a late one: moving to diner|repeat removed the radiogroup. Back to appointment|repeat, the earlier "by need" choice was kept and the page was still massage-parlours. Consistent.
5. Pressed Clear twice in a row: R6 sentence, 0 pressed cells, 0 highlighted headers, travel line still present. No error.
6. Arrow keys after Clear: ArrowLeft, Home, ArrowLeft (wraps to repeat), ArrowUp, and ArrowUp from the top row (wraps to the bottom row). All moved and selected correctly.
7. Reset in the middle of the appointment row, then Try again: one table, the default diner|map result and no stray radiogroup.
8. Run then reset 12 times in a fast loop: ended live, with exactly one `dm-sr` status region on the page.
9. Markup injection: the demo has no text fields (0 input, textarea or contenteditable), so nothing can be pasted. In the logic, `<img src=x onerror=alert(1)>` as customer gives the R6 message, and as appointment_type it falls back to the timed service. All DOM output goes through `h()` textContent, and there is no `innerHTML` in the source.
10. Links in the live demo: only `/industries/hospitality/restaurants/` (or the row's page) and `/industries/hospitality/travel-agencies/`. Same-site, with no target, tel, sms or mailto.

Logic called directly in Node with inputs the tests don't cover: lowercase or padded labels, numbers, objects, `constructor` and `null`/`undefined` input all give the R6 state. `move(undefined)` and `describeCell('x|y')` throw, but the UI never calls them with bad keys. `appointment_type: 'need'` (an id) falls back to salons, while row and column ids are accepted. That is only an inconsistency.

### Live results against the test vectors

| Cell | Steps | Comparison | Page | Spec |
| --- | --- | --- | --- | --- |
| diner|map | 5 | 1 more step | restaurants | match |
| diner|social | 6 | 2 more steps | restaurants | match |
| diner|repeat | 4 | shortest | restaurants | match |
| overnight|map | 6 | shortest | hotels | match |
| overnight|social | 7 | 1 more step | hotels | match |
| overnight|repeat | 6 | shortest | hotels | match |
| appointment|map (timed / need) | 5 | 2 more steps | salons / massage-parlours | match |
| appointment|social | 5 | 2 more steps | salons | match |
| appointment|repeat | 3 | shortest | salons / massage-parlours | match |
| nothing | n/a | R6 sentence, no page | n/a | match |

The static example against `sample_run` matches value by value: inputs, cell, entry, five steps, count, comparison, page label and href, the fixed line, and both alternates (overnight|map 6, shortest, hotels; appointment|repeat by need 3, shortest, massage-parlours).

The interaction is the brief's: a real 3 by 3 table with row and column headers, step counts and pips. Picking a cell sets both axes. It is not a column of chips above a card.

## 4. Contract audit

The source has no fetch, XHR, beacon, socket, storage, cookie, analytics, `window.open`, `location`, tel/sms/mailto, `innerHTML`, `eval`, timers or observers. The static markup has no `hidden`, `aria-hidden`, inline style, form, script, `href="#"` or non-`dm-` class. The sample data looks fictional (Example Hospitality Group, Mia, Theo, Ana, Example Garden Room, EXAMPLE-0042), and there are no phone numbers, emails or brands. The links are same-site niche pages, which the brief asks for ("links the niche page"), so this is a note, not a defect.

## 5. Copy audit

- Swap test: passes. The hub turns on table, room and appointment, and on Google hotel booking links. These details don't transfer to another industry.
- CTA-removal test: passes. The owner leaves with the matrix, the "what must be settled first" table and seven provider questions.
- RULES 2 to 5: no implied clients, no prices restated, no dashes, no hype words, no review gating. Title 56 characters, description 152, intro 53 words. The primary query is in the intro and in `build_heading`, and the headings are page-specific. The hub has no FAQ, which is correct.
- Copy and demo agree on the terms (map listing, profile link, repeat, Book again, Rebook), with one exception: the intro promises a phone view that does not exist (F3).

## 6. Sources

| Sentence (sources.json) | URL | Status | Note |
| --- | --- | --- | --- |
| GBP booking links, up to 10 per category, book or reserve from Maps or Search | support.google.com/business/answer/6218037 | supported | "You can also add up to 10 links per category"; "take action directly from your profile on Google Maps or Search". |
| Providers add links automatically; can't delete from settings; opt-out within 5 business days | same | supported | The page says all three in so many words. |
| Hotel booking site can appear across Google; reservation system provider may already connect you | support.google.com/hotelprices/answer/10472393 | supported | "your booking site can appear across Google when users search for hotels"; "you may already be connected to Google through your provider". |
| A message that promotes a service is commercial | ACMA fact sheet PDF | supported | "If your message offers, advertises or promotes a product or service, it must comply with spam laws..." |
| Keep a record of when each customer agreed to texts; must show it if asked | ACMA fact sheet PDF | partly supported | The sheet says "You must be able to produce the evidence of consent if asked by the ACMA", and the whole sheet concerns commercial and marketing messages. It does not say "when", and it does not cover all texts. The body sentence is worded more broadly still (F4). |
| R8/R9 workflow entries | same URLs | supported | |

Claims with no source entry:
- Workflow and demo overnight|map step: "with dates and guests carried over". The Hotel Center page does not say that booking links pass dates or guests. It is labelled an example, and the failure path covers the case, so this is a note.

## 7. Findings

**F1 should-fix: "Appointment client" row header overlaps the first cell at 360 and 320 px.**
`automation/pages/demos/hospitality.css` line 9 (`th[scope=row]` with `overflow-wrap:normal`) and line 7 (`.dm-hp-corner{width:27%}`). At 360 px the header measures clientWidth 70 against scrollWidth 79. The text's right edge is at 119.2 px and the appointment|map cell starts at 113.9 px, so "Appointment" runs into the cell's dots. You can see it in `mine/mx-360-light/static-360-light.png`, `mine/ring/ring-360-dark.png` and `mine/mx-320-dark/live-320-dark.png`. Correct: the word fits inside its column at 320 px and up. For example, widen the row-header column on narrow screens (about 31%) or drop the row-header font to about .68rem under 400px.

**F2 should-fix: column headers break mid-word at 320 px.**
Same CSS file, line 8 (`.dm-hp-head{...letter-spacing:.04em;text-transform:uppercase;overflow-wrap:anywhere}`). At 320 px the headers read "MAP LISTIN G", "SOCIAL PROFIL E" and "REPEAT CUSTOM ER", and the "SHORTEST" mark touches the cell border (`mine/mx-320-dark/live-320-dark.png`). Correct: break only between words. For example, drop the uppercase and letter-spacing below 380px, or use `overflow-wrap:normal` with a slightly smaller size.

**F3 should-fix: the intro promises a phone view the page does not have.**
`automation/pages/content/hospitality.json`, intro: "This hospitality website design guide shows each path on a phone, and which page to read." The demo is a matrix and a step list, with no phone frame. Correct: "shows each path step by step, and which page to read."

**F4 should-fix: the consent sentence goes beyond its ACMA source.**
`automation/pages/content/hospitality.body.html`, third section: "A message that promotes a service counts as a commercial message, and you must be able to show when each customer agreed to texts." Read after "Keep that message to the facts of the booking", it implies consent records are needed for every text, including confirmations. The fact sheet ties consent evidence to commercial messages and says "evidence of consent", not "when". The `sources.json` sentence ("Keep a record of when each customer agreed to receive texts...") is also not the sentence on the page. Correct: something like "A message that promotes a service counts as a commercial message: you need the customer's consent to send it and must be able to produce evidence of that consent if the ACMA asks." Then update `sources.json` to the exact wording.

**F5 should-fix: cell accessible names run words together.**
`automation/pages/demos/hospitality.js` lines 38 to 41. The name is built from adjacent spans with no separator, and the tool reads it as "Diner, Map listing: 5 stepsChosen" (`mine/kb/report-360-light.json`). Correct: "Diner, Map listing: 5 steps, chosen". Add a separator before the mark text, or set an `aria-label`. Also consider stating the extra steps in the name, since hollow dots are visual only.

**N1 note: the overnight|map step "with dates and guests carried over" is unsourced** (`hospitality.workflow.json` cells.overnight|map, and the logic line 64). It is acceptable as an example design because the failure path covers it. "if your provider carries them over" would be safer.

**N2 note: inconsistent id handling in the logic.** `hospitality.logic.js` line 144 (`apptKind`) accepts only the label, while rows and columns also accept ids. `move` and `describeCell` throw on invalid keys. Neither is reachable from the UI.

## Not tested
- Screen reader audio. Names are from the accessibility tree only.
- Mouse hover and the custom cursor dot in a headed browser. Overlap with the fixed "Book a call" button (hidden during captures).
- I did not open the 1280 light live PNG or the 360 dark static full PNG (I read the element-level matrix captures instead), nor the reduced-motion PNG (report clean).
- Pasting markup into a text field: the demo has none.
- Safari and Firefox.
