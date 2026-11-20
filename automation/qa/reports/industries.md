# QA report: industries (industries index)

Tester: independent QA pass, 2026-11-21. Preview: http://127.0.0.1:8080/_preview/industries/
Scratch files and PNGs: `_preview/_shots/industries/test/`

Verdict: **pass with fixes**. I found no blockers. There are three should-fix items, about copy repetition and readability, and a few notes.

## 1. Automated checks

| Command | Outcome |
| --- | --- |
| `python3 automation/pages/build_demos.py --only industries` | Exit 0. Script 13,958 of 24,576 bytes, stylesheet 8,828 of 12,288 bytes. No PROBLEM lines. |
| `node --test automation/pages/demos/industries.test.js` | Exit 0. 18 tests, 18 pass. |
| `python3 automation/pages/build.py --only industries --out _preview` | Exit 0, built 1 of 1. |
| `python3 automation/qa/check_site.py --overlay _preview --only industries` (also `--warnings`) | Exit 0. 0 errors, 0 warnings. |

My own Node probe (scratchpad `probe.mjs`) did the following:
- It checked all 10 `test_vectors`, the `sample_run` and both alternates against `run()`.
- It compared every option label and id, every route, every reason, `hub_lead`, `hub_place`, `hub_sentence`, the prompt and the question labels word for word against the spec.
- It fed in 18 odd inputs: `undefined`, `null`, `{}`, `"URGENT"`, `__proto__`, `toString`, `constructor`, an array value, a cross-branch q2, q3 without "other", q3 = "other", a markup string, and a q3 set alongside a niche q2.
- It also checked `choose()` with a bogus q1, a bogus q3, an unknown key and the same answer chosen again.

Result: 0 failures and nothing threw. Invalid values are ignored as R2 requires. The reachable counts are 18, 6, 10, 8 and 3, and they are consistent.

## 2. Browser runs (shot.mjs)

| Run | Exit | Notes |
| --- | --- | --- |
| 360 light, 360 dark, 1280 light, 1280 dark (static, then live) | 0 | No document or selector overflow, 0 of 4 controls under 44 px, 0 unnamed, 0 hidden. One low-contrast flag on the site's "Worked example" eyebrow outside the demo (4.21, estimated because of the backdrop filter). Not demo markup. |
| 320 light | 0 | No overflow. The board tiles wrap cleanly and the count drops to its own line. |
| 360, JS off | 0 | Expected WARN that the run button does nothing. The static example reads fully: tree, chosen answers, result card with a link, board, other routes and the note. |
| 360 light, reduced motion | 0 | Same as the standard run. The only transition is on the tiles, and the kit turns it off. |
| Keyboard (kb2.json, 360 dark) | Exit 1 only because of my own redundant steps 21 to 24, which ran after the demo had already been restored. | Path checked: Enter starts the demo and focuses the first q1 radio. Enter selects it. Tab reaches q2. ArrowDown selects Water and shows the Plumbing result, count "1 of 18". End selects Something else and q3 appears. Tab reaches q3. ArrowRight selects venue and shows the Hospitality hub result. Tab reaches the result link, then Start again, then Show the worked example again. Enter restores the example with focus on Try it yourself. Final `demoRootRestored: true`. The focus ring was visible on every control (2 px accent). No keyboard trap. |
| Hostile sequences (hostile.json, 360 light) | 0 | 0 console errors, 0 exceptions, no request from the demo (only favicons). Details below. |
| Live region (sr.json, 1280 light) | 0 | Announcements: "Question 2 is open. 6 pages still possible. Choose one answer to continue." / "Question 3 is open. 3 pages still possible..." / "Read Automotive first, after 3 questions." |

What the PNGs show:
- **Static 1280:** the tree with a dotted rail sits on the left and the board of 18 pages on the right, with Plumbing filled and the others struck through. The "Other routes" card spans the full width. It looks tidy.
- **Static 360:** all of the above in one column, 4,565 px tall. The "Other routes" card is a dense block of text (see finding 2).
- **Live:** question nodes on the rail with radio choices and a "Choose one answer to continue" prompt node. The result card appears in the rail with Start again.
- **Themes:** dark and light both read well. The struck-through tiles stay legible.

### Hostile sequences

