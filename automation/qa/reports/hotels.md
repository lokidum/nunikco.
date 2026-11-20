# QA report: hotels (niche), /industries/hospitality/hotels/

Tester: independent QA. Date: 2026-11-21. Verdict: **fail** (one blocker: the step-free control does nothing in the live demo).

## 1. Automated checks

| Command | Outcome |
| --- | --- |
| `python3 automation/pages/build_demos.py --only hotels` | exit 0. Script 15,500 of 24,576 bytes, stylesheet 8,563 of 12,288 bytes. No PROBLEM lines. |
| `node --test automation/pages/demos/hotels.test.js` | exit 0. 24 tests, 24 pass. |
| `python3 automation/pages/build.py --only hotels --out _preview` | exit 0. "built 1 of 1 pages". |
| `python3 automation/qa/check_site.py --overlay _preview --only hotels` (and with `--warnings`) | exit 0. 0 errors, 0 warnings. |

The unit tests cover only `hotels.logic.js`. The logic is correct. The live defect below is in `hotels.js`, which no test covers.

## 2. Browser runs (all output under `_preview/_shots/hotels/test/`)

| Run | Exit | What the PNGs showed |
| --- | --- | --- |
| std-360-light, std-360-dark | 0 | Static: the table reads well at 360, the picked column is outlined, the handoff card, the after-handoff steps, the alternates table and the enquiry thread are all visible. Live: the controls are above the table and the default state is handoff. **The step-free group shows neither option selected** (see F1). No overflow. |
| std-1280-light, std-1280-dark | 0 | Clean two-column layout. The table is easy to compare and the totals are prominent. Both themes are readable. |
| w320 (320 light) | 0 | No document overflow is reported, but the status pills overrun their cells and overlap ("Available" pills butt into each other), and words break mid-word: "cancellatio / n", "compulsor / y fee", "refundable / . Pay". Static capture is 6,832 px tall (clipped at 6,000). |
| nojs (360, JS off) | 0 | The static example reads completely top to bottom. Nothing is hidden. The only failed request is the site favicon. |
| reduced (360 light, reduced motion) | 0 | Same as standard. No console errors. |
| trail, kb-light, kb-dark, kb2-light, kb2-dark | kb2: 0 | Enter starts the demo, and focus lands on the date input (4 tab stops). Then nights, guests and step-free (each one tab stop, arrows work), then the Book buttons (disabled ones skipped), "Finish in the booking engine", "Clear the choice" and the reset button. No trap. The ring is visible (2 px accent) on the Book button in kb-live. After the reset, focus is back on "Try it yourself" and `demoRootRestored: true`. kb-light and kb-dark exit 1 only because my first tab counts were wrong (the date input takes 4 stops, not 3); kb2 uses the corrected counts and passes. |
| sf (step-free probe) | 1 | Expectation failed: with Needed pressed and check-in 13 Mar, the enquiry does not show Tue 16 Mar 2027. See F1. |
| hostile, rapid | 0 errors | See section 3. |

Contrast: the only low-contrast item reported is the site's own "Worked example" eyebrow (4.07 to 4.21, estimated, backdrop filter), which is page chrome, not the demo. The disabled "Not bookable" buttons (opacity 0.5) look faint in dark mode. WCAG exempts disabled controls, so this is not a finding.

## 3. Hostile sequences (360, both themes)

Every sequence below finished with 0 console errors, 0 uncaught exceptions and 0 requests from the demo. There was one console warning: Chrome rejected the markup value set into the date input.

1. **Empty date:** "Check the dates and numbers". The caption reads "no dates yet", the cells read "Not checked" and `aria-invalid=true`. Correct (R11).
2. **2027-05-01 and 2027-02-28 (out of range):** invalid state. Correct.
3. **`<img src=x onerror=alert(1)>` set into the date input (the only text field):** the browser rejects it, the value is '', no `<img>` is created, no alert fires, and the invalid state shows.
4. **Extremes:** 30 Apr 2027 with 7 nights gives the handoff, checkout Fri 7 May, and the URL is correct. 1 Mar with 7 nights gives $1338, $1198 and $1548 (correct, but with no thousands separator, see F5).
5. **Sat 6 Mar for 1 night:** min_stay. Every column shows "Needs 2 nights" and "Not bookable". "Choose 2 nights" sets the nights group to 2, moves focus to the outcome and returns to the handoff. Correct.
6. **Thu 11 Mar for 2 nights with Queen picked:** pick_unavailable. "The Queen Room is sold out for these dates. Still available: Twin Room". The Queen column stays outlined. Matches test vector 7.
7. **Sat 13 Mar for 2 nights, then Send enquiry, then change guests to 1, then send again:** the confirmation and the front-desk task match the spec. Changing an input resets the sent state. With 1 guest the text reads "1 guest".
8. **"See rooms for Sun 14 Mar 2027":** the date input updates to 2027-03-14 and the result is the Queen handoff. Correct.
9. **4 guests:** enquiry, "None in 14 days", no jump button. Correct (vector 4).
10. **Rapid clicks:** Twin, King, Twin, Queen, Queen, then six presses of "Finish". The page ends in a single consistent "done" state with no duplicates.
11. **Late then early change:** after "Finish", changing nights to 3 returns to the un-finished handoff with the new total. Correct.
12. **Clear the choice:** choose state. All three buttons read "Book this room" with aria-pressed false.
13. **Reset part-way, then run and reset 10 times in a loop:** one table, one live region, and the root is restored each time.
14. **Step-free Needed (the sf run and kb2):** **broken.** See F1.

