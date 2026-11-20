# QA report: removalists (niche)

Preview: http://127.0.0.1:8080/_preview/industries/automotive/removalists/
Tester: independent QA. Nothing in the page, demo or shared files was edited. Scratch output: `_preview/_shots/removalists/test/` (my runs are `std-*`, `m320`, `m360`, `trail`, `kb-test`, `nojs-test`, `nojs-tail-test`, `reduced-test`, `hostile`, `crops/`; the `kb`, `kb2`, `nojs`, `nojs-tail`, `reduced` folders were already there from the builder).

Verdict: **pass with fixes**. No blockers found. Four should-fix items and five notes.

## 1. Automated checks

| Command | Outcome |
| --- | --- |
| `python3 automation/pages/build_demos.py --only removalists` | Exit 0. Script 16,553 of 24,576 bytes, stylesheet 11,877 of 12,288 bytes (97 percent of the CSS budget). |
| `node --test automation/pages/demos/removalists.test.js` | 31 tests, 31 pass, 0 fail. |
| `python3 automation/pages/build.py --only removalists --out _preview` | `built 1 of 1 pages`, exit 0, no PROBLEM lines. |
| `python3 automation/qa/check_site.py --overlay _preview --only removalists` | 0 errors, 0 warnings, exit 0 (with `--warnings` also nothing for this page). There is no inbound-links error either. |

Canonical in the built page: `https://nunik.co/industries/automotive/removalists/`. H2s: "Count the rooms, flag the access, read the move summary", "From a move brief to a written quote, in six steps", "What government guidance tells your customers to ask a removalist", "Seven things a move-brief form must do before you buy it", "Removalist website design: what we build around the move brief", "Questions removalists ask about quoting a move".

## 2. Browser

### Standard pass (`std-360-light`, `std-360-dark`, `std-1280-light`, `std-1280-dark`, `std-320`)
All runs exit 0. No document or selector overflow, 0 of 40 controls under 44 px, 0 unnamed, 0 console errors, 0 network requests from the demo. The only low-contrast item is the shared section eyebrow "Worked example" (4.21 light, 4.07 dark, estimated). That is site markup, not this demo.

- **Static, 360 light and dark.** Reads top to bottom: the lede, a room grid (3, 2, 1, 1, 0, total 7), two ticked bulky chips, Pick-up and Delivery cards joined by a dashed "Example Removals truck" line with Check or Note tags, date rows, then the estimator sheet. The sheet has the verdict, a three-zone gauge with "3 or more" highlighted, "Photos requested" with 4 checks and 4 notes, rooms, total, bulky items, date, eight flags (checks shown as filled accent tags with an accent left rule, notes as outlined tags), the email, the six-step timeline, the alternates card and the values note. Nothing is clipped or overlapping. The element is 6,120 px tall at 360, so the tool's capture stops at 6,000 px. I captured `.dm-actions` on its own (`nojs-tail-test`) and the "Try it yourself" button and note are there.
- **Static, 1280.** Two columns: inputs on the left, the summary sheet on the right. Clean.
- **Live, 360 and 1280, light and dark.** A dashed tally box under the heading ("4 checks, 4 notes. Ask for photos or a video walk-through first."), room tiles with 44 px minus and plus buttons, six bulky toggles, the two end cards each with its own "2 checks, 0 notes" or "0 checks, 2 notes" count, and every option labelled No flag, Note or Check. Then the date field, the flex and tied groups, the summary sheet, the email, "Copy the summary" and the reset button. Dark mode is legible throughout. White on accent for the CHECK tags works out at about 4.5 to 1, a pass.
- **320 light.** Defect: in every room tile the plus button sticks out 17 px past the tile's right border at the default counts (tile right edge 155, button right edge 172, measured in `m320`). The text "Parking restricted" breaks mid-word as "restrict / ed" in the pick-up parking group (`crops/std-320_live-320-light_1.png`).
- **360 at count 10.** Defect: when any counter reaches 10, the number grows to two digits and pushes the plus button 7 px past the tile border (`hostile/h2-allmax-360-light.png`, `crops/h2.png`, measured as +7 px in step 4 of `hostile`).

### JavaScript off (`nojs-test`, `nojs-tail-test`)
The static example is complete and visible: all rooms, items, both ends, the summary, the flags, the email, the steps, the alternates and the note. The only WARN is the expected one about the run button.

### Reduced motion (`reduced-test`)
Exit 0. No console errors. Nothing animates. The kit switches off the new-flag highlight animation (`dm-rm-new`).

