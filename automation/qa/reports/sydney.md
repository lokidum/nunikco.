# QA report: sydney (city), /locations/sydney/

Tester: independent QA pass, 21 November 2026. Preview: http://127.0.0.1:8080/_preview/locations/sydney/
Verdict: **fail** (one blocker in the copy; the demo itself passed every functional, keyboard, hostile and contract check).

## 1. Automated checks

| Command | Outcome |
| --- | --- |
| `python3 automation/pages/build_demos.py --only sydney` | exit 0. Script 17,124 of 24,576 bytes, stylesheet 10,138 of 12,288 bytes. No PROBLEM lines. |
| `node --test automation/pages/demos/sydney.test.js` | 35 tests, 35 pass, 0 fail. |
| `python3 automation/pages/build.py --only sydney --out _preview` | exit 0, "built 1 of 1 pages". |
| `python3 automation/qa/check_site.py --overlay _preview --only sydney` | exit 0, 0 errors, 0 warnings (also with `--warnings`: nothing for sydney). |

Head: title 48 chars, description 149 chars, canonical `https://nunik.co/locations/sydney/`, no robots meta. Intro 55 words. FAQ answers 49 to 64 words. Body 620 words. Static demo 1,188 words.

## 2. Browser runs (all under `_preview/_shots/sydney/test/`)

| Run | Exit | What the PNGs showed |
| --- | --- | --- |
| std-360-light, std-360-dark | 0 | Static: one column, no overflow, table rows stack correctly, chips wrap, message bubbles readable, accent bubbles white on rust. Static element is 8,304 px tall (clipped at 6,000; tail captured separately in `tail360/`). "Table warnings" value is right-aligned and wraps into a ragged two-line block. Live: table with Move up buttons in the row header, add field, three Add buttons, window radios, five lanes, summary, detail card for enquiry 6. No overflow, 0 of 29 controls under 44 px, 0 unnamed. |
| std-1280-light, std-1280-dark | 0 | Static two columns (table left, lanes right), then the enquiry log full width, "If something were different" card, six steps, note. Live two columns, clean. |
| w320 | 0 | No document or selector overflow; static 9,243 px tall. |
| tail360 (dark) | 0 | "If something were different" card fully readable at 360. |
| nojs360, nojs1280 | 0 | Static example reads top to bottom on its own; run button inert (expected WARN). Nothing hidden. |
| rm360 (reduced motion) | 0 | Same as standard; FLIP code returns early when `api.reducedMotion`. |
| trail, kb (keyboard) | 0 | See below. |
| hostile | 0 | See below. |

Console: 0 errors, 0 warnings in every run. Network: 0 requests from the demo in every run.
Contrast: the only low-contrast item is the shared section eyebrow "Worked example" (4.07 dark, 4.21 light, estimated because of a backdrop filter). Shared chrome, not this page's files.

### Keyboard only (`kb/`, 360 light, exit 0)
Enter on "Try it yourself" goes live with focus on the Parramatta chip. Enter opens the action group and focus lands on "Move to North" (ring visible, `kb-actions`). Enter moves Parramatta; focus follows the chip into North; summary becomes "West team 0, North team 4, South team 1, out of area 1, duplicate 1, needs review 0 (total 7)". Tab reaches "Move up: South row"; Enter twice puts South on top and focus moves to "Move up: West row". Typed `<img src=x onerror=alert(1)>` into the add field and pressed Add to North by keyboard: added as a text chip, 0 `img` elements in the root. ArrowRight in the window group picks 72 hours. Tab to tokens, Enter shows enquiry 5. Tab to "Show the worked example again", Enter: focus returns to "Try it yourself", `demoRootRestored: true`. Tab order (from `trail/`): chips row by row with each Move up before its row, add field, three Add buttons, window group (one stop), seven tokens, reset. No trap.

### Hostile sequences (`hostile/`, 360 dark, exit 0, no console errors, no demo network)
1. Add empty and spaces-only: "Type a suburb first.", `aria-invalid=true`, summary unchanged.
2. 41 characters: refused "Keep the suburb under 40 letters."; exactly 40 accepted (message wording is off by one, see notes).
3. "parramatta" into West: refused "Parramatta is already in West."; "  PARRAMATTA " into North: added as "Parramatta", warning "Parramatta is in West and North. The first row in the table wins."
4. `"><svg onload=alert(1)>` and `<b>bold</b>&amp;`: shown as text, 0 `svg`/`b` elements created.
5. 25 rapid Move up clicks: no error, order cycles, warning follows the new row order ("in North and West").
6. Removed all 16 suburbs: "out of area 6, duplicate 1", three empty-row warnings, focus lands on an Add button.
7. Window 24, 72, 48, 72 on the empty table: 24/48 give duplicate 1, 72 gives duplicate 2 (enquiry 7). Correct.
8. Reset with the chip action group open: root back to `dm-root`, run button back.
9. Run twice: defaults again (summary, no warnings, 48 checked).
10. S10 order independence: window 72 then Mosman to South, and Mosman to South then window 72, both give "West team 1, North team 1, South team 2, out of area 1, duplicate 2". Correct.
11. Chatswood added to West then moved to North (already there): one Chatswood remains, warning clears.
12. 40 alternating rapid token and chip clicks: stable, one action group.
13. Added "newcastle" (lower case) to South: Mei routes to South, but the detail card and messages read "newcastle" in lower case and "Suburb on the form: newcastle" although her form said "Newcastle" (finding 4).

