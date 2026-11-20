# QA report: massage-parlours (niche)

Preview: http://127.0.0.1:8080/_preview/industries/hospitality/massage-parlours/
Tester: independent. Branch: national-rebuild. No page, demo or shared file was edited. Scratch output in `_preview/_shots/massage-parlours/test/`.

**Verdict: pass with fixes.** The demo is solid: logic matches every spec vector and the sample run, there are no console errors and no network requests, the keyboard path works, and the example restores. The problems are in the copy: one heading that miscounts, an intro over the word limit, two unsourced industry statements in the FAQ, a source entry that quotes a sentence that does not exist, and body steps that drift from the spec.

## 1. Automated checks

| Command | Outcome |
| --- | --- |
| `python3 automation/pages/build_demos.py --only massage-parlours` | exit 0. Script 11,785 of 24,576 bytes, stylesheet 9,938 of 12,288 bytes. No PROBLEM lines. Bundles are at `demos/massage-parlours.min.js/.min.css` (repo root `demos/`). |
| `node --test automation/pages/demos/massage-parlours.test.js` | exit 0. 26 tests, 26 pass. |
| `python3 automation/pages/build.py --only massage-parlours --out _preview` | exit 0. "built 1 of 1 pages", no PROBLEM lines. |
| `python3 automation/qa/check_site.py --overlay _preview --only massage-parlours` (also `--warnings`) | exit 0. "0 errors, 0 warnings". Not even the inbound-links error. |

Canonical in the built page: `https://nunik.co/industries/hospitality/massage-parlours/`. Title 55 characters, description 148. Schema: Service, ProfessionalService, FAQPage (5 Q&A), BreadcrumbList.

## 2. Browser (shot.mjs)

Every run exited 0 unless noted, with 0 console errors, 0 uncaught exceptions and 0 requests from the demo ("network after load: 2 requests (0 from the demo)").

| Run (`--out`) | What the PNGs show |
| --- | --- |
| `std-360-light`, `std-360-dark` | Static (360x4917): one column, no overflow. The menu note, the five-row input `dl`, the health notice, the "If the client chooses differently" card with the dashed zero-result box, then "2 of 7 example treatments stay.", the gate key and seven rows in menu order. Deep tissue and Neck stay (solid accent border, filled 1 and 2), and Neck shows the hand-off block. Removed rows are dashed, with a crossed gate box. Everything is readable in both themes. Live (360x3278): radio chips for pressure and length, three switch buttons with square tick marks, then the result list with "Book this" ghost buttons. No clipping. |
| `std-1280-light`, `std-1280-dark` | Two columns from 900 px: inputs and alternates on the left, the result list on the right. The pill and the gate row sit on the right of each row header. Clean, and nothing overlaps. |
| `std-320-light` | No horizontal overflow. "Unwind (light to medium pressure)" and "Low-sensory room (quiet, soft light)" wrap inside their chips. Everything is legible. |
| `nojs` | The static example reads top to bottom with JS off, identical to the JS-on static. Expected WARN: the run button does nothing. |
| `rm` (reduced motion, light) | Same as the standard run. No motion is involved. |

Automated checks at every shot: no document or selector overflow, 0 of 16 controls under 44 px, 0 unnamed controls, 0 hidden elements with content. The only low-contrast item is the site's own "Worked example" section eyebrow outside the demo root (span.t-accent: 4.21 in light, 4.07 in dark, estimated because of a backdrop filter). That is a shared style, not this page's to fix.

The page was not checked in a real headed browser for overlap with the fixed "Book a call" button or the cursor dot. The captures hide that chrome.

### Keyboard (`kb`, `kb2`)
- Focus on "Try it yourself", then Enter: the demo goes live and focus lands on the checked "Firm pressure" radio.
- ArrowUp selects Unwind. Tab moves to the length group, and ArrowLeft twice selects 20 minutes. Result: "0 of 7 example treatments stay." with two loosen buttons.
- Tab goes through the three switches, then to "Change the length: 3 would stay.". Enter makes it 3 of 7, the length shows "Any length", and focus moves to the count.
- Tab to "Book this: Relaxation massage", then Space: the hand-off with no length shows and takes focus (tabindex -1).
- Tab reaches "Show the worked example again". Enter restores the example and focus returns to "Try it yourself".
- The toggle focus ring is a 2 px solid accent outline, visible in the `kb-toggle` and `kb-zero` shots.
- `demoRootRestored: true`. A second press after reset starts from defaults again (2 of 7, toggles off, no hand-off).
- No keyboard trap. Tab order: goal group (1 stop), length group (1 stop), 3 switches, loosen buttons, Book buttons, reset.

