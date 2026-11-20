# QA report: electrical (niche), /industries/trades/electrical/

Tester: independent QA pass, 2026-11-21. Preview: http://127.0.0.1:8080/_preview/industries/trades/electrical/
Verdict: **pass-with-fixes**. No blockers found. Four should-fix items (all usability or copy precision) and some notes.

## 1. Automated checks

| Command | Outcome |
| --- | --- |
| `python3 automation/pages/build_demos.py --only electrical` | exit 0. Script 14,860 of 24,576 bytes, stylesheet 11,408 of 12,288 bytes (93 percent of the CSS budget). No PROBLEM lines. |
| `node --test automation/pages/demos/electrical.test.js` | exit 0. 25 tests, 25 pass. |
| `python3 automation/pages/build.py --only electrical --out _preview` | exit 0, "built 1 of 1 pages", no PROBLEM lines. |
| `python3 automation/qa/check_site.py --overlay _preview --only electrical` (also with `--warnings`) | exit 0. 0 errors, 0 warnings. |

Built page: canonical `https://nunik.co/industries/trades/electrical/`, title 53 characters, description 153, intro 58 words, body 566 words, FAQ answers 54 to 62 words, one FAQPage block. Links to the parent hub, three sibling pages, `/services/automation/`, one live research article, and one unpublished article that renders as plain text (`data-article`).

## 2. Browser runs (shot.mjs, all under `_preview/_shots/electrical/test/`)

| Run | Exit | What the PNGs showed |
| --- | --- | --- |
| `std-360-light`, `std-360-dark` | 0 | Static: one column, no overflow, everything readable. The static demo is **9,444 px tall** at 360, so the capture is clipped at 6,000 px. Live: controls first, then the router board, route card, phone, job card, "Simulate" button. Wires, pin and dotted next-opening marker are all visible in both themes. |
| `std-1280-light`, `std-1280-dark` | 0 | Static: two columns (sample answers, week clock and steps on the left; board, route card, phone, job card and missed-call card on the right), then the alternates table, the message thread, the failure list and the notes. About 3,966 px tall. Live: chips on the left, board and route card on the right. Clean in both themes, and the dark-mode green bands and accent wires read well. |
| `std-320-light` | 0 | No horizontal overflow. In the router board the door label breaks mid-word as "Switchboar / d or EV charger work" (static and live). The day bars shrink to about 40 px, so the pin and the next-opening marker sit almost on top of the green band. |
| `nojs` (360, JS off) plus `nojs-tail` and `nojs-tail2` (selector captures of the last two cards, because the full capture clips at 6,000 px) | 0 | The static example reads completely on its own: answers, week clock, five steps, board, route card, SMS, job card, missed-call card, alternates table, every message and the failure list. Nothing is hidden (0 hidden with content). Markup restored true. |
| `reduced` (360, light, reduced motion) | 0 | I opened the live PNG: it matches the normal live run. No console errors. |
| `kb` (keyboard only, 360 light) | 0 | See below. `demoRootRestored: true`. Focus ring visible in `kb-live` (2 px accent outline on "The customer answers after all") and on "Try it yourself" after restore. |
| `hostile` (1280 dark, 31 steps) | 0 | Console 0 errors, 0 warnings, 0 uncaught exceptions. Window `error` listener caught nothing. Network after load: 2 requests, 0 from the demo. |

Low-contrast items (all runs): only the site's own section eyebrow "Worked example" (4.07 dark, 4.21 light, estimated because of the backdrop filter). That is shared chrome, not this page's. Controls under 44 px: 0 of 30. Unnamed controls: 0.

### Keyboard run
Focus Try it yourself, then Enter: live, focus on the branch radio "No power or a safety fault". Tab, then ArrowLeft makes danger Yes and the route becomes Safety stop. The "Who else has no power?" group is disabled (`aria-disabled`, buttons disabled) with the hint "Not asked: a danger answer stops the form here." ArrowRight sets it back to No. Tab moves to "Only this property". Tab then ArrowUp moves the day picker to Wed. Tab then ArrowLeft sets the time to 5:00 pm. Tab then ArrowLeft sets on-call to Yes, and the contact line becomes "On-call electrician rings within 30 minutes". Tab moves to "Simulate: no answer after two tries", and Enter keeps focus on the rebuilt button, now "The customer answers after all". The phone shows the missed-call SMS and the live region reads "Route: Callback. On-call electrician rings within 30 minutes. Job waiting, missed-call text sent." Tab moves to "Show the worked example again", and Enter returns focus to Try it yourself. Root restored. Home, End and wrapping arrows on the day picker were also checked. There are 7 tab stops in live mode for branch A and no trap.

## 3. Hostile sequences

