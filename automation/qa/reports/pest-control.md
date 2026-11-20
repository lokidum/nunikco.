# QA report: pest-control (niche)

Page: `http://127.0.0.1:8080/_preview/industries/trades/pest-control/`
Tester: independent QA, 2026-11-21. Nothing in the page, demo or shared files was edited. Scratch files and screenshots are in `_preview/_shots/pest-control/test/`.

Verdict: **pass with fixes**. The demo is solid (every test vector, the sample run and ten hostile sequences pass, no console errors, no demo network, keyboard and reset work). One RULES.md section 5 miss (primary query not in the H1 or intro) and a cluster of treatment-notice inconsistencies need fixing before publication.

## 1. Automated checks

| Command | Outcome |
| --- | --- |
| `python3 automation/pages/build_demos.py --only pest-control` | exit 0. `script 14649 of 24576 bytes, stylesheet 6387 of 12288 bytes`, no PROBLEM lines |
| `node --test automation/pages/demos/pest-control.test.js` | exit 0. 28 tests, 28 pass |
| `python3 automation/pages/build.py --only pest-control --out _preview` | exit 0. `built 1 of 1 pages` |
| `python3 automation/qa/check_site.py --overlay _preview --only pest-control` | exit 0. `42 pages, 31 held to the full rules. 0 errors, 0 warnings` (also 0 warnings with `--warnings`) |

Built head: title 53 characters, description 152, canonical `https://nunik.co/industries/trades/pest-control/`. Intro 56 words. Body 695 words. FAQ answers 46 to 61 words.

## 2. Demo in a real browser

### Screenshots (all runs exit 0, 0 console errors, 0 requests from the demo)

| Run (`--out`) | What it showed |
| --- | --- |
| `std-360-light`, `std-360-dark` | Static: one column, inputs list, due date card, five step timeline, phone with four messages, treatment notice card, "If Priya does something else" card, example-timings note, button. All readable, no overflow, no clipping. Live: chip groups wrap cleanly, all 23 controls at least 44 px, result card, phone, timeline. |
| `std-1280-light`, `std-1280-dark` | Static two columns (facts and timeline left, phone and notice right), alternates card full width. Live: controls left, result right. Clean in both themes. |
| `std-320-light`, `std-320-dark` | No horizontal overflow. Big date wraps to two lines ("Thu 16 Sep / 2027"), step titles wrap; still readable. |
| `nojs` (360, JS off) | Static example complete top to bottom; markup unchanged (`demoRootRestored: true`). The only failed request is the site's three.js from cdnjs (not the demo). |
| `reduced` (360 light, reduced motion) | Same as standard; no problems. |

Only contrast flag in every run: the site's "Worked example" eyebrow (`span.t-accent`, 4.21 light / 4.07 dark, estimated through a backdrop filter). That is shared chrome, not this page.

Observation in the live view: on first press the phone screen is scrolled to the newest message, so the reminder text (the thing the section heading promises, "see the text your customer gets") sits above the visible part of the phone and only "Priya replies 2" and the confirmation show. See finding S6.

### Keyboard only (`kb3`, 360 light, 53 steps, exit 0)

Focus "Try it yourself", Enter: live. Tab order: pest group, property group, date (day, month, year, picker), interval group, consent group, reply group, phone screen (scrollable, focusable), "Show the worked example again". End selected Termites; ArrowRight selected Rental; typed 31082027 into the date; Home/End/Arrow keys in the interval group; ArrowDown twice selected "Replies 4". The follow-up buttons appeared; Enter on "4: another week" moved focus to the new "1: Tue 14 Mar, morning"; Enter on "2" booked and moved focus to the result card. Rings visible (2 px accent) on the choice, the follow-up button, the result card and "Try it yourself". Reset with Enter returned focus to "Try it yourself"; pressing again rebuilt the default (Thu 16 Sep 2027). `demoRootRestored: true`. No trap.

### Hostile sequences (`hostile`, `h10`; all exit 0, 0 console errors, 0 uncaught exceptions, 0 demo requests)

