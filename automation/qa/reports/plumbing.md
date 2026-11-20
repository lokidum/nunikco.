# QA report: plumbing (niche), /industries/trades/plumbing/

Tester: independent QA pass, 2026-11-21. Preview: http://127.0.0.1:8080/_preview/industries/trades/plumbing/
Verdict: **pass-with-fixes** (one blocker in the copy, the demo itself is sound).

## 1. Commands and outcomes

| Command | Outcome |
| --- | --- |
| `python3 automation/pages/build_demos.py --only plumbing` | exit 0. Script 11,930 of 24,576 bytes, stylesheet 8,430 of 12,288 bytes. Bundles land in `demos/plumbing.min.js` and `.min.css` (repo root `demos/`). |
| `node --test automation/pages/demos/plumbing.test.js` | exit 0. 30 tests, 30 pass. |
| `python3 automation/pages/build.py --only plumbing --out _preview` | exit 0, "built 1 of 1 pages", no PROBLEM lines. |
| `python3 automation/qa/check_site.py --overlay _preview --only plumbing` (also with `--warnings`) | exit 0. 0 errors, 0 warnings. |

Rendered page: canonical `https://nunik.co/industries/trades/plumbing/`; no em or en dashes; no banned or hype words; title 54 chars, description 148, intro 56 words, body 576 words, FAQ answers 51 to 62 words. The `ai-receptionist-for-tradies` link is a `data-article` link (article not live), which is correct.

## 2. Browser runs (shot.mjs, all output under `_preview/_shots/plumbing/test/`)

| Run | Exit | What it showed |
| --- | --- | --- |
| std-360-light, std-360-dark | 0 | No overflow, 0 controls under 44 px (18 live), 0 unnamed, 0 hidden. Only low contrast item is the site's "Worked example" eyebrow (4.21, estimate, outside the demo). No demo network requests. Static is 5,637 px tall at 360. Live: controls, then job chips, then the phone, then "What happens next". |
| std-1280-light, std-1280-dark | 0 | Two columns. Live: left column holds suburb, time and crew groups and then about 900 px of empty space beside the phone; right column holds job chips above the phone. Static reads cleanly; table and failure list readable. |
| std-320 (light) | 0 | No overflow. WARN: static capture clipped at 6,000 px because the static example is 6,489 px tall. |
| nojs (360) | 0 | Static example complete and visible with JS off; run button inert (expected WARN). 0 hidden. |
| rm (360, reduced motion, light) | 0 | After switching to Planned work every block has `transition-duration: 0s`, `animation: none`, no inline transform. |
| kb2 (360, dark, keyboard only) | 0 | Enter starts it, focus lands on "Exampleton". ArrowRight selects Sampleby, Tab x3 reaches job group, ArrowRight selects Blocked drain (focus kept on the chip, phone reorders, tags "Up 1 / Up 1 / Down 2"). Tab to first slot, Enter: "Selected (simulated)" plus booking SMS with Sampleby. Tab to call, Enter: simulated-call line, slot deselected. Tab, Space on form: simulated-send line. Tab to "Show the worked example again", Enter: focus returns to "Try it yourself", **demoRootRestored: true**. Focus ring visible on every control tested. No trap: Tab from reset leaves the demo into the page. |
| kb (first attempt) | 1 | My own tab count was off by one (expectations failed, not the demo). Rerun as kb2. |
| hostile (360, light) | 0 | 0 console errors, 0 exceptions, no demo network requests, demoRootRestored true at end. Details below. |

## 3. Hostile sequences

| # | Sequence | Result |
| --- | --- | --- |
| H1 | Outerfield, then every job in turn | Order always area, licence; "Left off this page: Status banner, Call button, Times, Form."; result "Nothing to tap". Correct (R3). |
| H2 | Exampleton, After hours, Booked out, Burst pipe, tap call; then tap form | Banner R7 text; call label "Call the on-call line"; slots TOM; call and form each show the callback_after_hours SMS. Matches spec. |
| H3 | In hours, Planned work, tap "Send your brief" | Order form, area, slots, call, licence; banner left off; brief_received SMS. Correct. |
| H4 | Tap slot, then change an early input (suburb) | Selection, tag and SMS cleared (R14). Correct. |
| H5 | Burst pipe, After hours, Crew free, Sampleby | No slots, "Same-night times are given on the phone.", no outer note. Matches T2 and R11. |
| H6 | Hot water after hours, Sampleby | "Call when the office opens at 7:00 am", outer note shown under TOM. Correct. |
| H7 | 40 rapid job clicks | Settles on the last pick, correct order and tags, no errors. |
| H8 | 30 rapid slot taps across three slots | Exactly one pressed slot, one "Selected" tag, SMS for the last slot. |
| H9 | Change job then reset immediately (mid slide) | Root class back to `dm-root`, run button back. |
| H10 | Run, change, reset, run again | Second run starts clean at defaults. |
| H11 | Click the already selected chip twice | No change, no errors. |
| H12 | At 360x900, tap "Call the office" | Button top at 1,291 px, result card top at 2,226 px, viewport 900: the result is 935 px below the button and off screen. See finding F3. |
| H13 | Reset twice | No duplicate reset button; one `dm-sr` live region. |
| Markup | No text fields exist in the demo, so markup paste does not apply. Source has no `innerHTML`, `eval`, timers before the press, observers, storage, network, links or `tel:`. `L.act` with a slot of `<img src=x onerror=alert(1)>` returns null (not in list); `h()` sets text only. |

## 4. Spec comparison

