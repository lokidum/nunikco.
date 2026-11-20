# QA report: canberra (city page, hand-maintained)

Tester: independent QA. Preview: http://127.0.0.1:8080/_preview/locations/canberra/. Scratch output: `_preview/_shots/canberra/test/`.

Verdict: **pass with fixes**. The demo itself works: the interaction matches the brief, the static example equals `sample_run` word for word, every test vector holds, it handles keyboard input and restores cleanly, and it makes no console errors and no network requests. Before publishing, fix the four page-level site-check errors and the 320 px quote overflow, and ship the demo in the same deploy as the branch's version of `locations/canberra/index.html`. The quoted proof cards match that version, not what is on nunik.co today.

## 1. Automated checks

| Command | Outcome |
| --- | --- |
| `python3 automation/pages/build_demos.py --only canberra` | exit 0. `canberra: script 5202 of 24576 bytes, stylesheet 9610 of 12288 bytes`, no PROBLEM lines |
| `node --test automation/pages/demos/canberra.test.js` | exit 0, 14 tests, 14 pass |
| `python3 automation/pages/build.py --only canberra --out _preview` | exit 0, `built 1 of 1 pages` |
| `python3 automation/qa/check_site.py --overlay _preview --only canberra` | **exit 1, 4 ERRORs**: classes `gap-x-6`, `gap-y-2`, `hover:t-accent`, `hover:t-text` have no CSS. None is an inbound-link error. Without `--overlay` the page reports 0 errors because it is not "held to the full rules"; adding the demo is what puts it under those rules. |

The classes are in the hand-maintained `locations/canberra/index.html`, outside the demo: `hover:t-text` on the breadcrumb (lines 122, 124) and the footer (337 onward), `hover:t-accent` in the industries list (lines 153 to 155), and `gap-x-6 gap-y-2` on the proof-card link rows (lines 181, 187).

## 2. Browser runs (shot.mjs)

| Run (`--out`) | Exit | What it showed |
| --- | --- | --- |
| std-360-light / std-360-dark | 0 | Static and live. No overflow, 0 small targets, 0 unnamed. One low-contrast text: the section eyebrow "Worked example" (4.21 light, 4.07 dark, needs 4.5), which comes from `v2.py` and is outside the demo. Live: "Stop 1 of 6: The search result" and the two buttons, with the phone outline below holding six numbered regions (stop 1 expanded with its three quotes) and the panel under it. Easy to read in both themes. The static capture is clipped at 6000 px (the demo is 9045 px tall). |
| std-1280-light / std-1280-dark | 0 | Live: the phone outline on the left and the panel on the right, which reads well. Static, read in full in the dark capture: all six stops, numbered with a dotted connector, quotes on the left, purpose and check on the right. Cosmetic: on stops 3, 5 and 6 the dashed "Check it on your own site" box floats halfway down the right column because the quotes block spans two grid rows. In light mode the site's background art shows faintly through the glass card behind the top of the live view, but the text stays readable. |
| w320 (light) | 0 | No document overflow reported, but in `live-320-light.png` the "nunik.co/locations/canberra/" quote sticks out past the panel card's right edge. Measured: the quote's right edge is at 302 px against the card's 279 px in live mode, and 285 px against 279 px in static mode. At 360 px nothing overflows. "Show the worked example again" wraps to two lines, which is fine. |
| w320-tail (dark, stop 5 only) | 0 | Stop 5 at 320 px reads cleanly, including the email fallback quote. |
| nojs (360) | 0 | The static example is complete and the run button does nothing (expected WARN). Clipped at 6000 px; the bottom stops were checked through the 320 tail capture and the 1280 static capture. |
| rm (360, reduced motion) | 0 | `transition-duration` on `.dm-cb-region` is `0s` before and after moving to stop 5, so the highlight changes with no animation. |
| kb (360 light) | 0 | Enter on "Try it yourself" focuses Next. Pressing Enter five times reaches stop 6, and focus moves to Previous when Next disables. Home goes back to stop 1 with focus on Next. Tab reaches marker 1; End goes to stop 6 with focus on marker 6 and `aria-current=step`; ArrowLeft and then "3" give stop 3. "0", "9" and "a" change nothing. Exactly one `aria-current`. Four more Tabs reach the reset button. The ring is visible: a 2 px accent outline, inset on the markers. |
| kb-restore (360 dark) | 0 | Starts, presses End, reaches reset with 7 Tabs, and Enter on it focuses "Try it yourself". **`demoRootRestored: true`.** |

