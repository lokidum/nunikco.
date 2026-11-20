# QA report: salons (`/industries/hospitality/salons/`)

Tester: independent QA. Date: 2026-11-21. Branch: national-rebuild. Scratch files: `_preview/_shots/salons/test/` (my runs are `std-*`, `w320`, `nojs`, `rm`, `mytrail`, `mykb`, `mykb2`, `myhostile`; the other folders there were already present and are not mine).

Verdict: **fail** (one blocker: an unsourced industry claim in the FAQ). The demo itself is solid: logic matches every test vector, static matches `sample_run`, keyboard and restore pass, no console errors, no network. The rest are should-fix items.

## 1. Automated checks

| Command | Outcome |
| --- | --- |
| `python3 automation/pages/build_demos.py --only salons` | Exit 0. Script 12,197 of 24,576 bytes, stylesheet 9,095 of 12,288 bytes. No PROBLEM lines. |
| `node --test automation/pages/demos/salons.test.js` | Exit 0. 30 tests, 30 pass. |
| `python3 automation/pages/build.py --only salons --out _preview` | Exit 0. "built 1 of 1 pages". |
| `python3 automation/qa/check_site.py --overlay _preview --only salons` | Exit 0. 0 errors, 0 warnings (also with `--warnings`). |

Own logic checks (`_preview/_shots/salons/test/vec.mjs`, calls `salons.logic.js` directly): all 12 test vectors pass (0 failures), all three `sample_run.alternates` match. Untested inputs: `run(null)`, `run(undefined)`, `processing: "true"`, `processing: 1`, lower-case service, `stylist: "__proto__"`, markup as stylist: all return `invalid_input` with a detail. Every stylist x service x processing combination computed (24 cases), no crash. `rebook` edges: 09:00, 09:45, 10:31 give 12:00 (exact false); 12:00, 14:45, 16:15 exact true; 16:30, 16:45 `show_grid`; 17:00, 08:00, "abc", null, stylist "Any stylist" give `invalid_input`; a colour rebook with Cal at 11:00 gives 11:00 to 13:00 exact. `confirm` for Ari 10:30 with developing gives "Stylist free between 11:00 and 11:45 while the colour develops." All correct per R3 to R11.

## 2. Browser

### Standard pass (exit 0 for all; 0 console errors; 0 requests from the demo)

| Run | What the PNGs showed |
| --- | --- |
| 360 light static | Complete worked example top to bottom: inputs list, "7 start times", grid with Booked / Too short / start times, Cal 11:00 marked chosen with a bar to 13:00, key, confirmation with SMS, five steps, "Other choices" and "When something else goes wrong" cards, example-values note, button. No overflow. Element is 6,018 px tall (capture clipped at 6,000, last 18 px is padding). |
| 360 light live | Choice groups, returning-client card, summary, grid with 44 px start buttons, key, empty confirmation card. No overflow, 0 of 20 controls under 44 px, 0 unnamed. Row heights uneven (see finding S1). |
| 360 dark static and live | Same as light; tokens switch correctly; hatch visible but faint; text readable. |
| 1280 light and dark, static and live | Two-column layout: inputs and confirmation left, grid right. Clean, no clipping. Same uneven rows in live. |
| 320 light static and live | No overflow. Column headers wrap to "0 / offered", "Too / short" wraps to two lines. Cramped but legible. |
| No JS (360) | Static example reads completely on its own; the button does nothing (expected WARN). |
| Reduced motion (360 light) | Exit 0; kit rule switches off the only transition (`.dm-sa-btn` box-shadow). |

The only low-contrast item in every run is the site's own section eyebrow "Worked example" (4.21 light, 4.07 dark, estimated, backdrop filter). That is page chrome, not this demo.

Zoomed crop of the key (`key.png`): the "Bar" and "Dashed bar" swatches render identically (finding S3). In the grid itself the dashed bar does draw dashed (`d2.png`).

### Keyboard only (`mykb`, `mykb2`; exit 0)

Enter on "Try it yourself" lands on the checked "Full head colour". Tab order: service, colour history, processing, stylist, "Rebook as last time", each start button in time order, "Show the worked example again". ArrowRight wraps service to "Cut and blow-dry" (history and processing then drop out of the tab order as disabled), Tab to stylist, ArrowRight to Ari, Tab to Rebook, Tab to "10:30 with Ari", Enter opens the confirmation and focuses it (accent outline visible), Tab to "Choose another time", Enter returns focus to the pressed 10:30 button, Shift+Tab to Rebook, Enter shows "Your usual 10:30 with Bea is taken. Booked the nearest time after it: 12:00 to 12:45." with stylist set to Bea and service to Cut and blow-dry. Tab, Tab to reset, Enter: focus back on "Try it yourself", ring visible, `demoRootRestored: true`. Pressing Enter again goes live a second time with 7 start buttons. No trap. Focus ring visible on the Ari choice in `kb-live`.

### Hostile sequences (`myhostile`, 1280 light; 0 console errors, 0 network from the demo, ends with `demoRootRestored: true`)