1. Every q1, then every q2 niche clicked in turn. Each gives the correct page and reason: Electrical, Towing, Car Detailing, Travel Agencies.
2. Quote, Something else, venue gives Hospitality. Then changing q1 to urgent clears q2 and q3 and removes the result; the count goes to 6 of 18.
3. Urgent, Water, then urgent again: no-op, and the result stays (as the builder reported).
4. 50 rapid clicks alternating q1, then Something else, then 30 rapid q3 clicks. The final state is consistent (reservation, other, vehicle: Automotive, "ready to pick a time"). No errors.
5. Start again mid-run (q3 open): back to q1 only, 18 of 18.
6. Run to Pest Control, Start again, run it again: same result.
7. Something else, q3 = vehicle, then q2 changed to Water: q3 is removed and the result is Plumbing. Something else again: q3 is empty and no result.
8. Reset mid-run, then Try it yourself again: a fresh start with no stale state.
9. Run and reset toggled 20 times: ends live, with a single live region (no duplicates).
10. Pasting markup: there is no text field on this demo, so nothing can be pasted. The logic ignores a markup string passed as an answer. All visitor-visible text is set through `h()` as text.

## 3. Contract audit (industries.js, industries.logic.js, industries.css, demo.html)

None of the following appear:
- fetch, XHR, storage, cookies, eval or innerHTML
- timers, observers or listeners before the press (only `mount`)
- tel:, mailto: or WhatsApp links, or location changes
- absolute URLs, `hidden`, inline styles, `<form>` or `<a href="#">`
- phone numbers, emails, plates or brands
- em or en dashes

The CSS uses only tokens plus `#fff` on the accent background, and every selector is scoped. The result links are plain relative links to site pages, as R8 requires. Every reason text matches what the sibling pages' `workflow.json` say their demos do (I checked all 18 `demo_name` and `interaction` values).

## 4. Copy audit

- **Primary query** "websites and automation by industry": it is in the intro ("This page sorts websites and automation by industry") and in an H2 ("Websites and automation by industry, sorted by first contact").
- **Head and intro:** title 47 characters, description 149, intro 55 words, body 558 words.
- **Buyer decision:** the intro's first sentence answers it ("Match the setup to the first thing your customer does...").
- **No FAQ**, as the brief asks. No FAQPage in the schema.
- **RULES.md sections 2 to 5:** no prices, GST, founder, ownership, lock-in or client claims anywhere in the body or demo. No hype words, no 24/7 and no guarantees. No dashes. Nothing on review gating, and no state rules.
- **Swap test:** not really applicable to an index. The arrival table and the per-niche one-liners are specific to this site's pages. "When one business gets all three kinds of customer" and its four steps are the most generic part, but they are tied to the three arrivals.
- **CTA-removal test:** passes. An owner still leaves with the three-arrival table, a four-step plan for mixed businesses and six questions to ask any provider.
- **Copy and demo agree:** same arrivals, same groupings (mechanics and pest control under reservation, towing under urgent), and the same reason texts.

## 5. Sources

`industries.sources.json` is `[]`. There are no URLs to fetch.

I looked for unsourced industry claims and found none that need a source. Every route is labelled "our own judgement" (R9, the lede and the result line). Every reason describes another page on this site, not an industry fact. "Many businesses do" (get all three kinds of customer) is a mild generalisation, not a statistic.

## Findings

1. **should-fix (copy):** `industries.body.html` lists the same 15 niche pages twice in the same three groups. The first time is the "Pages to read" column of the "Three arrivals" table. The second is the whole "Websites and automation by industry, sorted by first contact" section. The demo board and the generated hub cards list them again. Fix: keep one of the two. For example, drop the table's "Pages to read" column and keep the per-page one-liners, which carry the reasons.
2. **should-fix (demo readability):** in `industries.demo.html` the first "Other routes" bullet ("None of the listed jobs fits. An example business that quotes first answers...") is one paragraph of about 110 words. It quotes three options and a full reason inline and runs about 1,000 px tall at 360 px. Fix: split it into a short ordered list (answer 1, answer 2, Question 3 and its three options, result with link).
3. **should-fix (heading):** the built page shows the default H2 "Related pages". RULES section 4 asks for page-specific headings. Fix: add `related_heading` to `industries.json`, for example "Other ways into the same routes".
4. **note:** at 360 px the board sits below the question tree. Answering strikes tiles and changes the count out of view (the live region does announce it). The builder's "beside the tree" holds only from 900 px. You could consider a one-line count next to the prompt on narrow screens.
5. **note:** labels are inconsistent: "massage" (table), "Massage therapy" (list) and "Massage Therapy" (demo, spec). The Title Case comes from the spec labels.
6. **note:** "A plumber takes a burst pipe call on Tuesday and a bathroom renovation enquiry on Wednesday." is a hypothetical, not a story. It is acceptable, but reads closer to the narrated style RULES section 1 discourages.
7. **note:** the demo stylesheet is 8,828 bytes. That is under the 12 KB hard limit but above the roughly 8 KB guidance in KIT pitfalls.
8. **note:** the result links point to production paths (for example `/industries/trades/plumbing/`), as the spec requires, so in the preview they leave the `_preview` prefix.
