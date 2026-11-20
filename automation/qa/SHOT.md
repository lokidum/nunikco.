# shot.mjs: check your page's demo in a real browser

`shot.mjs` opens one page in its own private headless Chrome, captures the worked example ("demo"), runs the steps you give it and writes a report. Each run uses a fresh temporary profile and a port chosen by Chrome, so 30 people can run it at once on one machine and nobody's own Chrome is touched. Chrome and its profile are deleted when the run ends, also on errors, timeouts and Ctrl-C. It needs only Node and Google Chrome (set `CHROME_PATH` if Chrome is somewhere else). Analytics and ad hosts (Google Tag Manager and friends) are blocked, so test runs never count as visits.

The local server must be running (`http://127.0.0.1:8080/`). Build your page first: `python3 automation/pages/build.py --only <slug> --out _preview`.

```bash
node automation/qa/shot.mjs http://127.0.0.1:8080/_preview/industries/trades/pest-control/ --width 360 --theme light
```

## Options

| Option | Meaning |
| --- | --- |
| `--out <dir>` | Where screenshots and the report go. Default `_preview/_shots/<last path part>`, for example `_preview/_shots/pest-control`. |
| `--width <px>` / `--height <px>` | Viewport, default 1280 by 900. Under 768 the phone is emulated (mobile viewport, touch). Use 360 for phone. |
| `--theme light\|dark` | Sets `localStorage['nunik-theme']` before the page loads and emulates `prefers-color-scheme`. Default `dark`, the site's own default. |
| `--reduced-motion` | Emulates `prefers-reduced-motion: reduce`. |
| `--no-js` | Turns page JavaScript off. The page then always shows its HTML default theme (dark); the report says so. |
| `--selector <css>` | The element to capture and measure, default `#demo` (the whole demo section). |
| `--steps <json>` | A JSON array of steps (below), or `@file.json` to read them from a file. |
| `--full` | Also captures the whole page (`full-...png`), after scrolling through it once so every reveal plays. |
| `--timeout <ms>` | Overall limit, default 45000. |

Files are named `<shot>-<width>-<theme>.png` and `report-<width>-<theme>.json`, where the theme part also gets `-nojs` and `-reduced` when those are on (`static-360-dark-nojs.png`). Two runs with the same page, width and theme overwrite each other's files: give each its own `--out` if you run them together.

## Steps

Steps run in order after the page has loaded, with a short settle after each. Without `--steps` the run is `shot "static"`, click `[data-dm-run]` if present, `shot "live"`.

| Step | Example | What it does |
| --- | --- | --- |
| shot | `{"shot": "live"}` | Captures the selector to `<out>/live-<width>-<theme>.png`, whole element even if taller than the screen (up to 6000 px, the report says if clipped), and records all checks at that moment. |
| click | `{"click": "[data-dm-run]"}` | Scrolls the element into view and clicks its centre with real mouse events. Warns if something else covers that point. |
| key | `{"key": "Tab", "times": 5}` | Real key presses to the focused element: `Tab`, `Shift+Tab`, `Enter`, `" "` (space), `Escape`, `ArrowUp/Down/Left/Right`, `Home`, `End`, a single character. With `times` the report lists where focus went after each press (`trail`). |
| type | `{"type": "16/03/2027"}` | Types the text, one key at a time, into the focused element. |
| set | `{"set": "#dm-pest-control-last", "value": "2027-03-16"}` | Sets an input or select value and fires `input` and `change`. |
| focus | `{"focus": "[data-dm-run]"}` | Focuses an element (without a key press, so `:focus-visible` may not apply). |
| wait | `{"wait": 300}` | Waits that many milliseconds. |
| scroll | `{"scroll": ".dm-phone"}` | Scrolls an element to the middle of the screen. |
| eval | `{"eval": "document.querySelector('.dm-card').textContent"}` | Runs an expression in the page; the JSON result goes in the report under that step. |
| expect | `{"expect": "document.activeElement.matches('[data-dm-reset]')"}` | Runs an expression; the run fails if it is not truthy. |

