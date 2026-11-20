# QA report: scratch-and-dent (niche)

Preview: http://127.0.0.1:8080/_preview/industries/automotive/scratch-and-dent/
Tester: independent QA. Nothing in the page, demo or shared files was edited. Scratch files are in `_preview/_shots/scratch-and-dent/test/`.

**Verdict: pass with fixes.** I found no blockers. The logic matches the spec, all 8 test vectors pass, the static example matches `sample_run`, and the keyboard and restore checks pass. The page makes no network requests and logs no console errors. All five source sentences are supported. Two should-fix problems: at 320 px the failure-path card is clipped, and the marker hit areas overlap.

## 1. Automated checks

| Command | Outcome |
| --- | --- |
| `python3 automation/pages/build_demos.py --only scratch-and-dent` | exit 0. Script 14,964 of 24,576 bytes, stylesheet 11,181 of 12,288 bytes (about 91 percent of the CSS budget). No PROBLEM lines. |
| `node --test automation/pages/demos/scratch-and-dent.test.js` | exit 0. 25 tests, 25 pass. |
| `python3 automation/pages/build.py --only scratch-and-dent --out _preview` | exit 0. "built 1 of 1 pages". |
| `python3 automation/qa/check_site.py --overlay _preview --only scratch-and-dent` | exit 0. "0 errors, 0 warnings", and also 0 warnings with `--warnings`. |

Canonical in the preview: `https://nunik.co/industries/automotive/scratch-and-dent/`. Structured data: Service, ProfessionalService, BreadcrumbList, FAQPage (4 Q and A).

## 2. Browser runs (shot.mjs)

| Run | Exit | What it showed |
| --- | --- | --- |
| std 360 light / dark | 0 / 0 | Static: no overflow, and every word reads. The demo is 8,676 px tall, so the capture was clipped at 6,000 px; I read the lower part in the 1280 and no-JS captures. Live: 3,527 px, 17 controls, none under 44 px, 0 unnamed. 0 console errors, 0 requests from the demo. |
| std 1280 light / dark | 0 / 0 | Static: two-column rounds, diagrams, meters, phones, timeline and failure card, all clean. Live: controls, diagram and checklist on the left; office card and phone on the right. |
| std 320 light | 0 (tool) | **Static: the selector overflows by 21 px.** The tool flags `h4.dm-card-title` and `ul.dm-sd-alt`. In the card capture (`w320/card-320-light.png`), every line of the failure-path card is cut off at the right edge. Live at 320: no overflow. |
| no-JS 360 / 1280 | 0 / 0 | The static example reads top to bottom on its own. Nothing is hidden (0 hidden with content). The run button does nothing, as expected. |
| reduced motion 360 light | 0 | Live view renders correctly, 0 hidden, no overflow. I looked at the live PNG. |
| keyboard 360 / 1280 dark (`kb.json`) | 0 / 0 | The full sequence passed (detail below). `demoRootRestored: true`. Focus came back to "Try it yourself" with a visible ring. |
| panels 360 dark (`panels-360/`) | 0 | Diagram for the quarter panel, bonnet and front bumper corner. The panel lights up and the markers move. |
| geometry 320/360/1280 (`geo-*`) | 0 | Marker centre distances, listed under findings. |
| hostile 360 (`hostile.json`) | 0 | Detail below. |

The low-contrast line in every run is the site's "Worked example" section eyebrow (4.21 and 4.07 to 1, estimated through a backdrop filter). That is shared page chrome, not this demo.

### Keyboard
After Enter on "Try it yourself", focus goes to "Dent". The tab order is: Damage group, Panel group, markers 1 to 6, Quality group, the review, visit, slot and payment groups (once the set is complete), the phone screen (only once its content scrolls), then "Show the worked example again".

Steps run: Enter on marker 4 (aria-pressed becomes true), Space on marker 5 (meter reaches 100 percent), ArrowRight on Quality (status changes to "Asking for retakes"), ArrowLeft back, then ArrowRight in review, visit, slot and payment. The phone then showed the inspection message with the insurance line, the reply "3" and the waitlist message, and the office card showed the office task. Enter on reset brought back the static example. The focus ring is visible on the markers and the choices. There is no keyboard trap.

The scrolling phone screen becomes a tab stop in Chrome once it overflows. That is harmless, but it is an extra stop.