## 4. Static example against `sample_run` and the test vectors

Static against `sample_run`: the check-in (Fri 5 Mar 2027), the checkout (Sun 7 Mar 2027), guests 2, Not needed, Queen Room, every status available, state handoff, $393, the breakdown string, the handoff URL, the pre-arrival date (Tue 2 Mar 2027) and the four alternates (min_stay message, Sun 14 Mar Queen, Tue 16 Mar Accessible King, none in 14 days) all match, value by value. All five message texts match the spec templates.

Live against the test vectors:
- Vectors 1, 2, 4, 6, 7 and 8 reproduce in the browser.
- Vector 5 (3 guests, Needed) reproduces only by accident, because the Queen and Twin rooms are too small anyway.
- Vector 3 (13 Mar, Needed, expected next available Tue 16 Mar, Accessible King) **cannot be reproduced live**: the page shows Sun 14 Mar, Queen Room.

Logic called directly in Node with inputs the tests do not cover: nights "0", "8", "2.5", "2.0", "", null and "-1"; guests "0", "5" and "1e0"; check_in undefined, "2027-3-5", "2027-04-31" and "2027-03-01T00:00" all give invalid. Nights " 2 " is accepted. An unknown room_pick gives choose. Fri 12 Mar for 1 night with Needed skips Sat 13 Mar and lands on Tue 16 Mar. Wed 10 Mar for 7 nights gives Sun 14 Mar, Queen. All of these are correct.

The interaction is the one the brief names: a side-by-side comparison table where the rooms are columns, with a handoff panel and a sold-out enquiry. It is visibly not a column of chips above a result card.

## 5. Contract audit (KIT.md)

- No fetch, XHR, storage, cookies, timers, observers, eval, `innerHTML`, `window.open`, location changes or links.
- Text is set only through `h()` (textContent).
- The handoff URL is on `.invalid` and shown as `<code>` text only.
- No phone numbers, emails, plates or brands. The names are fictional ("Example Hotel", "Jordan").
- The static markup uses only `dm-` classes and has no hidden content, no form and no inline style.
- No facts are in the demo beyond the spec.
- Clean, apart from the live behaviour defect.

## 6. Copy audit

- **Title:** 51 characters. **Description:** 153 characters. **Intro:** 48 words, opens with the primary phrase "Hotel website design" and answers the buyer decision first. **Primary phrase in one heading:** yes, `build_heading`. **Body:** 570 words.
- No em or en dashes, no hype words, no "24/7" or guarantees.
- No commission or parity claims (R12 respected).
- No implied clients. No prices or terms restated in the body.
- **Swap test:** passes for almost every section. Beds, sleeps, step-free shower, minimum stay, booking engine and front desk are hotel-only. The exceptions are the last two provider questions ("Who maintains the room descriptions...", "If I leave, do I keep my website, my domain and my booking data?"). They would read true for any industry (F6).
- **CTA-removal test:** passes. An owner leaves with the six-step workflow, a six-row checklist and seven questions to ask a provider.
- **FAQ:** the answers are specific and match the sources.
- **Copy against demo:** the same steps, terms and values (14-day search, 3 days before check-in, $15 fee, two-night Saturday minimum).
- **Demo lede:** it says the visitor can "Pick... an access need". Live, that does not work (F1).

## 7. Sources

| Sentence (short) | URL | Status | Note |
| --- | --- | --- | --- |
| ACCC: single total including unavoidable fees; part price not more prominent (body) | accc.gov.au/business/pricing/price-displays | supported | The page says total "includes taxes, duties and all unavoidable or pre-selected extra fees" and that the total must be "at least as prominent as the partial price". |
| ACCC FAQ: single figure, part price, serviced apartment example | same | supported | Holiday serviced apartments example with a "$7 per person cleaning fee". The sources.json `supports` field leaves out "per person" (F8). |
| "Does the engine show a single total ... on its first results page?" (body question) | same | supported | Drip pricing; "be upfront and clearly disclose ... at the start". |
| Cloudbeds documents a link with check-in and check-out parameters (body) | Cloudbeds article 115004684433 | supported | The example URL uses `checkin=`, `checkout=`, `room_type`, `adults`. |
| Cloudbeds displayed dates follow the lowest minimum stay (body) | Cloudbeds FAQ 1260802040689 | supported | "displays check-in and check-out dates based on the lowest Minimum Length of Stay (MinLOS)". It is about the default dates in the search tab (F7). |
| Cloudbeds link (FAQ) | article 115004684433 | supported | |
| Minimum stay by rate plan is a real engine feature (workflow) | FAQ 1260802040689 | supported | |
| ACCC total price rule (workflow) | price-displays | supported | |