1. **Every day by every time by on-call (154 combinations)** for branch A, set by clicking the live controls. I compared the route, contact line, pin day and position class, next-opening marker day and class, lit wire and SMS text with `run()` in Node: 0 mismatches.
2. **Branch B, both jobs by both photo answers by four arrival times, and branch C, three types by three "when" answers by three times (43 cases).** Route, contact, messages and whether the "Simulate" button appears: 0 mismatches against the logic. The B card shows "Photo: Photo attached" or "No photo yet, asked for one in the text".
3. **Danger Yes, then click the disabled "Neighbours" button.** Nothing happens and the route stays Safety stop. Danger No plus Neighbours gives Distributor and a "No job card" panel.
4. **Change an early input after a late one.** Switching the branch to Planned work and back to the fault branch keeps the earlier answers (Neighbours stays selected and the route is Distributor). That is consistent and does not crash.
5. **Toggle "Simulate" 21 times quickly.** It ends in the odd state ("Waiting", 2 messages). Then a change to an in-hours time gives Call now, the toggle is gone and the miss state is cleared. Back to after hours, the toggle starts un-pressed again. Correct.
6. **Reset in the middle** (miss toggled on, branch C): clean restore.
7. **Run, reset, run 16 times quickly.** Ends static with exactly one `.dm-sr`, one board, one danger line and two notes, so nothing was duplicated.
8. **Run twice.** The second run starts from the defaults (Callback, Thu 7:30 pm), with one board and the two notes kept.
9. **Clicking the static board doors and the static day rows before going live** does nothing, and they are not focusable.
10. **Pasted markup:** the demo has no text fields at all (every input is a choice), so there is nowhere to paste. In Node, `run({...branch:'<img src=x onerror=alert(1)>'})` returns the "Answer every question" error, and the DOM code writes only through `h()` text nodes (no `innerHTML`).
11. **Off-list and invalid inputs in Node:** `time:'25:00 pm'`, `day:'constructor'` and a blank `a_extent` each return the incomplete message. `12:00 am` Fri gives a callback at Fri 7:00 am. A blank `a_extent` with danger Yes is still a safety stop, which is correct because extent is not asked.

Every run had no console errors and no network request from the demo.

## 4. Static example against the spec

`sample_run`, value by value. Inputs: No power or a safety fault, No, Only this property, Thu, 7:30 pm, on-call No: all shown. In service hours "No (Thursday after 5:00 pm)": shown. Route Callback: shown. Next opening Fri 7:00 am: shown. Contact line "Office rings at Fri 7:00 am": shown. Job card created, with the branch, the answers and "Received Thu 7:30 pm": shown. Every alternate (in hours, on-call, danger, neighbours, EV charger with photo_request and ev_questions) is in the table and the thread. Test vectors 1 and 3 to 8 are in the static table. Test vector 2 (Fri 4:59 pm gives Call now) is not in the static table: there the in-hours fault row uses Thu 10:00 am. The logic and the unit tests cover it. All eleven messages match the spec word for word, both in the logic tests and in the static markup.

Interaction: it is the brief's "three-branch router with a time-of-day rule". The live view has a wired SVG board (three doors to five terminals with a lit wire) and a week clock that is also the day picker, with a pin and a next-opening marker. The question answers are still standard kit chips in a column, and the board is a display, not a control (see the should-fix item below).

## 5. Contract audit (KIT.md)
- No fetch, XHR, beacon, socket, storage, cookies, `window`, `location`, `open`, timers, observers, `addEventListener`, `innerHTML`, `eval` or URLs in `electrical.js` or `electrical.logic.js`, and none in the minified bundle.
- All listeners go through `h()` `on*` props or the kit, so they are guarded.
- The static markup has no `hidden`, no inline style, no form, no `href`, no phone numbers or emails. "[example number]" is a placeholder.
- Every class starts with `dm-`, and ids use the `dm-electrical` prefix. The SVG is decorative with `aria-hidden`. Tokens only in the CSS.
- Facts in the demo that are not in the spec: the meta lines ("SMS, Thu 7:30 pm (would be sent)") and "No photo yet, asked for one in the text". These are UI wording, not industry facts.