### Hostile sequences (every one: 0 console errors, 0 requests from the demo)
1. Pressed "Try it yourself" three times quickly: one live instance, one reset button, one diagram.
2. Toggled marker 4 31 times: it ended pressed, at 80 percent, with the ask-missing message for position 5 only. Correct.
3. Unmarked everything and chose "Blurry or too dark": 0 percent, on hold, the full list of five, no retake block. Correct (matches T2).
4. Marked all six with Dent: 100 percent, 5 of 5. Position 6 shows as received and optional, and the booking path runs. Correct.
5. Switched to Scratch with 4 and 5 marked: 4 segments, 4 of 4, and the estimate says "scratch". Correct.
6. With the set ready, chose in person, workshop, slot 1 and insurance. Then switched damage to "Dent and scratch" and unmarked 6: 83 percent, ask-missing, and the ready card was taken away. Marked 6 again: the ready card came back with all four earlier choices kept, and the workshop booking message was right.
7. Chose Glare with all six on, then changed the panel to Bonnet: retake 3, 4 and 6, the message text changed to "bonnet", and the box class changed to `dm-sd-bonnet`.
8. Reset with focus on a marker: example restored, focus on "Try it yourself", 0 live markers left.
9. Ran it again after the reset: back to the defaults (60 percent, ask-missing).
10. Reset and ran it again five times in a row: one `.dm-sr` live region, one action button, defaults each time.
11. Pasting markup: the live view has no text field at all (0 inputs, textareas or contenteditable elements), so there is nowhere to paste. No `innerHTML` exists in the demo source, and all text goes through `h()` or `textContent`.

### Logic called directly in Node (cases the tests do not cover)
- Scratch with [1,6] and blur: 50 percent, ask-missing, missing [2,3], retake [6]. Matches R6 and R7.
- Scratch with [3] and glare: 25 percent, hold, full list plus a retake block for 3. Matches R8.
- Dent with [4] and glare: hold, retake [4].
- Ready estimate, workshop, slot 1: "Booked: Tuesday morning, to repair the dent on the driver-side front door once the technician has confirmed your estimate. Please drop the car at our workshop at that time. ..." Matches the templates.
- `done: ['1','2','3']` gives 0 percent. Text is ignored, as the builder disclosed for R3.
- `done: [1.0, 2.0, true, 3]`: true is ignored. A sparse array works. A 100,000-item array works.
- `damage: '__proto__'`, `panel: 'constructor'`: both fall back to the defaults.
- `sentence()` and `thread()` were consistent in every case.

### Static example compared with `sample_run`
- Inputs: all 7 values are shown word for word.
- Round 1: done 1, 2 and 3; 60 percent (meter aria-valuenow 60); missing 4 and 5; status ask-missing ("Asking for the missing photos"); message exact.
- Round 2: done 1 to 5; 100 percent; estimate message and booked_mobile message exact; the reply "2"; final state "Booked".
- Failure paths in the static card use the logic's exact messages for hold at 20 percent, retake with glare, inspection with workshop, waitlisted, the insurance line and the office task.

Every test vector passes through the live logic. The interaction is the one the brief names: a checklist drawn on an inline SVG car, with real marker buttons and a segmented completeness meter. It is clearly not a column of choice chips above a result card.

## 3. Contract audit (KIT.md)
- The demo source makes no network or storage calls of any kind. There are no timers or observers, and no `addEventListener` outside the kit. No `innerHTML`, no `eval`, no outbound links, and no `tel:`, `sms:` or `mailto:` links. No absolute URLs.
- The static markup has no hidden content, no inline styles, no `<form>` and no `href="#"`. Every class starts with `dm-` and every id with `dm-scratch-and-dent`. `aria-hidden` appears only on the SVG.
- Fictional data: "Example Dent Repair", "Jess", the address `photos.example.invalid/jess` (a reserved test domain, shown as text only), and no plate, phone number or brand.
- Colours come from tokens only, plus `#fff` for the tick on the accent colour. No fixed or sticky positioning.
- Facts in the demo: the insurance line gives no advice. Every number and wording is labelled as an example value.

## 4. Copy audit
- Title: 50 characters. Description: 150. Intro: 57 words, and its first sentence answers the buyer decision. FAQ answers run 55 to 59 words. Body: 663 words, in 3 sections.
- The primary query "scratch and dent repair website" is in the intro, and in the build heading "Scratch and dent repair website design: ...".
- No em or en dashes, no hype words, no banned phrases, no implied clients, and no review gating. Prices appear only in the build's standard paragraph. The body does not restate prices, GST, ownership or lock-in.
- State rules: every legal claim is attributed to NSW, with "Rules vary by state and territory, so check yours."
- Swap test: passes. The photo positions, the coin, the low angle across a dent, the panel names, the estimate-or-quote distinction and the excess question are specific to this trade. The two generic bullets in "Seven questions" ("Who can see the photos...", "Can you export...") would read true for any trade, but the section as a whole does not.
- CTA-removal test: passes. An owner leaves with a five-step loop, a positions table and seven questions to ask.
- Copy and demo describe the same workflow, with the same terms and values.

