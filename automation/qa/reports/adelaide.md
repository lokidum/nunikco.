# QA report: adelaide (city), /locations/adelaide/

Tester: independent QA. Date: 2026-11-21. Verdict: **pass with fixes**. No blockers found. Six should-fix items and several notes.

## 1. Automated checks

| Command | Outcome |
| --- | --- |
| `python3 automation/pages/build_demos.py --only adelaide` | exit 0. Script 11,469 of 24,576 bytes, stylesheet 9,685 of 12,288 bytes. Bundles at `demos/adelaide.min.js` / `.min.css` (repo root). |
| `node --test automation/pages/demos/adelaide.test.js` | 25 tests, 25 pass, 0 fail. |
| `python3 automation/pages/build.py --only adelaide --out _preview` | `built 1 of 1 pages`, exit 0, no PROBLEM lines. |
| `python3 automation/qa/check_site.py --overlay _preview --only adelaide` (also with `--warnings`) | 0 errors, 0 warnings, exit 0. No inbound-link error was reported either. |

Built head: title "Website Design Adelaide | From $1,250 | Nunik Co." (49 chars), description 153 chars, canonical `https://nunik.co/locations/adelaide/`, no robots noindex. Intro is 50 words, body 595 words, demo static about 730 words. No em or en dashes and no banned hype words in any of the page's files.

## 2. Browser runs (all under `_preview/_shots/adelaide/test/`)

| Run | Result | What the PNGs showed |
| --- | --- | --- |
| `std-360-light`, `std-360-dark` | exit 0, no console errors, 0 demo requests, no overflow, 0 small targets, 0 unnamed | Static: readable, one column, options wrap neatly, encoded message wraps inside its box, phone frame fits. Live: controls, colour-keyed message, link, encoded text and "Open WhatsApp" all fit. The static is 5,870 px tall at 360, so "Try it yourself" sits at the very bottom. |
| `std-1280-light`, `std-1280-dark` | exit 0, same clean checks | Two columns, choices on the left and message, link and phone on the right. Looks finished. Dark mode tokens work. |
| `std-320` | exit 0, no overflow, 0 small targets | Static clipped by the tool at 6,000 px (the element is 6,530 px). Live view fits at 320. |
| `nojs` (360, JS off) | exit 0, expected WARN that the run button does nothing | The whole static example is visible and reads top to bottom. Nothing is hidden. |
| `reduced360`, `h3-reduced` (1280 dark) | exit 0 | Renders the same. No motion problems. |
| `kb-trail`, `kb-flow` (keyboard only, 360 dark) | exit 0 | Enter on "Try it yourself" focuses the package group. Each radio group is one tab stop, arrows, Home and End work, then the name field, "Open WhatsApp" and the reset button. Enter on Open moves focus to "Send (simulated)". Enter on Send moves focus to the school card, which gets a visible ring. Shift+Tab goes back to Open. Close works the same way. No keyboard trap. Focus rings are visible in `kb-*` shots. |
| `hostile`, `hostile2` | 0 console errors, 0 demo requests, `demoRootRestored: true` | See section 3. |

Contrast: the only low result in every run is the shared "Worked example" eyebrow outside the demo root (4.21 to 1, estimated through a backdrop filter). It is not this page's to fix.

## 3. Hostile sequences

