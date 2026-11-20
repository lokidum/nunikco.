# QA report: travel-agencies (niche)

Page: `/industries/hospitality/travel-agencies/` (preview `http://127.0.0.1:8080/_preview/industries/hospitality/travel-agencies/`)
Tester: independent QA, 2026-11-21. Scratch output: `_preview/_shots/travel-agencies/test/` (my runs are `std-*`, `sec/`, `live-light/`, `live-dark/`, `qa-*`; the older `hostile/`, `kb/`, `nojs/`, `reduced/`, `trail/` folders were already there from the builder and were not used as evidence).

**Verdict: pass with fixes.** No blockers found. The demo is the named interaction, matches the spec and every test vector, works by keyboard, restores cleanly, makes no network calls and logs no console errors. The fixes are four live-view and copy defects, plus one possible gap in the sibling links.

## 1. Automated checks

| Command | Outcome |
| --- | --- |
| `python3 automation/pages/build_demos.py --only travel-agencies` | exit 0. Script 16,286 of 24,576 bytes, stylesheet 10,956 of 12,288 bytes. No PROBLEM lines. |
| `node --test automation/pages/demos/travel-agencies.test.js` | exit 0. 35 tests, 35 pass. |
| `python3 automation/pages/build.py --only travel-agencies --out _preview` | exit 0, "built 1 of 1 pages". |
| `python3 automation/qa/check_site.py --overlay _preview --only travel-agencies` | exit 0, "0 errors, 0 warnings". With `--warnings`, nothing was listed for this page. |

## 2. Browser

### Screenshots (shot.mjs, all exit 0)
- **360 light and dark, static.** The whole demo is 6,127 px tall, so the tool clips the full capture at 6,000 px (WARN). I re-captured it in five sections with `--selector` (`sec/s1` to `s5`). Everything reads, with no overflow. Route numbers and the connecting line, the dl rows, the four-node tracker (Done, Current, Not yet), the gaps card, the brief in `<pre>`, the five steps with email bubbles and the "does something else" card all render. The pre text wraps cleanly.
- **360 light and dark, live** (`live-light/`, `live-dark/`). The route has 44 px up, down and remove buttons, with the first up and last down disabled. The place picker has 10 chips. Nights and Add stop sit side by side. The adults and children counters, the date input, and the flexibility and budget chips all render. The status tracker is a radiogroup. The reply group is disabled with a hint. The emails, brief and Copy button render. No clipping. Dark theme contrast reads well.
- **1280 light live and 1280 dark static.** Two-column layout. The tracker runs horizontally from 560 px. Clean, nothing overlaps.
- **320 light.** No document or selector overflow in static or live.
- **Measured checks.** These held at every width and theme: 0 controls under 44 px (43 live controls), 0 unnamed, 0 hidden with content. One low-contrast item: the site's own "Worked example" eyebrow (4.21 estimated, backdrop filter). That is shared chrome, not this page's.
- **Fallback state** (`qa-fallback-light/`, `qa-fallback-dark/`). All stops removed and Options sent chosen. The title reads "Lead status: Researching", the warning shows in accent-light, the tracker marks Researching current, the gap pill says "Blocking gaps: 1", and the ask_missing email and the "None yet" brief show. The chosen chip (Options sent) is highlighted while a different node (Researching) is "Current". The warning explains why, so this is acceptable.

### JavaScript off and reduced motion
- `--no-js` (`qa-nojs/`): exit 0. The static example renders complete: the route, values, tracker, gaps, brief, five steps, alternates card and the example-values note.
- `--reduced-motion` light 360 (`qa-reduced/`): exit 0, no problems.

### Keyboard only (`qa-kb.json`, `qa-kb/`)
1. Enter on Try it yourself goes live. Focus lands on "Move stop 1, Tokyo, down", skipping the disabled up button.
2. Enter moves Tokyo down: the order becomes Kyoto, Tokyo, Osaka, and focus follows to "Move stop 2, Tokyo, down".
3. Tab 4 times reaches the Place group. ArrowRight selects Kyoto.
4. Tab to Nights, type, Tab, Enter: the stop is added. A second Kyoto add creates the "Stops 4 and 5 are the same place" gap, which is correct.
5. Pressing Enter on Fewer adults twice sets adults to 0. Focus moves to More adults once Fewer is disabled.
6. Tab 9 times reaches the status group. ArrowRight picks Options sent: the warning appears and ask_missing is shown.
7. Tab 2 times reaches Copy the brief. Enter shows "Brief copied.".
8. Tab, then Enter on Show the worked example again: focus returns to Try it yourself.