- Static vs `sample_run`: order, area, banner, call label, slots heading and list, slot_note (none), form button and fields all match value for value.
- Live vs test vectors T1 to T8: all reproduced in the browser runs and in the unit tests.
- Logic called directly with inputs the tests do not cover: `layout(null)`, `layout({})` and a lower-case job give `{error}`; planned work after hours gives the TOM-free PL list and "Call when the office opens at 7:00 am"; Sampleby after hours busy burst gives the outer note under TOM. Two exported helpers are not guarded (see note F9).
- Interaction is the one the brief names: a phone frame whose numbered blocks reorder with Up/Down/New here tags. It is not a column of chips above a result card.

## 5. Sources

| URL | Status | Note |
| --- | --- | --- |
| nsw.gov.au building-trade-advertisements (body and FAQ rows) | supported | "The licensee's name and licence number must be shown in all advertising"; internet listed as a medium; category and phone also required. |
| qbcc.qld.gov.au running-your-business/advertising (body and FAQ rows) | supported | "websites" listed as an advertisement; "an advertisement with only the trading name will most likely be non-compliant." |
| support.google.com/business/answer/3038177 | supported | "If you're a service-area business, you should hide your business address from customers", plumber example. |
| support.google.com/business/answer/9157481 | supported | No radius; city, postal code or other area; up to 20. |
| vba.vic.gov.au .../plumbing-compliance-certificates (body and FAQ rows) | unreachable | HTTP 403 to WebFetch and curl, twice; the bpc.vic.gov.au equivalent also 403. A web search summary says the consumer page puts the threshold as cost "exceeds $750" while another VBA document says "$750 or more", and the same pages now also sit on bpc.vic.gov.au. Not verified. |
| ablis.business.gov.au .../notice-of-work-plumbing-and-drainage-/33677 | supported | Notice of Work by the licensed plumber; certificate of compliance when work meets the standards. |
| nunik.co/industries/trades/plumbing/ ("example values") | n/a | Self-reference for example values; not a source, acceptable only because those values are labelled as examples. |

Unsourced factual claim: body section 1, "Most of them arrive on a phone." (F1).

## 6. Copy audit

- Swap test: the layout section, the table (licence, compliance certificate, who is paying) and the FAQ are plumbing-specific. The "Questions to put to any provider" list would read true for electricians or towing unchanged (note F8).
- CTA-removal test: passes. Owner leaves with the block orders, a what-to-publish table and six provider questions.
- No implied clients, no prices restated, no 24/7 or guarantees, state rules named by state, legal disclaimer present, no review gating.
- Primary query "plumber website design" is in the intro and in `build_heading`, but the intro sentence is ungrammatical (F2).

## 7. Findings

- **F1 blocker** `automation/pages/content/plumbing.body.html` section 1: "Most of them arrive on a phone." is a statistic-style industry claim with no source (RULES 3). Correct: delete it, or rewrite without a quantity ("Many will be on a phone with one hand free.") or add a primary source.
- **F2 should-fix** `plumbing.json` intro: "On a plumber website design, put the call button first..." does not read as English; the keyword is forced in. Correct: e.g. "A good plumber website design puts the call button first for a burst pipe, ..."
- **F3 should-fix** `automation/pages/demos/plumbing.js` `act()`/`result()`: at 360 px the "What happens next" card is about 935 px below the call button (H12). Tapping call or the form changes nothing visible near the tap; the SMS appears off screen. Correct: show the result inside or directly under the phone block that was tapped, or scroll/focus the result card (it already has `tabindex="-1"`) after a tap, respecting reduced motion.
- **F4 should-fix** `plumbing.sources.json` VBA rows: page unreachable (403) and a search summary suggests the consumer page wording is "exceeds $750", not "$750 or more"; the regulator pages now also appear under bpc.vic.gov.au. Correct: open the page in a normal browser, quote the exact threshold wording on the page and in sources, and update the URL if it has moved.
- **F5 should-fix** `automation/pages/content/plumbing.demo.html`: the static example is 733 words and 5,637 px tall at 360 (6,489 px at 320), about twice the KIT's usual 180 to 350 words. The step list, the phone, the block-order table and the failure list repeat each other (the order is stated in step 1, in the phone, and in the table). Correct: drop the step list's repetition of the order or fold the table into fewer lines.
- **F6 note** `plumbing.json` FAQ "What should the page do when someone is outside my area?": "one line that updates as they type" while the demo uses suburb choices, not typing. Align wording ("as they pick or type their suburb").
- **F7 note** `plumbing.demo.html`: static slots and the "Call the office" line are styled like buttons but are inert `li`/`p`; step 5 says the time shows "Selected (simulated)" but the static phone does not show it selected. Consider marking the 11:30 slot selected in the static phone.
- **F8 note** `plumbing.body.html` "Questions to put to any provider" is generic across trades (swap test). Add one plumbing-specific question (for example on-call versus office numbers, or planned-work photos and payer).
- **F9 note** `automation/pages/demos/plumbing.logic.js`: `banner()` with an unknown job returns "Same-day times available." and `slots()` with an unknown crew throws; `fill()` uses `k in values`, so `{constructor}` fills with a function string. `layout()` guards the UI, so not reachable by visitors; harden if the helpers stay exported.
- **F10 note** live view at 1280: about 900 px of empty left column beside the phone; first focus lands on "Exampleton" rather than the job chips, which the copy says the visitor picks first. Consider putting the job group first in the left column.
- **F11 note** body table row 1: "so it is on every ad and enquiry" overstates what a website footer does. Suggest "so it is on the site and on every enquiry".

## Not tested

- Overlap with the fixed "Book a call" button and cursor dot in a headed browser (shot.mjs hides that chrome).
- The slide animation in motion (screenshots capture settled state only).
- VBA page content (unreachable).
- Screen reader output beyond the live-region text.