I did not check by eye the overlap with the fixed "Book a call" button and the cursor dot, because shot.mjs hides them.

## 3. Hostile sequences (hostile, 1280 light; exit 0, 0 console errors, 0 requests from the demo)

There are no text fields in this demo, so the markup-paste test does not apply. The demo renders nothing a visitor types.

1. Next clicked 30 times in a row: ends at stop 6, Next disabled, exactly one stop in the panel.
2. Previous clicked 30 times: ends at stop 1, Previous disabled.
3. All six markers clicked in reverse, 5 times over: ends at stop 1, with one `aria-current`, one stop in the panel and one highlighted region.
4. Ctrl+End and Cmd+ArrowRight: ignored and not prevented, so the browser keeps them.
5. Shift+ArrowRight: moves to the next stop, as the builder documented.
6. The keys Tab, "Unidentified", "12", the full-width "６", Escape and PageDown: no change.
7. ArrowDown dispatched 20 times: clamps at stop 6 and focus follows to marker 6.
8. Reset partway through, at stop 4: the root `innerHTML` length equals the original.
9. Start, click marker 4, reset, repeated 10 times: the markup is restored, there is still only one live region, and all six static stops are back.
10. Start again after those cycles: stop 1, the panel shows stop 1, one highlighted region.
11. End, then read `location.hash`: it is empty, so no hash was written.
12. Live region after End: "Stop 6 of 6: The brief, for people who would rather write."
13. Final reset: the markup is restored.

I also called the logic directly in Node with inputs the unit tests do not cover: `stopForKey(0,'ArrowRight')` gives 2, `stopForKey('6','ArrowRight')` gives 6, digit with Shift gives the digit, `clamp('1.5')` gives 1, `clamp('0x3')` gives 3 (hex parses, harmless), `clamp(true)` and `clamp([4])` give 1, `view(0)` and `view(10)` clamp to 1 and 6, and space, Enter, "٣", "11" and undefined give null. All are sane.

**Static against `sample_run`**: I wrote my own comparison, separate from the builder's tests. It checks the label, intro, endings line and note, all six h3s ("Stop n Name"), every `dt` label, every blockquote, and every note, decision and check. 0 mismatches.

**Live against `test_vectors`**: all 13 hold, either in the browser (start, clamps, Home and End, digits, out-of-range digits, marker click with aria-current and announcement, unrelated key, reset) or in Node.

**Interaction**: a phone outline with numbered hotspot buttons, the selected region expanding to show its quotes, and an annotated panel. That is the brief's "annotated walkthrough with numbered hotspots", not choice chips above a result card.

## 4. Contract audit (demo source)

- No fetch, XHR, beacon, storage, cookies, `eval`, `innerHTML` writes, timers or observers before the press, and no links out. Text goes in through `h()` and `textContent`. Keys use `api.on`. `document.activeElement` appears only in `canberra.js`, which is allowed.
- The email `hello@nunik.co` is allowed by the KIT's Canberra exception and appears as text only.
- `.dm-cb-peek:empty{display:none}` applies only to live elements and hides nothing in the static example.
- Spec deviation that I think is correct: L2 says the phone outline is `aria-hidden`, but it holds the focusable marker buttons, so the builder gave it `role=group` instead. Making it `aria-hidden` would be an accessibility bug, so the spec wording should change.

## 5. Copy audit (demo text, heading, lede)