The focus ring is visible on every checked control (2 px accent). The reply group is correctly out of the tab order while disabled. Result: exit 0, `demoRootRestored: true`. No trap.

### Hostile sequences (`qa-hostile.json`, `qa-hostile/`, dark 360)
Console showed 0 errors and 0 uncaught exceptions. The only console output was 5 browser rendering warnings from deliberately invalid values. Network after load: 2 requests, both favicons, and 0 from the demo.

| # | Sequence | Result |
| --- | --- | --- |
| 1 | Add stop pressed 25 times quickly | Stops at 8. "A brief holds up to 8 stops (example limit)" is shown. The four "Stops n and n+1 are the same place" gaps and the budget-tight item appear. Correct. |
| 2 | Nights set to '', -5, 2.5, 1e1, 0, 31, 30.0, abc while full | The number input sanitises abc to ''. Nothing is added. |
| 3 | All stops removed | The empty-list line appears, with the "Add at least one stop" gap, the ask_missing email and the "None yet" brief, and no return date. **Defect:** the "A brief holds up to 8 stops (example limit)" message is still shown under Add stop with 0 stops in the list (finding 1). |
| 4 | Add with 2.5 and with empty nights | Each shows "Nights must be a whole number from 1 to 30". `1e1` is accepted as 10 nights (it is a whole number, so this is acceptable). |
| 5 | More adults and More children pressed 20 times each | Clamped at 9 and 8, and the buttons disable. The budget check fires for 17 travellers. |
| 6 | Date set to '', 2026-12-31, 2027-01-01, 2035-12-31, 2036-01-01, 2027-02-30 | The out-of-range and impossible dates set `aria-invalid`, show the date error and remove the dates. The edge dates are accepted. With ±3 days, 2027-01-01 gives a window starting Tue 29 Dec 2026, before the minimum date. The spec allows this. |
| 7 | 2035-12-31 with Flexible within a month | "Leave between Mon 31 Dec 2035 and Wed 30 Jan 2036". Correct. |
| 8 | Booked chosen with an empty date | Falls back to Researching, with the warning and ask_missing. Fixing the date moves it to Booked and shows the booked email. Correct. |
| 9 | Options sent, No reply, then an invalid date (an early input changed after a late one), then the date fixed | The chase task and email appear. They clear and the reply group disables while the date is invalid, and come back when it is fixed. Correct. |
| 10 | `<img src=x onerror=alert(1)>` pasted into Nights and Departure | Both inputs reject it as an empty value, no `<img>` is created, and the nights error shows. The demo has no free-text field, so markup cannot reach the output. All output goes through `textContent`. |
| 11 | Up and down pressed 30 times, then reset, run, reset, run, reset | The defaults return each time (3 stops, sample brief). Focus ends on Try it yourself. |

### Logic called directly (`qa-logic.mjs`)
- All 9 `test_vectors`, all 7 `add_stop_vectors` and the sample `brief_text` match exactly (0 mismatches). The spec's `window` maps to the logic's `leave`.
- Inputs the unit tests do not cover all behaved as specified: 29 Feb 2028 with 30-night stops, the year end 2031, children only with adults 0, an unknown status (falls back to received), three identical stops in a row (two gaps), a non-adjacent repeat (no gap, as R6 says), Booked with gaps, and budget exactly 150 against just under 150.
- Defect: with one stop, ack_received reads "1 nights across 1 stops" (finding 2).

### Static example against sample_run
Every value matches: stops and arrivals (Sat 18 Sep, Thu 23 Sep, Sun 26 Sep), 2 adults, 1 child, Sat 18 Sep 2027, Plus or minus 3 days, $6,000 to $10,000, total 10, back Tue 28 Sep 2027, the window Wed 15 Sep 2027 to Tue 21 Sep 2027, the tracker marks done, current, pending, pending, no gaps, the one note, office task none, and the brief text verbatim. The alternates (remove Kyoto, move Osaka up, 31 nights, options sent with no reply) match `sample_run.alternates`. The test file also checks this.

