# QA report: auto-repair (Mechanic websites, niche)

Preview: http://127.0.0.1:8080/_preview/industries/automotive/auto-repair/
Tester scratch: `_preview/_shots/auto-repair/test/` (my runs are the `std-*`, `t-*` and `c/` folders; `crops/`, `nojs/`, `reduced/`, `w320/` were already there from the builder and were not used).

Verdict: **pass with fixes**. The demo is solid (all 11 test vectors match, no console errors, no demo network, keyboard and restore pass). Two sourcing problems on the consent and reminder claims must be fixed before publishing, plus three should-fix items.

## 1. Automated checks

| Command | Outcome |
| --- | --- |
| `python3 automation/pages/build_demos.py --only auto-repair` | exit 0. Script 16413 of 24576 bytes, stylesheet 8424 of 12288 bytes. No PROBLEM lines. |
| `node --test automation/pages/demos/auto-repair.test.js` | exit 0. 37 tests, 37 pass. |
| `python3 automation/pages/build.py --only auto-repair --out _preview` | exit 0, built 1 of 1. |
| `python3 automation/qa/check_site.py --overlay _preview --only auto-repair` (also with `--warnings`) | exit 0. 0 errors, 0 warnings. |

Canonical in the preview: `https://nunik.co/industries/automotive/auto-repair/`. One JSON-LD block. Title 56 chars, description 155 chars, intro 51 words, body 598 words, FAQ answers 55 to 64 words. No em or en dashes.

## 2. Browser

### Standard passes (shot.mjs, default steps static then live)
All exit 0, no console errors, no network from the demo, no overflow, 0 small targets, 0 unnamed controls. Only low-contrast item is the page template's "Worked example" eyebrow (4.07 dark, 4.21 light, estimated, backdrop filter), which is not demo markup.

- `std-360-light`, `std-360-dark`: static is 6206 px tall at 360 (clipped at 6000). Read in crops `c/s360l-*`: inputs list, result card, vertical track with filled stops, dashed side branches for offered_alternative and rebook_requested, message bubbles fit, "If something else happens" card, example-values note. Nothing clipped or overlapping. Bottom 206 px captured separately with `--selector "#dm-auto-repair .dm-actions"` (`t-actions/`): "Try it yourself" and note render correctly.
- Live 360 dark (`c/l360d-*`): fields and choice chips wrap cleanly, Back / "Event 1 of 4" / Next event bar fits, token card in the track is readable, dashed "Next on this path" rings are distinct from the grey "Not on this path" rings.
- `std-1280-light` live and `std-1280-dark` static: two columns, track on the right, no issues seen. Dark static pill dots and accent dates readable.
- `std-320` (light): no document or selector overflow, static 7202 px tall.

### JavaScript off and reduced motion
- `t-nojs` (360) and `t-nojs-1280`: the static example reads completely on its own (expected WARN that the button does nothing). Nothing hidden.
- `t-reduced` (360 light, reduced motion): exit 0. The token's `dm-ar-in` keyframe is covered by the kit's reduced-motion rule (code read; a still image cannot show motion).

### Keyboard only (`t-kb2`, steps in `t-kb/kb2.json`)
Enter on "Try it yourself" focuses Make. Tab order: Make, Model, Year, issue group, date (4 stops), handover group, diary group, reply group, Back (when enabled), Next event, "Show the worked example again". Arrow keys changed the issue to "New tyres fitted", handover to Wait, reply to "Replies R" (each asserted). Enter on Back stepped to Event 3 of 4; at Event 1, Back disables and focus moves to Next event (no trap). Focus ring visible on Next event in `kb-live`. Enter on reset returns focus to "Try it yourself", exit 0, `demoRootRestored: true`.

## 3. Hostile sequences (`t-hostile2`, `t-hostile3`; all with 0 console errors and 0 demo network requests)

