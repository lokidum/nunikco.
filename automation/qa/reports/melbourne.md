# QA report: melbourne (city), /locations/melbourne/

Tester: independent QA pass, 2026-11-21. Preview: http://127.0.0.1:8080/_preview/locations/melbourne/
Verdict: **fail** (two blockers in the live demo; copy and sources mostly sound).

## 1. Automated checks

| Command | Outcome |
| --- | --- |
| `python3 automation/pages/build_demos.py --only melbourne` | exit 0. Script 17,739 of 24,576 bytes, stylesheet 8,440 of 12,288 bytes. Bundles are written to `demos/melbourne.min.*` at the repo root. |
| `node --test automation/pages/demos/melbourne.test.js` | exit 0. 35 tests, 35 pass. All 12 spec test vectors are covered. |
| `python3 automation/pages/build.py --only melbourne --out _preview` | exit 0, "built 1 of 1 pages". |
| `python3 automation/qa/check_site.py --overlay _preview --only melbourne` | exit 0, "0 errors, 0 warnings". `--warnings` also lists nothing. |

Head checks from the built page: the title is 51 characters, the description 150, the canonical is `https://nunik.co/locations/melbourne/`, the intro is 51 words, the body 600 words and the FAQ answers 50 to 54 words. No em or en dashes in any melbourne file. No banned hype words.

## 2. Browser (shot.mjs; all output under `_preview/_shots/melbourne/test/`)

Every run: 0 console errors, 0 uncaught exceptions, 0 network requests from the demo.

| Run | What it showed |
| --- | --- |
| std-360-light / std-360-dark (static, live) | The static example reads well: inputs `dl`, board, customer card, host's list before and after, phone, steps, "another way" card. The static capture is clipped at 6000 of 7069 px, so the tail was captured separately (nojs-tail). The live view is also correct for the default run, but see F2 (state pill "number 3" next to "You would be number 4"). No document overflow. |
| std-1280-light / std-1280-dark | Two columns. In the static view, the left column has about 500 px of empty space under the board while the right column carries the host's list and the phone. This is cosmetic (F8). Live dark mode reads cleanly. |
| std-320 (static, live) | **The board-row tags overlap the time** on 6:00 pm, 7:00 pm, 8:30 pm ("No wheelchair table" covers "pm") and 9:00 pm ("First later opening" covers "pm"). This happens in both static and live (F1). |
| fits (360, live, party 2, None, Exact time only) | **At 360 px, "Fits, outside window" covers the "pm" of 6:00, 6:30 and 9:00 pm** (F1). |
| nojs / nojs-tail / nojs-actions (360) | The static example is complete without JavaScript, including the "If Ruby, or the night, goes another way" card and the actions. "Try it yourself" does nothing, as expected. |
| reduced (360, light, reduced motion) | exit 0, no problems. |
| zero (360, live, access None) | **A stray "0" is printed in the customer card** above "State:" (F3). |
| kb (360, keyboard only) | exit 0. Enter starts the demo and focus lands on the checked 7:00 pm row. Arrows, Home and End move on the board, the four choice groups take Tab and arrows, and Space selects. The focus ring is visible (double ring on the "Take the later time" choice). Tab then reaches "Show the worked example again" and Enter restores. Focus returns to "Try it yourself" and `demoRootRestored: true`. Pressing again re-runs init on fresh markup with the defaults. |

The tool reports 1 low-contrast text, the page's "Worked example" eyebrow (estimated, backdrop filter), which is not part of the demo. All 28 live controls are at least 44 px.

## 3. Hostile sequences (hostile/steps.json, zero/steps.json)

1. Party 6, wheelchair, 6:30 pm, Exact, Join, wheelchair-space release: waitlisted, position 1, nobody offered (table for 4 too small). Correct, but the card shows "On the waitlist, number 1" and the queue line says "Nobody on the list can take this table". OK.
2. Party 3, None, 6:30 pm, Exact, Join, Ordinary release: offered. Both texts appear and the "Offer: You, party of 3" token shows. Correct. **A stray "0" appears in the card** (F3).
3. Then a late-to-early change, time to 6:00 pm: available, choice and release groups disabled, booking text without a double space. Correct.
4. Back to 7:00 pm: the choice and release settings are kept and the state is recomputed (waitlisted, number 3). Correct.
5. 7:30 pm, party 4, Walk in (list full): the walk-in full line, all 5 parties listed, "The list is full at 5 parties, the example cap", no text. Correct.
6. 7:30 pm, Join (list full): Unavailable, "Join the waitlist: The list for this time is full. Nothing is booked." Correct.
7. 8:00 pm, party 2, Quiet, Leave: all branches stay visible, nothing sent. Correct.
8. 8:00 pm, party 3, None, wheelchair-space release with nobody needing it: entry 1 offered, you move to 2. Matches the vector.
9. Every option at its extreme: 9:00 pm, party 6, wheelchair (available), then 8:30 pm with Any time, earlier and later, then 6:00 pm with party 6 and later. All correct.
10. 40 rapid release-option clicks, then 70 rapid board clicks: no errors, and the final state is consistent.
11. Reset in the middle, then start again: defaults are restored.
12. 10 rapid reset and start cycles: a single `dm-sr` live region, class `dm-root dm-live`.
13. Double click on "Try it yourself": one reset button, no run button, one board. No double init.
14. Paste markup: the demo has **no text fields** (every input is a choice group), so this does not apply. In Node, `run({access:'<img src=x onerror=alert(1)>'})` falls back to None, and all output is rendered through `h()` as text.

