# QA report: trades (hub), Lead-leak audit

Tester: independent QA. Preview: http://127.0.0.1:8080/_preview/industries/trades/
Scratch files and screenshots: `_preview/_shots/trades/test/`

Verdict: **pass-with-fixes**. The logic, keyboard path, reset, contract and source are sound. One layout defect at phone width (result card content spills past its border) has to be fixed before publishing. The rest are copy and clarity fixes.

## 1. Automated checks

| Command | Outcome |
| --- | --- |
| `python3 automation/pages/build_demos.py --only trades` | exit 0. Script 10,805 of 24,576 bytes, stylesheet 9,065 of 12,288 bytes. No PROBLEM lines. |
| `node --test automation/pages/demos/trades.test.js` | 23 tests, 23 pass, 0 fail. |
| `python3 automation/pages/build.py --only trades --out _preview` | exit 0, "built 1 of 1 pages", no PROBLEM lines. |
| `python3 automation/qa/check_site.py --overlay _preview --only trades` (also with `--warnings`) | exit 0. 0 errors, 0 warnings. |

Head fields: title 45 characters, description 140, intro 52 words, card blurb 96 characters, canonical `https://nunik.co/industries/trades/`. Body 537 words. Static demo about 930 words.

## 2. Browser runs (shot.mjs)

All runs: exit 0, 0 console errors, 0 uncaught exceptions, 0 network requests from the demo (only favicons after load; GTM blocked by the tool).

| Run (`--out`) | What it showed |
| --- | --- |
| `std-360-light`, `std-360-dark` | Static demo element is 6,260 px tall at 360 (the tool clipped the PNG at 6,000). Pipe, joints, drips and dashed weakest segment read clearly. **Result card: every child sits 8 px past the card's right border** (`Weakest stage / Quote, 0 of 2`, the `Gap found` pill and the message box visibly cross the border). Live view: 3,894 px; result card starts about 2,100 px below the top of the demo. |
| `std-1280-light`, `std-1280-dark` | Two columns, clean. Pipe on the left, result and to-do on the right, steps and "If the answers were different" cards below. No overlap, good contrast in both themes. Live view matches the static styling. |
| `w320` and `r320` (selector `#dm-trades .dm-cols`) | Same overflow, now **48 px**: the selector check reports `selector overflow YES (6 sticking out)`: `p.dm-label`, `p.dm-tr-big`, `dl.dm-dl`, `p.dm-tr-msg`, `ol.dm-tr-go`, `p.dm-note`, each 48 px. Card scrollWidth 286 against clientWidth 238. In the crop the right of the result text ("3 of 8 checks in pla", "Quote,", "Gap") is cut off. |
| `nojs` (360, JS off) | Static example complete: business, 8 questions with answers, stage scores, weakest stage, message, both links, to-do list, six steps with failure paths, alternative outcomes, routing note. The run button does nothing (expected WARN). Same 8 px overflow. |
| `rm` (360, reduced motion, light) | Identical to the standard run; no motion issues. |
| `kb` (keyboard, 360 light) | Pass: exit 0, `demoRootRestored: true`, focus ring visible on the radio in `kb-live` (2 px accent outline). |
| `hostile` (360 dark) | All sequences behaved, see section 3. |

Only low-contrast item in every run is the site's own "Worked example" eyebrow outside the demo (4.07 dark, 4.21 light, estimated over a backdrop filter): not this page's to fix.

Measured with `measure.json`: at 360 the `.dm-tr-result` card is 278 px wide with scrollWidth 285; at 320, 238 against 285. Cause: `.dm-card` is a grid whose track sizes to min-content, and the message paragraph contains the unbreakable string `/industries/trades/landscaping/` (`overflow-wrap: break-word` on `.dm-root` does not reduce min-content; only `a` has `overflow-wrap: anywhere`).

## 3. Keyboard and hostile sequences

Keyboard (steps in `kb.json`): focus "Try it yourself", Enter, focus lands on "Clear answers"; Enter clears (message "0 of 8 answered. Answer the remaining checks to see your result."); Tab twice reaches the first group's "Yes" (an unanswered group is still a tab stop); Space selects; ArrowRight moves to and selects "No"; Tab and Space through the other seven groups gives "7 of 8 answered. Answer the last check to see your result.", then the eighth gives "Your weakest stage is Found, with 1 of 2 checks in place. Read the Call-first page layout example next: /industries/trades/plumbing/". Tab order after that: the one link card, then "Show the worked example again"; Enter restores, focus returns to "Try it yourself", markup hash identical at start and end. Tab stops in live: Clear, Example, 8 groups, 1 or 2 link cards, reset. No trap.