### Interaction shape
The page shows a list builder (route with add, remove and reorder) and a four-milestone status tracker, as the brief names. It is not a column of chips above a result card.

## 3. Contract audit (KIT.md)
- No innerHTML, eval, Function, fetch, XHR, beacon, sockets, storage, cookies, timers, observers, `addEventListener`, `location`, `window.open` or links in `travel-agencies.js` or `.logic.js`. Every listener goes through `h()`, `field` or `choiceGroup`, so it is guarded. Clipboard access goes through the kit's `copyText`, with the fallback message present.
- Nothing runs before the button press. `mount` is the only top-level call.
- The static markup uses only `dm-` classes and `dm-travel-agencies` ids. It has no hidden content, inline style, form, script or `href="#"`. Its `<pre>` and `aria-label` on an `<ol>` are fine.
- Data is fictional: "Example Travel Co" and "Sam". Places are real cities used as sample destinations, as the spec intends. There are no phone numbers, emails, plates or brands.
- The CSS uses tokens only, plus `#fff` on the accent route numbers, which is allowed. Every selector is scoped under `#dm-travel-agencies`. The focus ring comes from the kit and site rules.
- The budget bands and the $150 threshold are labelled as examples on screen. Nothing in the demo states an industry fact beyond the ACCC and ACMA lines, which are sourced.

## 4. Copy audit
- **Title** 56 characters, **description** 152, **intro** 50 words, **build_note** 48 words, **card_blurb** 76 characters, **body** 519 words. FAQ answers run 51 to 59 words. Body sections: 2.
- The primary query "travel agency website design" is in the intro and in `build_heading`. The intro answers the buyer decision in its first sentence. However, the second sentence uses the query as an object, "Collect them one stop at a time on your travel agency website design", which reads as keyword-stuffed (finding 4).
- No banned or hype words, no em or en dashes, no implied clients, no prices restated in the body, no review gating, no "24/7" or guarantees. The ACCC and ACMA rules are national (Commonwealth), so no single state's rule is presented as national. The legal caveats are present.
- **Swap test.** The workflow section, the collect table and the demo are travel-specific: stops, nights, date window, Options sent and Booked. The FAQ items "Should the form show prices?" and "Can I send status updates by email or text without asking?" would read true for almost any industry. That is acceptable as two of five, but they are the weakest part (note).
- **CTA-removal test.** Passes. An owner leaves with a five-step workflow, a list of what to collect and six provider questions.
- **Copy against the demo.** The five body steps match the demo's five steps and use the same terms. Two mismatches are findings 3 and 5.
- **Links.** Parent hub, `/services/automation/` and a pending research article (rendered as plain text through `data-article`). Only one hospitality sibling (hotels) is linked. Removalists sits under automotive and Perth is a city page (finding 6).

## 5. Sources

| Entry | URL | Status | Note |
| --- | --- | --- | --- |
| ACCC single total price (body) | accc.gov.au/consumers/pricing/price-displays | supported | The page says businesses must display the total price as a single figure, the minimum total cost, including taxes, duties and unavoidable or pre-selected fees. |
| ACCC (workflow R13) | same | supported | |
| ACCC (FAQ) | same | supported | |
| ACMA spam laws and evidence of consent (body) | ACMA fact sheet PDF | supported | The WebFetch call timed out; I downloaded the PDF with curl and read it. It says "If your message offers, advertises or promotes a product or service, it must comply with spam laws" and "You must be able to produce the evidence of consent if asked by the ACMA." |
| ACMA "even if only one part of the message" (FAQ) | same | supported | The PDF says "Sometimes, this might be just one part of the message, but it is still commercial." |
| ACMA (workflow R14): "Consent and unsubscribe rules apply to messages sent about a trip" | same | not supported as worded | The fact sheet applies the rules to commercial electronic messages, not to every message about a trip. A purely factual message, such as a booking confirmation with no promotion, is not described as needing consent. This sentence is in the workflow only; the on-page wording ("if you message travellers, check the ACMA guidance") is soft enough. |

