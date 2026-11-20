# QA report: towing (niche), /industries/automotive/towing/

Independent test of the rebuilt page. Verdict: **pass with fixes**. One blocker, a bounded wording fix in four places: Queensland crash-towing rules are presented as applying to every tow. The demo logic, keyboard path, restore and contract are clean.

## 1. Automated checks

| Command | Outcome |
| --- | --- |
| `python3 automation/pages/build_demos.py --only towing` | exit 0. Script 14,639 of 24,576 bytes, stylesheet 10,086 of 12,288 bytes. No PROBLEM lines. |
| `node --test automation/pages/demos/towing.test.js` | exit 0. 29 tests, 29 pass. All 8 test vectors, sample run, alternates, templates, static-fragment contract. |
| `python3 automation/pages/build.py --only towing --out _preview` | exit 0, "built 1 of 1 pages", no PROBLEM lines. |
| `python3 automation/qa/check_site.py --overlay _preview --only towing` (also with `--warnings`) | exit 0. 0 errors, 0 warnings. |

Canonical is `https://nunik.co/industries/automotive/towing/`. FAQPage schema is present. The research link to `how-fast-should-you-reply-to-a-lead` renders as plain text (article not live), as designed.

## 2. Browser runs (all under `_preview/_shots/towing/test/`)

| Run | Exit | What it showed |
| --- | --- | --- |
| std-360-light / std-360-dark | 0 | No overflow, 0 small targets, 0 unnamed, 0 demo network requests. Static is 7,281 px tall, so the capture clipped at 6,000 px. I captured the tail separately (`tail-light`). It reads fully: after-dispatch steps, job record, note. |
| std-1280-light / std-1280-dark | 0 | Two columns: track on the left, office screen, phone and driver card on the right. No overlap. Live: choices wrap in rows, office screen shows "Waiting". |
| w320 (light) | 0 | No overflow. Static 7,804 px tall. Choices and Confirm stay at least 44 px. |
| nojs (360, dark) | 0 | Static example reads top to bottom. The run button does nothing (expected WARN). |
| reduced (360, light, reduced motion) | 0 | Same as the standard run. The demo CSS has no transitions of its own. |
| kb1, kb2 (keyboard only) | 0 | Enter on "Try it yourself" focuses the checked suburb. Arrow keys move through choices and the map highlight follows. Tab reaches Confirm and Enter confirms. Focus then moves to the next question's checked choice, and finally to the ending card, which shows a visible accent ring. "Change" buttons, "Start a new caller" and "Show the worked example again" are all reachable. Enter and Space on reset both return focus to "Try it yourself". `demoRootRestored: true`. No keyboard trap. |

Only one low-contrast item was reported: the site's own "Worked example" eyebrow outside the demo (4.07 to 4.21, estimated because of a backdrop filter). It is not in the demo files.

What I saw in the PNGs:
- The ring map labels collide at every width. "Sampleford" sits on top of the "INNER" ring label and the inner ring stroke. The outer dashed ring cuts through "Demoburg", and the inner ring stroke cuts through "Exampleton". See `crops/map360-light.png` and `crops/map360-dark.png`.
- In the phone frame at 360 and 320, the reference breaks across lines as "ref EX-" / "1042".
- In the phone, the SMS reads "...ref EX-1042. ute or 4WD at Mockvale...", so a sentence starts in lower case.
- The ending card's pill ("Job created", "No job created") is set in italic, because it inherits from `.dm-tw-q`.

## 3. Hostile sequences (360, light; each `h-<name>/report-360-light.json`)

All 11 exited 0 with no console errors and no network request from the demo.

| # | Sequence | Result |
| --- | --- | --- |
| 1 | Testville, then "Not safe, or someone is hurt" | Danger ending. The caller card shows only the danger_screen text, with no phone and no driver card. Vehicle and destination are dashed, "Not asked". The office screen still shows "Testville, outside the area" (see the note finding). |
| 2 | Faraway Heights, then the default live road | handover_area names Faraway Heights twice, on screen and in the phone. No job. Matches the "outside the area on a live road" vector. |
| 3 | My suburb is not listed, then Safe | handover_unlisted plus the task "Phone the caller to confirm the location". No SMS, which is correct because the channel is on screen only. |
| 4 | Sampleford, Safe, Truck or bus | handover_vehicle. No destination question asked. The office screen still shows "Arrival range 20 to 40 minutes (estimate...)" and "Priority Normal" for a job that was never created (see findings). |
| 5 | Demoburg, live road, Caravan or trailer, Not sure yet | Matches vector 8 exactly: hook-up tow truck, destination line, the task, and "Tasks:" in the summary line. |
| 6 | Exampleton, Safe, Motorbike, My home, then Change vehicle to Van | "Tilt tray with bike straps", then "Tilt tray, office confirms weight". SMS reads "motorbike at Exampleton, going to: home" and then "van or light commercial...". |
| 7 | Full default dispatch, then change suburb to Testville, back to Mockvale, safety to danger, back to Safe, vehicle to Truck | Each change re-runs the flow and jumps straight to the correct ending. Later answers are kept. No stale SMS or driver card is left behind. |
| 8 | 12 synchronous Confirm clicks, then 10 "Start a new caller" clicks | Dispatch with defaults, then a clean first question. No errors. |
| 9 | Reset after the first answer, start again, then 15 rapid run/reset toggles | Starts again from defaults. No leftover state. Ends restored. |
| 10 | Run twice: full dispatch, "Start a new caller", then an outside-area run | The second run is clean. |
| 11 | Pick Testville without confirming (the map highlights it), confirm, pick danger without confirming, then Change suburb | The unconfirmed danger answer is discarded. Back at Q1, the board shows "Waiting". |

