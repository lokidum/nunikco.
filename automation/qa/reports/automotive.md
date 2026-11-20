# QA report: automotive (hub)

Preview: http://127.0.0.1:8080/_preview/industries/automotive/
Verdict: **pass with fixes**. No blockers. Four should-fix items, five notes.

## 1. Automated checks

| Command | Outcome |
| --- | --- |
| `python3 automation/pages/build_demos.py --only automotive` | Exit 0. Script 12353 of 24576 B, stylesheet 8689 of 12288 B. Bundles are at repo-root `demos/automotive.min.js` and `.min.css`, which is why the builder's `ls automation/pages/demos/automotive.min.*` found nothing. |
| `node --test automation/pages/demos/automotive.test.js` | 29 of 29 pass. |
| `python3 automation/pages/build.py --only automotive --out _preview` | Exit 0, built 1 of 1, no PROBLEM lines. |
| `python3 automation/qa/check_site.py --overlay _preview --only automotive` (also with `--warnings`) | Exit 0, 0 errors, 0 warnings. |

Head checks: the title is 53 characters. The description is 145 characters. The canonical is `https://nunik.co/industries/automotive/`. The intro is 50 words. The body is 618 words. The build_note is 56 words. The Service and BreadcrumbList schema are present, with areaServed set to Australia.

## 2. Browser runs (all under `_preview/_shots/automotive/test/`)

| Run | Result |
| --- | --- |
| std-360-light, std-360-dark | Exit 0. No overflow, 0 small targets, 0 unnamed. The static capture is clipped: the element is 7619 px tall at 360. Lanes stack in R8 order (Booked, Photo, Dispatch), and the chosen lane has a ring and a text pill. Status labels never wrap and long field labels wrap cleanly. |
| std-1280-light, std-1280-dark | Exit 0. Three columns, with rows lined up across lanes by subgrid (the final CSS is confirmed, which the builder had not re-shot). The phone frame, steps and alternates card are tidy. The live view is fine in dark. |
| w320 (light) | Exit 0. No overflow. The static element is 8796 px tall. |
| nojs (360) | Exit 0. The run button does nothing, as expected. The static example reads completely. I captured the clipped bottom part separately (`nojs-alt`, `nojs-act`): the alternates list, the note and the actions are all present and readable. |
| reduced (360, light) | Exit 0, no console errors. |
| trail (1280 dark) | Enter puts focus on the checked job choice. Tab order: Clear the job, location group, Previous field, Next field, Show the worked example again, then the child cards. |
| kb-360-light, kb-360-dark | Exit 0, `demoRootRestored: true`. Arrow keys move the job, and Clear works by Enter. After Clear the job group is still reachable (roving tabindex 0 on the first option). The location arrow works. Previous and Next work by Enter. Reset by Enter returns focus to "Try it yourself". The ring is visible (2 px accent) on "Previous field" in kb-live. No trap. |
| hostile (1280 light) | Exit 0, 0 console errors, 0 network requests from the demo (2 favicon requests only). Details below. |

Contrast: the only low-contrast text is the site's shared section eyebrow "Worked example" (4.07 in dark, 4.21 in light, estimated, backdrop filter). That is shared chrome, not this page.

## 3. Hostile sequences (hostile.json)

1. The live view has no text inputs (0 found), so the markup-paste test does not apply. I passed `<img src=x onerror=alert(1)>` to `run()` in Node: it routes nowhere (R7 prompt). `h()` writes text only.
2. Service then Stuck: Urgent dispatch, 6/0/3, Booked labelled "Moved out: customer is stuck", override note correct.
3. Wash while stuck: same, note "instead of Booked service".
4. Dent while stuck: Photo labelled "Moved out", note "instead of Photo quote".
5. Move (location still Stuck from earlier): Photo quote (move variant), 6/0/3, location group disabled with the hint, override ignored. Correct per R4.
6. Breakdown: dispatch, no override, hint "Already urgent dispatch".
7. Back to Service while the remembered location is still Stuck: the location group is re-enabled and shows Stuck, so the override applies visibly.
8. Clear the job clicked 30 times: "No lane yet", 0/0/0, three "No job chosen" pills, phone removed. No errors.
9. Next field 50 times, then Previous 53 times: wraps correctly (9 rows, modulo).
10. Move, then compare rows: the readout says "Photo quote (move variant): not asked" for Make, model and year. Correct.
11. 200 rapid job clicks across all five options: ends on Breakdown, state consistent.
12. Reset in the middle, run again: the defaults are back (Photo quote 4/1/4).
13. Change the location after a reset and run: the state restarts from defaults, so nothing leaks across runs.
14. Reset and run 10 times in a tight loop: 3 lanes and 1 live region (no duplication). Final reset: `demoRootRestored: true`.

Node calls outside the tests: `String` object, lowercase location and an object location all fall back safely. `laneTable('toString')` and `laneTable('__proto__')` return nine rows with `status` undefined instead of `[]`. `fill('{constructor}', {})` inserts the native function text. Neither can be reached from the UI (see note N4).

## 4. Static versus spec

`sample_run` matches value for value. Inputs: Dent / Safe. Lane: Photo quote. Counts: 4/1/4. Required, optional and not-asked rows are correct in all three columns. The reading sentence is word for word. The page is Scratch and dent. The target is next business day. The message is acknowledge_photo, filled with "dent or paint repair". The alternates also match: stuck_on_road (Urgent dispatch, override, towing), move (6/0/3, removalists) and no_job (no lane, prompt). Live results match all 8 `test_vectors` (unit tests plus browser sequences 2 to 8).

