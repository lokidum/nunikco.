# QA report: restaurants (niche)

Page: `/industries/hospitality/restaurants/`, previewed at `http://127.0.0.1:8080/_preview/industries/hospitality/restaurants/`.
Verdict: **pass with fixes**. The logic, the live walk and the static example are correct against every spec value; one KIT design rule is broken (phone frame width) and several copy and source points need fixing.

## 1. Automated checks

| Command | Outcome |
| --- | --- |
| `python3 automation/pages/build_demos.py --only restaurants` | exit 0; script 15279 of 24576 bytes, stylesheet 9368 of 12288 bytes; no PROBLEM lines |
| `node --test automation/pages/demos/restaurants.test.js` | exit 0; 25 tests, 25 pass |
| `python3 automation/pages/build.py --only restaurants --out _preview` | exit 0; built 1 of 1 |
| `python3 automation/qa/check_site.py --overlay _preview --only restaurants` (also with `--warnings`) | exit 0; 0 errors, 0 warnings |

Built page: title 54 chars, description 157 chars, canonical `https://nunik.co/industries/hospitality/restaurants/`, H1 from the brief, intro 54 words. No em or en dashes in any of the page's files. No banned or hype words.

## 2. Browser runs (all under `_preview/_shots/restaurants/test/`)

| Run | Exit | What it showed |
| --- | --- | --- |
| `std-360-light`, `std-360-dark` | 0 | No overflow, 0 small targets, 0 unnamed. Static is 6193 px tall at 360 (clipped at 6000 by the tool). Static reads cleanly: intro + 8 chosen values, four phone screens each with its running count, result card, route table, "If something is different" list, example-values note. Live: tap counter card, phone on Map listing, settings column. Dark theme legible. |
| `std-1280-light`, `std-1280-dark` | 0 | Static: four phones in a 2x2 grid, result and route table side by side. Live: counter + phone left, settings right. No clipping or overlap. |
| `std-320` | 0 | No overflow; static 6985 px tall. |
| `nojs` (360) | 0 | Static example complete with JS off (expected run-button WARN). |
| `reduced` (360 light) | 0 | No problems. |
| `kbtrail`, `kb` (keyboard only) | `kb` exit 1 only from my own off-by-one expectation (Tab landed on 8:30 pm instead of Confirm); trail confirms every control is reachable | Enter on Try it yourself focuses Reserve; Tab/Enter walks Menu, Book a table, party 4, 7:30 pm; focus ring visible on 7:30 pm in `kb-booking`; counter read "So far 4 taps" with strip "Map listing: 1, Menu: 2". Choice groups take one tab stop each. Reset via keyboard: focus returns to Try it yourself, `demoRootRestored: true`. No trap. |
| `hostile` (360 dark) | 0 | 0 console errors, 0 network requests from the demo, `demoRootRestored: true` at end. Details below. |
| `w1280`, `w360` | n/a | Measured phone widths: static phones **336 px** at 1280 (live phone 320 px); 278 px at 360. |

Measured contrast: the only low-contrast item is the site's own "Worked example" eyebrow (4.21 light, 4.07 dark, estimated, backdrop filter), which is shared chrome, not this page.

## Hostile sequences

| # | Sequence | Result |
| --- | --- | --- |
| 1 | Sample run by clicks: Menu, Book a table, 4, 7:30 pm, Confirm | Total 5; strip Map listing 1, Menu 2, Booking 5; parts 2/0/1/0/1/0/1; A 4 fewest, B 5, C 6; saved 1. Matches sample_run. |
| 2 | Walk it again, Reserve, 2, 7:30, Confirm (run twice) | Total 3, saved 0. Matches vector 2. |
| 3 | Stepper, route B, + pressed 12 times, Send group enquiry | + disabled at 8 after 6 presses; total 9, enquiry, A 8 fewest. Matches vector 5. |
| 4 | Start again, - pressed 5 times | Disabled at 1 after one press; total 5. |
| 5 | +, +, -, - | Counter shows 2 (no charge for the round trip), as disclosed. |
| 6 | Change a setting mid-walk on the booking screen | Restarts on Map listing, "So far 0 taps". |
| 7 | Route C, stepper to 6, Another day, typed details | Total 12, A 10, saved 2. Matches vector 3. |
| 8 | Route A + allergen question + link | Confirm disabled until Menu, Allergen information, Back to booking; total 7, B 6 fewest. Matches vector 4. |
| 9 | Allergen not on site + question, stepper to 1 | Total 5, unresolved pill shown. Matches vector 6. |
| 10 | Route C, row 7, Another day, typed, allergen link | Total 9 enquiry, B 8 fewest. Matches vector 7. |
| 11 | Party 8, Another day, Tonight, 3 (group then back under limit) | Time row reappears, Confirm disabled until a time and fields are tapped. Counter adds 1 for four visible taps (rule count, disclosed). |
| 12 | Reset mid-walk, restart, 15 rapid Menu/Book clicks, 20 rapid Start again | No errors; stale buttons absent; state consistent; final reset restores markup and focus. |
| 13 | Paste markup into a text field | Not applicable: the live view has no text inputs (Name and Mobile are simulated tap buttons). `h()` sets text only; no `innerHTML` in `restaurants.js`. |