## 6. Copy audit
- **Swap test.** It passes overall: distributor outages, switchboard photos, EV charger details and state certificates are specific to electricians. The "Have ready" table rows "The questions for each door..." and FAQ 5 ("Can I set different after-hours rules...") would read almost unchanged for a plumber. Each is one generic item, not a whole section.
- **CTA-removal test.** It passes. The six-step routing rule, the have-ready table, the certificate table by state and five questions to ask any provider stand without the CTA.
- **RULES 2 to 5.** No implied clients, no testimonials, no prices in the body (the build adds the standard paragraph), no restated terms, no em or en dashes, no banned or hype words (24/7, guaranteed and instant appear only in the spec's `avoid` list), no review gating, no named competitors. States are named in the certificate table. The Victorian advice is attributed to Energy Safe Victoria in the body and the FAQ.
- **Search basics.** "electrician website design" is in the intro's first sentence and in `build_heading`. The intro answers the buyer decision first. The headings are page-specific.
- **Copy and demo agree:** same doors, gates, routes, contact lines, "waiting" list and missed-call text. The body says "two or three questions" and the demo asks two per branch (one for danger Yes).

## 7. Sources

| Sentence (short) | URL | Status |
| --- | --- | --- |
| If lives are in danger, call 000 | energysafe.vic.gov.au/.../electrical-emergencies | supported ("If lives are in danger, call 000.") |
| Fallen powerlines: call your distributor and the police | same | supported, but it is Victorian guidance. The demo message presents it without a state. |
| Street outage is fixed by the distributor | energysafe.vic.gov.au/.../what-do-power-outage | supported ("Restoring power is the responsibility of the electricity supply company") |
| ESV says restoring power is the supply company's job (body) | same | supported |
| NSW CCEW within 7 days, through BCNSW eCert | nsw.gov.au/.../ccew | supported |
| NSW CCEW for like-for-like replacements (where: faq) | same | supported by the page, but **this sentence is not on our page**: orphan entry |
| VIC COES to the customer who engaged and paid | energysafe.vic.gov.au/.../esvconnect-certificates-electrical-safety | supported (the page cites s45A: "the person or entity who engaged and paid you") |
| QLD certificate as soon as possible, copy kept 5 years | business.qld.gov.au/.../safety-duties | supported |
| SA eCoC within 30 days | sa.gov.au/.../certificates-of-compliance | supported |
| ACT CES issued only by a licensed electrician or an Access Canberra inspector | evoenergy.com.au/Safety/Certificate-of-electrical-safety | supported |
| Evoenergy needs a CES copy before restoring power after a network incident | same | supported |
| WA: dedicated home charger needs a licensed electrician | wa.gov.au/.../preparing-your-new-ev | supported |
| ESV: never do your own electrical work (where: faq) | energysafe.vic.gov.au/.../electrical-emergencies | supported by the page, but **this sentence is not on our page**: orphan entry |

Claims on the page with no source entry: FAQ 5 "A common choice is to let a fault ring through to an on-call phone..." (a frequency claim about the industry).

## 8. Findings

### should-fix
1. **The static example is very long, and "Try it yourself" sits at its very bottom** (`content/electrical.demo.html`). It is 9,444 px tall at 360 and about 3,970 px at 1280. A phone visitor has to scroll roughly 14 screens past the alternates table, nine message bubbles and the failure list before finding the button. Correct: keep everything visible, but trim the repetition. For example, the "What the customer sees in those cases" thread repeats texts already in the table and phone, and the five-step list repeats the route card. Or tighten the layout so the button sits within a few screens of the top of the card.
2. **On a phone the route the demo is about is off screen when you change the inputs** (`demos/electrical.js`, render order). At 360 the result column (board, route card) starts below every control. The day rows are about 1,000 px above the route card, so tapping Fri or Sat changes "Callback" to "Call now" out of sight, which undercuts the heading "Change the time and watch the same fault take a different route". The board's doors look like bordered buttons but are inert. Correct: under 900 px, put a compact route line (route plus contact) next to the day and time controls, or move the board and route card above the time controls. Or make the board doors the branch control instead of a separate chip row.
3. **FAQ 5 makes an unsourced industry claim** (`content/electrical.json`): "A common choice is to let a fault ring through to an on-call phone while switchboard and planned work wait...". Correct: "One option is to let a fault ring through..." (RULES 3: no unsourced claims about what the industry does).
4. **The safety_stop message presents Victorian guidance as national** (`electrical.workflow.json` message `safety_stop`, logic `MESSAGES.safety_stop`, demo static thread): "For fallen powerlines, call your electricity distributor and the police." The only source is Energy Safe Victoria, and sources.json itself says "This is Victorian guidance". It is within the brief's allowance (distributor or 000) and is general safety wording, but it is not attributed. Correct: either add a national or other-state source, or add a line to the demo's notes such as "Safety wording from Energy Safe Victoria; check your state's regulator."

### note
5. At 320 px the board door label breaks mid-word ("Switchboar / d or EV charger work") in `demos/electrical.css` `.dm-el-door`. Add `overflow-wrap:normal; hyphens:auto` or shorten the label below 360. Not a 360 failure.
6. Orphan entries in `content/electrical.sources.json`: the NSW like-for-like sentence and the ESV "never do your own electrical work" sentence are marked `where: faq`, but neither appears in the FAQ. Remove them or use them.
7. `CERT_LINE` says "see the paperwork table on this page", while spec R14 says "above". The built page does put the table below the demo, so the builder's change is correct. The spec should be updated to match.
8. The static alternates table does not include test vector 2 (Fri 4:59 pm gives Call now), the boundary case. It is covered by the logic and the tests. Adding it would show the minute boundary the copy talks about.
9. The meta description says "an intake rule that splits faults from planned work by time of day". The split is by door and the time of day changes the route. Suggest "splits faults from planned work, then routes by time of day".
10. The demo CSS is at 11.4 of 12 KB. Little room is left for fixes 2 and 5. Watch the size.
11. The "Worked example" eyebrow contrast of 4.07 to 4.21 is site chrome (`span.t-accent`), not this page's.

## Not tested
- A real screen reader (accessible names and the live region text came from the tool and DOM reads).
- The fixed "Book a call" button and cursor dot overlap (the tool hides them during captures).
- No-JS at 1280, and dark reduced-motion.
- Text paste into fields, because the demo has no text inputs.