- Banned words, hype, dashes, "24/7" and "guaranteed": none in the demo, `canberra.json`, `.js` or `.logic.js`.
- Heading "Our own enquiry path, stop by stop": specific to this page. The lede is accurate. The primary query is in the page H1, which the brief says to keep unchanged.
- CTA-removal test: passes. Every stop ends with a "Check it on your own site" step an owner can do alone.
- Swap test: the quotes are Canberra-only ("Coffee in Canberra", "ACT businesses", the Canberra price heading). The "What this is for" and "Check" texts would read true on any city's page, and none of them says why a local designer matters, which is the page's buyer decision. This is acceptable because the subject is our own path, but it is noted.
- Prices: the demo quotes the full price table (stop 3) and the price and lock-in lines (stops 1 and 2). Four of the eight "$1,250" mentions and four of the seven "lock-in" mentions on the page come from the demo. The spec asks for this, but it makes the page heavy on repetition.
- Copy and demo describe the same path: yes. Stop 2's note that both links go to sections of the same page is true (`#book`, `#pricing`). Stop 6's 10 and 50 word rule matches `main.js` (`MIN_WORDS_DEFAULT=10`, `MIN_WORDS_OTHER=50`; "Other" is the "Not sure yet" option). The live `main.min.js` has the same values.
- Quotes that are not exact copies, against spec S2 and the intro's "every quote below is what is on the pages today": "Tell us about the business. (All optional.)" (the page says "All optional. A website and a location help us…" as a separate line), "What do you need a hand with? Options: …", "What is the one thing you want fixed? Then: When do you want it done? …", the six price "Row" quotes joined with ": ", and the "Buttons" and "Links" lists. The "Links" list also drops Rams' own "Read the case study". The demo matches `sample_run`, so the fault is in the spec.
- Claims with no source entry: "Google decides what it shows and may rewrite either line" is true per Google Search Central, but no source entry cites it. "A search result is read in a second" and "Price is usually the first thing a buyer wants and the last thing a small business shows" are unsourced generalisations.
- Client proof: card 1 as quoted, "showed in Google searches more than 7,400 times in the 28 days to 19 November 2026 (Search Console)", is not the fixed RULES wording "More than 150 clicks and 7,400 impressions from Google Search in the 28 days to 19 November 2026 (Search Console)". It leaves out the clicks. The quote is faithful to the branch page, so the page and the demo must change together.
- Stop 4's purpose says "The page also says both businesses are in Adelaide, not Canberra, so the reader is not left to assume". The page's very next sentence, which the demo does not quote, is "The build and the follow-up system are the same ones we set up for Canberra clients." That implies unnamed Canberra clients, which is in tension with RULES section 2. It is page copy and an owner decision.

## 6. Sources (`canberra.sources.json`)

I fetched the live https://nunik.co/locations/canberra/, /book/ and /contact/ and compared them with the branch files in the repo.

| # | Sentence (short) | URL | Status | Note |
| --- | --- | --- | --- | --- |
| 0 | Title tag | /locations/canberra/ | supported | exact |
| 1 | Meta description | /locations/canberra/ | supported | exact |
| 2 | nunik.co/locations/canberra/ | /locations/canberra/ | supported | canonical `https://nunik.co/locations/canberra/` |
| 3 | Eyebrow | /locations/canberra/ | supported | |
| 4 | H1 | /locations/canberra/ | supported | split over two elements (line break), the joined text matches |
| 5 | Strapline | /locations/canberra/ | supported | |
| 6 | Intro last sentence | /locations/canberra/ | supported | |
| 7 | Book a 15-minute call | /locations/canberra/ | supported | href `#book` |
| 8 | See the prices | /locations/canberra/ | supported | href `#pricing` |
| 9 | Price heading | #pricing | supported | |
| 10 to 15 | Price rows | #pricing | supported | each cell matches; the ": " joining the cells is editorial |
| 16 | Ownership and lock-in line | #pricing | supported | |
| 17 | every quote is a fixed price in writing | #pricing | supported | |
| 18 | Results from sites we have built. | /locations/canberra/ | supported | |
| 19 | Both are owner-run driving schools in Adelaide. | /locations/canberra/ | supported | |
| 20 | Adelaide card text | /locations/canberra/ | **not supported (live today)** | Live says "…more than 7,000 times in its latest 28 days (Search Console, November 2026)." The branch `locations/canberra/index.html` matches the demo. |
| 21 | Rams card text | /locations/canberra/ | **not supported (live today)** | Live says "…and the website brings in about five new paying students a month." The branch matches the demo. |
| 22 | Proof link labels | /locations/canberra/ | supported | all three labels exist; Rams also has "Read the case study" |
| 23, 24 | Book directly heading and line | #book | supported | |
| 25 to 30 | /book/ H1, lines, email fallback, "Within one working day…", "Prefer to write it down? Send a brief" | /book/ | supported | |
| 31 | Connect (menu link) | /locations/canberra/ | supported | `href="/#connect"`; the home page has `id="connect"` |
| 32, 33, 35, 36 | Contact H1, "Six short screens…", screens 2 and 3 | /contact/ | supported | |
| 34, 37, 38 | Screens 1, 4, 5 | /contact/ | supported in substance | the quotes add "Options:", "(All optional.)" and "Then:" |
| 39, 40, 41 | Screen 6 budget, buttons, sent text | /contact/ | supported | |
| 42 | 10 and 50 word rule | repo `main.js` (not a URL) | supported | also checked in the live `/main.min.js` and the live contact counter "0 / 10 words" |