1. Triple click "Try it yourself" in one tick: one grid, one reset button. OK.
2. New to colour + try "Free to take another client" + Ari: processing disabled (click ignored), consultation note shown, 10 start times, earliest 10:30 Ari. OK.
3. Colour with us before + free while developing + Ari: 1 start time (10:30 Ari). Summary says "1 start time", but the live region says "1 start times offered." (finding N1).
4. Pick 10:30 Ari: confirmation 10:30 to 12:30, developing line 11:00 to 11:45, SMS text correct. Dashed bar on 11:00 and 11:15 to 11:45 cells. OK.
5. Change stylist to Any after a pick: pick cleared, 8 offered. OK (late input then early input).
6. Click "14:30 with Bea" 15 times fast: one confirmation, stable. OK.
7. "Rebook as last time" three times fast: stable, 12:00 Bea, 9 offered. OK.
8. After a rebook, change stylist to Cal: pick and rebook text cleared, 14 offered. OK.
9. Click all 29 dimmed cells and 10 "Too short" cells: nothing selectable, no change. OK.
10. Click the disabled processing option while a cut is chosen: no change. OK.
11. Pick a time, then reset in the middle: static restored. Then run, reset, run again within one tick: live again with 7 buttons. OK.
12. Pick 11:00 Cal, "Choose another time": focus back on 11:00 Cal. Then reset: restored. OK.
13. Paste markup: the demo has no text fields, so nothing to paste into. Markup passed as a stylist to the logic is rejected as `invalid_input`; all visitor-visible text is built with `h()` (textContent). Not applicable in the UI.

### Static example against `sample_run`

Every value matches: inputs, offered_count 7, the seven start times, earliest 11:00 Cal, per-stylist header counts 0, 3, 4, the cell layout (I checked rowspans add to 32 per column and the booked counts 18, 18, 14), the Ari, Bea and Cal sentences word for word, all four alternates with their messages, the one-tap 14:45 and 16:30 cases. The unit test also checks the static grid cell by cell.

### Interaction shape

It is the brief's interaction: a day grid with one column per stylist that only offers starts long enough for the effective service, with too-short gaps hatched and labelled. Not a chip column above a result card.

## 3. Contract audit

Grep of `salons.js`, `salons.logic.js`, `salons.css`, `salons.demo.html` for fetch, XHR, beacon, sockets, dynamic import, storage, cookies, analytics, `window.open`, `location`, tel/sms/mailto/WhatsApp, `innerHTML`, `eval`, timers, observers, raw `addEventListener`, URLs, fixed or sticky, z-index, hex and rgb: only `#fff` on `--accent` (allowed) and `color-mix(in srgb, var(--text) ...)` (token-based). No en or em dashes. Static markup: no `hidden`, no inline style, no form, script, template, noscript or links; every class starts `dm-`. Names are fictional (Example Hair Studio, Jess, Ari, Bea, Cal), no phone numbers or emails. Every fact in the demo is in the spec. Nothing runs before the button press.

## 4. Copy audit

- Title 56 characters, description 144, intro 55 words and its first sentence answers the buyer decision. "salon website design" is in the intro and in the build heading. H1 from the brief. Body 540 words. FAQ answers 53 to 60 words. Canonical `https://nunik.co/industries/hospitality/salons/`. Banned words: none found.
- Swap test: steps 1 to 6, the "Have ready" table and FAQs 1 to 3 are salon-specific (colour development, consultation first, stylist durations). Step 7 ("Phone and desk bookings"), the last two provider questions and FAQ 5 would read true for a massage clinic (finding N3).
- CTA-removal test: passes. The seven-step loop and the six questions are usable without contacting us.
- RULES 2 to 5: no implied clients, no prices restated, no state rule presented as national (ACMA is national), no review gating, no hype. Patch tests are framed as a question for the owner, as the brief asks. One unsourced industry claim (B1).
- Copy and demo: same terms and values, except body step 6 says "nearest time to their usual one" while the demo and spec book the nearest time at or after it (S5).

## 5. Sources

| URL | Sentence(s) | Status |
| --- | --- | --- |
| fresha.com ... 101630-add-extra-time-to-services-and-appointments-1 | Processing time vs blocked time (body table, FAQ 1) | Supported. Page: processing time "The client is still present while the team member is available to take another appointment"; blocked time "The client is not present, and the team member is unavailable for new bookings." |
| fresha.com ... 496-optimize-online-schedule-availability | Fresha counts extra time in online slots and does not offer a slot a service does not fit (body questions list) | Supported. Page: "Fresha takes processing time into account when showing available time slots" and lists "The service duration doesn't fit into the available time slot" as a reason. |
| acma.gov.au ... email and SMS unsubscribe rules.pdf | Consent of each person, unsubscribe within 5 working days, liable when outsourced (FAQ 4) | Supported. PDF: "Have the consent of each person who will be sent a message", "is actioned within 5 working days", "Your business is liable, and you cannot outsource your risk." (WebFetch timed out; downloaded and read with pdftotext.) |
| same PDF | A text that offers a service may count as marketing (FAQ 4) | Supported. "If your message offers, advertises or promotes a product or service, it must comply with spam laws." |
| same PDF | Evidence of consent (body table) | Supported. "...to produce the evidence of consent if asked by the ACMA." |