Interaction: it is the one the brief names, three parallel lanes compared field by field. On desktop it is visibly three columns with lined-up rows and a field-by-field comparison stepper. It is not a column of chips above a result card.

## 5. Contract audit

None of the following appear in the sources: network, storage, timers, observers, `innerHTML`, `eval`, location changes, or tel/sms/mailto links. There are no hex or rgb colours, and no `position` or `z-index`. The static markup has no `hidden`, inline style, form, script, `<a>` or aria-hidden. Every class has the `dm-` prefix and every id has the `dm-automotive` prefix. There are no phone numbers, emails, plates or brands. "Example Hatch, 2018" is clearly made up. No facts outside the spec.

## 6. Copy audit

- Swap test: passes. The lane table, the quote or estimate section (vehicle repair regulators) and the lane-specific questions only fit vehicle businesses. Only the "sort your last ten enquiries" exercise is generic, and it feeds into lane-specific questions.
- CTA-removal test: passes. An owner leaves with three lanes, the fields each one needs, the sorting exercise and five questions to ask a provider.
- RULES 2 to 5: no implied clients, no unsourced facts, the Qld and WA rules are named as state rules with "Other states may word it differently". No advice, no banned phrases, no dashes, no review content. The prices paragraph appears only from the build. The primary query is in the intro and in the H2 "Choosing the intake lane for automotive website design". The intro answers the decision in its first sentence. There is no FAQ, as the brief asks for a hub.
- Copy and demo agree on lane names, fields, terms and example values.

## 7. Sources

| URL | Sentence(s) | Status |
| --- | --- | --- |
| qld.gov.au ... get-your-car-repaired | Estimates verbal and approximate, quotes itemise | Supported (verbatim) |
| same | Repairer may need to look at the car for a written quote | Supported (verbatim) |
| same | Customers should authorise all repairs, including work added to the original quote | Supported ("You should authorise all repairs..." and the list item "work additional to the original quote") |
| consumerprotection.wa.gov.au ... repairs-your-motor-vehicle | Accepting a quote forms a contract; an estimate is not fixed | Supported (verbatim) |
| same | No need to pay for repairs not asked for or authorised | Supported (the source itself has the typo "repairers") |

Unsourced factual claims: none found. "A service, a wash or a log book check has a known length" is a general description. All the response targets are labelled as examples.

## 8. Findings

### Should-fix

S1. **The demo names the niche page but does not link it** (`automation/pages/demos/automotive.js` result card, and the static `content/automotive.demo.html` "Page to read next" row). The brief says choosing a job "then links the niche page". At the moment the text "Scratch and dent: photo-angle checklist" is dead text. Correct: render the page name as an internal `<a href="/industries/automotive/scratch-and-dent/">` from `r.niche_page`. It must not be a `#` link, and KIT does not forbid an internal path. If the team reads "links out" as covering internal links, record that decision against the brief instead.

S2. **The static example is too long for a phone** (`content/automotive.demo.html`). It is 1,078 words, against the kit's usual 180 to 350, and the element is 7,619 px tall at 360 and 8,796 px at 320. The "If the enquiry is different" card is a wall of four quoted SMS texts and a 6-item field list in prose. Correct: keep the lanes, steps and phone, and trim the alternates to one line each (lane, counts, page), dropping the full repeated message quotes. The unit test that checks every message appears in the static would need to move those strings, or relax to message ids. Aim for about 500 words.

S3. **A heading promises something the section does not deliver** (`content/automotive.body.html`, section 3: "What a photo quote promises, and who checks the price afterwards"). Nothing in the section says who checks the price afterwards. Correct: a heading that matches the content, for example "Quote or estimate: what a price from photos commits you to".

S4. **The page names don't match the cards directly below.** The demo, `PAGE_NAMES` in `automotive.logic.js` and the body lane table say "Auto repair: workshop service booking" and "Car washing: package recommender". The child cards rendered right under the demo are titled "Mechanics" and "Car Detailing". A visitor told to read "Car washing" will not find a card with that name. Correct: use the card names ("Mechanics: workshop service booking", "Car detailing: package recommender") in the demo, the logic and the body table.

### Notes

N1. The live result card leaves out the plain-words reading sentence that the static card has (for example "Dent, scratch or paint damage is a photo quote. Four fields are required..."). In move mode the compare readout also starts with the vehicle label ("What the job is.") while the Photo column row reads "Size of the move and big items". Consider passing `r.move` to `L.labelOf` in `paint()`.

N2. At 360 px the lane columns sit about 1,100 px below the job choices, so the moving highlight is out of view when the visitor picks a job. The result card next to the controls does update, so this is minor. A one-line cue such as "Chosen lane highlighted below" would help.

N3. Static step 3 text "The text in the phone." is a sentence fragment. Correct: "The first reply is the text shown in the phone."

N4. `laneTable` and `fill` in `automotive.logic.js` use `TABLES[...]` and `k in values`, so prototype keys (`toString`, `__proto__`, `constructor`) give odd output. This cannot be reached from the UI. Use `Object.hasOwn`.

N5. The shared section eyebrow "Worked example" measures 4.07 to 1 (dark) and 4.21 to 1 (light), estimated. This is shared chrome, so it is not this page's to fix.
