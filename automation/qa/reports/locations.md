# QA report: locations (Call-window planner)

Tester: independent QA. Preview: http://127.0.0.1:8080/_preview/locations/. Scratch output: `_preview/_shots/locations/test/`.

Verdict: **pass with fixes**. The demo is solid: logic, keyboard, restore, theming and 320/360 px layouts all hold, and there are no console errors and no network requests from the demo. What needs fixing is in the copy, the sources and the metadata.

## 1. Automated checks

| Command | Outcome |
| --- | --- |
| `python3 automation/pages/build_demos.py --only locations` | exit 0. Script 12,281 of 24,576 bytes, stylesheet 9,082 of 12,288 bytes. Bundles written to `demos/locations.min.js` and `.min.css` (repo root). |
| `node --test automation/pages/demos/locations.test.js` | exit 0. 30 tests, 30 pass. |
| `python3 automation/pages/build.py --only locations --out _preview` | exit 0. Built 1 of 1, no PROBLEM lines. |
| `python3 automation/qa/check_site.py --overlay _preview --only locations` (also with `--warnings`) | exit 0. 0 errors, 0 warnings. |

Built page: the title is 54 characters, the description 155, and the canonical is `https://nunik.co/locations/`. The page has no en or em dashes. JSON-LD has CollectionPage and BreadcrumbList.

## 2. Browser runs (shot.mjs)

| Run | Exit | What I saw |
| --- | --- | --- |
| std 360 light (static + live) | 0 | Static is 5,445 px tall and reads cleanly in one column. The rulers stagger onto two rows and stay legible. Bands line up with their times (studio 37.5 to 70.8 percent, overlap 50 to 70.8 percent). Live: the controls stack, the clock card shows the weekend line (today, 21 Nov 2026, is a Saturday), and nothing overflows. |
| std 360 dark | 0 | Live view looked fine in my own dark capture (`part-cols-360-dark`). The grey studio band reads on the dark track. |
| std 1280 light / dark | 0 / 0 | Static: two columns, clean. Live 1280 dark: controls in three columns, chart left, result and table right. Good. |
| std 320 light / dark | 0 / 0 | Static is clipped at 6,000 px by the tool (the element is 6,361 px tall). I captured sections separately: no overflow. "2027-13-45" and "2020-01-01" wrap at their hyphens, which is ugly but readable. |
| no-JS 360 | 0 | Full static example, top to bottom. The expected WARN said the run button does nothing. |
| reduced motion 360 light | 0 | No problems. |
| keyboard (`kb.json`) 360 light | 0 | Enter on "Try it yourself" focuses WA. ArrowLeft selects NT. Tab into the date and type 18012027. 2 Tabs reach the hours, and ArrowLeft selects 8:00 to 16:00, giving an overlap of 9:30 am to 5:00 pm Canberra and 8:00 am to 3:30 pm Darwin (matches the vector). Tab reaches the reset button, Enter restores, focus returns to "Try it yourself", the ring is visible, and `demoRootRestored: true`. No keyboard trap. |
| hostile (`hostile.json`) 360 dark | 0 | See section 3. 0 console errors, 0 requests from the demo, `demoRootRestored: true`. |

Contrast: in every run the only low result is the template's "Worked example" eyebrow outside the demo (estimate 4.07, needs 4.5). No small targets and no unnamed controls.

## 3. Hostile sequences

1. Empty date: the R13 error shows in place of the results and under the field, with no chart. It is announced.
2. 2019-12-31: error. 3. 2036-01-01: error. 4. 2035-12-31 and 2020-01-01 are accepted (boundaries inclusive) with correct results.
5. Pasting `<img src=x onerror=alert(1)>` into the date: the browser rejects it (value `''`) and the demo shows the R13 error. The demo has no free-text field, so markup cannot reach the page.
6. Empty date, then a state change to ACT: the error stays. Then a valid date (Sat 3 Oct 2026): ACT view, only the Canberra clock, "You are in Canberra, so there is no gap.", weekend line.
7. DST start, Sun 4 Oct 2026, ACT: UTC+11 (correct, the change is at 2 am that day).
8. WA with 10:00 to 18:00 on 4 Oct 2026: 1:00 to 5:00 pm Canberra, "Narrow window 4 hours". The SVG rects are 540/480, 780/480 and 780/240 (correct).
9. 60 rapid clicks across every radio, then 40 on SA: the final state is consistent (SA, 30 minutes, UTC+10:30 daylight saving). No errors.
10. Reset mid-way, run again, reset, run again: one run button, live mode off after reset, root restored, and live state starts again from the defaults.
11. NT on DST end day, Sun 4 Apr 2027: Canberra UTC+10, 30 minutes ahead, weekend line (correct).
12. 2027-02-30: error.