Unsourced factual claims: none found. Statements such as "a vague label such as accessible" tells a guest nothing are advice rather than industry facts.

## 8. Findings

**F1, blocker: the step-free control in the live demo is not wired to the logic.**
- File: `automation/pages/demos/hotels.js`, line 33: `const access = pick('sf', 'Step-free access', L.STEP_FREE);`.
- `pick` reads `s['sf']` (undefined), so on load neither "Not needed" nor "Needed" is checked. On change it writes `s.sf`, while `L.run` reads `s.step_free`, which stays "Not needed" for good.
- Repro:
  1. Press "Try it yourself".
  2. Press "Needed". The Queen and Twin columns still say "Available", and the Queen Room stays "Chosen" and handed off. The page says its access is "Shower over bath, so not step-free".
  3. Set the date to 2027-03-13. The enquiry shows "Step-free access: Not needed" and "Next available: Sun 14 Mar 2027, Queen Room".
- The spec (test vector 3) requires Queen and Twin = not_step_free, and next available Tue 16 Mar 2027, Accessible King Room. The front-desk task also misreports the guest's access need.
- Correct: call `pick('step_free', ...)` (or map the id to `step_free`), so that "Not needed" shows as checked on load and Needed changes the statuses. Add a browser expectation or a DOM test for it.

**F2, should-fix: the comparison table at 320 px.**
- File: `automation/pages/demos/hotels.css`, in the `@media (max-width:639px)` block.
- Repro: `--width 320`, live or static (see `_preview/_shots/hotels/test/w320/`). The "Available" and "Sold out" pills overflow their cells and overlap the next pill. Words break mid-word: "cancellatio n", "compulsor y fee", "refundable . Pay".
- Correct: the pills fit inside their cells (for example, let the pill text wrap and drop the side padding below 360). Words wrap only at spaces (remove the forced break-anywhere behaviour), or hyphenate.

**F3, note: long at phone width.** The static example is 5,949 px tall at 360 and 6,832 px at 320. The live view is about 3,300 px, so the outcome panel is about three screens below the controls. It is acceptable for a worked example. A short "jump to the result" cue or a tighter table on phones would help.

**F4, note: the live view opens in the handoff state.**
- Because the spec default `room_pick` is Queen Room, the first live screen shows "Chosen" and the message labelled "On screen, after the guest presses Book this room", although the visitor has pressed nothing.
- Consider starting the live state at choose, or relabel the message ("Example: what the guest sees after pressing Book this room").

**F5, note: totals of $1,000 and over have no thousands separator.**
- File: `hotels.logic.js` `money()`. It shows "$1338", "$1548".
- Australian style is "$1,338". This needs a spec-agreed change, since the tests compare strings.

**F6, note: swap test, generic provider questions.**
- File: `content/hotels.body.html`. "Who maintains the room descriptions, and can I edit them without paying for a change?" and "If I leave, do I keep my website, my domain and my booking data?" would read true for any industry.
- The last one also sits close to the studio's own terms. Consider hotel-specific wording, for example whether booking and guest data stay with the property, not the engine.

**F7, note: the Cloudbeds MinLOS sentence answers a slightly different question.**
- File: `content/hotels.body.html`. The question asks what a guest sees when a link carries dates that break a minimum stay. The Cloudbeds FAQ only says the engine's default search dates follow the lowest MinLOS.
- The sentence is supported as written, but read as an answer it implies more than the source says.

**F8, note: the sources record leaves out "per person".**
- File: `content/hotels.sources.json`, entry 2 `supports`. It says "include one $7 cleaning fee"; the ACCC example is a "$7 per person cleaning fee", with one fee included in the advertised price.
- The page copy ("a serviced apartment example with a cleaning fee") is fine.

**F9, note: phone table semantics.** Under 640 px the CSS sets the `<table>`, `thead`, `tbody` and `caption` to `display:block` or grid. Some browsers (notably Safari/VoiceOver) then drop the table semantics, so screen-reader users lose the row and column headers in the comparison. Check this with VoiceOver, or keep the table display and scroll the table sideways on narrow screens.

## Builder claims checked
- "the visitor sets a ... step-free need": **false in the live view** (F1).
- Every other claimed control and state works as described: Choose 2 nights, the See rooms jump, Send enquiry, Finish, Clear the choice, the invalid message.
- The builder's spec gaps (the "1 guest" wording, stripping the double full stop, the reply-by time as text, Not bookable buttons, min_stay showing "Needs 2 nights") are as described and reasonable.
