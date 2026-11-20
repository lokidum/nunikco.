# QA report: services/brand (slug `brand`, kind service)

Tester: independent QA pass, 2026-11-21. Preview: http://127.0.0.1:8080/_preview/services/brand/
Scratch output: `_preview/_shots/brand/test/`

**Verdict: pass with fixes.** No blockers found. The demo is correct against the spec and every test vector, keyboard and reset work, nothing leaks to the network, all four sources support their sentences. The fixes are copy claims about the studio that need the owner, and five demo usability defects.

## 1. Automated checks

| Command | Outcome |
| --- | --- |
| `python3 automation/pages/build_demos.py --only brand` | exit 0. `script 17133 of 24576 bytes, stylesheet 11349 of 12288 bytes`. Bundles land in `demos/brand.min.js` and `demos/brand.min.css` (repo root `demos/`, not `automation/pages/demos/`). |
| `node --test automation/pages/demos/brand.test.js` | exit 0, 46 tests, 46 pass. |
| `python3 automation/pages/build.py --only brand --out _preview` | exit 0, `built 1 of 1 pages`, no PROBLEM lines. |
| `python3 automation/qa/check_site.py --overlay _preview --only brand` (also with `--warnings`) | exit 0, `0 errors, 0 warnings`. |

## 2. Browser runs (shot.mjs)

| Run (`--out`) | Exit | What it showed |
| --- | --- | --- |
| `std-360-light`, `std-360-dark` | 0 | No overflow, no small targets, no unnamed controls. The static capture is clipped at 6000 px because the static example is **7,629 px tall at 360**. So I captured each panel on its own (`panel-logo-360`, `panel-type-360`, `panel-templates-360`, `panel-signoff-360`, dark): every panel reads cleanly at 360, including the Templates mock-up and Sign-off that the builder had not looked at. The live view opens on Colour. Its result card sits about 700 px below the last control (live height 2,290 px). |
| `std-1280-light`, `std-1280-dark` | 0 | The static example reads well top to bottom. The live view is a two-column layout with the tabs on top. In dark mode the Ink swatch on the colour chips shows only as an outline square (acceptable). |
| `w320` | 0 | No horizontal overflow (static 8,381 px tall, live 2,483 px). |
| `nojs` (1280), `nojs-logo360` | 0 | Static example complete with JS off. Nothing hidden (hidden count 0). The only WARN is the expected one for the run button. |
| `reduced` (360, light, reduced motion) | 0 | Reveal finished in 1,266 ms with nothing still hidden. Live view same as normal. |
| `spec-light`, `spec-dark` (`.dm-br-spec`) | 0 | The ruled lines in the type specimen are almost invisible in light and invisible in dark. The computed background is `rgba(225,228,231,0.06)` lines in dark. See finding S2. |
| `kb2-light`, `kb2-dark` keyboard walk | 0 | See below. `demoRootRestored: true`, focus returns to "Try it yourself" with a visible ring. |
| `hostile-360`, `hostile-1280`, `hostile2-360` | 1 then 0 | The first run's exit 1 came from four of my own `eval` steps (statements, not expressions), not from the page. I re-ran those steps as IIFEs in `hostile2-360`, which exited 0. Console: 0 errors, 0 uncaught exceptions. The one warning is Chrome's own warning that it cannot parse the pasted markup into a number input. Network: 0 requests from the demo. |

The only low-contrast item reported in any run is the site's own "Worked example" eyebrow (`span.t-accent`, 4.07 dark / 4.21 light, estimated, backdrop filter). It is outside the demo and not this page's to fix. The checker does not see the SVG `<text>` in the colour swatch. That swatch deliberately shows failing pairs, and its ratio is stated in plain text.