Markup injection: the demo has **no text input at all**, because every control is a choice button, so there is nowhere to paste `<img src=x onerror=alert(1)>`. In Node, `run({suburb:'<img src=x onerror=alert(1)>'})` returns an error and the value is never echoed. All rendering goes through `h()` and `textContent`, and there is no `innerHTML`.

Logic called directly in Node with inputs the tests do not cover: `run()`, `run(null)`, `'toString'` and `'__proto__'` as a suburb, lower-case `'mockvale'`, a missing safety answer with later answers given, danger plus unlisted, danger plus truck, outside plus truck, and `fill` with `$&`. All behave correctly. Danger wins, the area wins over the vehicle, and nothing breaks.

Static example compared with `sample_run`, value by value: every value matches. That covers EX-1042, the suburb line, priority, equipment, destination line, arrival range with the estimate note, no tasks, the customer_received SMS, the driver note and all four alternates. Live results match every test_vector.

Interaction check: this is the brief's "decision flow that checks coverage first and ends in a dispatch summary". It is visibly a numbered track. Endings branch off the track at the stop where they apply, later stops turn dashed and read "Not asked", and an office board fills in beside it. It is not a column of chips above a result card.

## 4. Contract audit (KIT.md)

- No fetch, XHR, storage, cookies, timers, observers, `innerHTML`, `eval`, `location`, `tel:`, `sms:` or `mailto`. No absolute URLs. Nothing runs before the button press.
- Every class starts with `dm-`, every id is `dm-towing...`, and there is no `hidden`, `style=`, `<form>` or `href="#"`.
- The only `aria-hidden` is on the decorative SVG. Its information is repeated in the `<dl>` caption.
- Names, suburbs and the reference are made up and say "Example". There are no phone numbers, plates or brands.
- No fact appears in the demo that is not in the spec. The Queensland line follows R13, and its scope is covered under Findings.

## 5. Copy audit

- Swap test: passes. Every section depends on towing details: coverage before dispatch, the danger ending, truck or bus handover, towing authority forms and state towing rules. The only generic line is the last provider question (who owns the sending number).
- CTA-removal test: passes. An owner leaves with the 7-step flow, a have-ready table and five provider questions.
- RULES sections 2 to 5:
  - No implied clients and no prices.
  - No em or en dashes.
  - No hype words, no 24/7 and no guarantee.
  - No review content.
  - Title is 56 characters, description 149, intro 49 words, body 679 words, FAQ answers 44 to 49 words, build note 52 words.
- Primary query "towing website design" appears in the intro and in the build heading. The intro's first sentence answers the buyer decision, but "That order is the core of towing website design." reads like an inserted keyword.
- Copy and demo describe the same flow with the same terms.

## 6. Sources (all four URLs fetched, HTTP 200)

| Sentence | URL | Status | Note |
| --- | --- | --- | --- |
| Queensland: the form must include the full destination address and the fees | qld.gov.au accident-towing | supported | The page applies this to crash towing "in some areas of Queensland" (regulated areas). |
| Queensland says it must be signed before the vehicle is towed | qld accident-towing | supported, narrower scope | Crash towing in regulated areas only. The page puts it in a general breakdown flow. |
| Queensland: do not sign a blank or incomplete towing authority form | qld | supported | |
| In Queensland the vehicle owner chooses who tows and where it goes | qld | supported | The FAQ wording ("it is the owner's choice where the vehicle is towed to, and the form must show the full destination address") is not this exact sentence. |
| Queensland: maximum for a standard tow regulated by TMR, 60 minutes, 72 hours | qld | supported | Crash towing, regulated areas. |
| Queensland: police officer or someone acting for the owner can sign | qld | supported | Orphan: marked `"where": "workflow"`, but the sentence is not in the workflow, page or demo. |
| NSW: right to a copy of the towing authorisation form | nsw.gov.au | supported | |
| NSW: right to a quotation | nsw.gov.au | supported | |
| NSW: refuse a tow for any reason | nsw.gov.au | supported | |
| Victoria: not obliged to be towed just because a truck arrives | consumer.vic.gov.au | supported | |
| Victoria: ask the operator to tow to your preferred repairer | consumer.vic | supported | |
| Victoria: some contracts may tie you to a smash repairer | consumer.vic | supported | |
| Victoria: ask for delivery to your home before you sign | consumer.vic | supported as a conditional | The source says "If you want your car to be towed to your home, ask...". The FAQ drops the "if you want". |
| ESC review covered Melbourne and the Mornington Peninsula only | esc.vic.gov.au | supported | |
| Queensland: your insurer may be able to arrange the tow | qld | supported | |