1. Make `<img src=x onerror=alert(1)>` (27 chars): "Keep the make and model to 24 characters each." shown as text, no timeline.
2. Make `<img src=x onerror=1>` (21 chars): accepted, vehicle shows the literal text `2016 <img src=x onerror=1> Example Model`; 0 `img` elements created in the demo. Safe.
3. Make all spaces: "Enter the make.", `aria-invalid=true` on Make, announced in the live region.
4. Model 25 chars: correct message, but `aria-invalid` lands on **Make**, not Model (finding 4).
5. Year 1979 and 2016.5: "Enter a year from 1980 to 2027."; 1980 accepted.
6. Date emptied: "Enter the day as YYYY-MM-DD.", Back and Next both disabled.
7. Date 2027-03-09 and 2028-01-03: "Choose a day from 10 Mar 2027 to 31 Dec 2027."
8. Fri 31 Dec 2027 + diary Full: offered Mon 3 Jan 2028, reply group `aria-disabled=true` with hint; back to Room re-enables it, confirmed Fri 31 Dec, day-before Thu 30 Dec.
9. Sat 20 Mar + diary Full: offered Mon 22 Mar (diary ignored), track ends with "If no one answers the offer" and office task.
10. Mon 15 Mar, tyres, wait, no reply: booked Mon 15 Mar, day-before Fri 12 Mar, task "Phone the customer to confirm, Fri 12 Mar 2027, 3 pm", wait kept.
11. 30 rapid Back clicks then 30 rapid Next clicks: clamps at Event 1 of 4 and Event 4 of 4.
12. Step back mid-way, then change reply to R, then change Make (early input after late): jumps to final event, state rebook_requested, vehicle updated to "Other Make" throughout.
13. Reset mid-way, Try again: fresh defaults; model blanked then reset then Try again: model back to "Example Model".
14. 15 rapid reset/run cycles: one live region, one control bar, no errors; final reset restores the root (`demoRootRestored: true`).

## 4. Logic against the spec (Node, direct calls)

- All 11 `test_vectors`: 0 mismatches on every expected key (valid, error, vehicle, kind, handover, wait_converted, state, booked, day_before, alternative, message, reply_applies, messages_sent, office_task).
- All 8 message templates equal the spec text word for word.
- Static vs `sample_run`: every input, result (vehicle, booked as, handover, booked day, day-before, state), the four timeline lines and all four alternates (Thu 18 Mar offer_full, Mon 22 Mar offer_closed, ack_rebook + task, no-reply task Tue 16 Mar 2027 3 pm) match.
- Extra inputs not in the unit tests: year " 2016 " accepted; year "02016" accepted and printed as "02016 Example Make..." (finding 8); 24-char make accepted, padded 24-char make trimmed and accepted; "2027-3-17" rejected; 2028-02-29 out of range; null date and undefined make give the right messages; Sun 26 Dec 2027 gives Mon 27 Dec offer_closed; Fri 12 Mar Full gives Mon 15 Mar; unknown choices fall back without throwing; unicode make fine.

## 5. Contract audit (KIT.md)

No fetch/XHR/beacon/storage/cookies/eval, no timers or observers before the press (no `api.later` at all), no `innerHTML` (all text via `h()`), no links out, no phone numbers, emails, plates or brands. Classes in the static markup all start `dm-`, ids `dm-auto-repair`. `document.activeElement` use is in `auto-repair.js` only. Facts in the demo (WA Consumer Protection line) are in sources.json. Interaction is the one the brief names: a vertical state track (metro line) with side branches and a Back/Next stepper that moves a token card along it. It is not a column of chips above a result card.

## 6. Copy audit

- Swap test: passes. The workflow, the drop-off vs wait rule, inspection-first jobs, make/model/year and the WA quote and authorisation lines are specific to workshops. The six provider questions are the most generic part but are tied to request-vs-booking and wait limits.
- CTA-removal test: passes. An owner leaves with the six-step loop, the form fields table and six questions for any provider.
- RULES 2: no implied clients, no prices in the body, no restated terms.
- RULES 3: state named for WA rules, with a line that other states differ. Two unsourced or unsupported claims about SMS consent (findings 1 and 2). No hype or banned phrases.
- RULES 4: no dashes, headings are page-specific.
- RULES 5: "mechanic website design" is in the intro and in the build heading. The intro answers the decision first.
- Copy and demo match: same six steps, same terms (request, confirmed, offer of next working day, C/R reply, Unconfirmed, 3 pm call), same example values.

## 7. Sources

| Entry | URL | Status | Note |
| --- | --- | --- | --- |
| Quotes outline work and cost | consumerprotection.wa.gov.au car-servicing-and-repairs | supported | "Quotes should outline the work to be done and cost." |
| Authorise repair work, ask repairer to call | same | supported | Both sentences present word for word. |
| Itemised list before paying | same | supported | "Before paying, ask for an itemised list of all completed work." |
| Choose an independent repairer | accc.gov.au new-and-second-hand-cars | supported | Exact wording present. |
| Voluntary warranties cannot take away rights | same | supported | Exact wording present. The page does not say how manufacturers treat independent servicing, which the FAQ correctly says. |
| MVIS mandatory under CCA 2010 | accc.gov.au about-the-motor-vehicle-information-scheme | supported | But no sentence on the page uses it (finding 6). |
| ACMA: promote = spam laws, consent, 5 working days | ACMA fact sheet PDF | supported | WebFetch timed out; downloaded the PDF with curl and read the text: all three points present. |
| Consent stored, stop option honoured (workflow) | same PDF | supported | General consent and unsubscribe rules. |
| Inspection-first, phone before repair (workflow) | WA page | supported | As above. |