### Hostile sequences (`hostile`, `hostile3`)
1. "Try it yourself" clicked 3 times in one tick: 1 reset button, 1 stage, live. OK.
2. All four goal options cycled 25 times, Step-free toggled 25 times, and the length cycled 40 times: the final state matches the logic (One area only, 45, Step-free gives 2 of 7). OK.
3. Every option at an extreme (Firm, 20, all three access needs on): 0 of 7, "Change the length: 1 would stay. / Change low-sensory room: 1 would stay." Correct by hand.
4. One area only, 20, all access needs on: 0, "length 2 / low-sensory 1". Correct.
5. No preference, 90, all access needs on: 0, "length 2 / fully clothed 2" (the tie keeps filter order). Correct.
6. Book Neck, then Book Deep: only one hand-off shows at a time and it switches correctly.
7. Book a row, then change an earlier input (goal): the hand-off clears and the list re-sieves. OK.
8. Book under "Any length": handoff_no_length shows "You pick a length there: 60, 90 minutes." OK.
9. Zero result, then a loosen button pressed twice quickly (the second press lands on a detached node): no error. The state ends with the length set to Any. OK.
10. Loosen "the pressure or focus choice": the goal radio visibly moves to "No preference". OK.
11. Book, then reset, run, reset, run, reset in one tick: the root ends in its static class, the run button is present, and `demoRootRestored` is true. 1 live region, never duplicated.
12. Markup injection: the demo has no text field at all (0 `input`, `textarea` or contenteditable), so there is nowhere to paste. In Node, `match({goal:'<img src=x onerror=alert(1)>', duration:'<b>'})` normalises to "any" and the value never reaches the output. The DOM is built with `h()`, which sets text only. OK.
13. Prototype keys (`goal:'toString'`, `duration:'constructor'`, `'hasOwnProperty'`, arrays): all treated as "any". OK.

No console errors and no demo network requests in any sequence.

### Spec comparison
- Static vs `sample_run`: the inputs (Firm pressure, 45 minutes, three toggles off), the summary "2 of 7", both stays with "Length: 45 minutes" and two reasons each, all five removed reasons word for word, `handoff_if_neck_pressed` word for word, the `tick_fully_clothed` alternate and the `zero_results` alternate ("Change the length: 3", "Change the pressure or focus choice: 1") all match.
- Live vs the 8 `test_vectors`: all pass in the unit tests and through the DOM (firm_45 by default, relax_20_zero by keyboard).
- Extra Node probes beyond the tests: area 20, relax 90 with step-free, all access needs with no goal, firm with clothed and low-sensory, relax 60 with clothed (0, "fully clothed 2 / length 1"), area 60 with clothed (0, "length 3 / fully clothed 1"). All checked by hand and correct.
- Exhaustive search over 192 combinations: 56 empty results, every one with a single fix. That confirms the builder's claim that `no_single_fix` cannot be reached with this menu.
- Interaction: a sieve list. All seven rows are always shown, each with a Stays or Removed pill, a five-box gate trace and a plain reason. That is the brief's "filter matcher that narrows a list of treatments and explains why each one stays", and it is not a column of chips above one result card.

## 3. Contract audit (KIT.md)
- Searched the demo JS, logic, CSS and static HTML for: fetch, XMLHttpRequest, sendBeacon, WebSocket, EventSource, `import(`, storage, cookie, gtag, dataLayer, `window.open`, location, tel, sms, mailto, WhatsApp, innerHTML, eval, Function, setTimeout, setInterval, observers, requestAnimationFrame, raw addEventListener, href, http. **No hits.**
- No timers or listeners before the press: `mount()` only.
- Colours come from tokens only (`#fff` is used only on an `--accent` fill). Nothing is fixed or sticky, and no z-index is set.
- Static: every class starts with `dm-`, there are no ids, nothing is hidden, and there is no form, script or inline style. The example data is clearly made up ("Example Massage Studio", "Exampleton"). No phone numbers, emails or brands.
- The demo states no industry facts. The menu note labels the whole menu as invented.

## 4. Copy audit
- **Swap test.** Most of the page is specific to massage: pressure, staying clothed, low-sensory rooms, keeping health details out of the form, Ahpra, natural therapies. Two parts would read true for any appointment business:
  - The FAQ "Do I need a booking tool as well as a website?".
  - The first two questions under "Booking tool checks" (own lengths and therapists per treatment; hiding a treatment from online booking).