### Logic called directly in Node (`probe.mjs`)
NBSP/tab/newline around "MOSMAN" routes to Mosman; gap 0 is a duplicate ("0 min later"); valid enquiry then empty-suburb repeat gives routed then needs_review (spec S2 order); three-row overlap reads "X is in A, B and C."; spaces-only row counts as empty; windows 0, -1, "abc", null throw (not reachable from UI); `job` is compared case-sensitively while suburbs are not (not reachable from UI, fixed jobs).

### Static vs spec
Every `sample_run` value matches: inputs, all seven results, both gaps (23 h 50 min, 71 h 15 min), summary string, no warnings, and every message filled word for word. The "If something were different" card matches vectors 2, 3, 7 and 8 and the 72-hour case (enquiry 7 duplicate of 2, North 2). Live results match all eight `test_vectors` (unit tests plus hostile runs 3, 6, 7, 10).

### Interaction shape
It is the brief's interaction: an editable routing table (rows, suburb chips, move, remove, add, row order) beside lanes of enquiry cards that re-sort, with overlap and empty-row warnings. Not a choice-chip stepper.

## 3. Contract audit
No `fetch`, XHR, beacon, sockets, storage, cookies, `innerHTML`, `eval`, timers, observers, links, `tel:`/`mailto:` in `sydney.js`, `sydney.logic.js`, `sydney.css`. All text goes through `h()` as text. `el.animate` runs only after the press. No dashes, no real phone numbers, emails or plates. Names, refs and business are fictional and labelled. Suburb names are real Sydney suburbs, used as examples and labelled so. No facts in the demo outside the spec.

## 4. Copy audit
- Swap test: the clock section (shared AEST and DST with the ACT) and the NSW checks table would be false for Brisbane or Perth, so the page passes overall. The six-step routing section would read true for Melbourne or Brisbane with the suburbs swapped; only the 33 LGA line ties it to Sydney.
- CTA removal: an owner still leaves with the six-step routing workflow, a settle-this table and four questions for any provider. Pass.
- RULES 2: no implied clients, no Sydney office claimed, n8n and GoHighLevel mentioned without partnership. Body does not restate prices. Pass.
- RULES 3: see findings 1 and 2.
- RULES 4: no dashes, no hype words, Australian spelling. Headings are page-specific.
- RULES 5: primary query in intro and in a body heading; it also appears in `build_heading`, so two section headings carry it (note). Intro answers the buyer decision in its first sentence.
- Copy and demo describe the same six steps, same terms and example values, with two small wording differences (notes).

## 5. Sources

| Sentence | URL | Status |
| --- | --- | --- |
| Greater Sydney has 33 LGAs | planning.nsw.gov.au Sydney Plan FAQ | supported ("The Sydney Region includes the same 33 local government areas previously covered by the former Greater Sydney Region Plan") |
| Sydney and Canberra keep the same clock (AEST UTC+10, AEDT) | dcj.nsw.gov.au definitions of time | supported for NSW except Broken Hill and Lord Howe Island |
| DST starts 4 Oct 2026, ends 4 Apr 2027 | nsw.gov.au/about-nsw/daylight-saving | supported |
| ACT same rule, first Sunday Oct / first Sunday Apr | act.gov.au public holidays and daylight saving | supported |
| Verify NSW to look up name or licence number | nsw.gov.au step-by-step guide | supported (verbatim) |
| Written contract mandatory over $5,000 | same guide | supported ("A written contract is mandatory for work exceeding $5,000.") |
| City of Sydney approvals: food and drink, markets, stalls, events | cityofsydney.nsw.gov.au business permits | supported (verbatim; map caption shows City of Sydney boundaries) |

Claims with no source entry: "a business that works across it often has two or three teams" (body); "there are 32 other councils in Greater Sydney" (body, derived from 33); the implied position that showing a licence number is optional (contradicted, finding 1).

## Findings