## 5. Sources

| # | Sentence | URL | Status |
| --- | --- | --- | --- |
| 1 | NSW guidance: ask for an estimate or quote in writing, with parts and labour | nsw.gov.au vehicle repairs and maintenance | Supported ("Always ask for a cost estimate or quote ... get it in writing", "includes the cost of parts and labour") |
| 2 | In NSW an agreed price forms part of the contract | same | Supported |
| 3 | In NSW the repairer must only carry out authorised work | same | Supported ("The repairer must only conduct work you have authorised.") |
| 4 | Excess is the amount you pay when you make a claim | moneysmart.gov.au choosing car insurance | Supported (glossary). The entry says `"where": "body"`, but the sentence is in the FAQ and the demo, not the body. |
| 5 | Some insurers charge an excess even when the accident was not your fault | same | Supported (checklist item "Check if the insurer always charges an excess", with "Even if an accident isn't your fault") |

Unsourced factual claims: none that need a source. FAQ 1 says "There is no industry number to copy". That is a negative claim, framed as advice, and I accept it.

## Findings

1. **should-fix**: `automation/pages/content/scratch-and-dent.demo.html` and `automation/pages/demos/scratch-and-dent.css`. At 320 px the failure-path card "If the photos or the replies go another way" overflows by 21 px, and every line of text in it is cut off at the right edge. The cause is the `nowrap` pill `<span class="dm-pill dm-pill-fail">On hold: under half the photos</span>`, which is 263 px wide inside a 265 px item, together with the other inline pills. To reproduce: `shot.mjs ... --width 320 --selector "#dm-scratch-and-dent .dm-card"`. Correct: let the pills inside `.dm-sd-alt` wrap (for example `white-space: normal` on `#dm-scratch-and-dent .dm-sd-alt .dm-pill`, or put the pill on its own line), so the card fits at 320 with no overflow.
2. **should-fix**: `automation/pages/demos/scratch-and-dent.css` and the spec's marker offsets. The 44 px marker hit areas overlap. Measured centre distances: markers 2 and 3 are 26 px apart at 360 and 37 px at 1280. At 360, markers 2 and 6 are 38 px apart. At 320: 2-3 25 px, 2-6 35 px, 2-5, 3-4 and 3-6 43 px. This holds for every panel. A tap between 2 and 3 lands on whichever is on top, and on the bonnet the close-up marker sits on the lit panel, touching marker 2. Correct: spread P2 and P3 apart (P3 further along the panel) so the centres are at least 44 px apart at 360, or shrink the hit areas so they do not overlap.
3. **note**: `automation/pages/demos/scratch-and-dent.js`. The live caption always ends "Dashed numbers are optional for this damage.", even for "Dent and scratch", where no number is optional. Correct: drop that sentence when every position is required.
4. **note**: `automation/pages/content/scratch-and-dent.sources.json`. Entry 4 (excess) has `"where": "body"`, but the sentence appears in the FAQ and the demo insurance line. Entry 1's sentence is a paraphrase of the body line ("get an estimate or quote in writing, with parts and labour"), not the exact text. Correct: set `where` to `faq` and quote the sentence as it appears on the page.
5. **note**: `automation/pages/content/scratch-and-dent.demo.html` and body step 1. The no-photos failure path says the enquiry "stays on the waiting list". The live status "Waiting list: office to phone" means something else (neither time suits). Correct: say "stays open, not quoted" for the no-photos case, so the two states are not confused.
6. **note**: the static demo is 8,676 px tall at 360 px. That is two full diagrams and two phones; about 30 percent of each diagram box is empty because of the fixed view box. It reads correctly, but it is a long scroll on a phone. Optional: tighten the diagram's vertical padding when the lit panel is the door or quarter.

## Not tested
- No screen-reader run. I relied on the accessibility tree: 0 unnamed controls.
- I did not check overlap of the fixed header or "Book a call" button by eye; the tool hides them.
- The 360 px static capture is clipped at 6,000 px. I read the lower part at 1280 and with JS off, and at 320 through the card capture.