Factual claims with no source entry:
- Body table: "No rule. Your own service area" and "No rule. Your own fleet". These assert that no regulator rule exists. The ESC page itself mentions licence boundaries and an accident allocation scheme, and Queensland has licensing regulated areas.
- Body table: "Callers ask about cost early".
- FAQ: "A promise you cannot keep on a wet night costs more than a range you can meet". This is opinion, acceptable.

## Findings

1. **Blocker, copy and sources.** Queensland crash-towing rules are presented as rules for every tow.
   - The Queensland page opens with "In some areas of Queensland, we regulate towing after a crash" and says to check whether "you're in a regulated area where the above rules apply".
   - The page applies these rules to a general stranded-driver flow:
     - body step 6: "Queensland says it must be signed before the vehicle is towed."
     - the table rows on form contents, blank forms and the regulated maximum
     - FAQ 4: "Queensland regulates the maximum for a standard tow"
     - the demo driver card: "This rests on the Queensland rule that the form includes the destination address and fees and is signed before the tow." The sample caller is a breakdown, not a crash.
   - Fix: qualify each one as "after a crash, in Queensland's regulated towing areas". The Victorian lines are also accident-towing pages, so say "after an accident".
2. **Should-fix, copy.** In `towing.body.html` the table's "What a regulator says" cells read "No rule. Your own service area" and "No rule. Your own fleet". This is unsourced, and the ESC source mentions licence boundaries and an allocation scheme. Fix: "Your own service area. Ask your regulator whether licence or allocation areas apply."
3. **Should-fix, demo.** The SMS begins a sentence in lower case: "ref EX-1042. ute or 4WD at Mockvale". It appears in `towing.demo.html` line 79, in `customer_received` and in `lowerVehicle` in `towing.logic.js`, and every live run shows it. Fix: capitalise the first letter when the placeholder starts a sentence ("Ute or 4WD at Mockvale"), and update the spec note and the test together.
4. **Should-fix, demo.** Ring-map labels overlap at 320, 360 and 1280 (`towing.demo.html` lines 17 to 25).
   - "Sampleford" (text x=174, y=126) overlaps the "INNER" label (y=132) and the inner ring.
   - The outer ring crosses "Demoburg" (y=52).
   - The inner ring crosses "Exampleton".
   - Fix: move the INNER and OUTER labels to the left side or the ring tops, and set the Sampleford, Demoburg and Exampleton labels clear of the ring strokes.
5. **Should-fix, copy.** FAQ "Who decides where the vehicle is towed?" says "Victoria says to ask for delivery to your home before signing." The source is conditional ("If you want your car to be towed to your home, ask the driver to do this before you sign"). Fix: "Victoria says that if you want it taken home, ask before signing."
6. **Should-fix, copy.** Body table: "Callers ask about cost early" is an unsourced statement about the industry. Fix: rewrite as a question for the owner ("Do your callers ask about cost before location?") or cut it.
7. **Should-fix, demo.** On the vehicle-not-towed ending, the office screen still shows "Priority Normal" and "Arrival range 20 to 40 minutes (estimate, confirmed when a driver is assigned)", although no job exists. To reproduce: Sampleford, Safe and off the road, Truck or bus. The cause is that `run()` sets `board.priority` and `board.arrival_range` at the safety step. Fix: blank or mark those rows "Not asked" when the ending is not dispatch.
8. **Note, demo.** On the danger ending, the office board beside the caller card shows "Suburb: Testville, outside the area". The caller card also has a label, a "No job created" pill and "Start a new caller", besides the danger line. R3 says "nothing else". The builder declared this reading. Consider hiding the office board's suburb row on danger.
9. **Note, copy.** The body heading "Seven steps from the caller's suburb to a dispatch summary" is inaccurate, because steps 6 and 7 come after the summary. Fix: "...to the closed job".
10. **Note, sources.** The source entry for "a police officer or someone acting for the owner can sign" is marked `where: workflow` but appears nowhere, so remove it. The "owner chooses who tows and where it goes" entry does not quote the FAQ sentence it supports.
11. **Note, demo.** The static example is about 998 words and 7,281 px tall at 360. KIT says it is "usually 180 to 350". The "Where the other answers end" card could lose the caravan alternate, which duplicates a test vector.
12. **Note, demo.** The phone text breaks "EX-1042" at the hyphen at 320 and 360. A non-breaking hyphen (U+2011) or `white-space:nowrap` on the reference would keep it together.
13. **Note, demo.** Pills inside the ending title inherit italic from `.dm-tw-q` (`towing.css`). Add `font-style:normal` to `#dm-towing .dm-tw-q .dm-pill`.
14. **Note, copy.** The intro line "That order is the core of towing website design." reads as keyword insertion. Fold the phrase into a sentence with content.

## Not tested
- The page outside the demo was not screenshotted, so overlap with the fixed "Book a call" button and the header was not checked in a real browser.
- Pasting markup into a text field: the demo has no text field.
- A screen reader's actual reading of the live region; only `api.announce` calls were read in the source.