### Keyboard only (`kb-test`, trail in `trail`)
Tab order after Enter: focus lands on "One fewer: Bedrooms", then the plus buttons, six bulky toggles, four radio groups (one stop each), the date (four stops), flex, tied, "Copy the summary" and "Show the worked example again". Pressing Enter on plus took Bedrooms to 4. Space ticked Pool table (`aria-pressed=true`). ArrowRight in pick-up access selected Lift. ArrowRight in the tied group selected Yes. The tally read "4 checks, 5 notes" and the email listed "the lift at pick-up; truck parking at pick-up; your bulky items (Piano, Pool table, Large fridge or freezer)", both correct by hand. Two Tabs from there reached the reset button, Enter restored the example, and focus returned to "Try it yourself". Exit 0, `demoRootRestored: true`, and the focus ring is visible (2 px accent) in `kb-live`. No keyboard trap.

### Hostile sequences (`hostile`, 360 light; console and network checked over the whole run)

| # | Sequence | Result |
| --- | --- | --- |
| 1 | 20 rapid clicks on plus for Bedrooms | Stops at 10, `aria-disabled=true`. The count is right, but the plus button overflows the tile (see above). |
| 2 | Every counter set to 10 and every bulky item ticked | Total 50. "4 checks, 8 notes". The email lists all six items in option order. Every tile's plus button overflows by 7 px. |
| 3 | 15 minus clicks on every counter | Total 0. "Brief incomplete: 1 thing missing." with "Add at least one room.". No flags and no message (0 `.dm-msg`). |
| 4 | Date cleared (`""`) | Both missing messages appear, rooms first. Field error "Enter a valid move date." with `aria-invalid=true`. |
| 5 | Date `2036-01-01` (above max) | Value is kept and the brief is treated as incomplete (date missing). Correct by R3. |
| 6 | Date `2027-02-30` | The browser rejects it to `""` and the brief is incomplete. The console warning comes from Chrome's date input, not from the demo. |
| 7 | `<img src=x onerror=alert(1)>` pasted into the date field (the only text field) | The browser sanitises it to `""`. 0 `img` inside the demo, no alert, no exception. The demo has no free-text field. All output goes through `textContent` (`h()`), never `innerHTML`. |
| 8 | Late input changed, then an early one: date changed to Sat 12 Jun 2027, then flex set to Fixed and tied to Yes | 4 checks and 9 notes became 5 checks and 10 notes (weekend note, fixed note, lease check). All correct. |
| 9 | Pick-up changed back to Lift and Truck at the door with all bulky items ticked | 3 checks: lift, bulky, lease. No "bulky and stairs" check. The email drops the lease topic as R10 requires. Correct. |
| 10 | Reset in the middle (plus clicked, then reset at once) | The root is back to `dm-root`, with no stale `dm-live`. |
| 11 | "Try it yourself" clicked twice in a row | One reset button and one tally, no duplicate mount. |
| 12 | Run, reset, run again | Defaults are restored (Bedrooms 3, "4 checks, 4 notes"). |
| 13 | "Copy the summary" | The status reads "Summary copied." The failure message was not exercised. |

