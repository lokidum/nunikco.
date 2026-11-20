# QA report: automation (service page, /services/automation/)

Tester: independent QA pass, 2026-11-21. Preview: http://127.0.0.1:8080/_preview/services/automation/
Verdict: **pass with fixes** (one blocker: an unsourced and imprecise claim about the ACMA fiction numbers in the demo).

## 1. Automated checks

| Command | Outcome |
| --- | --- |
| `python3 automation/pages/build_demos.py --only automation` | exit 0. Script 14,592 of 24,576 bytes, stylesheet 10,256 of 12,288 bytes. No PROBLEM lines. |
| `node --test automation/pages/demos/automation.test.js` | exit 0. 32 tests, 32 pass, 0 fail. |
| `python3 automation/pages/build.py --only automation --out _preview` | exit 0. "built 1 of 1 pages". |
| `python3 automation/qa/check_site.py --overlay _preview --only automation` | exit 0. 0 errors, 0 warnings (also 0 with `--warnings`). No inbound-link error was reported. |

Rendered head: title "Workflow Automation for Small Business | Nunik Co." (51 chars); description 148 chars; canonical `https://nunik.co/services/automation/`. Intro 58 words, build_note 58 words, FAQ answers 46 to 52 words, body 561 words.

## 2. Browser runs (shot.mjs, all output under `_preview/_shots/automation/test/`)

Every run: 0 console errors, 0 warnings, 0 uncaught exceptions, 0 network requests from the demo, no document or selector overflow, 0 controls under 44 px, 0 unnamed controls. The one low-contrast item in every run is the page's "Worked example" eyebrow (`span.t-accent`, ratio 4.07 dark / 4.21 light, estimated because of a backdrop filter). It is site chrome outside `#dm-automation`.

| Run (`--out`) | What the PNGs showed |
| --- | --- |
| `std-360-light`, `std-360-dark` | Static: complete, readable, one column. Element is 6,978 px tall and the capture clips at 6,000 px (bottom checked separately below). Live: settings as radio chips, Run / Step / Start again, three lanes with numbered stops and a dashed ENQ chip at stop 1, event log picker, CRM table. Nothing overlaps or is cut off. |
| `std-1280-light`, `std-1280-dark` | Static 3,743 px: lanes with stops spread across, CRM table and message thread in two columns, alternates card, note, button. Live 2,299 px: settings in a 2x2 grid. Clean, no overlap. |
| `std-320-dark` | Exit 0, no overflow. Static 7,847 px tall. |
| `done-360-dark`, `done-1280-light`, `done-320-light` | After Run (default settings): pills "Handed over: new contact and deal / merged into Sam Example / task for the office", chips at stop 6, CRM 3/2/2/2/1 with changed values in accent, "No duplicate created.", SMS bubble and two task bubbles. `emailonly`: CRM 4/3/1/0/2, red "Duplicate created..." pill, two SMS bubbles. `stage5` (email only, send back, stepped to 5): ENQ-1 and ENQ-2 "No approval needed" at stop 5, ENQ-3 "Sent back" with a held (outlined) chip. All legible in both themes. |
| `kb-light`, `kb-dark` (keyboard only, 360) | Enter on "Try it yourself" focuses "Email, then phone". Arrow/End keys set every group; Tab order: four settings, Run, Step, Start again, log picker, "Show the worked example again". Run via Enter, Step via Space and Enter, Start again via Enter. Focus ring visible (checked in `kb-live`, ENQ-2 chip ringed in accent). Reset via Enter returns focus to "Try it yourself" with a visible ring. `demoRootRestored: true` in both themes. No trap. |
| `nojs`, `nojs-alt`, `nojs-actions` | JavaScript off: static example reads top to bottom on its own: intro, settings, starting CRM, three lanes with full logs, CRM before/after, messages, the seven "other way" outcomes, the note and the button. Nothing hidden. `demoRootRestored: true`. |
| `reduced` (360, reduced motion) | Run jumps straight to "Finished: all six stages run"; chip `transition-duration` is `0s`. |

Not done: a headed browser check for overlap with the fixed "Book a call" button and cursor dot (the tool hides them).

## 3. Hostile sequences (`hostile`, 360 light) and Node probes

All in one run, exit 0, no console errors, no demo network requests, `demoRootRestored: true` at the end. There is no text input anywhere in the live view (0 inputs, textareas or contenteditables), so the markup-paste test does not apply in the browser. In Node, a name and request of `<img src=x onerror=alert(1)>` come back as plain strings in the log, and the DOM uses `h()`/`textContent` only (no `innerHTML`), so it would show as text.