Hostile (`hostile.json`), after each: no console error, no request from the demo.

1. "Clear answers" clicked 25 times rapidly: "0 of 8 answered...", one live region only.
2. "Example answers" after clear: sample message restored word for word.
3. All Yes: no-gap message, five links, no to-do card, no weakest segment.
4. All No: Found weakest, plumbing, 8 to-do items.
5. From all No, change only F1 (early input after late ones) to Yes: First contact becomes weakest, electrical. Correct by R4.
6. Q1 Yes, Q2 No, rest Yes: Quote, landscaping, no second page.
7. Q1 No, Q2 Yes, rest Yes: Quote, cleaning, no second page (case not in the vectors; correct by R6 and R7).
8. Then F2 to No: Found (1) ties Quote (1), Found wins. Correct.
9. C2 toggled 40 times rapidly: final state consistent, result unchanged.
10. Reset in the middle: Clear, answer 7, change the 8th, Clear, answer 1: "1 of 8 answered. Answer the remaining checks...". Reset, run again: defaults back, sample message, 8 groups, one live region. Run, reset, run, reset: one live region, not live.
11. Markup injection: the demo has no text field, so there is nowhere to paste. In Node, `audit({F1: '<img src=x onerror=alert(1)>'})` treats it as unanswered; all text goes through `h()` as text.

Logic called directly in Node (`edge.mjs`) with inputs the tests do not cover: `null`, `undefined`, an array, a string, `{}`, lower-case "yes", `true`, a `__proto__` key: all return the incomplete state without throwing; lower-case "yes" counts as unanswered (documented choice). `prompt(8)` returns "8 of 8 answered. Answer the remaining checks..." but is never called with 8. Every test vector and the sample run match.

## 4. Static example against the spec

`sample_run` value by value: business "Example Trade Services"; inputs F1 Yes, F2 No, C1 Yes, C2 No, Q1 No, Q2 No, U1 Yes, U2 No; answered 8 of 8; total "3 of 8 checks in place"; stage pills Found 1 of 2, First contact 1 of 2, Quote 0 of 2, Follow-up 1 of 2; weakest Quote; links cleaning then landscaping with the spec labels; state "Gap found"; to-do list five items in spec order and wording; the under-result line word for word. All match. The tie example, the all-yes example and the incomplete example in "If the answers were different" match the vectors.

Interaction: the brief names "scored yes or no audit that names the weakest stage and the trade page that fixes it". Built as a vertical pipe from "First search" to "Invoice" with four stage segments, green joints for Yes, drips for No, live per-stage pills and a dashed "Weakest stage" segment. At 1280 it is visibly that shape. At 360 the controls are pairs of Yes/No chips running down the pipe with the result card about 2,100 px below, so on a phone it is close to "a column of choice chips above a result card" (finding below).

## 5. Contract audit (KIT.md)

No `fetch`, XHR, beacon, socket, storage, cookies, `eval`, `innerHTML`, timers, observers, `window`, `location`, `tel:`/`sms:`/`mailto:` or absolute URLs in `trades.js` or `trades.logic.js`. Nothing runs before the button press; listeners only through kit helpers. Links are ordinary internal site links (allowed by R10). No phone numbers, emails, plates or brands. Static markup: all classes `dm-`, no hidden content, no inline style, no form, no `href="#"`. Colours only from tokens. No em or en dashes in shipped files (the test file mentions them only in a regex).

## 6. Copy audit

- Swap test: the routing table, the hand audit and the demo are specific to trades and this site's trade pages. The first section, "Four problems every trade enquiry runs into", mostly reads true for removalists, towing or mechanics (the automotive hub) with only "how much for a clean" and "can you do my yard" tying it to trades.
- CTA-removal test: passes. Without any call to action the owner keeps the by-hand trace of one lost enquiry, the stage-to-page table and five questions to ask a provider.
- RULES 2: no implied clients, the studio facts used (n8n, GoHighLevel) are allowed; prices only in the build's standard paragraph; the body repeats no price, GST, ownership or lock-in.
- RULES 3: two unsourced generalisations stated as fact (findings below). The licence question says "Licensing varies" but does not link the national directory RULES 3 asks for.
- RULES 4: no dashes, no hype words, headings are specific.
- RULES 5: "tradie websites" is in the intro and in `build_heading`; intro answers the buyer decision first; H1 from the brief; hub has no FAQ (as the brief says).
- Copy and demo describe the same four stages, eight checks and five pages with the same labels as the sibling pages' `demo.name`.