Unsourced: "Google decides what it shows and may rewrite either line". Supporting pages: https://developers.google.com/search/docs/appearance/title-link ("Google uses a number of different sources to automatically determine the title link") and https://developers.google.com/search/docs/appearance/snippet. Also unsourced: the two generalisations listed in section 5.

## 7. Findings

1. **blocker**, page markup `locations/canberra/index.html`: `check_site.py --overlay _preview --only canberra` exits 1 with 4 errors. `gap-x-6 gap-y-2` (lines 181, 187), `hover:t-accent` (153 to 155) and `hover:t-text` (122, 124, 337 onward) have no CSS. **Correct:** use classes that exist in `tailwind.min.css` or `style.css` (for example plain `gap-*` utilities that are in the build), or have the owner add rules to `style.css`. The check must exit 0.
2. **should-fix**, demo `canberra.css`: at 320 px the "nunik.co/locations/canberra/" quote overflows its card, by 23 px in the live panel (visible in `w320/live-320-light.png`) and by 6 px in static. **Correct:** add `#dm-canberra .dm-cb-q{overflow-wrap:anywhere}`, or `word-break` on the address only.
3. **should-fix**, sources and deploy, `canberra.sources.json` #20 and #21: the proof-card quotes do not match nunik.co as it is live today, but the demo says "as it is live today". **Correct:** publish the demo only in the same deploy as the branch's `locations/canberra/index.html`, and confirm afterwards that the live text matches.
4. **should-fix**, spec and copy, `canberra.workflow.json` `sample_run`, stops 3, 4 and 6: the blockquoted "quotes" include words not on the page ("Options:", "Then:", "(All optional.)", "label: value" joins, comma lists), against S2 and the intro's promise. **Correct:** quote each live string on its own, with the editorial words in the `dt` label (for example `dt` "Screen 4, line under it" and the quote "All optional. A website and a location help us do our homework before we reply."), then update the demo HTML and the tests to match.
5. **should-fix**, copy, page and demo stop 4 card 1: the Adelaide result is not the fixed RULES wording and leaves out the 150 clicks. **Correct:** use "More than 150 clicks and 7,400 impressions from Google Search in the 28 days to 19 November 2026 (Search Console)." on the page, then update the spec quote, the demo and source #20 in step.
6. **should-fix**, sources `canberra.sources.json`: the stop 1 note "Google decides what it shows and may rewrite either line" has no source entry. "A search result is read in a second" and "Price is usually the first thing a buyer wants and the last thing a small business shows" are unsourced generalisations. **Correct:** add the Google title-link and snippet docs as sources, and reword the two generalisations as advice (for example "Searchers decide fast, before they have seen your site") or cut them.
7. **note**, shared `automation/pages/v2.py` `heading_block`: the "Worked example" eyebrow is 4.21 to 1 (light) and 4.07 to 1 (dark) at 12 px bold, below 4.5. This affects every page.
8. **note**, page copy `locations/canberra/index.html` proof section: "…the same ones we set up for Canberra clients." implies unnamed clients and undercuts stop 4's "the reader is not left to assume". This is for the owner to decide.
9. **note**, spec L2: the phone outline is specified as `aria-hidden` but contains buttons. The builder's `role=group` is correct, so amend the spec.
10. **note**, demo `canberra.css` at 900 px and up, static: the "Check it on your own site" box floats partway down the right column on stops 3, 5 and 6 because the quotes block uses `grid-row:span 2`. This is cosmetic. `align-content:start` on `.dm-cb-body`, or dropping the span, would fix it.
11. **note**, swap test: the demo's purpose and check texts are not specific to Canberra. Only the quotes are. None says why a local designer helps, which is the buyer decision.

## Not tested

- A real screen reader: announcements were checked only through the live region text.
- Overlap with the fixed "Book a call" button and the cursor dot (shot.mjs hides them).
- Real touch and hover on a device, and iOS Safari.