| # | Sequence | Result |
| --- | --- | --- |
| H1 | Press Run five times quickly | Each press advances one stage at once (jumps to stage 5), then finishes normally. No double timers. Correct end state. |
| H2 | Run, then change decision to Send back at stage 1 to 3 | Recomputed in place; finishes with ENQ-2/3 "Held for review", CRM 3/2/0/0/1, matching the spec's `send_back` alternate. |
| H3 | Run, then Start again mid-run | Back to stage 0, timer stopped. |
| H4 | Run, then Step mid-run | Animation stops, one stage advanced. |
| H5 | Run, then "Show the worked example again" mid-run, wait 4.5 s | Static example back, no later tick fires, no error. |
| H6 | Every option at its other extreme (Email only, Every enquiry, Approve, No) | ENQ-1 and ENQ-2 new, ENQ-3 exception, CRM 4/3/1/0/1, duplicate reported, ENQ-1 "no text (no consent ticked)". Correct by the rules. |
| H7 | Run twice in a row | Second run restarts from 0 and ends identical. |
| H8 | Change the first setting after the run finished | Result recomputed and finished summary announced at once. Correct. |
| H9 | Step seven times from finished | Wraps 6 to 0 to 6. Correct. |
| H10 | Reset, then Try it yourself again | Defaults restored (Email then phone, Merges and exceptions only, Approve, Yes, ENQ-1). |
| H11 | Run, reset immediately, Try again, Run | Clean default finish, CRM 3/2/2/2/1. |
| Keyboard | Full walk above | Pass. |

Node (`node/probe.mjs`): all 8 `test_vectors` match on routes, approvals, finals, CRM counts and duplicate flag (0 mismatches). Extra inputs not in the unit tests: merge into C2 (no deal) gives notes +1 and drops the deal from the task text (spec R11 does not cover it); blank name logs "no name given" and routes "exception, name empty"; landline with consent gives "no text (no mobile number)"; `+61` alone gives "invalid (1 digits)"; 12 new enquiries number C3 to C14 and D2 to D13; `laneAt` clamps negative and over-6 values; an unknown or lower-cased setting throws `RangeError` (caught by the kit).

Static vs `sample_run`: every log line, final label, CRM count (3/2/2/2/1), the SMS and both task texts, the "No duplicate created." check and each of the three `alternates` match value for value. The static stop markers match `laneAt` (ENQ-1 stop 5 ring; ENQ-3 stop 3 ring, stop 4 "!").

## 4. Contract audit

No `fetch`, XHR, beacon, socket, `import()`, storage, cookies, analytics, `window.open`, `location`, `tel:`/`sms:`/`mailto:`/WhatsApp, `innerHTML`, `eval`, observers, `setTimeout`/`setInterval` (only `api.later`), or raw `addEventListener` in `automation.js`, `automation.logic.js` or `automation.css`. Nothing runs before the press. No links in the demo. Colours are tokens only; `#fff` appears twice, both on `--accent` backgrounds. No dashes. No `position: fixed/sticky`.
Sample data: emails are `@example.com`, phones are 0491 570 numbers bound by the spec (KIT.md says no phone numbers or emails; the spec overrides with fiction numbers; see the blocker for the wording that explains them).

## 5. Copy audit

- Swap test: this is the cross-industry service page, so the example (Example Home Services, taps and gutters) and the handoff table would read true for any trade by design. No city is named. The six stages, the HighLevel duplicate setting, the n8n Wait and error workflow and the ACMA and OAIC questions are specific to automation, which is what the page sells. No section fails for its purpose.
- CTA-removal test: passes. An owner leaves with the six stages, the automate/keep table and nine questions to ask any builder.
- RULES 2 to 5: no implied clients, no prices beyond the build's standard paragraph, no restated terms in the body, no partnership claim, no banned phrases, no hype, no dashes, no review gating, legal advice disclaimed in the privacy FAQ. Primary query is the first words of the intro and in the build heading. Intro answers "which first" in its first sentence. Headings are page-specific.
- Copy and demo mostly describe the same workflow, with two small gaps (see findings).

## 6. Sources