| # | Sequence | Result |
| --- | --- | --- |
| 1 | Type `<img src=x onerror=alert(1)>` into the name field | maxlength stops it at 20 characters. The message shows "Hi, it's img srcx onerrora." as text, no `<img>` in the DOM, alert never called. |
| 2 | Set the name to `<script>alert(2)</script><b>x</b>`, then Open, then Send | Shown as cleaned text in the message, the read-only text box and the sent bubble. 0 `script`/`b`/`img` nodes, alert count 0. |
| 3 | 5,000-character name (programmatic) | Cut to 20 letters, message 179 characters. |
| 4 | `@@@ ### 0412345678`, spaces only, a URL, an RTL override, emoji, CJK, Cyrillic, Arabic | Digits, symbols and the URL characters stripped ("httpsevilexamplex"). Only symbols or spaces give "Hi there.". RTL override and zero-width space removed. Emoji dropped. Non-Latin letters kept. |
| 5 | Every option at its extreme (ten, Manual, Somewhere else, Any day, empty name) | "Hi there. I'd like to book the ten-lesson pack in a manual car. My suburb isn't on your list, do you cover it? Any day suits me. What is your first available time?" 163 characters. This matches R2 to R6. |
| 6 | Click "Open WhatsApp" 15 times quickly | One phone, state "Open in WhatsApp, not sent". |
| 7 | Click "Send (simulated)" three times quickly | One sent bubble, state Sent, reply is `school_reply_other` (correct for Somewhere else). |
| 8 | After sending, change the package (an early input) | The hand-off and the school card close, the state goes back to composing and focus stays on the choice. |
| 9 | Open, Close, Open again | not_sent, then opened. The text box is read-only. |
| 10 | Open, then type into the name | The hand-off closes and the message updates (R13). |
| 11 | Reset while the hand-off is open, then Try again | The root is restored. The live view starts again from the defaults (Sam, five, Automatic, Marion). |
| 12 | Click the package 30 times, then reset and run 5 times in a row | Stable, one live region, one stage, no errors. |
| 13 | Delete the whole name | "Hi there." and 158 characters. The live region says the greeting changed. |

Network: in every run the only requests after load were the favicons. None came from the demo.

## 4. Spec comparison

- The static example matches `sample_run` value by value: inputs, $350 shown beside the package and kept out of the message, the 162-character message, link shape, encoded message, state Sent, the four checklist lines, the listed reply, the somewhere_else alternate message, its extra checklist line and reply, and the closed_without_sending state with "Nothing was sent, so the school sees nothing.".
- All 7 `test_vectors` re-run directly in Node through `compose()` match exactly: clean name, message, length, encoded text and checklist. The hand-counted lengths in the spec are correct.
- Inputs the unit tests do not cover (`logic-probe.mjs`): `null`, `undefined` and `123` give an empty name. Tabs and newlines collapse. A non-breaking space is trimmed. `'''---` is kept as a name, giving "Hi, it's '''---." (see finding N2). A decomposed "José" loses its accent (N2). Wrong-case or label-instead-of-key inputs throw a RangeError instead of composing a wrong message. `stateAfter` ignores send or close unless the state is opened.
- Interaction: the brief names "a package selector that composes a prefilled message the visitor can read before it would be sent". What was built is ticket-style package cards, a colour-keyed message composer, the encoded link and a simulated phone hand-off with Send and Close. It is visibly that shape, not a column of chips above a result card.

## 5. Contract audit (KIT.md)

The JS and logic source were grepped and read. There is no `innerHTML`/`outerHTML`/`insertAdjacentHTML`, `eval`, network, storage, cookies, timers, observers, `window.open`, `location`, `href` or `wa.me` in JS. Visitor input only reaches the page through `h()` text, `textContent` and `textarea.value`. Nothing runs before the button press. The static markup has no `hidden`, `aria-hidden`, inline style, form, script or links. Every class starts `dm-` and the only id is `dm-adelaide`. The `wa.me` text is a literal `<code>` with `<number>`. There are no phone numbers, emails, plates or real brands apart from WhatsApp, which is the subject. The school is "Example Driving School". Nothing in the demo goes beyond the spec, apart from the copy notes covered below.

## 6. Copy audit