### Keyboard only (`steps/kb2.json`)
Focus "Try it yourself", then press Enter. Focus lands on the selected tab, "2 Colour". ArrowLeft selects and focuses "1 Logo". Tab reaches the ground radiogroup, and ArrowRight picks Tan. Tab reaches the width input. Backspace x3 and typing 95 gives "Single colour Ink ... 5.98:1" and "Too small ...". Shift+Tab x2 returns to the tab list. ArrowRight x2 opens Type. In Type, ArrowRight picks Label and typing 11 gives "Below the minimum of 12 px for this role", line height 15. Templates: Business card, then Swap the photo, gives "Not in this template". Sign-off: Tab x8 reaches the ownership checkbox, and Space gives "Ready to sign off: all 8 items received." Tab then reaches "Show the worked example again", and Enter restores the example with focus on "Try it yourself". Every expect passed in both themes. The focus ring is visible on tabs, chips, inputs and checkboxes (seen in kb-logo, kb-type and kb-sign). There is no keyboard trap: Tab leaves the demo into the body table.

### Hostile sequences
1. Logo width 2000: valid, clear space 300 px. The logo box is clamped to 246 px at 360, but the caption says "shown at 2000 px wide" (finding S3).
2. Logo width 1: "Too small". The logo is drawn 1 px wide, which is expected.
3. Width blank, then change the ground to Rust: only the invalid message shows, and it stays invalid. The message appears twice, once as the field error and once in the result card (finding N1).
4. Width `1e3`: accepted as 1000 (finding N2).
5. Paste `<img src=x onerror=alert(1)>` into the number input: the browser rejects it and the value becomes ''. The invalid message shows, the demo contains no `img`, and `alert` was never called (the counter stayed 0).
6. Width -5: invalid message.
7. Type Headline at 200 px: "Aa" specimen with no overflow at 360 (document scrollWidth 360). Type at 80 px also fine.
8. Type 16.5 and 0: invalid. Switching to Logo and back keeps the earlier invalid width, as expected because state persists across tabs.
9. Same colour picked twice (Ink/Ink): "Same colour: no contrast. 1.00:1. Not allowed." The table shows one row, "Ink (text and background)".
10. Sign-off: untick all gives "8 missing: ..." in list order. Re-ticking in scrambled order, then unticking type_system and templates, gives "2 missing: Typography system; Editable marketing templates."
11. 60 rapid tab clicks: one tabpanel, correct tab selected, no errors.
12. Change width to 300, reset, run again: the demo opens on Colour with defaults, and Logo is back to 240 / 36 px. Then 20 rapid reset/run cycles: one root, one `.dm-sr` live region, root class `dm-root dm-live`, no errors.
13. Reset after all of the above: `demoRootRestored: true`.

### Logic called directly in Node (inputs the unit tests do not cover)
- I recomputed all five luminances from the hex values: they match brand_tokens to 5 decimals. All 25 colour pairs, body and large: the truncation and verdicts are correct (for example Bone/Rust 3.5365 shows 3.53:1, Teal/Rust 2.02:1, Tan/Bone 2.36:1).
- Every ground at 240, all 15 template/edit pairs and every role at 1 and 200 px are correct and match the spec wording.
- `whole()` accepts `" 96 "`, `"96.0"`, `"1e3"`, `"0x60"` and `"95.9999999999999999"` (all treated as whole numbers), and rejects null, NaN, Infinity, BigInt and Arabic-Indic digits. In the browser a number input already blocks `0x60`. The others can reach the logic (finding N2).
- An unknown colour or role throws, and an unknown template gives "undefined characters". These can't be reached from the UI, so they are not a defect.

### Static example against `sample_run`, and live against `test_vectors`
Every static value matches `sample_run.by_part`:
- Logo: Reversed on teal, Bone 7.17:1, Tan 3.04:1, 36 px. Both alternates match.
- Colour: 3.53:1, needs 4.5:1, Not allowed, both role texts, and both alternates (large-text Allowed, Ink on Bone 14.12:1).
- Type: Inter 400, Sentence case, "1.6, 26 px at 16 px", 16 px, OK for screen. The 15 px alternate is line height 24.
- Templates: Locked, with the rule text. Alternates: 60 characters, and Not in this template.
- Sign-off: 1 missing, Ownership in writing. The "all ticked" alternate matches.

All 30 test vectors reproduce in the live UI or in Node.