Claims with no source entry: FAQ 3, "Offering a choice of stylist is common, and so is a junior taking longer than a director for the same cut." (B1).

## Findings

### Blocker

**B1. Unsourced industry claim in FAQ 3** (`automation/pages/content/salons.json`, faq[2].a). "Offering a choice of stylist is common, and so is a junior taking longer than a director for the same cut." This states how salons typically work and has no entry in `salons.sources.json` (RULES.md section 3). It is also written into the FAQPage structured data. Correct: cut the sentence or rewrite it as a question, for example "If your stylists take different times for the same service, ask whether the software lets you set a duration per stylist...".

### Should-fix

**S1. Live grid rows are not proportional to time** (`automation/pages/demos/salons.css`, `.dm-sa-btn{min-height:44px}` inside `.dm-sa-c{height:1.5rem}` rows). Rows holding a start button grow to about 47 px while other 15-minute rows stay about 20 px. Example at 360 live: Ari's 30-minute booking 11:15 to 11:45 draws taller than Bea's 45-minute booking 09:00 to 09:45, and four Ari cut buttons 15:30 to 16:15 take more height than a 75-minute booked block. For a demo about whether a service fits a gap, the picture contradicts the durations. The static example has even rows. Correct: keep every 15-minute row the same height in live mode (for example give every row the 44 px height, or keep 44 px targets by letting the button overlap its row with the visual cell at the row height).

**S2. Cells inside the new booking still say "Too short" or "Booked"** (`salons.js`, `drawGrid`). After picking 10:30 Ari with a cut, the 10:45 and 11:00 cells show the booking bar but still read "Too short"; after the colour pick, 11:45 to 12:15 read "Too short" and 11:15 reads "Booked" under the dashed bar. A visitor reads their own appointment as "too short". Correct: label the cells covered by the new booking (for example "Jess" or "New booking", and "Developing" for the dashed part), or at least drop the "Too short" text from them.

**S3. The key's "Dashed bar" swatch is solid** (`salons.css`, `.dm-sa-sw.dm-sa-dev{width:0;border-left:4px dashed ...}` on a 1 rem tall swatch). A 4 px dashed border on a 16 px element draws one dash, so it looks exactly like the "Bar" swatch (zoomed crop `key.png`, both themes). Correct: make the swatch tall enough to show a gap (for example 1.5 rem with a `repeating-linear-gradient`) so the two key entries differ visibly.

**S4. Static example is very long on a phone**. 882 words; the demo is 6,018 px tall at 360 and 6,651 px at 320, so "Try it yourself" is about six screens below the start of the example. KIT.md says usually 180 to 350 words. Correct: trim the "Other choices" and "When something else goes wrong" cards (the failure paths are already in the body's seven steps), or shorten step 3, which repeats the summary card.

**S5. Body step 6 describes the rebook rule differently from the demo** (`salons.body.html`, step 6). "at the nearest time to their usual one" reads as earlier or later; the spec R9 and the demo book the earliest offered time at or after it. Correct: "at their usual time, or the nearest time after it".

**S6. `salons.sources.json` sentences are paraphrases and one `where` is wrong.** FORMAT.md asks for the exact page sentence. None of the seven `sentence` values is the text on the page (for example the body table says "Fresha, for example, separates processing time (the client stays, the team member can take another appointment) from blocked time (they cannot)"). The entry "Some booking software counts a service's extra time..." with `"where": "faq"` matches nothing in the FAQ; its claim is in the body's questions list ("Fresha's help centre says a service that does not fit the available time slot is not offered."). Correct: copy the exact sentences from the page and fix `where`.

### Notes

**N1.** Live region says "1 start times offered." when one start is offered (Ari, full head colour, free while developing). `salons.js` `update()` pluralises the summary but not the announcement.

**N2.** Live caption reads "which start times fit full head colour"; the static says "fit a full head colour".

**N3.** Swap test: step 7 of the body, the last two provider questions and FAQ 5 would read true for any appointment business. The rest of the page is salon-specific, so this is not a failure.

**N4.** The section eyebrow "Worked example" is 4.21 to 1 in light and 4.07 to 1 in dark (estimate, backdrop filter). Site chrome shared by every page, not this page's to fix.

**N5.** In dark mode the "Too short" swatch in the key shows almost no hatch and reads as an empty box; the text label carries the meaning, so it is not a failure.

## Not tested

- Overlap with the fixed "Book a call" button and cursor dot in a real, non-headless browser (the tool hides them).
- Screen reader output beyond the unnamed-control check (0 unnamed) and reading the live region text.
- The `show_grid` branch of one-tap rebook in the live view (cannot occur with the fixed 10:30 last visit; verified in the logic only).