## Reading the result

Stdout has a short summary, then one `WARN` line per thing to look at and one `PROBLEM` line per failure, then the exit code.

- **Exit 0**: completed, no console errors, no uncaught exceptions, no failed expectations or steps, no network request from the demo after load. **Exit 1**: the page has a problem (each one is a `PROBLEM` line). **Exit 2**: the tool failed (Chrome missing or did not start, server down, timeout, bad options).
- `checks at ...`: measured at the start, at every shot and at the end (repeats are stored as `sameAs`). In the JSON: `document` and `selector` overflow with the elements sticking out past the right edge (`offenders`, with pixels; `inScroller` means inside a scrolling box); `smallTargets` (controls under 44 px high) and `unnamed` (no accessible name, read from Chrome's accessibility tree); `contrast.low` (text under 4.5 to 1, or 3 to 1 for large text, with the measured ratio; `estimate: true` and `why` when a backdrop filter, gradient, image or see-through background is involved); `hidden` (elements with `display: none`, `visibility: hidden` or `opacity: 0`; `empty: true` ones hide nothing; `selectorOrAncestors` catches the scroll animation hiding the whole demo).
- `network.afterLoad`: every request after the load event, with its initiator. `fromDemo: true` means its call stack (including timers and promises) passes through a `/demos/` script: that is a hard failure. Favicons and the site's own lazy loads are listed but are not problems. `network.failed` lists failed requests at any time.
- `markup`: length and hash of the selector's HTML at the start and end, `restored` (equal), `demoRootRestored` (the `[data-demo]` root alone) and `firstDifference`. With the default `#demo` selector, `restored` is false after a reset because the kit leaves its screen-reader live region (`div.dm-sr`) next to the root; check `demoRootRestored`.
- `focus`: the element focused at the end and whether a ring is painted, with the style rule that draws it. After a mouse click `:focus-visible` does not apply, so "NOT visible" there is normal; use keys to test rings.
- `reveal`: how long the tool waited for the site's scroll animation to show the section, and anything still hidden after 5 s.

Fixed page chrome (header, "Book a call", cursor dot) is hidden during captures, because in a capture taller than the screen it would be drawn in the wrong place. Look at the page in a real browser for overlap with those.

## Recipes

**1. Standard pass: phone and desktop, light and dark, static then live.**

```bash
U=http://127.0.0.1:8080/_preview/industries/trades/pest-control/
for w in 360 1280; do for t in light dark; do node automation/qa/shot.mjs $U --width $w --theme $t; done; done
```

Then open the eight PNGs and read them.

**2. Keyboard only.** Run once with `{"key": "Tab", "times": 20}` after the Enter to read the `trail` and count your tab stops (a date input takes four: day, month, year, picker), then set the counts. Save as `kb.json`:

```json
[
  {"focus": "[data-dm-run]"},
  {"key": "Enter"},
  {"expect": "document.querySelector('.dm-root').classList.contains('dm-live')"},
  {"key": "ArrowRight"},
  {"expect": "document.activeElement.getAttribute('aria-checked') === 'true'"},
  {"key": "Tab", "times": 6},
  {"key": "ArrowDown"},
  {"shot": "kb-live"},
  {"key": "Tab", "times": 4},
  {"expect": "document.activeElement.matches('[data-dm-reset]')"},
  {"key": "Enter"},
  {"expect": "document.activeElement.matches('[data-dm-run]')"},
  {"shot": "kb-restored"}
]
```

```bash
node automation/qa/shot.mjs $U --width 360 --theme light --steps @kb.json
```

Pass: exit 0, `demoRootRestored: true`, and the ring is visible in `kb-live` on the control you moved to.

**3. Static example with JavaScript off, then with reduced motion.**

```bash
node automation/qa/shot.mjs $U --width 360 --no-js
node automation/qa/shot.mjs $U --width 360 --reduced-motion --theme light
```

With JavaScript off the run button does nothing (expected `WARN`); the static PNG must read top to bottom on its own.