### Interaction shape
The brief asks for an inspector that switches between the parts of a real brand kit. The build matches it: a five-tab list (roving tabindex, arrows, Home and End) over a panel that renders the real asset. That means the wordmark recoloured with its clear-space box, an SVG colour swatch, a ruled type specimen, a template mock-up with locked and allowed zones, and real checkboxes. It is not a column of chips above a card.

## 3. Contract audit (KIT.md)
- `brand.js` and `brand.logic.js` have no fetch, XHR, storage, cookies, timers, observers, `innerHTML`, `eval`, `location`, `window.open`, links or URLs. Text is set only through `h()`, so visitor input is never parsed as HTML.
- Inline `style` is used only in live mode (`logoBox.style.width`, `spec.style.fontSize`), which KIT allows. The static markup has no inline style, no `hidden` and no `aria-hidden`. Every class starts with `dm-`.
- No phone numbers, emails or plates. The real brand (Nunik Co. wordmark and tokens) is used as the brief directs, and every usage rule is labelled as an example.
- Facts in the demo not in the spec: none. The copyright note is in the spec (R13) and in sources.
- Stylesheet is 11,349 of 12,288 bytes (finding N3).

## 4. Copy audit
- **Swap test:** this is a service page, so there is no industry or city to swap. The six-step loop, the kit table and the eight questions are specific to brand handover. Pass.
- **CTA-removal test:** an owner still leaves with the six-step usage loop, a six-part sign-off table and eight questions to get in writing. Pass.
- **RULES section 2:** the FAQ and the build note state studio facts that are not on the allowed list (finding S1).
- **RULES section 3:** industry facts are sourced. "A registered business name does not protect a brand" is stronger than the source (finding N4).
- **RULES section 4:** no em or en dashes in any page or demo file. No banned or hype words (grep clean). Headings are specific to this page.
- **RULES section 5:** title 52 characters, description 140, intro 51 words, body 649 words. The FAQ answers run 50 to 76 words. The primary query is in the intro's first sentence and in `build_heading`, and the H1 comes from the brief. No prices in the body.
- **FAQ:** "How long does a brand build take, and what slows it down?" never answers the second half (part of S1).
- **Copy and demo agree:** the body's six steps match `steps` 1 to 6. Terms (template, locked, limit, contrast, approver, brief) and values (4.5:1, 3:1) match the demo.

## 5. Sources

| Sentence | URL | Status |
| --- | --- | --- |
| 4.5:1 normal, 3:1 large | w3.org/WAI/WCAG22/Understanding/contrast-minimum.html | supported ("contrast ratio of at least 4.5:1", "at least 3:1") |
| Large = 18 pt or 14 pt bold | same | supported ("18 point text or 14 point bold text") |
| Ratios not rounded, 4.499 fails | same | supported ("4.499:1 would not meet the 4.5:1 threshold") |
| Luminance and ratio formula | same | supported (Key Terms give both formulas) |
| Paying does not make you the copyright owner | thelawhandbook.org.au/76-copyright/ownership-of-copyright | supported. The handbook is from Fitzroy Legal Service, Victoria. The rule is federal Copyright Act law, so calling it Australian is fine. |
| Assignment in writing and signed | same | supported, verbatim |
| FAQ restatement of the above | same | supported |
| Business name only stops identical or nearly identical | ipfirstresponse.ipaustralia.gov.au/... | supported, verbatim. WebFetch timed out, and curl retrieved the page. |
| Registered trade mark can protect a logo | same | supported ("can protect any logo you use with your business name") |
| TM Checker is free | same | supported ("IP Australia's free online search tools (TM Checker ...)") |
| Trade mark is a choice (Business Queensland) | business.qld.gov.au/.../register-business-name-trade-mark | supported ("Registering a trade mark is a choice ...") |

Claims with no source entry, all about the studio: the Tech Pack contents and file formats, "templates for menus", the "four to eight weeks" timeline with its phases, "a short Loom", training as a separate engagement, and "a rebrand starts with an audit". These are in `brand.json` FAQ answers 1, 4 and 5 and in `build_note`. They match the owner's current live `/services/brand/` page, but RULES section 2 says anything beyond the listed facts needs the owner.

## Findings