Node probes outside the unit tests (scratchpad `mb-probe.mjs`): an unknown `choice` becomes state `left`, an unknown `release` is treated as the wheelchair release, `party: Infinity` gets "Pick a party size from 2 to 6." rather than the over-6 line, and `bookingText(2,'6:00 pm','toString')` leaks `function toString() { [native code] }` (prototype lookup on `ACCESS_LINES`). None of these is reachable from the UI. All 12 test vectors were re-derived by hand from the slot table and agree with the spec and the logic.

## 4. Static example against sample_run

| sample_run value | Static shows | OK |
| --- | --- | --- |
| inputs (4, 7:00 pm, Wheelchair, Within 1 hour, Join, Wheelchair-space released) | All six in the `dl` | yes |
| requested_slot: 0 seats, 0 wheelchair tables, fully_booked | Board row and step 1 | yes |
| earlier 6:00 pm (4 seats, 1 wheelchair table) | yes | yes |
| later: none within an hour (7:30 pm and 8:00 pm have no seats) | yes | yes |
| first_later_any 9:00 pm | yes | yes |
| waitlist 3 ahead, open, position 4 | yes | yes |
| walk-in line + wheelchair line | yes | yes |
| access: wheelchair + step-free details | yes, plus the "limited" line | yes |
| state waitlisted | pill "On the waitlist, number 4" | yes |
| release to entry 3 (party of 2), position 3 | yes | yes |

Live result for the same inputs: matches, except that the state pill reads "number 3" (post-release) where the static reads "number 4" (F2).

## 5. Contract audit (KIT.md)

The page source has no fetch, XHR, beacon, sockets, storage, cookies, `eval`, `window.open`, location changes or `tel:`/`sms:`/`mailto:` links. The only `innerHTML` and `setTimeout` in the bundle are the kit's own snapshot and `api.later`. No observers, and no timers before the button press. The logic file is pure (the "win"+"dow" split is a workaround for the scanner, not a contract issue). All business names contain "Example". No phone numbers, emails, plates or real brands. Inline `style.transform` is set only during the live FLIP animation. Every static class is `dm-` and every id is `dm-melbourne...`.

## 6. Copy audit

- Primary query: "small business website design melbourne". It is in the title, the eyebrow and the build heading verbatim, and in the H1 and the first section heading with "for" inserted. OK.
- Intro: "Yes." answers the buyer decision first. OK.
- CTA-removal test: passes. An owner leaves with the five-step booked-out flow, the five-settings table with questions to ask, and four Victorian points.
- **Swap test**: "What a booked-out evening should offer instead of a dead end", the "five settings" table and the demo read equally true for Sydney, Brisbane or any capital. Only the "Four Victorian points" section and the clock line are Melbourne-specific (F5).
- RULES s2: the FAQ "so there are no in-person meetings" states a studio policy that is not in the allowed facts list (F4).
- No implied clients, testimonials or invented prices. The build adds the prices paragraph once and the body does not repeat it.
- The "appointment businesses" named in the intro, description and service_type are never served by the body or the demo, which is entirely about tables and covers (F6).
- Copy and demo agree on the steps, terms ("waitlist", "door list", "wheelchair space") and example values (cap 5, hold 10 minutes, door list 5:30 pm).

## 7. Sources

| URL | Status | Note |
| --- | --- | --- |
| act.gov.au ... daylight-saving | supported | "Daylight saving in the ACT is the same as in New South Wales, Victoria, South Australia and Tasmania." Begins first Sunday in October, ends first Sunday in April. |
| consumer.vic.gov.au ... guidance-for-tourism-businesses (body and FAQ) | supported | "Deposits greater than 10 per cent of the total cost of a booking may be considered to be prepayments"; recommends written agreements and a cancellation policy. |
| vic.gov.au ... Maximum-patron-capacity.pdf (body and FAQ) | supported | LCV can set a maximum patron capacity as a licence condition; "This is enforceable, and penalties apply". |
| fairwork.gov.au ... 2027-public-holidays | supported (via search) | A direct fetch timed out twice. A web search returned the page listing Melbourne Cup on Tuesday 2 November 2027 and the Friday before the AFL Grand Final as "subject to AFL schedule". Business Victoria lists the same. |
| humanrights.gov.au ... guidelines-equal-access-digital-goods-and-services (body and FAQ) | unreachable | HTTP 403 on the page and on the .docx. Search results confirm April 2025 guidelines issued under s67(1)(k) of the DDA. WCAG 2.2 AA appears only in a third-party (Deque) summary, and "not legally binding" was not confirmed from any primary text. The sources entry itself says it was read from search excerpts (F7). |