- **Swap test.** "Working remotely" (30 minutes, ACST/ACDT) and "South Australia" (MDI licence, the automatic-only condition, Fair Trading Act, CBS, SBC) only work for Adelaide. The enquiry walkthrough is specific to driving schools. "Six questions" is mostly specific (WhatsApp, packages, suburb list, 301s), but item 1 ("Who will I deal with day to day") would read true on any city page. That is acceptable for one item. Pass.
- **CTA-removal test.** An owner leaves with a six-step WhatsApp flow, the link format, the reason to ask for car type in SA, and six questions for any provider. Pass.
- **RULES 2.** There are no implied clients for other industries. The client wording is covered in S1 below. The demo lede "the booking pattern used on one of our Adelaide driving school sites" was checked against the live adelaideconfidentdriving.com. It has a four-step widget (pathway, Automatic or Manual with the automatic-only note, suburb, timing) ending in WhatsApp, so "simplified version" holds.
- **RULES 3.** No SA rule is presented as national. The body's licence step names South Australia. There is no review gating and no health, legal or financial advice ("general information, not legal advice" appears twice).
- **RULES 4.** No dashes and no hype words. The headings are page-specific.
- **RULES 5.** The primary query "website design adelaide" is in the H1 ("Website design for Adelaide small businesses"), the intro ("Website design for an Adelaide business") and a heading ("Website design Adelaide: what we build..."). The intro answers the decision first ("Yes."). Title and description are within limits.
- **Copy and demo agree.** Both use the same six-step numbering (the demo labels 1 to 6 match the body's list), the same terms (pack, car type, pick-up suburb, learner) and the same example values.

## 7. Sources

| Sentence | URL | Status |
| --- | --- | --- |
| Adelaide is 30 minutes behind Canberra all year | dcj.nsw.gov.au definitions-of-time | Supported: AEST UTC+10 (ACT), ACST UTC+9.5 (SA). The page also gives AEDT UTC+11 and ACDT UTC+10.5, which covers the table's daylight rows. |
| Both move clocks on the first Sunday in October and first Sunday in April | act.gov.au public holidays and daylight saving | Supported: "begins at 2am ... first Sunday in October", "ends ... first Sunday in April", "the same as in New South Wales, Victoria, South Australia and Tasmania". |
| Daylight saving is observed in NSW, Vic, SA, Tas, ACT | nsw.gov.au daylight-saving | Supported. |
| Must hold a current MDI licence before training any driver for a fee or reward | sa.gov.au apply-for-an-mdi-licence | Supported, word for word. |
| Automatic assessment gives an automatic-only licence | sa.gov.au regulator-assessment | Supported. The page says "any part" of the assessment, which the copy slightly simplifies. |
| Fair Trading Act 1987 applies the ACL in SA | sa.gov.au consumer-law | Supported, word for word. |
| CBS administers the Fair Trading Act and licenses certain occupations | cbs.sa.gov.au/about-us | Supported. |
| SBC is a statutory authority working with small business across SA | sbc.sa.gov.au/about-us | Supported, word for word. The same page also lists dispute resolution (see S4). |
| wa.me link with prefilled text; international format without zeroes, brackets or dashes | faq.whatsapp.com/5913398998672934 | Supported. The page does **not** say the visitor can edit the prefilled text. |

Claims with no source entry: "The visitor can edit it" (body step 5, demo text box note) and "the booking calendar shows times in your zone" (intro, body section 1, about our own /book/ page). See N4.

## 8. Findings

### Should-fix

**S1. `content/adelaide.json`, FAQ 5: the page points at a client result it never states, and neither Adelaide project is presented.** The question asks "Will a new website bring me the Google clicks Adelaide Confident Driving Academy saw?" and the answer says "That figure is one site in one 28 day window". No figure appears anywhere on the built page, and Rams Driving Academy is never mentioned. The brief asks for "the two Adelaide projects" on this page, and they are the strongest answer to its buyer decision. Correct: state the fixed RULES 2 wording once, for example in this answer: "More than 150 clicks and 7,400 impressions from Google Search in the 28 days to 19 November 2026 (Search Console)". If client proof should not live in the body (FORMAT.md forbids restating clients in the body), the integrator needs to settle that conflict with the brief.

**S2. `content/adelaide.demo.html`: the static options look like working radio buttons but do nothing.** Each `li.dm-ad-opt` has a radio circle, a border and a filled "chosen" state. At 360 px, "Try it yourself" is about 5,800 px below the first option, so a phone visitor who taps "Manual" gets no response and no hint. Correct: one line near the top of the static (under the lede) such as "To change these choices, press Try it yourself at the end of the example". Alternatively, make the static options look like a read-only list (no radio circle) so they do not suggest they can be tapped.

**S3. `content/adelaide.demo.html`, lede: "Every choice on the left becomes part of the WhatsApp message on the right."** Below 900 px the layout is one column, so the choices are above the message, not to its left. Correct: wording that holds at every width, for example "Every choice becomes part of the WhatsApp message shown with it."

**S4. `content/adelaide.json`, FAQ 3: the question asks who handles "small business disputes" and the answer never says.** The SBC about-us page, already in sources, says the Commission provides dispute resolution. Correct: add a sentence such as "The Commission offers dispute resolution for small businesses." with its sources entry, or drop "and small business disputes" from the question.

**S5. `content/adelaide.json` FAQ 2 and `adelaide.body.html` "Six questions" item 3: "with no zeroes" misleads an Australian owner.** It copies WhatsApp's wording, but an Australian mobile always contains zeros. What it means is dropping the leading 0 (and any 00 or plus prefix) when writing the number in international format. Correct: "in international format (61, then the number without its leading 0), with no plus sign, brackets or dashes". Keep the WhatsApp source.

**S6. `demos/adelaide.css`: the colour key leans on two near-identical colours.** The Request part (`--accent`) and the Availability part (`--brand-tan`) are hard to tell apart in both themes (`parts/live-360-light_1.png`, `live-360-dark_1.png`), and the key uses colour alone. Correct: use a clearly different token for one part (for example `--teal` or `--brand-teal` for Availability), or add a second cue such as a small part number before each segment.

### Notes

**N1. `demos/adelaide.js`, `render()`: some labels do not fit their state.** The school card heading "6. Reply with two times: what the school sees" also shows in the opened and not_sent states. In the Somewhere else branch the reply's meta line still says "The school replies (example times)", but that reply contains no times. Suggest "The school replies (example)" when the suburb is Somewhere else.

**N2. `demos/adelaide.logic.js`, `cleanName` (spec R7 gap):**
- A name of only apostrophes or hyphens survives, giving "Hi, it's '." or "Hi, it's -.". Suggest treating a name with no letter as empty.
- Decomposed accents are stripped: "Jose" plus U+0301 becomes "Jose". Suggest `normalize('NFC')` before cleaning, or allowing `\p{M}`.

Both follow the spec literally, so the spec needs a decision.

**N3. `content/adelaide.json`, related[0]: "lists every city we work with" overstates.** The locations page has six city pages, and the studio works Australia-wide. Suggest "lists the city pages and how a call is planned across time zones".

**N4. Unsourced but low-risk claims:**
- "The visitor can edit it" (body step 5 and the demo text box note). WhatsApp's help page does not say this.
- "the booking calendar shows times in your zone" (intro and body). This is our own /book/ behaviour; confirm it on the live Cal.com embed.

**N5. `content/adelaide.json`, FAQ 4: "A small business website starts from $1,250."** This repeats the standard prices paragraph the build adds. It is in the FAQ, not the body, so it does not break the rule, but it is a duplicate.

**N6. Builder notes checked.**
- The body has six steps against the spec's seven; copy and demo agree, so this is fine.
- The bundles are within the 24/12 KB build limits.
- The shared eyebrow contrast (4.21 to 1, estimated) is outside this page.

## 9. Not tested

- A real screen reader. I checked the announcements and names through the accessibility checks only.
- Real touch devices and iOS Safari.
- The full static at 320 px beyond 6,000 px (the tool clipped it). The 360 px run of the same markup shows no overflow.
- Overlap with the fixed "Book a call" button, which the tool hides during captures.