### Should fix
- **S1. Studio facts outside the RULES section 2 list** (`automation/pages/content/brand.json`, FAQ answers 1, 4 and 5, and `build_note`). Examples: "Our Tech Pack has primary and secondary logo marks in SVG, PNG and PDF ... templates for menus", "Four to eight weeks from kickoff to delivery. Discovery and direction take weeks one and two, design rounds weeks three to five", "Every Tech Pack ships with usage guidelines and a short Loom, and a brand training session is a separate engagement". These are copied from the live page and are not on the allowed list. Correct: either the owner confirms them in writing for this rebuild, or the answers are rewritten as what to ask any designer. Also, "what slows it down?" is never answered: answer it or drop it from the question.
- **S2. Type specimen rules do not show** (`automation/pages/demos/brand.css`, `.dm-br-spec` gradient uses `var(--divider)`; static text in `brand.demo.html`). The static copy says "The faint rules show each line." The rules are barely visible in light and invisible in dark: the computed line colour is `rgba(225,228,231,0.06)`. So the specimen does not show the line height it claims to. Correct: draw the lines with `var(--dm-line)` or `var(--text-faint)` at a visible weight in both themes.
- **S3. Logo caption states a width the page is not showing** (`automation/pages/demos/brand.js`, Logo `upd`, figcaption). To reproduce: Logo tab, width 2000, at 360 or 1280. The caption reads "Teal ground, shown at 2000 px wide with 300 px of clear space." The box is clamped by `max-width:100%`, to 246 px at 360. Correct: say "drawn to scale" or "scaled to fit", or state the real rendered width when it is clamped.
- **S4. Clear-space box still drawn when no clear space applies** (`brand.js`, Logo `upd`). To reproduce: width 95 on any ground. With `c = 0` the outer dashed rect collapses onto the wordmark and stays visible (see `kb2-dark/kb-logo-360-dark.png`), while the text and aria-label say no clear space is given. Correct: hide or remove both dashed rects when `width_ok` is false (for example toggle a class with `display:none` on `.dm-br-box` in live mode).
- **S5. On a phone the verdict is far from the control that changes it** (`brand.js` panel order; `brand.css`). At 360 on the Colour panel, the contrast verdict sits about 700 px below the last colour chip, below the swatch and the values table (`std-360-light/live-360-light.png`). A visitor tapping colours cannot see the Allowed or Not allowed result change. The same pattern holds on Logo and Templates. Correct: in one column, put the verdict card directly after the controls and the asset after it, or move the verdict above the figure.

### Notes
- **N1.** Invalid width or size shows the same sentence twice: the field error under the input and the result card ("Enter a whole number from 1 to 2000" x2). This is in `brand.js` Logo and Type `upd`. R3 says it "shows only the message". Show it once (keep the field error and drop the card, or the reverse).
- **N2.** `whole()` in `brand.logic.js` accepts `1e3`, `96.0` and `95.9999999999999999` (the last becomes 96 through float rounding). A number input lets these through. The spec says "whole numbers only". Consider requiring `/^\d+$/` on the trimmed string.
- **N3.** The stylesheet bundle is 11,349 of 12,288 bytes. KIT asks to stay well under the limit.
- **N4.** `brand.body.html`: "A registered business name does not protect a brand." The source says only that it stops identical or nearly identical names. Soften to "does little to protect a brand" or quote the limit directly.
- **N5.** Rust's role text "the two accent marks in the wordmark" (spec brand_tokens, shown in the Colour table) sits next to a wordmark with four accent-filled shapes (swoosh, C, O, dot). This is a spec wording issue: the builder reported it too.
- **N6.** Business card zone label reads "Main line, 30 characters", while the spec and message say "the name line". This is in `brand.js` ZONES.
- **N7.** The static example is 7,629 px tall at 360 (8,381 at 320). It is complete and readable but long. The repeated "Values in the kit" and type-role tables account for much of it.
- **N8.** Step 4 of the body applies WCAG (a web standard) to flyers and cards without saying so. Say it is the web standard, used here as the house rule.
- **N9.** The builder's unverified items are now checked: large Type sizes look fine (200 px "Aa", no overflow), the Templates and Sign-off panels at 360 and in dark are fine, and the reduced-motion run passed.