Node, inputs the tests do not cover: party "0", "9", numeric 4, null, missing keys and a markup time all return an error, not a count. All 2304 input combinations: running count ends on the total, saved never negative; max 14, min 3; no ties for fewest. Route A + group + allergen: 11 taps, B best (10).

## 3. Contract audit

No fetch, XHR, storage, timers, observers, `addEventListener`, `innerHTML`, `eval`, links, `window.open` or location changes in `restaurants.js` or `restaurants.logic.js`. No phone numbers, emails, plates or brands. Static markup: no hidden, no inline style, no form or script, classes `dm-`, ids `dm-restaurants`. Static demo facts are all from the spec. Breach: static phone frames are 336 px wide (`.dm-rs-mini{max-width:21rem}`), over KIT's 320 px cap.

## 4. Copy audit

- Swap test: passes. Allergen information, party limit and group enquiry, covers, reservation book, Reserve vs Menu on the listing are specific to restaurants. The "What we build" note would read nearly the same for a hotel with "rooms" in place of "menu", but it is short and names the menu.
- CTA-removal test: passes. The owner leaves with the six-step path, a have-ready table and seven provider questions.
- Implied clients, prices, review gating, advice: none found. No prices restated.
- Primary query "restaurant website design" is in the intro and in **two** H2s.
- Intro answers "as few taps as your booking system allows" rather than a count.
- Copy and demo describe the same steps, terms and values (party 2 and tonight defaults, limit 6, routes 1/2/3 taps).

## 5. Sources

| URL | Status | Note |
| --- | --- | --- |
| support.google.com/business/answer/6218037 (single menu link, booking links) | supported | "You can add a single link that helps customers" check a menu; "up to 10 links per category" including make a reservation. |
| same (preferred link) | supported | "set a preferred link at the top of your links as Business preferred". |
| foodstandards.gov.au allergen-labelling | supported | Unpackaged or no-label food: information "must be displayed with the food" or "can be requested from the supplier". |
| health.wa.gov.au Food-allergen-declarations ("a matter for your state or territory food authority") | not supported | The WA page says "Local government enforcement agencies and authorised officers are responsible for ensuring compliance"; it does not say this is a matter for a state or territory food authority. |

Claims without a source entry: the FAQ repeats the Google and FSANZ claims (sources list only `"where": "body"`). These are covered by the same URLs, but the entries should list the FAQ too.

## Findings

1. **blocker**, `automation/pages/demos/restaurants.css`: `#dm-restaurants .dm-rs-mini{width:100%;max-width:21rem}` makes the four static phone frames 336 px wide at 1280 (measured). KIT.md: "A phone frame is at most 320 px wide." Fix: `max-width:20rem`.
2. **should-fix**, `automation/pages/content/restaurants.sources.json` and body/FAQ: the WA Health source does not support "How that applies to your venue is a matter for your state or territory food authority" (WA puts enforcement with local government). Fix: reword to "your state or territory food authority or your local council" and cite a page that names the enforcing agencies, or rewrite as a question to ask without the claim.
3. **should-fix**, `restaurants.workflow.json` messages, copied into `restaurants.demo.html` and the live view: "your table for 4 on Tonight at 7:30 pm" and "a table for 6 on Another day". These read as broken English to a diner. Fix in the spec first: e.g. `day_label` "tonight" / "on another day" with the template "your table for {party} {day_label} at {time}", then update the static and the tests.
4. **should-fix**, `automation/pages/demos/restaurants.js` `drawCounter`: `(at === last ? 'Total ' : 'So far ') + n + ' taps'` shows "So far 1 taps" after the first tap (seen in the `kb` run). Fix: singular for 1.
5. **should-fix**, `restaurants.json` / `restaurants.body.html`: the primary query opens two H2s ("Restaurant website design: the taps from map listing to table" and "Restaurant website design: what we build around the menu and the booking"). RULES.md 5 says one section heading, no repetition. Drop it from `build_heading`.
6. **should-fix**, `restaurants.json` intro: the first sentence does not answer the buyer decision ("How many taps?") with a count, and "restaurant website design is mostly the work of counting them" overclaims. Fix: lead with the example's answer, e.g. "In the example, a Reserve button gets a party of 2 to a confirmed table in 3 taps, and a menu-first route adds one."
7. **note**, `restaurants.demo.html`: the static is 6193 px tall at 360 and 6985 px at 320. It is complete and readable, but long on a phone.
8. **note**, `restaurants.js`: the live counter counts by rule, not by tap. Pressing 8, Another day, Tonight, 3 shows +1; plus-plus-minus-minus shows 0. This follows R3, R4 and R11 and was disclosed. A visitor may still read it as a miscount; a hint such as "counted as the fewest taps for your final choice" would help.
9. **note**, `restaurants.js`: on the Map listing, before the diner taps anything, the strip already shows route B's screens (Menu) because the default entry is B.
10. **note**, `restaurants.demo.html`: the "allergen question unresolved" item ends on the pill with no full stop.
11. **note**, `restaurants.sources.json`: the FAQ restates the Google and FSANZ claims; the entries list only `"where": "body"`.

## Not tested

- Overlap with the fixed Book a call button and cursor dot in a non-headless browser.
- Screen reader speech (only the `api.announce` text was read).
- Markup paste: there are no text inputs in this demo.