Claims without their own source entry: none material. "Venues and appointment businesses hit the same wall at peak times" and "Peak days" (that Cup day and Grand Final eve are peak days for a venue) are general framing, not sourced (noted in F5).

## 8. Findings

1. **blocker**, `automation/pages/demos/melbourne.css` (`.dm-mb-slot` grid and `.dm-mb-slot .dm-pill{justify-self:end}`). The board-row status pill overflows leftwards over the time.
   - At 360 px in live mode with party 2, None, Exact time only, "Fits, outside window" covers "pm" on 6:00, 6:30 and 9:00 pm.
   - At 320 px, in static and live, "No wheelchair table", "First later opening", "Requested, full" and "Earlier option" overlap the time.
   - Fix: let the pill wrap to its own line when it does not fit, for example `grid-template-columns:auto 1fr` with the pill in a row of its own under 400 px, or `flex-wrap` on the row. The pill must never overlap the time at 320 px.
2. **should-fix**, `automation/pages/demos/melbourne.js`, the `STATE.waitlisted` label inside the customer card. For the default inputs, the live card shows "Waitlist: 3 parties ahead. You would be number 4." and directly below it "State: On the waitlist, number 3". The release that causes the change is only chosen further down the page. The static example for the same inputs says "On the waitlist, number 4" and only then explains the release. Fix: in the card, show the position on joining (`r.list.position`), and show the post-release position only in the host's list section, as the static example does.
3. **blocker**, `automation/pages/demos/melbourne.js` at `const details = r.accessLines.length && [...]`. When the access need is None, `details` is the number 0, and `h()` renders it as a visible "0" in the customer card above "State:". Seen in zero/none-access-360-light.png and in hostile cases 2 to 8. Fix: `const details = r.accessLines.length ? [...] : null;`
4. **should-fix**, `automation/pages/content/melbourne.json`, FAQ 1: "so there are no in-person meetings". That is a studio policy that is not among the facts RULES s2 allows. Fix: end with "has no office in Melbourne and works with you remotely", or get the owner's confirmation.
5. **should-fix**, `automation/pages/content/melbourne.body.html`, sections "What a booked-out evening should offer instead of a dead end" and "Waitlist cap, hold time and door list: the five settings to fix", and the FAQ "What should my website do when I am fully booked?". All three pass the swap test with Sydney or Brisbane. The "Peak days" bullet also asserts, without a source, that public holidays are peak days. Fix: tie the workflow to Victorian facts already sourced, such as setting the waitlist cap and door list against the LCV maximum patron capacity inside the steps, or rewrite the peak-day line as a question for the owner.
6. **should-fix**, `automation/pages/content/melbourne.json`, intro, description and service_type all promise "appointment businesses". Nothing in the body or demo covers an appointment business: everything is seats, covers and tables. Fix: drop "appointment businesses", or add one line on how the same fallback works for an appointment book.
7. **should-fix**, `automation/pages/content/melbourne.sources.json`, AHRC entries. The sentences "point to WCAG 2.2 Level AA as the minimum" and "They are guidance, not law" could not be verified from the primary page (403). The entry's own note says it was read from search excerpts. Fix: verify against the guidelines PDF or docx in a browser and quote the exact sentence, or soften to "the Commission's 2025 guidelines on digital accessibility" with a question to ask.
8. **note**, static view at 1280 px: about 500 px of empty space under the board in the left column. Consider moving the phone, or the "another way" card, into the left column.
9. **note**, `automation/pages/demos/melbourne.js`, choice buttons: the accessible names run the label and hint together ("Join the waitlistNumber 4", "Take the later time8:30 pm"). Fix: add a separator or `aria-describedby` for the hint.
10. **note**, `automation/pages/demos/melbourne.logic.js`: `bookingText` reads `ACCESS_LINES[access]` through the prototype, and unknown `choice` or `release` values silently map to "left" or the wheelchair release. None of these is reachable from the UI. Use `Object.hasOwn` and explicit checks.
11. **note**: the interaction is the brief's queue simulation, not a column of chips above a result card. The board is a radiogroup of timed rows with seat meters and fit tags, and the host's list re-orders on release. The spec's choice and release controls are still chip groups below the result. Distinct from the restaurants tap-count demo.

## Not tested

- The FLIP animation was not watched in motion (static captures only).
- Screen-reader output beyond accessibility names and live-region text.
- Overlap with the fixed "Book a call" button and cursor dot (hidden by the tool).
- The Fair Work and AHRC pages were not read directly (timeout and 403).