Whole run: exit 0, 0 console errors, 0 exceptions, 0 requests from the demo (only `favicon.ico` and the site's own icon fetch), and `demoRootRestored: true` at the end.

### Logic called directly in Node (inputs the unit tests do not cover)
All 8 `test_vectors` match key by key. The extra cases below were all checked against the spec by hand:
- One bulky item only (Safe): 1 check, confirm. Email: "...confirm: your bulky items (Safe)."
- Stairs at delivery only, plus bulky: the bulky-and-stairs check fires from the delivery end. 4 checks.
- Lift at both ends, plus bulky: no bulky-and-stairs check. 3 checks.
- Sunday 2027-05-16: the weekend note is added.
- 2020-01-01 is valid. 2019-12-31 is invalid. 2028-02-29 is valid. `2027-5-14`, a number and `undefined` are all invalid.
- Counters `'3'`, `-2`, `3.7`, `NaN` and `99` are clamped and truncated to 3, 0, 3, 0 and 10. A missing rooms object is incomplete.
- Bulky input with a duplicate Piano, an unknown "Boat" and reversed order: output in option order, duplicate and unknown dropped.
- Unknown access options raise no flag.
- `tied: Yes` alone: 1 check, confirm, topic "your settlement or lease date".
- Tied plus lift plus long carry: 3 checks, photos. The email names only the two access topics, as R10 requires.
- `stepCount(10,1)=10`, `stepCount(0,-1)=0`, `stepCount('x',1)=1`.

### Static example compared with `sample_run`, value by value
Rooms 3, 2, 1, 1, 0, total 7. Rooms line exact. Bulky "Piano, Large fridge or freezer". Pick-up: Stairs inside and Parking restricted. Delivery: A few outside steps and Short carry. Fri 14 May 2027. Flexible by a few days. Tied No. Eight flags in spec order with exact text and severity. 4 checks. Verdict exact. Email text exact. The three alternates match vectors 2, 3 and 5, including the exact messages and "2 checks and 2 notes".

### Interaction shape
The brief names a "room-by-room counter with access flags that builds a move summary". That is what was built: a grid of counter tiles with a running total, two end cards joined by a route line, each option labelled with its flag tone, per-end counts, and a summary sheet with a gauge and ordered flags. It is not a column of choice chips above a result card. The builder's description of the interaction is accurate.

## 3. Contract audit (KIT.md)
- No `fetch`, XHR, beacon, WebSocket, storage, cookies, analytics, `eval`, `window.open`, location changes, or `tel:`, `sms:`, `mailto:` or WhatsApp links in `removalists.js`, `removalists.logic.js` or the static HTML.
- In the bundle, `innerHTML` and `setTimeout` appear only inside the kit (snapshot restore, the 80 ms announce, `api.later`). Nothing runs before the button press. No observers.
- No visitor input is ever fed to `innerHTML`.
- No links out of the demo. No real names, phone numbers, emails, plates or brands. "Tanvi" and "Example Removals" are labelled as made up.
- No facts beyond the spec. "Council permit, lift and parking rules vary by council and building" is R15.
- Every static class starts with `dm-`, and so does every id. No `hidden` attribute, `<form>` or inline style. The checker found no unstyled classes.
- The minus glyph is U+2212, not an en or em dash. The build and the checker both pass.
- The CSS bundle is 11,877 of 12,288 bytes. That is legal but leaves about 400 bytes for fixes (see N1).

## 4. Copy audit
- **Title** 55 characters. **Description** 144. **Intro** 53 words. The first sentence answers the buyer decision ("Collect the rooms, the bulky items, the stairs or lift and truck parking at both ends, and how far the date can move, before anyone prices the job."). The primary phrase "removalist website design" is in the intro and in the H2 "Removalist website design: what we build around the move brief". The H1 matches the brief. The body is 627 words over three sections, inside the 450 to 800 range. The build note is 43 words.
- **Swap test.** Every section depends on removalist-only detail: stairs, lifts, carry distance, bulky items, the crew lead and moving-day access, and the NSW and Queensland removalist guidance. None would read true for another industry. FAQ 1 ("Can an online form replace a site visit?") is the most generic question, but its answer is about access and heavy items.
- **CTA-removal test.** Passes. An owner leaves with a six-step workflow, an example routing rule, eight questions customers are told to ask and seven provider questions.
- **RULES.md sections 2 to 5.**
  - No implied clients, no testimonials and no prices in the body. Prices appear only in the standard build paragraph.
  - No em or en dashes and no hype words. No "24/7" or guarantees. No review gating.
  - State rules are named as NSW or Queensland, and other states are pointed to their own agency.
  - The insurance FAQ is explicitly "not legal advice".
  - Two wording problems: S2 (Queensland's "risky") and N4 (Perth anchor), below.
- **Copy and demo agree.** Same six steps, same terms (check, note, estimator, crew lead, written quote), same thresholds and the same failure paths.

## 5. Sources

| Sentence (sources.json) | URL | Status |
| --- | --- | --- |
| A quote is written and itemised. | nsw.gov.au choosing-a-removalist | Supported ("Always ask for a written quote...", "Make sure the quote is itemised...") |
| Is the household inventory in the contract? | NSW | Supported ("a household inventory of goods being moved") |
| Pick-up and delivery addresses, dates and times, payment, delay go in writing | NSW | Supported (contract list) |
| Is the price based on time or on quantity? | qld.gov.au using-a-removalist | Supported |
| Where does the journey cost start and end? | QLD | Supported |
| Is payment required upfront? | QLD | Supported as a question. **But** the body's "Queensland calls upfront payments risky" overstates the page, which says "Upfront payments can be risky" (S2). |
| Is payment required upfront? | NSW | Supported ("whether payment is required to be upfront") |
| Extra cost for storage if delayed | QLD | Supported |
| Is there a card surcharge? | QLD | Supported |
| What is and is not included, such as packing | QLD | Supported |
| Not required by law to insure (NSW) | NSW | Supported, verbatim |
| AFRA-accredited removalists can provide transit insurance | NSW | Supported |
| Customers are told to prepare an inventory, take photos, note scratches | QLD | The source supports it, but **this sentence is not on the page** (orphan entry, N3) |
| Consumer guarantees: acceptable care and skill | accc.gov.au consumer-guarantees | Supported, verbatim. Used by FAQ 4. |
| Consumer Affairs Victoria: don't choose only the cheapest quote, ask about fragile items | consumer.vic.gov.au My Moovers release | Partly supported. The release says "Don't just accept the lowest quote", not "choose the cheapest". **This sentence is not on the page** (orphan, N3), and the source is a warning about a named real company. |

Page claims with no exact source entry:
- Body: "Council parking permits and building lift bookings also vary by council and building." It is hedged and is R15's own wording, but it has no URL.
- FAQ 2: its whole sentence is covered by the NSW and Queensland entries above, but not as one entry for that exact FAQ sentence. It is acceptable as is.

## Findings

### Should-fix
- **S1. Room tiles overflow at 360 px when a count reaches 10, and at 320 px always.** File `automation/pages/demos/removalists.css`.
  - Steps: go live at 360 wide and press "One more: Bedrooms" 7 times. The plus button sits 7 px past the tile border. At 320 wide it sits 17 px past at the default counts.
  - Cause: `.dm-rm-count` holds 44 + 44 px buttons plus a 1.8 rem two-digit number inside a tile that is about 111 px wide inside its padding.
  - Correct looks like: the buttons stay inside the tile at every count from 320 px up. For example, use one column of tiles under about 380 px, smaller tile padding, or a smaller `.dm-rm-n` in live mode.
- **S2. Overstated source wording.** File `removalists.body.html`, table row "Is payment required upfront?".
  - Text: "Queensland calls upfront payments risky".
  - The source says "Upfront payments can be risky. Try to find a removalist who doesn't ask for one."
  - Correct looks like: "Queensland says upfront payments can be risky".
- **S3. Wrong plurals in the live tally, state line and announcement.** File `automation/pages/demos/removalists.js`, in `update()` (`r.check_count + ' checks, ' + r.note_count + ' notes. '`) and in `render()` (`r.check_count + ' checks, ' + r.note_count + ' notes'`).
  - Steps: set both ends to Ground level and Truck at the door, untick both bulky items, and set tied to Yes. The page shows and announces "1 checks, 0 notes."
  - The end cards already pluralise correctly.
  - Correct looks like: "1 check, 1 note", using the same plural logic as `ends[...]`.
- **S4. "Parking restricted" breaks mid-word at 320 px.** File `removalists.css`, `.dm-rm-end .dm-choice`. The two-column option grid at 320 px leaves about 60 px for the label and it renders "restrict / ed". Correct looks like: no mid-word breaks. Use one column of options in the end cards under about 360 px, or smaller padding.

### Notes
- **N1.** The CSS bundle is at 97 percent of its 12 KB budget (11,877 bytes). The S1 and S4 fixes must stay small, or trim elsewhere.
- **N2.** On a phone the live summary sits about 2,000 px below the room counters. The dashed tally under the heading helps, but it is also off screen while you use the end cards. Consider repeating the one-line tally next to the end cards, or adding a short "See the summary" note.
- **N3.** `removalists.sources.json` has two entries whose sentences are not on the page: "Customers are told to prepare an inventory, take photos and note scratches..." and "Consumer Affairs Victoria tells customers not to choose only the cheapest quote...". The second also misquotes ("Don't just accept the lowest quote") and points to an enforcement release about a named real removalist. Remove both, or put the sentences on the page with the exact wording.
- **N4.** `removalists.json` related sentence: "[A studio working with a Perth business on a quote request that must be complete](/locations/perth/)". It reads as if Nunik Co. has a Perth client. The Perth page is about working remotely with Perth businesses. A clearer anchor would be "[how a quote request is held until it can be priced, for Perth businesses](/locations/perth/)".
- **N5.** Cosmetic issues in the demo:
  - In the incomplete state, "Brief incomplete" shows twice in a row (the verdict and the pill).
  - In the static alternates card at 360, the "Ready to quote from this brief" and "Quote after confirming the flagged items" pills wrap onto two lines inside their pill borders.
  - In the summary, short values are right-aligned and wrapped values left-aligned (rooms against bulky items), which looks uneven.

## Not tested
- The clipboard failure message. The success message "Summary copied." was seen.
- A screen reader. Announcements were read from the code and the live region only.
- Dark mode at 320 px.
- Real touch devices or Safari.