| # | Sequence | Result |
| --- | --- | --- |
| 1 | No consent, then Replies STOP | Reply group disabled with the hint; "No text sent", office task Thu 2 Sep 2027, state reminded (matches spec state_changes). Result card still says "The reminder goes to the customer who booked." (see N3) |
| 2 | Clear the date | Error "Enter a real date, such as 16 March 2027.", result replaced by the error card, controls kept |
| 3 | 2019-12-31 and 2036-01-01 | "Use a date from 1 January 2020 to 31 December 2035." |
| 4 | 2035-12-31 with 12 months | Due Wed 31 Dec 2036, options cross the year correctly, next due Fri 1 Jan 2038 |
| 5 | Set the date input to `<img src=x onerror=alert(1)>` | The browser refuses it (value `''`, console warning from Chrome's date input, not the demo), no `img` created, error message shown. There is no free-text field; all output is set with `textContent` via `h()` |
| 6 | 2020-01-01, 6 weeks (due date in the past) | Note "This due date has passed. With no reply, the loop would be lapsed today." |
| 7 | Strata, 2027-05-28, 3 months, does not reply | Due Sat 28 Aug (not moved), reminders Mon 16 and Mon 23 Aug, call task Mon 30 Aug, lapsed Mon 13 Sep; matches vector 7 |
| 8 | Replies 4, then "4: another week" 40 times rapidly, then pick 3 | No error; 83 messages, 44 steps; booked Wed 14 Jun 2028, nine months past a 3 month due date (see N4) |
| 9 | Change pest and then property after a reply-4 chain | Chain cleared (`more = []`), result recomputed for the new inputs |
| 10 | Run and reset 25 times in a row, reset mid-chain | Ends live, one live region only, reset mid-chain restores the static example exactly |
| 11 | 30 rapid toggles of pest and consent | Correct final state, no errors |
| 12 | Reply 3 with Termites | Mon 20 Sep visit, day-before text Fri 17 Sep (R8), next due Mon 20 Mar 2028 |
| 13 | 2027-08-31, 6 months, reply 1 | Due Tue 29 Feb 2028, day-before Mon 28 Feb, next due Tue 29 Aug 2028 |

### Static example against `sample_run`

Every value matches: last treatment Tue 16 Mar 2027, due Thu 16 Sep 2027, reminder 1 Thu 2 Sep 2027, reminder 2 Thu 9 Sep 2027 cancelled, options (Thu 16 Sep morning, Fri 17 Sep afternoon, Mon 20 Sep morning), booked Fri 17 Sep afternoon (option 2), day-before Thu 16 Sep, state booked, next due Fri 17 Mar 2028; alternates (no reply: Thu 9 Sep, Thu 16 Sep, Thu 30 Sep, lapsed; replies 4: Thu 23, Fri 24, Mon 27 Sep, rescheduled; STOP: opted_out, call task Thu 16 Sep; no consent: task Thu 2 Sep). Message texts match the spec templates word for word.

### Logic in Node (`probe.mjs`)

All 7 `test_vectors` reproduced for every field (0 mismatches); an independent weekday check (JavaScript `Date` in UTC) confirms no reminder, call or lapsed date falls on a weekend. Inputs the unit tests do not cover: unknown pest or property falls back to the first option; unknown interval throws `RangeError` (caught nowhere, but unreachable from the UI); unknown or null reply is treated as no reply; `more` of 0 or 5 throws `Cannot read properties of undefined` (unreachable: the UI only offers 1 to 4); a consent typo is treated as no consent (safe default); `stateOn` boundaries correct (due before reminder 1, reminded from reminder 1, lapsed from the lapsed date, null before the last treatment).

### Interaction shape

Date calculation from the last treatment, a phone preview of the exact texts, and reschedule buttons that appear only after a "4" reply: this is the interaction the brief names. The inputs are choice chips, but the output is a dated timeline plus a phone thread, not a single result card.

## 3. Contract audit (KIT.md)

Clean. No network, storage, timers, observers, `eval`, links, `innerHTML` from visitor input (the only `innerHTML` is the kit's snapshot of the static markup), no hex or rgb colours, nothing fixed or sticky, no z-index. Every class `dm-`, every id `dm-pest-control-`. Names, suburb and business are fictional; no phone numbers, emails, plates or brands. Static markup has no `hidden`, `<form>`, `<script>` or inline style. Live view omits the treatment notice, R15 and the alternates card, which KIT.md allows.

## 4. Copy audit

- **Swap test.** Mostly passes: the property-record table, licence numbers, active constituent, termite certificate line and state record rules are specific to pest control. Two parts would read true for any recurring-service trade (cleaning, pool, lawn): body steps 3 to 5 of "From a completed job to the next booked treatment" and the FAQ "Do I need a website, or just job software?".
- **CTA-removal test.** Passes: an owner leaves with the seven-step loop, a record table and eight provider questions.
- **RULES 2 to 5.** No implied clients, no testimonials, no banned or hype words, no em or en dashes, no "24/7" or guarantees, no review gating, prices only in the build's standard paragraph ($1,250, $2,400). Problems listed in the findings: the primary query (B1), the treatment notice timing and its state (S1, S2), "each state" in the intro (S3), the regulator directory (S4), an unsourced rental-entry claim and an unlisted studio fact in the FAQ (S5, S7).
- **Headings.** Specific to the page. "Pest control website design" appears in the build heading only; the H1 is "Get the next pest treatment booked on time" and the intro says "A pest control website earns its keep" (no "design").
- **Copy and demo agree** on steps, terms and example values, except the treatment notice (S1).

## 5. Sources

| URL | Sentence(s) | Status | Note |
| --- | --- | --- | --- |
| health.qld.gov.au guide-what-pmt-needs-to-know.pdf | Qld 24 hours / five years; location; active constituent and strength; licence number; customer contact (FAQ); post-treatment notice fields and timing; termite certificate counts as the record | supported | Quoted text found on pp. 13 to 14 (Nov 2021). The same page also requires a **pre-treatment** advice before starting, which the workflow omits (S1) |
| same | "Deadlines and retention differ by state" | supported (with NSW and Vic entries) | |
| same | "For termite work, ask which inspection schedule your certificate and warranty call for." | not supported | Guide names the certificates; it says nothing about inspection schedules or warranties (the sources entry admits this). Phrased as a question, so acceptable, but "warranty" is an assumption (N5) |
| same | Strata: reminder goes to the building manager | not supported as worded | Source is about pest control **advice** to the building manager in unit complexes, not reminders. Fine as a labelled design choice (N6) |
| same | Rental: reminder goes to the person who booked and pays | not supported as worded | Source covers **vacant** properties only and advice, not reminders; the demo applies it to a tenanted rental (N6) |
| same | R16 licensing differs by state | supported | |
| service.nsw.gov.au keep-a-record-of-pesticide-use | NSW 48 hours / 3 years (body and FAQ) | supported | "It must be made within 48 hours of using the pesticide, and kept for 3 years." |
| health.vic.gov.au pestcontrol-operators-guidelines-pdf.pdf | Vic three years at business address; location; pest treated; trade name and batch number; licence number; person the work was done for | supported | Section 3.6 matches. The document is dated January 2010 and cites the Public Health and Wellbeing Regulations 2009 (S8) |
| acma.gov.au Fact sheet email and SMS unsubscribe rules.pdf | consent of each person; stop actioned within 5 working days; liability when outsourced; evidence of consent; "offers, advertises or promotes" | supported | Exact wording found |
| servicem8.com/us/addon---Recurring-Jobs---Reminders | "sets reminders 3, 6 or 12 months after a job is completed" | supported | "set a reminder to arrive in your ServiceM8 Inbox 3, 6 or 12 months after completion of a job". The reminder goes to the business inbox, and the same add-on schedules recurring jobs daily to yearly (N7) |
| Body links: Qld Health technicians page, NSW EPA technicians page, Vic pest control licence applications | link targets | reachable | All 200 and on topic |

Factual claims with no source entry:
- FAQ: "Entry rules for rentals are set by each state" (S5).
- FAQ: "set it per service with your technicians and the product label" implies labels set re-treatment intervals (N5).
- Body table: "No rule. Your own practice" for access notes (a claim that no regulator requires it).
- FAQ: "automation is quoted after a short brief" is a studio fact not in RULES.md section 2 (S7).

## Findings

### Blocker

**B1. Primary search phrase missing from the H1 and intro.** `automation/pages/content/pest-control.json`. RULES.md section 5 and the brief's `primary_query` "pest control website design" require it in the H1 or intro. H1: "Get the next pest treatment booked on time" (fixed by the brief). Intro: "A pest control website earns its keep after the first job." The phrase appears only in `build_heading`. Fix: work the full phrase into the intro naturally, for example "Good pest control website design earns its keep after the first job: ...", keeping 40 to 60 words and the buyer answer first.

### Should fix

**S1. "Treatment notice" is sent before the visit in one place and after it in another.** Spec `messages.confirmation`, `pest-control.logic.js` `TEMPLATES.confirmation`, and the static phone in `pest-control.demo.html`: "We will send the treatment notice before the visit." The demo card is "Treatment notice, by email after the visit" and step 7 calls it the post-treatment notice. The Queensland guide has two documents: a pre-treatment advice before starting and a post-treatment advice before leaving. Fix: either change the confirmation to "We will send the pre-treatment advice before the visit" and add that step to the spec (sourced, named as Queensland), or drop the promise from the confirmation. Update spec, logic, static markup and test together.

**S2. The treatment notice card is a Queensland rule shown without its state, with the wrong timing.** `pest-control.demo.html` card title "Treatment notice, by email after the visit" and body step 7 "The post-treatment notice goes out". The field list and timing are Queensland's (spec `when`: before the technician leaves, or within 24 hours if unoccupied). "By email after the visit" contradicts "before leaving". Fix: title it along the lines of "Post-treatment notice (Queensland's list), before the technician leaves" and say "check your state's list" in body step 7.

**S3. Intro overclaims state coverage.** `pest-control.json` intro: "the records each state expects". The page covers Queensland, NSW and Victoria and tells the other five to ask. Fix: "the records Queensland, NSW and Victoria expect".

**S4. No national regulator directory, and the "Start with" sentence points interstate owners to the wrong regulators.** `pest-control.body.html`: "For South Australia, Western Australia, Tasmania, the ACT and the Northern Territory, ask the regulator. Start with Queensland Health, the NSW EPA or Victoria's Department of Health." The brief says "say so and link the regulator directory". Fix: link a primary national list of state and territory pesticide or pest-control regulators (with a sources entry), and make the three existing links read as "Queensland, NSW and Victoria's own pages".

**S5. Unsourced legal claim in the FAQ.** `pest-control.json`, FAQ "What if the tenant is not the person who pays?": "Entry rules for rentals are set by each state". No entry in `pest-control.sources.json`. Fix: add a primary source, or rewrite as a question: "Ask the property manager what notice your state requires before entry."

**S6. Live view hides the reminder text on first press.** `pest-control.js` `render()`: `screen.scrollTop = screen.scrollHeight` always scrolls the phone to the newest message. On the default run the reminder (the section's promise) is scrolled out of sight and only "Priya replies 2" is visible at the top (`std-1280-light/live-1280-light.png`, `std-360-dark/live-360-dark-*.png`). Fix: scroll to the bottom only after a follow-up reply, or keep the first render at the top.

**S7. Studio fact not in RULES.md section 2.** `pest-control.json`, FAQ "Do I need a website, or just job software?": "Website prices are published, and automation is quoted after a short brief." The quoting process for automation is not a listed fact, and the price sentence restates terms the build already adds. Fix: end the answer at the website's job, or point to `/contact/` for "a short brief" without saying how automation is priced.

**S8. Victorian source is a 2010 guideline citing superseded 2009 regulations.** `pest-control.sources.json` entries using `pestcontrol-operators-guidelines-pdf.pdf` (dated January 2010, cites the Public Health and Wellbeing Regulations 2009). The three-year retention and the record fields are stated as current. Fix: confirm against the current Victorian regulations or a current health.vic.gov.au page and swap the URL; otherwise the Victorian rows may be out of date.

**S9. Raw state ids shown to visitors.** Static `pest-control.demo.html` and the live pill: "opted_out". The announcer already replaces the underscore; the pill does not. Fix: show "opted out" (and keep the id internal).

### Notes

**N1.** Swap test: body steps 3 to 5 and the FAQ "Do I need a website, or just job software?" would read true for any recurring-service trade. Consider tying them to pest-only details (treatment notice, licence, termite certificate).

**N2.** Termites use the label "termite inspection", but the loop and record still say "Treatment done", "Visit and treatment notice" and "Certificate for this treatment". An inspection is not a treatment; consider "termite treatment" or inspection-specific wording.

**N3.** With "No consent recorded" the result card still says "The reminder goes to the customer who booked." while the phone says "No text sent". Consider "The office phones the customer who booked."

**N4.** "4: another week" has no limit; 40 presses push the visit nine months past a 3 month due date with 83 messages. The spec allows it; a real flow would hand off to the office after two or three "4" replies. Optional.

**N5.** FAQ "How often should I rebook" assumes product labels and termite warranties set inspection intervals; neither is sourced. It is phrased as advice to ask, so low risk.

**N6.** The strata and rental recipient rules lean on Queensland advice rules (building manager for unit complexes, owner or requester for vacant properties), not on reminder rules. They are design choices; the sources entries should say so rather than present them as supported.

**N7.** The ServiceM8 sentence is accurate, but the add-on's reminder goes to the business's inbox, and it also schedules recurring jobs daily to yearly. As an example under "Can the interval be set per service" it slightly undersells the product; consider "for example, ServiceM8's add-on can remind the office 3, 6 or 12 months after a job".

**N8.** Related link "Electricians separating urgent faults from planned jobs face the same split as an urgent call-out against a planned treatment": this page never discusses urgent call-outs, so the reason is weak.

**N9.** `run()` throws for `more` values outside 1 to 4 and for an unknown interval. Not reachable from the UI; a guard would make the logic safer if reused.

**N10.** Site eyebrow "Worked example" measures 4.07 to 4.21 to 1 (estimated). This is shared chrome, not this page's to fix.
