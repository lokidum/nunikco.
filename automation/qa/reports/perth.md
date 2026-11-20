# QA report: perth (city), /locations/perth/

Tester: independent QA. Date: 2026-11-21. Branch: national-rebuild. Nothing in the page's files was edited.

**Verdict: fail.** Two blockers, both small to fix. (1) `build_demos.py` refuses `perth.css`, so the bundle being served is older than the source and is missing the dark-theme rule for the dial. (2) Two time-zone offset claims (UTC+8, and UTC+10 or UTC+11) are not supported by the pages cited for them. Apart from that, the logic is correct against every spec vector and every hostile case I tried, keyboard use and restore work, and the static example reads completely without JavaScript.

## 1. Automated checks

| Command | Outcome |
| --- | --- |
| `python3 automation/pages/build_demos.py --only perth` | **EXIT 1.** `PROBLEM perth.css: selector '.dark #dm-perth .dm-pe-desk' must start with #dm-perth` and the same for `.dark #dm-perth .dm-pe-key-desk::before`. No bundle was written. The served `demos/perth.min.css` (04:25:45) is older than `automation/pages/demos/perth.css` (04:26:12), and it does not contain those two rules. |
| `node --test automation/pages/demos/perth.test.js` | 31 of 31 pass. |
| `python3 automation/pages/build.py --only perth --out _preview` | `built 1 of 1 pages`, exit 0. |
| `python3 automation/qa/check_site.py --overlay _preview --only perth` | 0 errors, 0 warnings, exit 0. |

Bundle sizes (the stale bundle): JS 15,850 bytes and CSS 9,800 bytes, both within the limits.

## 2. Browser runs (all under `_preview/_shots/perth/test/`)

| Run | Exit | What I saw |
| --- | --- | --- |
| std-360-light, std-360-dark | 0 | Static and live are both one column with no overflow. The static capture clips at 6000 of 6950 px; I captured the tail separately (nojs-tail, nojs-actions) and it is complete. The live view is about 4700 px. The gate verdict sits about 1,800 px below the first checklist control (finding S2). The dial's hour labels are about 8 to 9 px (finding S3). |
| std-1280-light, std-1280-dark | 0 | Two columns, clean. In dark mode the teal desk-hours arc and its key swatch are almost invisible against the card (finding B1). The other dark colours are fine. |
| std-320 | 0 | No overflow. The checklist choice chips wrap one per line. Still readable. |
| nojs (360) | 0 | The static example reads top to bottom: checklist, gate, dial, times, email, task, four-step timeline, held branch, "Other ways it can go", note, button. The button does nothing (expected). |
| reduced (360) | 0 | No problems reported. |
| kb-light, kb-dark (kb.json) | 0 | Enter starts the demo with focus on item 1. Arrow keys operate every group. The tab order is 8 checklist groups, buyer location, date (4 stops), time (4 stops), then reset. The focus ring is visible (kb-live: ring on "Perth"). Enter on reset returns focus to "Try it yourself", with `demoRootRestored: true`. A second run starts from the defaults again. The live region says "Held. Missing: company name." |
| hostile (1280), hostile3 (360) | 0 errors | No console errors and no exceptions. The only console warnings are Chrome's own "value does not conform" messages for the values I injected. No network request from the demo. `demoRootRestored: true`. |

The only contrast flag is "Worked example" (4.07 dark, 4.21 light), the eyebrow from the shared build chrome. It is not this page's.

## 3. Hostile sequences

1. **Every item at its failing extreme.** 7 items are missing, in checklist order. The drawing shows "Not needed" because the job type is "Not chosen". The held message lists all seven with "and". The clock is held. Correct per R2 and R3.
2. **Early inputs changed after late ones** (refilled in reverse, Phone, Repair, Outside WA). Complete. The phone confirmation and the "Check interstate freight before pricing." note are correct.
3. **Empty date.** Shows "Enter a date and time." and the confirmation leaves out the pickup line. Correct per R11.
4. **Out-of-range date 2031-01-01.** The field shows "Use a real date from 1 Jan 2026 to 31 Dec 2030." and the clock says "Enter a date and time". OK.
5. **`<img src=x onerror=alert(1)>` pushed into the date and time inputs.** The browser rejects both (value ''). No `img` is created. The demo has no free-text field, and every output goes through `h()` as text.
6. **Skipped DST hour, Canberra 2027-10-03 02:30.** Read as 3:30 am AEDT. The pickup is Mon 4 Oct, 8:00 am AWST, 11:00 am AEDT.
7. **Repeated hour, Canberra 2027-04-04 02:30.** Read as the first occurrence (AEDT). The pickup is Mon 5 Apr, 10:00 am AEST.
8. **Canberra Sat 00:30 = Perth Fri 9:30 pm.** Desk "after 4:30 pm", pickup Monday. Correct.
9. **Perth buyer at midnight on a Monday, then at noon.** Midnight shows "12:00 am" with pickup at 8:00 am the same day. Noon shows "12:00 pm" and "picks this up now: the desk is open".
10. **Leap day 2028-02-29, 2030-12-31 23:59, and 2027-02-29.** All correct. The invalid date is rejected and shows "Enter a date and time".
11. **Held with a valid time and contact set to Neither.** The live note says "One reminder on Mon 22 Feb, 8:00 am AWST" even though the buyer gave no phone or email (finding N2).
12. **60 rapid toggles** of company name and buyer location. The state is consistent and nothing errors.
13. **Reset in the middle of a run, then run again.** The defaults come back with one dial, one reset button and one live region.
14. **Drawing optional, then the job type set back to "Made to a drawing or spec" with "Not attached" kept.** It becomes held for "a drawing or specification". Correct.