| Sentence | URL | Status | Note |
| --- | --- | --- | --- |
| In n8n an error workflow can alert a named person when a run fails. | docs.n8n.io/flow-logic/error-handling/ | supported | "you can set an error workflow ... It runs if an execution fails"; "send email or Slack alerts". |
| n8n can run a separate error workflow for this. | same | supported | |
| GoHighLevel has a setting that decides whether a new form submission updates an existing contact or creates another one | help.gohighlevel.com ... allow-duplicate-contacts | supported | "When disabled, matching email or phone details update an existing contact instead of creating a new one." |
| Look for an existing customer by email, then by phone. | same | supported | Example: "first match by email and, if no match is found, check by phone number." |
| n8n has a node that drops items it has already processed. | docs.n8n.io ... removeduplicates/ | supported | Operation "Remove Items Processed in Previous Executions". |
| An n8n workflow can pause at a Wait node until a webhook call tells it to continue. | docs.n8n.io ... wait/ | supported | "On Webhook Call: The node waits until it receives an HTTP call." |
| The ACMA says you must be able to produce evidence of consent, and that your business stays liable when a provider sends for you. | ACMA fact sheet PDF | supported | Both sentences quoted verbatim in the PDF (it is about commercial messages). |
| A text goes out only when consent was ticked ... (Whether a text needs consent depends on what it says.) | ACMA fact sheet PDF | supported | "If your message offers, advertises or promotes a product or service, it must comply with spam laws." |
| Most small businesses with turnover of $3 million or less are outside the Privacy Act ... health service providers. | oaic.gov.au/privacy/privacy-for-organisations/small-business | unreachable | 403 Cloudflare challenge on WebFetch and curl. Web search shows the same content on OAIC's current page `.../privacy-guidance-for-organisations-and-government-agencies/organisations/small-business` (also 403 to fetch). Not confirmed at the cited URL. |
| The OAIC says most small businesses ... (FAQ) | same | unreachable | As above. |

Claims with no source entry: "the 0491 570 numbers are in the range set aside for fiction" (demo intro). ACMA's page "Phone numbers for use in TV shows, films and creative works" lists specific numbers (0491 570 006, 110, 156 to 159, 313, 737 and others), not a whole 0491 570 range.

## 7. Findings

1. **blocker, demo**: `automation/pages/content/automation.demo.html`, intro paragraph: "(the 0491 570 numbers are in the range set aside for fiction)". There is no `sources.json` entry for it, and it is imprecise: the ACMA publishes a list of specific numbers, not a range. Correct: "(the phone numbers are from the list the ACMA publishes for use in fiction)", plus a `sources.json` entry pointing to https://www.acma.gov.au/phone-numbers-use-tv-shows-films-and-creative-works. Fix the same wording in `crm_start.note` in the workflow spec.
2. **should-fix, copy**: `automation.body.html`, stage 4: "No way to reply, or no request, means a person looks at it." The demo (R7, and the demo's footer note "a record needs a name, a request and at least one valid way to reply") also flags an empty name. Correct: "No name, no request, or no valid way to reply means a person looks at it."
3. **should-fix, demo**: `automation.js`, the key line "Filled dot: ... Ring: it passed without stopping. Exclamation mark: flagged for a person." Before and during a run, stops not yet reached also show as plain thin rings, which look like the "passed without stopping" ring. Add "Plain number: not reached yet." to the key (static and live), or style `dm-au-todo` so it does not read as a ring.
4. **should-fix, demo**: `automation.js` `say()`: the finished announcement reads "... 1 tasks ... and 1 texts queued" for counts of 1. Pluralise by count ("1 task", "1 text queued").
5. **note, sources**: `automation.sources.json`, both OAIC entries: the cited URL could not be fetched (403); OAIC's current page for this guidance is at `/privacy/privacy-guidance-for-organisations-and-government-agencies/organisations/small-business`. Someone with a normal browser should confirm the cited URL still resolves and update it to the current one.
6. **note, copy**: `automation.body.html` stage 2 says "strip spaces from the phone number"; the demo also removes hyphens and brackets and turns +61 into 0. Optional: "strip spaces, hyphens and brackets, and change +61 to 0".
7. **note, demo**: `automation.js` `play()`: pressing Run while a run is animating advances a stage at once on each press (five quick presses jump to stage 5). Harmless; the end state is correct.
8. **note, demo**: `automation.js` `say('set')` during an animating run announces "Setting changed. Press Run the pipeline to see the result." although the run is already going; the next tick overwrites it.
9. **note, demo**: the static example is 6,978 px tall at 360 px (7,847 at 320) with "Try it yourself" at the very end. This follows from the contract (every step visible), but phone visitors scroll about eight screens before they reach the button.
10. **note, spec**: `automation.workflow.json` R7 orders reasons "name empty, request empty, no valid email or phone", but `sample_run` logs "no valid email or phone, request empty". The logic follows `sample_run`. The spec owner should make R7 match. R11 also does not cover a merge into a contact with no open deal (logic adds 1 note).
11. **note, shared**: KIT.md gives two script and stylesheet budgets (24 KB / 12 KB under Hard limits, 15 KB / 8 KB under Pitfalls). The build enforces 24 / 12; this stylesheet is 10.3 KB.
12. **note, copy**: as a service page, the page links one sibling service (`/services/web/`) but not `/services/brand/`; the two other sibling links are industry pages. check_site accepts it.