Claims with no source entry or not supported by their source:
- Body table: "Consent to text, and when it was given | Needed before any reminder goes out". The ACMA fact sheet says spam laws apply to commercial messages that offer, advertise or promote. It does not say consent is needed before any reminder (finding 1).
- FAQ 4: "A plain reminder of an existing booking is different from a promotion, but the line can blur if you add an offer." Not in the fact sheet and no source entry (finding 2). A web search points to ACMA pages (`acma.gov.au/what-is-spam`, `acma.gov.au/stop-getting-spam`) that reportedly list appointment reminders as not spam, but both timed out when fetched, so I have not verified them.
- FAQ 5: "Registration number and a contact number are also common." General practice, low risk, no source (part of finding 9).

## 8. Findings

1. **blocker, sources.** `auto-repair.body.html`, table row "Consent to text, and when it was given": the Why cell says "Needed before any reminder goes out". The cited ACMA fact sheet covers only messages that promote a service. This also contradicts FAQ 4. Correct: "Needed before any text that promotes a service; recording it for reminders too keeps you safe if a reminder ever carries an offer", or present it as the workshop's own practice.
2. **blocker, sources.** `auto-repair.json` FAQ "Can I text a day-before reminder?": "A plain reminder of an existing booking is different from a promotion, but the line can blur if you add an offer." This has no source entry, and the cited PDF does not say it. Correct: verify an ACMA page that lists appointment reminders as non-commercial and add it to sources.json with the exact sentence, or cut the sentence and keep the advice to keep reminders to the booking.
3. **should-fix, demo.** `auto-repair.js` `render()`: at Event 1 (state requested) the "Where the booking is now" card shows "Booked day Wed 17 Mar 2027" and "Day-before text Tue 16 Mar 2027". Nothing is booked yet, and showing a booked day contradicts the demo's own point (R5: "This is a request, not a booking"). Reproduce: press Try it yourself and read the card. Correct: until a confirmed event is reached, show "Preferred day" and "Day-before text: not scheduled yet".
4. **should-fix, demo.** `auto-repair.logic.js` `errorField()`: "Keep the make and model to 24 characters each." always matches `/make/`, so a 25-character Model sets `aria-invalid` and the red border on Make, and Model gets none. Reproduce: set Model to 25 letters. Correct: flag the field or fields that are over 24 characters.
5. **should-fix, copy.** `auto-repair.json` FAQ 1 ("instant booking for those services can work") and the body's provider question ("Can I choose between instant booking and a request...") use "instant booking", which `terminology.avoid` in the workflow spec bans. Correct: "booking straight into the diary" or "direct booking".
6. **note, sources.** `auto-repair.sources.json` has an MVIS entry with `"where": "faq"`, but no sentence on the page mentions the Motor Vehicle Information Scheme. Remove it, or add the sentence it supports.
7. **note, demo.** The live view starts with handover "Drop off" (the spec's input default), while the static example the visitor just read uses "Wait at the workshop". So after "Try it yourself" the Handover row and messages change without any visitor action. This follows the spec, but starting from the `sample_run` inputs would keep the two views the same.
8. **note, demo.** `auto-repair.logic.js` `run()`: year "02016" passes validation and the vehicle reads "02016 Example Make Example Model". Correct: build the vehicle text from `String(+y)`.
9. **note, copy.** Body table header "What a regulator or the ACCC says" reads as if the ACCC were not a regulator, and the consent row cites the ACMA. Correct: "What a regulator says". FAQ 5's "Registration number and a contact number are also common" is unsourced general practice. Acceptable, or say "many workshops also ask for".
10. **note, demo.** The date error "Enter the day as YYYY-MM-DD." (spec wording) appears under a date control that Chrome shows as dd/mm/yyyy. It could confuse a visitor who emptied the field. This is a spec wording issue.
11. **note, demo.** The spec's step 1 failure path ("An unusable request arrives at the front counter as a phone call task") is not in the static example. The step 6 version (unreadable reply goes to the front counter) is. The static is long already (6206 px at 360), so a one-line addition at most.

## Builder claims checked
Interaction, keyboard result and error/offer paths are as described. "Unknown choice values fall back" is confirmed. The not-verified 360 footer is now seen (fine). Reduced motion was checked by code reading only.