Unsourced factual claims: none found on the page or in the demo. All limits and thresholds are labelled as examples.

## Findings

1. **should-fix (demo).** File: `automation/pages/demos/travel-agencies.js`, `add()` and `update()`. The "A brief holds up to 8 stops (example limit)" message is cleared only by the next Add press. To reproduce: press Try it yourself, press Add stop 5 times until the list is full, then remove every stop. The message still shows under Add stop with 0 stops. The nights error behaves the same way: it stays after the visitor corrects the value, until the next add. Correct behaviour: clear `addNote` in `update()` whenever `s.stops.length < 8`, and clear the nights error on the nights field's input event.
2. **should-fix (spec and demo).** Files: `automation/pages/content/travel-agencies.workflow.json` (message ack_received) and `travel-agencies.logic.js` (`emails`). With one stop the email reads "Hi Sam, ... We have your trip brief: 2 nights across 1 stops ..." and with one night "1 nights across 1 stops". To reproduce: remove Kyoto and Osaka. Correct: use singular forms ("1 night", "1 stop"), for example by filling `{total_nights}` with `nightsText(n)` and a matching stop count text, and update the spec template.
3. **should-fix (copy).** File: `travel-agencies.json`, first FAQ answer: "Collect children's ages, passport names and preferences once the traveller replies to your options". The body table says "Ages can wait until the traveller replies". The workflow and demo do something else: children's ages are an open item that must be collected *before options can be priced* (R7, step 3, and the ask_ages email sent at Received or Researching). Correct: say that ages are asked for in a follow-up email before options are priced, not after the traveller replies to options. Make the table cell say the same.
4. **should-fix (copy).** File: `travel-agencies.json`, intro: "Collect them one stop at a time on your travel agency website design, so each enquiry arrives as a structured brief". A visitor fills in a website, not a "website design". Correct: rework the sentence so the query reads naturally, for example "Good travel agency website design collects them one stop at a time, so ...". Keep the intro at 40 to 60 words.
5. **note (copy and demo).** Two smaller wording mismatches. (a) Body step 2 says "If a stop repeats, ... the traveller is asked for that one item". The rule (R6 b) blocks only two stops *in a row* at the same place: Rome, Porto, Rome passes. Correct: "If two stops in a row are the same place". (b) The demo alternate "Sam sets adults to 0. ... the status stays Received" is true at submission (spec step 2), but the static example's current status is Researching, and in the live view the status stays whatever is chosen. Consider "the brief cannot move past Researching".
6. **should-fix (copy).** File: `travel-agencies.json` `related`. RULES section 5 asks for links to at least two sibling pages, each with a reason in the sentence. The hospitality siblings are restaurants, salons, hotels and massage-parlours, and only hotels is linked. Removalists is under the automotive hub. If "sibling" means the same hub, add one more hospitality sibling with a reason; restaurants, which collect group size and dates before a booking, is a natural fit.
7. **should-fix (sources).** File: `travel-agencies.sources.json` entry for R14 and the workflow rule R14: "Consent and unsubscribe rules apply to messages sent about a trip" goes further than the ACMA fact sheet, which covers commercial messages. Correct: "Consent and unsubscribe rules apply to commercial messages, including a message that is only partly promotional." The FAQ question "Can I send status updates ... without asking?" could also say that a purely factual status update is not described as commercial, while any promotion in it makes it one.
8. **note (demo).** The status chips' accessible names join the label and the mark with no space: "ResearchingCurrent", "Options sentNot yet". The cause is the `span.dm-ta-mark` appended inside each `role=radio` button. A screen reader may read them run together. Correct: give the mark a leading space or a separator, or set an `aria-label` such as "Researching, current".
9. **note (demo).** In the fallback state the selected chip (Options sent) is highlighted while a different node (Researching) is marked Current. The warning explains it, but a small "(not applied)" next to the chosen chip would be clearer.
10. **note.** At 360 px the static example is 6,127 px tall, long for a phone. It is complete and correct, so this is not a defect, but the "If Sam or the consultant does something else" card is the longest part and could be tightened.