- **CTA-removal test.** Passes. The flow, the "Have ready / Why / What to check" table and the booking-tool questions are all usable without contacting the studio.
- **RULES 2.** No implied clients, testimonials or results. Prices are not restated in the body.
- **RULES 3.** Two FAQ statements have no source (see the findings). No review gating, no health claims, no em or en dashes, no banned hype words.
- **RULES 5.** The primary phrase "massage therapy website design" is in the intro and in the first body heading. It is also in `build_heading`, so it appears in two headings. The intro is 61 words (the limit is 60). The H1 comes from the brief.
- **Links.** Parent hub, salons, restaurants, cleaning, /services/automation/ and a research article are all linked. The research link is "Why trades businesses lose clients before the first call", which is a weak fit for a massage page.
- **Copy vs demo.** The demo follows the spec. The body's seven steps do not: they are renumbered and merged, they drop spec step 6 (confirmation and consent to text), and step 1 claims something the static example does not show (see the findings).

## 5. Sources

| # | URL | Status | What the page says |
| --- | --- | --- | --- |
| 1 | ahpra.gov.au/Registration/Registers-of-practitioners.aspx (16 professions) | supported | It lists exactly 16 professions under "registered to practise in Australia in the professions below". Massage is not among them. It names no count, but the list has 16 entries. |
| 2 | same page (complaints about unregistered practitioners) | supported | "...contact the relevant healthcare complaints organisation in your state or territory. They also manage complaints about other people working in healthcare that are not registered health practitioners (such as nutritionists, masseuses, ...)". |
| 3 | health.gov.au natural therapies review | supported | "Since 1 April 2019, private health insurers have not been able to offer cover for these natural therapies:" followed by 16 therapies, without massage. Page last updated 1 June 2026. |
| 4 | Cliniko, set up appointment types | supported | "Choose which practitioners will offer this appointment type"; "Display this appointment type in online bookings (or not!)". |
| 5 | Cliniko, custom online bookings URL | supported | "Please note this is currently an advanced workaround."; "Online bookings will need to be enabled for this to work." |
| 6 | ACMA fact sheet PDF (evidence of consent, liability) | supported | "You must be able to produce the evidence of consent if asked by the ACMA."; "Your business is liable, and you cannot outsource your risk." |
| 7 | same PDF (a reminder may be promotional) | supported | "If your message offers, advertises or promotes a product or service, it must comply with spam laws." |
| 8 | OAIC guide to health privacy, introduction | supported, via search only | A direct fetch returned HTTP 403 (also with curl). A web search lists the page under that title, and its result text says the guide is "written to help health service providers comply with their existing obligations under the Privacy Act 1988". |
| 9 | ACMA PDF (workflow step 6: "stop option actioned within five working days") | supported by the PDF, but the sentence is not in the workflow | The PDF says the unsubscribe "is actioned within 5 working days". The workflow's step 6 never mentions a stop option or five working days, so this entry sources a sentence that does not exist. |

Factual claims with no source entry:
- FAQ: "Cover depends on the fund, the policy and how the fund recognises you as a provider." / "...that does not mean every massage is paid."
- FAQ: "If you do collect health details online, they are sensitive." (This is a Privacy Act fact. It needs an OAIC source or a rewrite as a question.)

## Findings
1. **blocker, copy:** two unsourced industry statements in the FAQ. See the sources section above.
2. **should-fix, copy:** the `body.html` heading "Six questions about lengths, links and consent for a booking tool" sits over a list of 5 items.
3. **should-fix, copy:** the intro is 61 words. RULES 5 sets 40 to 60.
4. **should-fix, copy:** the body's flow differs from the workflow spec's steps.
   - Body step 6 merges spec steps 5 and 6.
   - Spec step 6 (confirmation; a reminder only with consent to text; no consent means email and screen only) is missing.
   - Step 1's failure path says "the full menu with lengths and access facts is still on the page". The static example does not show lengths for treatments removed on the goal check, or show any low-sensory facts.
5. **should-fix, sources:** source entry 9 cites a workflow sentence that does not exist. Either add the five working days line to step 6's failure path, or delete the entry.
6. **should-fix, copy:** the swap test fails for FAQ 5 ("Do I need a booking tool as well as a website?") and for booking-tool questions 1 and 2. They need detail only massage has (for example lengths per therapist, a room with a step, clothed treatments).
7. **should-fix, shared registry:** the slug and canonical URL are `/industries/hospitality/massage-parlours/`. In Australian usage "massage parlour" is often read as adult services, and the page never uses the term. That clashes with the "massage therapy" positioning and could draw the wrong searches. This is a registry (`pages.json`) decision.
8. **note, copy:** the primary phrase appears in two headings (the body section 1 title and `build_heading`). "Massage therapy website design: from search to a booked length, in seven steps" reads as keyword-stuffed. The body heading could drop the phrase, since `build_heading` already carries it.
9. **note, copy:** the related research article is about trades businesses.
10. **note, demo:** at 360 px the result list starts about 600 px below the pressure chips, so a phone visitor does not see a change happen. Changes are announced through the live region. An optional fix is a one-line count next to the controls.
11. **note, demo:** in the live view, removed rows drop their summary (the static rows keep it). The builder declared this.