## 7. Sources

| Sentence (sources.json) | URL | Status |
| --- | --- | --- |
| "If a follow-up text offers or promotes a service, spam law applies to it." | ACMA fact sheet, email and SMS unsubscribe rules (PDF) | Supported. Fetched (200, PDF). It says "If your message offers, advertises or promotes a product or service, it must comply with spam laws." Note the sentence in `sources.json` is not the sentence on the page (finding below). |

Claims on the page with no source entry: intro "Jobs are usually lost at the stage nobody owns"; body "A customer who says "I'll think about it" rarely gets a second contact unless you set one up"; body "Licensing varies" (true in general, but RULES 3 asks for a link to the national directory). The demo states no industry facts.

## 8. Findings

1. **blocker, demo.** `automation/pages/demos/trades.css` (static `trades.demo.html` and live). At 360 px every child of the result card (`.dm-tr-result`) runs 8 px past the card's right border; at 320 px it is 48 px and the right of the text is cut off ("3 of 8 checks in pla", "Quote,", "Gap"). Reproduce: `node automation/qa/shot.mjs <url> --width 320 --selector "#dm-trades .dm-cols"` reports `selector overflow YES (6 sticking out)`. Cause: the unbreakable path `/industries/trades/landscaping/` in `.dm-tr-msg` sets the grid card's min-content width. Correct: add `overflow-wrap:anywhere` to `#dm-trades .dm-tr-msg` (or `grid-template-columns:minmax(0,1fr)` on `#dm-trades .dm-tr-result`) so the card fits at 320 and 360 with nothing past its border.
2. **should-fix, sources.** `trades.sources.json` sentence "If a follow-up text offers or promotes a service, spam law applies to it." is not on the page. The page says "A follow-up that offers or promotes a service falls under spam law, so ask who is responsible if it goes wrong." FORMAT.md asks for the exact sentence. Correct: copy the body sentence into `sentence`.
3. **should-fix, copy.** `trades.json` intro "Jobs are usually lost at the stage nobody owns" and `trades.body.html` "A customer who says "I'll think about it" rarely gets a second contact unless you set one up." are unsourced generalisations presented as fact (RULES 3). Correct: reword as framing, for example "A job can be lost at any of four stages: being found, the first reply, the quote or the follow-up." and "A customer who says "I'll think about it" gets a second contact only if someone sets one up."
4. **should-fix, copy.** `trades.body.html` last question: "Licensing varies, so confirm with your regulator." RULES 3 says to name the state or say that it varies and link the national directory. Correct: link the national licensing directory (or the relevant regulator list) in that sentence.
5. **should-fix, demo.** At 360 px the live result card begins about 2,100 px below the top of the demo, and the static demo is 6,260 px tall (about 930 words against KIT's usual 180 to 350). On a phone, answering a check changes nothing in view except the stage pill, and the page reads as a column of Yes/No chips above a result card. Correct: put a compact total and weakest-stage line near the top of the pipe (or above the pipe on phones) that updates live, and trim the static "How the owner runs the audit" card, which repeats the body's hand-audit section.
6. **should-fix, spec.** `trades.workflow.json` messages put raw paths in visible prose: "...then the Project-fit worksheet: /industries/trades/cleaning/ and /industries/trades/landscaping/". The link cards directly below already carry the paths, so owners read URL fragments, and this string causes finding 1. Correct: end the message at the page names ("Read the Recurring-clean scope builder example first, then the Project-fit worksheet.") and update logic, static markup and tests together.
7. **note, copy.** `trades.body.html` section "Four problems every trade enquiry runs into" mostly passes a swap to removalists or mechanics. Adding one trade-only detail per bullet (a licence number on the quote, a site visit for measurements, a switchboard fault) would anchor it.
8. **note, demo.** Live view opens with the heading "Answer for your own business" while the example answers are pre-filled, so the visitor sees "3 of 8 checks in place" for answers that are not theirs. Consider starting cleared, or retitling to "Change the example answers to your own".
9. **note, demo.** All-yes link list reads "Electrical: Electrical job intake router" (the trade repeated). Harmless, follows the page label.

## Not tested

- Overlap with the fixed "Book a call" button in a real (non-capture) browser.
- Screen reader output of the live region.
- Markup injection into a text field: the demo has none.