The only console output was two browser format warnings, caused by my own `set` of invalid values. There were no errors.

## 4. Spec comparison

- Static vs `sample_run`: every value matches (offsets, gap, studio hours, your hours, both overlaps, 5 hours, Narrow window, call preview, email text). The alternates (WA winter, QLD summer, VIC) match too.
- The live results match all 8 test vectors (unit tests, plus a browser spot check of NT 8:00 to 16:00).
- My own Node checks, beyond the unit tests: for every day 2020 to 2035 and every state, the offsets at the R2 instant (12:00 UTC) equal the offsets at the actual start and end of the overlap (0 mismatches), so the reference instant never picks the wrong side of a DST change. Bad date strings ('2027-1-18', '20270-01-01', ' 2027-01-18', '2025-02-29', null, a number) all give the R13 error. Unknown options throw. Real zones never produce zero overlap (the smallest is 4 hours).
- The diffs in the body's table match the logic for January and June.

## 5. Contract audit (KIT.md)

Clean. No fetch, storage, timers or observers before the press, no `innerHTML`, no eval, no links, and no real phones, emails or brands. All DOM text goes through `h()` and `textContent`. The SVG is static markup reused. The CSS uses tokens only, is scoped to `#dm-locations`, and turns transitions off under reduced motion through the kit.

## 6. Copy audit

- Primary query "web design across Australia" appears in the intro and in the heading of section 1. The intro opens with "Yes." and answers the buyer decision. The headings are specific to this page.
- CTA-removal test: passes. The time-zone table, the seven questions and the planner are useful on their own.
- Swap test: the "Seven questions" section would read true for any remote studio in any city (only "Canberra" ties it here). The table and planner cannot be swapped. Overall acceptable for a hub.
- Copy and demo describe the same workflow (15 minute call, written summary, drafts, handover).

## 7. Sources

| # | Sentence (short) | URL | Status |
| --- | --- | --- | --- |
| 1 | QLD, WA, NT do not use daylight saving | info.australia.gov.au/.../time-zones-and-daylight-saving | Unreachable. The host does not resolve (DNS ENOTFOUND, twice); a web search did not find the page and australia.gov.au now redirects to my.gov.au. The Tourism Australia page does support it: "Daylight saving is not observed in Queensland, the Northern Territory or Western Australia." |
| 2 | NSW, VIC, SA, TAS, ACT use daylight saving | same | Unreachable (as above). Supported by Tourism Australia. |
| 3 | Starts 2 am first Sunday in October, ends first Sunday in April | same | Unreachable (as above). Supported by Tourism Australia ("begins at 2am (AEST) on the first Sunday in October", ends 3am AEDT first Sunday in April). |
| 4 | QLD UTC+10, NT UTC+9:30, WA UTC+8 all year | same | Unreachable (as above). Tourism Australia gives the zone offsets and the no-DST states. |
| 5 | ACT, NSW, VIC, TAS UTC+10 standard; SA UTC+9:30 | australia.com/en-in/.../time-zones.html | Supported (AEST UTC+10 covers QLD, NSW, VIC, TAS, ACT; ACST UTC+9.5 covers SA, Broken Hill, NT). |
| 6 | "standard time plus one hour (South Australia, 30 minutes) where daylight saving applies" | same | **Not supported, and wrong.** The page says SA turns its clocks forward one hour, to ACDT UTC+10.5. The sentence also does not appear anywhere on the page. |

The page states no factual claims without a source. Note: NSW's Broken Hill keeps central time, but the body table lists "ACT, NSW, Victoria, Tasmania" as UTC+10 without that caveat. The demo's note covers it ("a town that keeps different time").

## 8. Findings

See the structured result. In short:

1. Blocker: the meta description claims work "for businesses in every state and territory" (an implied client base).
2. Should-fix: sources 1 to 4 are unreachable, and source 6 is false and not on the page.
3. Should-fix: the body says "The planner below" but the planner is above it.
4. Should-fix: the city pages are listed twice (generated cards plus a body section).
5. Should-fix: studio process claims beyond RULES section 2 need owner sign-off ("a call fits inside your hours", "asks once, then holds the date open", and others).
6. Should-fix: on a weekend date the live email still books the call on that Saturday or Sunday.
7. Should-fix: for ACT the preview reads "9:00 am Canberra time, 9:00 am Australian Capital Territory time".
8. Should-fix: the date error uses ISO format while the field shows dd/mm/yyyy.

Notes: step 3 is marked "now" in the static timeline, the static example is long, a no-window case cannot happen with real zones, the 320 px hyphen wraps, the template eyebrow contrast is low, and the source sentences are not verbatim page sentences.
