# QA report: brisbane (/locations/brisbane/)

Tester: independent QA. Date: 21 Nov 2026. Branch: national-rebuild. Scratch files: `_preview/_shots/brisbane/test/`.

Verdict: **pass with fixes**. The demo is solid: every test vector matches, no console errors, no network from the demo, keyboard works end to end and the example is restored exactly. One copy claim is wrong and unsourced (FAQ "Other holidays apply statewide"), plus a handful of usability and copy issues.

## 1. Commands

| Command | Outcome |
| --- | --- |
| `python3 automation/pages/build_demos.py --only brisbane` | exit 0. `script 13627 of 24576 bytes, stylesheet 10667 of 12288 bytes`. No PROBLEM lines. Stylesheet is at 87 percent of budget. |
| `node --test automation/pages/demos/brisbane.test.js` | exit 0, 24 tests, 24 pass. |
| `python3 automation/pages/build.py --only brisbane --out _preview` | exit 0, `built 1 of 1 pages`. |
| `python3 automation/qa/check_site.py --overlay _preview --only brisbane` (also with `--warnings`) | 1 error: `only 1 contextual inbound links (['locations'])` (integration, not this page's). No other errors or warnings for this page. |
| `node _preview/_shots/brisbane/test/node/probe.mjs` (my own) | All 8 spec test vectors match the logic field by field (days, affected order, moved, messages, tasks, spare hours after): 0 mismatches. Extra inputs below. |

Built page: title 50 chars, description 148 chars, intro 52 words, canonical `https://nunik.co/locations/brisbane/`, no robots meta. Published prices appear once (build paragraph only).

## 2. Browser

### Standard pass (all exit 0, 0 console errors, 0 demo requests, no overflow, 0 controls under 44 px, 0 unnamed)
- `std-360-light`, `std-360-dark`, `std-1280-light`, `std-1280-dark`, `w320` (320 light).
- Only low-contrast item in every run: the site's own "Worked example" section eyebrow outside the demo (4.07 dark, 4.21 light, estimated, backdrop filter). Not this page's file.
- Static at 360 is 7383 px tall (8355 px at 320), clipped by the tool at 6000; I captured the tail separately (`nojs-tail/tailcard-360-dark-nojs.png`, `tailnote/tailnote-360-light.png`) and read it: alternates card and example-values note are complete and readable.
- What the PNGs show: 360 static and live read cleanly in both themes; lanes are a two-up card grid per technician; capacity bars, legend, tray, message cards and steps are legible. Defects seen: at 360 and 320 the working-day cells are about 90 px wide, so "0 h spare, 2 h moved in" breaks between "2" and "h", and chips read "Priya, 2 / h, / morning" and "Kerry, 3 / h, / morning / (office / phones)" over four lines. At 1280 everything sits on one line and looks finished.
- In live mode at 360 the drafted-message list is a 24rem scroll box. With Tue 10 Aug, morning only, B out, flooded roads, heavy, it shows Priya and Tomas, and the box edge falls exactly between messages, so Wen's message (the third, announced as "3 messages drafted") is invisible with no cue it exists. Measured with load Heavy on Mon 25 Jan: scrollHeight 735, clientHeight 384, 4 messages.

### JavaScript off (`nojs`, 360 dark)
Static example reads top to bottom on its own; nothing hidden; `demoRootRestored: true`; run button does nothing (expected WARN).

### Reduced motion (`reduced`, 360 light)
exit 0, no errors. Code path skips the highlight delay and the FLIP animation when `api.reducedMotion` is true. I did not open its PNG beyond the exit code; the result markup is the same render path as the normal live run.

### Keyboard (`kb`, `kb2`)
Enter on "Try it yourself" focuses the first day choice. Tab stops: day group, extent, technician B, reason, load, switch, message list (focusable scroller), "Show the worked example again", then out of the demo. No trap. Arrow/Home/End/Space work in groups; Space and Enter toggle the switch and focus stays on it; `aria-checked` flips; the live region announces each change. Ring visible on the choice moved to (`kb-heavy` shows the accent ring on "Heavy"). Reset with Enter returns focus to "Try it yourself", ring visible, `demoRootRestored: true`.

### Hostile sequences (`hostile`, 360 dark; console 0 errors, network 0 from demo throughout)
1. Five rapid clicks on the switch: ends Normal (odd count), no leftover highlight.
2. Toggle on then off within 50 ms (pending 500 ms timer): ends Normal, timer's later update is harmless, no stuck `dm-bz-hit`.
3. Toggle, then reset 50 ms later while the timer is pending: example restored, no error after the timer would have fired.
4. Run again after reset: works, single switch, single live region.
5. Toggle off/on then pick Heavy inside the 500 ms window: final state consistent (Disrupted, 4 in the tray).
6. 140 rapid choice clicks across day, extent and technician B: final render and announcement consistent with the last inputs.
7. Reset, run, reset, run in quick succession: 1 switch, 1 `.dm-sr`.
8. Every option at its extreme (Tue 10 Aug, morning only, B cannot get to work, flooded roads, heavy): matches V6 exactly.
9. Normal plus "Cannot get to work": nothing moves (R2) but see finding 6.
10. No text inputs exist in the live view (0 `input`, `textarea` or `contenteditable`), so markup paste cannot be typed; all text goes through `h()` textContent. In Node, `run({day:'<img src=x onerror=alert(1)>'})` returns the R15 error and nothing else.
11. Node, inputs the tests do not cover: `' 2027-01-25'`, `'2027-1-25'`, `null`, `undefined` all give "Choose a day to mark as disrupted."; `load:'constructor'`, `extent:'All week'`, `day_status:'maybe'`, `reason:'<b>x</b>'` all fall back to defaults; Mon 25 Jan + B out + Heavy puts 5 of 6 in the tray with no negative spare; `run` twice gives identical output and does not mutate `JOBS` or `BOOKED`.
12. Node: `nextWorkingDays('2027-12-23')` returns 24, 27, 28 Dec 2027; 27 and 28 Dec 2027 are Queensland public holidays (substitute Christmas and Boxing Day). Not reachable in the UI (fixed day list), so a note only.

### Static example against `sample_run`
Every value matches: inputs, Mon 25 Jan, working days Wed 27, Thu 28, Fri 29 Jan, Australia Day note, affected order J1 J4 J6 J3 J7, all five placements and windows, the four messages word for word, Kerry's task, spare hours after (Wed A0 B1 C1, Thu A0 B1 C1, Fri A1 B2 C0), J2 and J5 kept. Alternates match V5, V3, V2 and V4. R13 and R14 lines present.

### Interaction shape
Matches the brief: lanes per technician, a "Mark this day as disrupted" switch, capacity bars for the next three working days that refill, a "Needs a phone call" tray and drafted messages. The pickers are a chip card above the board, but the board is the interaction, not a result card.

## 3. Contract audit
grep and reading of `brisbane.js` / `brisbane.logic.js`: no fetch, XHR, beacon, socket, `import()`, storage, cookies, analytics, `innerHTML`, `eval`, `location`, `window.open`, tel/sms/mailto, links, timers or observers before the press (only `api.later` after a toggle), no `addEventListener` (all through `h()`). No real-looking phones, emails, plates or brands; names and suburbs are obviously fictional. No em or en dashes in any page file. Facts in the demo are limited to the two sourced 2027 Queensland holidays.

## 4. Copy audit
- Swap test: "Seven steps" and "Five records ... five questions" would read true for any city with weather-stopped outdoor work; the Queensland facts section, the Show day FAQ and the DST FAQ carry the city. Acceptable for a city page.
- CTA-removal test: passes. An owner leaves with a seven-step plan, a records table and five questions to ask a tool.
- The website half of the buyer decision ("build my Brisbane business a site") gets one sentence (`build_note`). See finding 8.
- Primary query: H1 "Small business website design for Brisbane" and H2 "Brisbane small business website design: what we build for bad weather". Intro answers "Yes." first. Headings are page-specific. No banned words, no hype, no implied clients, prices not restated, no review content.
- Copy and demo describe the same workflow, terms and example values (6 hours, A B C, morning before 12:00, three working days).

## 5. Sources

| URL | Sentence | Status |
| --- | --- | --- |
| nsw.gov.au/about-nsw/daylight-saving | Qld does not use daylight saving | supported ("Queensland, Western Australia, and the Northern Territory do not.") |
| act.gov.au/...daylight-saving | Canberra one hour ahead 4 Oct 2026 to 4 Apr 2027 | supported for start date and "same as NSW"; the end date comes from the NSW page (Sunday 4 April 2027, 3am) |
| nsw.gov.au/about-nsw/daylight-saving | DST ends Sunday 4 April 2027, 3am | supported (page does not itself say the ACT uses the same dates; ACT page does) |
| qld.gov.au/recreation/travel/holidays/public | Royal Queensland Show (Brisbane area only), Wed 12 Aug 2026, Wed 11 Aug 2027 | supported |
| same | Australia Day Tue 26 Jan 2027 | supported |
| brisbane.qld.gov.au/...flood-awareness-map | probability from creek, river, storm tide; overland flow; not depth or speed | supported |
| business.qld.gov.au/...severe-storm | staff and customers need to know; check BoM warnings | supported |
| qbcc.qld.gov.au | QBCC licenses building contractors | supported in substance (licence applications, licensee register); the home page does not say it in one sentence |
| ACMA unsubscribe fact sheet (PDF) | offers/advertises/promotes must comply; evidence of consent | supported (WebFetch timed out; fetched with curl and read) |
| same | 5 working days; business liable, cannot outsource risk | supported |
| qld.gov.au/.../public | demo holidays | supported |

Unsourced claims on the page: FAQ "Other holidays apply statewide." (not supported: the same Queensland page links to "Other show holidays", which are area-specific, see finding 1). Body link `https://www.bom.gov.au/qld/warnings/` now 301-redirects to the national `https://www.bom.gov.au/weather-and-climate/warnings-and-alerts` page (WebFetch got 403; curl followed the redirect).

## Findings

1. **blocker, copy** `brisbane.json` FAQ "Which days should a rescheduler skip in Brisbane?": "Other holidays apply statewide." Not in sources and not true: Queensland also has show holidays declared for other areas (the cited page links to "Other show holidays"). Fix: "Other show holidays apply to other areas, so check the list for every area your technicians work in" or cut the sentence.
2. **should-fix, copy** `brisbane.json` FAQ "Do I need consent to text customers when a job moves?": the answer never answers the question (whether a reschedule notice is a commercial message) and closes with "The safe habit is to record consent when the job is booked and include a stop option", which reads as compliance advice (RULES 3). Fix: keep the ACMA facts, drop "safe habit", and turn it into a question to ask: "Ask the ACMA whether a reschedule text that only gives the new day counts as commercial."
3. **should-fix, demo** `brisbane.css` / `brisbane.demo.html`: at 360 and 320 the working-day cells are about 90 px wide, so "0 h spare, 2 h moved in" splits "2" from "h" and chips read "Priya, 2 / h, / morning", "Kerry, 3 / h, / morning / (office / phones)" (see `crops/static-360-light-1.png`). Fix: stack cells one per row (or two) under 480 px, or keep "2 h" together with a non-breaking space in the chip and spare text.
4. **should-fix, demo** `brisbane.js` message list: in live mode the `dm-thread` scroll box (max 24rem) can end exactly between messages, hiding later drafts with no cue (V6 at 360 shows Priya and Tomas; Wen's no_room text is invisible; Heavy on Mon 25 Jan: scrollHeight 735 vs 384). Fix: show a count in the heading ("Drafted messages (3)") and a fade or "scroll for more" cue, or drop the max-height at narrow widths.
5. **should-fix, demo** `brisbane.js` `fate()`: Kerry (J4, placed, no consent) gets a green "Moved" pill while the spec's states put J4 in `needs_phone_call`, and the logic sets `j.state = 'needs_phone_call'`. The UI never uses `state`. Fix: give J4 a "Moved, office phones" wait-tone pill (`pill(..., 'wait')`) so the board matches the spec state and the dashed chip.
6. **should-fix, demo** `brisbane.js` lane label: with day status Normal and Technician B "Cannot get to work", the lane reads "Technician B, cannot get to work" while B's jobs sit on the board unaffected (see `crops/normal.png`). Fix: only add ", cannot get to work" when the day is disrupted, or show a note that B's jobs move only once the day is marked.
7. **should-fix, copy** `brisbane.body.html` "Telling customers" line links `https://www.bom.gov.au/qld/warnings/`, which now 301s to the national warnings page. Fix: link the current Queensland warnings URL or the destination.
8. **should-fix, copy** `brisbane.json`: the buyer decision includes "can a Canberra studio build my Brisbane business a site", but the site itself gets one sentence (`build_note`). Fix: one short paragraph on what the site carries for this case (booking path that captures job type, suburb and text consent; a page or banner the office can update on a disrupted day), using only facts in RULES 2.
9. **note, demo** `brisbane.demo.html`: "Tue 26 Jan is skipped: Australia Day (Queensland), an example public holiday." The bottom note says it is a real 2027 holiday. "example" here could read as invented; "a 2027 Queensland public holiday" is clearer. Same text is generated in `brisbane.js`.
10. **note, demo**: the static example is 7383 px at 360 (about eight phone screens). It is complete, but the alternates card could be trimmed.
11. **note, demo**: live view drops the R1 example-values note; capacity "of 6" is not labelled as an example in live mode (labels still say "example" on day and load). Builder disclosed.
12. **note, logic** `brisbane.logic.js` `HOLIDAYS`: only two holidays, so `nextWorkingDays` would treat 27 and 28 Dec 2027 as working days. Unreachable with the fixed day list.
13. **note, links**: only one city sibling (Melbourne); landscaping and pest control are cross-hub links. The checker does not flag it.
14. **note, copy**: the FAQ heading "Should software decide whether it is safe to work?" uses the spec's avoid-term "safe to work", though only to say software should not decide. Acceptable.

Not tested: watching the slide animation in motion (stills only); reduced-motion PNG frames; real screen reader output; Safari/Firefox.