## 4. Spec comparison

- The static example against `sample_run`: every value matches (sent times in both zones, gap, desk state, both pickup times, sentence, email text, task text, the held variation's missing list, held message and reminder).
- In Node, against all 8 `test_vectors`: 0 mismatches, including vector 8's "also" case. Extra cases outside the unit tests also behave correctly: the DST start weekend from Perth (sent at the AEST gap of 2, pickup in AEDT), 07:59 and 08:00 on a Monday, `20:15:30`, `24:00` and `8:15` (both rejected), the minimum and maximum dates, unknown option strings (missing), and a reminder for a request held before 8:00 am Monday (next day, as the builder disclosed).

## 5. Contract audit (KIT.md)

No problems found. Checked: no `innerHTML`, `eval`, network or storage APIs, timers, observers, own listeners, links, `tel:` or `mailto:`, absolute URLs. No hidden content, `<form>`, inline styles or non-`dm-` classes in the static markup. Every id is `dm-perth`. Nothing runs before the button press. All the data is fictional and labelled ("Example Perth Fabrication", "Example Buyer Pty Ltd", Jordan, Sam), with no phone numbers or emails. No em or en dashes anywhere in the shipped files.

The one break is the CSS scoping rule (B1).

The interaction is the one the brief names: a numbered checklist with per-item status, a gate track that moves "Jordan's request" between the held list and the work list, and a two-ring 24-hour dial. It is not a generic stepper. At 360 px it does read as a long column of choice chips before the result (S2).

## 6. Copy audit

- **Swap test.** The time-zone table, the five questions, the WA holidays and SBDC facts, and the dial are Perth-specific and would not survive swapping in another city. The quote-gate section is generic B2B, but the Perth clock anchors it. Pass.
- **CTA-removal test.** An owner still leaves with the gate workflow, a five-question list for any provider, the hour-gap table and WA resources. Pass.
- **RULES 2 to 5.** No implied clients, banned words, hype, dashes, review gating or prices. Title 47 characters, description 143, intro 50 words, body 499 words, FAQ answers 46 to 58 words. The primary query appears in the H1 ("Small business website design for Perth") and in the build heading. The intro sentence is awkward (S4). Some FAQ and build-note sentences make studio process claims that are not in the RULES section 2 list (S1).
- **Copy and demo agree** on the steps, terms, one reminder the next weekday, closing after five weekdays, and the example labels.

## 7. Sources

| URL | Sentence(s) | Status |
| --- | --- | --- |
| https://www.nsw.gov.au/about-nsw/daylight-saving | "Perth stays on UTC+8 all year." | **not supported** for "UTC+8": the page says WA does not observe daylight saving but never gives UTC+8 or AWST. It is also a NSW page for a WA fact (the brief asks for WA sources). |
| https://www.nsw.gov.au/about-nsw/daylight-saving | "until the first Sunday in April (clocks go back from 3 am)" | supported: ends Sunday 4 April 2027 at 3am AEDT. The ACT page also says "first Sunday in April". |
| https://www.nsw.gov.au/about-nsw/daylight-saving | FAQ: "Perth is on UTC+8 ... Canberra is on UTC+10, or UTC+11" | **not supported** for the UTC offsets. Daylight saving observance only. |
| https://www.act.gov.au/living-in-the-act/public-holidays-school-terms-and-daylight-saving | DST from 2 am on the first Sunday in October to the first Sunday in April | supported |
| same ACT page | Canberra Day Mon 8 March, King's Birthday Mon 14 June, Labour Day Mon 4 October 2027 | supported |
| https://www.wa.gov.au/service/employment/workplace-arrangements/public-holidays-western-australia | WA Labour Day Mon 1 March, WA Day Mon 7 June, King's Birthday Mon 27 September 2027 | supported. The page adds that some regional areas observe King's Birthday on a different date (N3). |
| https://www.smallbusiness.wa.gov.au/business-advisory-service | Free advice for WA small businesses (including start-ups), by phone or Microsoft Teams | supported ("Our business advisory service is free"; in-person appointments are no longer available) |
| https://www.smallbusiness.wa.gov.au/starting-and-growing/licences-and-permits | Business Licence Finder gives a downloadable list of licences, permits, registrations and the responsible agency | supported |

Claims with no supporting source:
- the UTC+10 and UTC+11 offsets for Canberra;
- "Both are state government services" (FAQ 5; SBDC is a WA state agency, but this is unlisted);
- the studio process claims in S1.

A primary source for UTC+8 is the WA *Standard Time Act 2005* (legislation.wa.gov.au), which sets WA standard time at 8 hours ahead of UTC.

## 8. Findings

### Blockers

**B1. The demo bundle does not build, and the served bundle is stale** (`automation/pages/demos/perth.css`, last two lines).

`.dark #dm-perth .dm-pe-desk{stroke:var(--heading-sub)}` and `.dark #dm-perth .dm-pe-key-desk::before{...}` break the "every selector starts with #dm-perth" rule. As a result, `build_demos.py` exits 1 and `demos/perth.min.css` is an older build without these rules. On the page today, the desk-hours arc and its key swatch are nearly invisible in dark mode (std-1280-dark, std-360-dark, nojs).

Correct: write the selectors so they start with the root, for example `#dm-perth:is(.dark *) .dm-pe-desk` and `#dm-perth:is(.dark *) .dm-pe-key-desk::before`, or use a token that reads in both themes. Then rerun `build_demos.py` until it exits 0.

**B2. The time-zone offsets are not supported by their sources** (`perth.body.html` section 1, `perth.json` FAQ 2, `perth.sources.json` entries 1 and 8).

"Perth stays on UTC+8 all year" and "Canberra is on UTC+10, or UTC+11" cite the NSW daylight saving page, which gives neither offset.

Correct: cite the WA *Standard Time Act 2005* for UTC+8, and a primary source for AEST UTC+10 (for example the ACT or Commonwealth standard time legislation, or the Bureau of Meteorology time-zone page). Update the `supports` text to quote it.

### Should-fix

**S1. Studio process claims that are not in RULES section 2** (`perth.json`).
- FAQ 3: "We check what your quoting software accepts before we quote."
- FAQ 4: "What does vary is the automation ... That part is quoted after a short brief."
- FAQ 1: "with the time zone shown before you confirm".
- `build_note`: "so we check first".

These need the owner's confirmation, or a rewrite as questions for the owner to ask.

**S2. At 360 px the result is far from the controls** (`automation/pages/demos/perth.js`, the `replace(stage, ...)` order).

The eight checklist groups plus "Sending it" come to about 1,800 px before the gate track and verdict. A visitor who toggles "Company name" sees no change on screen (live-360-light, kb-held).

Correct: on narrow screens, put the gate track and verdict above the checklist, or repeat a one-line verdict directly under the checklist card.

**S3. The dial's hour labels are too small to read on a phone** (`perth.css`: `.dm-pe-hours` 9px, `.dm-pe-hours-in` 8px; the SVG renders at about 224 px wide at 360).

The inner Canberra labels come out at about 8 px in accent colour. Correct: raise them to at least 11 to 12 px rendered, or show fewer labels (12am, 6am, 12pm, 6pm).

**S4. The intro is ungrammatical keyword use** (`perth.json` intro).

"a Canberra studio can build small business website design for Perth" (you build websites, not "website design"). Correct: for example "Yes. Small business website design for Perth works from Canberra, because ...".

### Notes

- **N1.** In live mode, with "Type of job" set to "Not chosen", the drawing pill says "Not needed". The static example says "the form cannot tell whether one is needed." A neutral pill such as "Depends on job type" would match.
- **N2.** When held with "How to reach the buyer" set to Neither, the live note still promises "One reminder on ...", by email, to a buyer with no contact details. The spec leaves this open. Suggest "No reminder can be sent: no phone or email given."
- **N3.** WA King's Birthday Mon 27 September 2027 is stated flatly. The WA page says some regional areas observe it on another date. Consider adding "(some regional areas differ)".
- **N4.** The live clock text "Enter a date and time." adds a full stop; the spec string is 'Enter a date and time'. This is harmless.
- **N5.** Spec typo: test vector 2's name says "four items missing" but expects three (`perth.workflow.json`).
- **N6.** The live email meta is "Email to Jordan"; the static one is "Email to Jordan, straight after sending". This is a small inconsistency.
- **N7.** I did not check overlap with the fixed "Book a call" button, because the shot tool hides it.