1. **blocker, copy**: `sydney.json` faq[4] ("Does my trade need a licence number on the site?") answers "That depends on your trade... If you hold a licence, showing the number where customers look makes that check easier", and `sydney.body.html` table row "Whether your trade needs a licence, and whether to show the number". NSW Government, Building trade advertisements (https://www.nsw.gov.au/business-and-economy/running-a-business/advertising-laws-and-your-business/building-trade-advertisements): "The licensee's name and licence number must be shown in all advertising", for residential building work over $5,000 and specialist work (electrical, plumbing, draining, gas fitting, air conditioning and refrigeration) of any value. Correct: say that in NSW a licensed contractor must show the licensee's name and licence number in all advertising, which includes the website, for those kinds of work; add the source entry; change the table row to "Whether your work needs a licence (if so, the name and number go on the site)".
2. **should-fix, copy**: `sydney.body.html` section 1, "a business that works across it often has two or three teams, each with its own patch" is an unsourced generalisation. Rewrite as conditional: "if you work across it with more than one team, each with its own patch, the site has to tell them apart."
3. **should-fix, copy**: `sydney.json` related[1], "Adelaide is the other city page with a worked example" is false: Melbourne (the sentence before it) and Canberra also have worked examples. Correct: "Adelaide has a worked example for a different local problem: a lesson package and a prefilled message."
4. **should-fix, demo**: add "newcastle" (lower case) to any row, choose Mei's card. The detail shows "Suburb on the form: newcastle" (her form said "Newcastle"), the reason reads "newcastle is in row 3...", and both messages say "in newcastle". `sydney.js` line 150 shows `e.suburb` (the table spelling) under "Suburb on the form"; `addSuburb` keeps the visitor's case. Correct: show `e.suburbRaw` for "Suburb on the form", and capitalise each word of a newly added suburb in `addSuburb` (or fill messages with the form spelling) so messages never start a place name in lower case.
5. **should-fix, demo**: `sydney.demo.html` is 1,188 words and 8,304 px tall at 360 px (9,243 at 320), and sits before every body section; KIT says usually 180 to 350 words. Five of the seven log entries repeat near-identical confirmation and team messages. Correct: keep the table, lanes, summary and alternatives card; in the log show full messages for enquiry 1 (routed), 3 (out of area), 4 (duplicate) and 6 (tidied), and one line each for 2, 5 and 7.
6. **should-fix, demo**: at 360 px, choosing a token in the lanes changes only its highlight; the detail card with the messages is about 700 px further down, below the summary, so nothing visible happens. Correct: place the detail card directly after the lanes (before the summary) in the second column, or bring it into view after a token is chosen.
7. **should-fix, copy**: hero CTA "Test three service areas" (`cta_label`, from the brief) links to `#book`, the call calendar, while the thing that tests three service areas is the demo. Correct: relabel (for example "Talk through your service areas") or point it at `#demo`; flag to the brief owner since the label comes from `briefs.json`.
8. **note, demo**: the live note (moved from static) still says "the 48 hour duplicate window" after the visitor picks 24 or 72.
9. **note, demo**: `sydney.logic.js` addSuburb error "Keep the suburb under 40 letters." but 40 is accepted; say "40 characters or fewer". Input `maxlength` is 60 while the limit is 40.
10. **note, copy**: `sydney.body.html` step 2 "Stray spaces and capitals are removed" is not what happens: spaces are tidied and capitals are ignored in the comparison. Say "Stray spaces are tidied and capitals ignored".
11. **note, spec**: S3 says the office line is "Duplicate of enquiry N"; the message template says "Enquiry {n} looks like a repeat of enquiry {original_n}..."; body says "repeat of enquiry 1". Demo follows the template. Pick one wording in the spec.
12. **note, copy**: heading "Sydney and Canberra keep one clock, including 4 October and 4 April" and FAQ dates go stale after 4 April 2027; schedule a refresh or drop the dates from the heading.
13. **note, copy**: primary query appears in two section headings (body section 1 and `build_heading`); RULES 5 asks for one. Same pattern as the FORMAT example, so likely site-wide.
14. **note, demo**: static suburb chips use the same pill border as the live buttons, so they look clickable before "Try it yourself"; "Table warnings" value wraps right-aligned at 360.
15. **note, demo**: the customer confirmation is drawn as a received bubble (left) and the team notification as sent (right), though both go out from the business.
16. **note, demo**: duplicate key compares `job` case-sensitively while suburbs are case-insensitive; unreachable in the UI.
17. **note, copy**: "32 other councils in Greater Sydney" has no source entry (derived from the 33 LGA source).

Builder's not_verified items now checked: kb-restored confirmed (focus and `demoRootRestored: true`), bottom of 360 static seen (`tail360`), no-JS 1280 run exit 0, reduced-motion run done. Still not checked: the slide animation in motion, real screen reader output, Safari/Firefox.
