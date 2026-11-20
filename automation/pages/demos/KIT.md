# Demo kit contract

Every rebuilt page carries one worked example ("demo") of the real workflow for that kind of business. This file is the contract for building one. `RULES.md` section 6 has the short version; the build (`v2.py`) and the harness (`automation/qa/check_site.py`) enforce what they can.

## Files for a page with slug `<slug>`

| File | Purpose |
| --- | --- |
| `automation/pages/content/<slug>.demo.html` | The static, finished example. This is what Google and a visitor without JavaScript read. |
| `automation/pages/demos/<slug>.logic.js` | Pure functions only (no `document`, no `window`). Named exports. Everything the demo calculates lives here. |
| `automation/pages/demos/<slug>.js` | DOM wiring. Imports `./kit.js` and `./<slug>.logic.js`. |
| `automation/pages/demos/<slug>.css` | Starts with `@import "./kit.css";`. Every other selector starts with `#dm-<slug>` (or `.dark #dm-<slug>` for a dark-theme-only rule). |
| `automation/pages/demos/<slug>.test.js` | `node --test` tests for the logic file, including edge cases. |

Build and test:

```bash
python3 automation/pages/build_demos.py --only <slug>     # bundles to demos/<slug>.min.js and .min.css
node --test automation/pages/demos/<slug>.test.js
python3 automation/pages/build.py --only <slug> --out _preview
```

The page then previews at `http://127.0.0.1:8080/_preview/<path>/` if the `static` server is running.

## The static example (`<slug>.demo.html`)

```html
<div class="dm-root" id="dm-<slug>" data-demo="<slug>">
  <p class="dm-tag">Example</p>
  <div class="dm-stage">
    <!-- the finished worked example: every step, input value, message and result, visible -->
  </div>
  <div class="dm-actions">
    <button type="button" class="dm-btn dm-run" data-dm-run>Try it yourself</button>
    <p class="dm-note">Example data only. Nothing you enter is sent or saved.</p>
  </div>
</div>
```

- It is a complete worked example a person can read top to bottom: the inputs chosen, what happens at each step, the exact messages, the result, and the failure path. At least 120 words of real content, usually 180 to 350.
- Nothing hidden: no `hidden`, no `display:none`, no collapsed panels, no `aria-hidden` (except on decorative `<svg>`), no `<template>`, no `<noscript>`.
- No `<form>`, no `<script>`, no inline `style`, no inline event handlers, no `<a href="#...">` (the site's script hijacks those). Controls are `<button type="button">`.
- Every class starts with `dm-`. Every id starts with `dm-<slug>`. Do not use any Tailwind or site class, and never `reveal-item` or `reveal-container` (the site's scroll animation sets those to opacity 0).
- Use real semantics: `<ol>` for steps, `<dl>` for chosen values, `<table>` for comparisons, `<blockquote>` or a `dm-msg` block for messages, headings from `<h3>` down (the section already has the `<h2>`).
- Fictional data only, and it must look fictional: "Example Pest Control", a made-up first name, a suburb without a street address. No phone numbers, emails, plates or real brands.

## Going live

- The script does nothing until the visitor presses the `data-dm-run` button. No IntersectionObserver, no auto-start, no timers before that.
- On press: the kit snapshots the static markup, adds `dm-live` to the root, and calls your `init(root, api)`. Your code may then replace the stage with controls and a live result.
- Live mode must always offer "Show the worked example again", which restores the snapshot (`api.reset()`).
- If `init` throws, the kit restores the snapshot. A broken script must leave the static example exactly as it was.
- Never depend on `main.js`, GSAP, Lenis or anything else on the page.

## Hard limits

- No network or storage of any kind: `fetch`, `XMLHttpRequest`, `sendBeacon`, `WebSocket`, `EventSource`, `import()` of a URL, `localStorage`, `sessionStorage`, `indexedDB`, cookies, `gtag`, `dataLayer`.
- No `window.open`, no `location` changes, no `tel:`, `sms:`, `mailto:` or WhatsApp links, no geolocation, camera, file upload or notifications. A "photo upload" or "send" step is simulated with a button that changes state on screen.
- Clipboard write (`navigator.clipboard.writeText`) is allowed for a "copy the brief" button, with a fallback message if it fails.
- Size: the bundled script 24 KB or less minified, the bundled stylesheet 12 KB or less (kit included). The build prints both sizes. Stay well under where you can: the static example carries the full detail, so the live view can leave out the rarer branches.
- No external assets: no images, fonts or icons from a URL. Inline SVG is fine.

## Design rules

- Colours only from the site tokens: `--bg`, `--text`, `--text-muted`, `--text-faint`, `--glass-bg`, `--glass-bg-hover`, `--glass-border`, `--glass-border-hover`, `--glass-shadow`, `--accent`, `--accent-light`, `--accent-glow`, `--teal`, `--divider`, `--terminal-green`, `--frosted-bg`, `--frosted-border`, and the brand palette `--brand-teal`, `--brand-tan`, `--brand-ink`, `--brand-bone`, `--brand-rust`, `--heading-sub`. No hex or rgb values, except `#fff` for text on an `--accent` background. The tokens switch for the dark theme (`.dark` on `<html>`), so a demo that only uses tokens is themed for free.
- Type: inherit the page font for text. Headings inside the demo use `font-family: 'Newsreader', Georgia, serif; font-style: italic; font-weight: 400`. Small labels use `ui-monospace, SFMono-Regular, Menlo, monospace`.
- Shape language matches the site's glass cards: `border-radius: 0.75rem`, `1px solid var(--glass-border)`, `background: var(--glass-bg)`.
- Layout: one column at 360 px with no horizontal scroll; two columns allowed from 900 px (controls on the left, result on the right). A phone frame is at most 320 px wide.
- Touch targets at least 44 px high. Visible `:focus-visible` outline in `--accent`. Text contrast at least 4.5 to 1 in both themes.
- Motion: short transitions only, and none at all under `@media (prefers-reduced-motion: reduce)`.
- Nothing `position: fixed` or `sticky`. The page has a fixed "Book a call" button at the bottom right; keep `z-index` below 30.
- An inner scrolling area needs `data-lenis-prevent` or the page's smooth scrolling swallows the wheel.
- Every control has a visible label. Results that change are announced through the kit's live region (`api.announce`).
- Desktop visitors see a custom cursor dot instead of the system pointer; the kit keeps it reacting to controls you create.

## Two exceptions: home and Canberra

Those two examples show Nunik Co.'s own site and its two named clients, so their content is real, not fictional. They are labelled as a worked example of our own site, quote the live pages exactly, and may show the studio's public email address as text. Every other rule still applies.

## Reading the workflow spec

`content/<slug>.workflow.json` is your contract. Writers add their own keys beyond the ones in `FORMAT.md` (routing tables, slot data, extra vector lists) and their own input types (`toggle-set`, `counter`, `list`, `multi-choice`): read every key, and take each input's `type` literally. If the spec leaves a case undefined, pick the simplest behaviour, say so in your report, and do not invent facts to fill it.

## Each demo is different

The brief names the interaction for the page (a calendar that fits durations, a phone layout that rearranges, a routing table, a checklist on a diagram). Build that. Two pages must not end up as the same stepper with different nouns: if the kit's helpers push you towards a generic wizard, write the interaction by hand.

## Kit API reference

Written by the kit's author. Keep it exact: demo builders read only this section and the reference demo (`pest-control`).

<!-- kit-api:start -->
The kit is two files in `automation/pages/demos/`: `kit.js` (named ES module exports, nothing runs at import) and `kit.css` (pulled into your stylesheet by `@import "./kit.css";`). esbuild drops every export you do not import, so importing only what you use keeps the bundle small. The reference demo is `pest-control` (`content/pest-control.demo.html`, `demos/pest-control.*`): copy its shape, not its interaction.

### How to build a demo (checklist)

1. Read the page's brief in `briefs.json` and its `content/<slug>.workflow.json`. `inputs`, `rules`, `sample_run` and `messages` are your contract: the static example shows exactly `sample_run`, the live version uses exactly the `inputs` (labels, options, defaults) and `messages` (word for word, with the placeholders filled).
2. Write `<slug>.logic.js` first: pure named exports, no `document`, `window` or `navigator`. Take "today" as a parameter, never read the clock in logic. Return plain data (strings, ISO dates, arrays), not markup. Put every rule from the spec here.
3. Write `<slug>.test.js` with `node:test` and `node:assert/strict`. Test every rule, the exact `sample_run` (the static example and the logic must agree), and the edge cases. Run `node --test automation/pages/demos/<slug>.test.js`.
4. Write `content/<slug>.demo.html` by hand: the finished worked example, using the kit's class names below so it looks the same as the live version. It must read top to bottom with JavaScript off. Every class `dm-`, every id `dm-<slug>...`, no `hidden`, no inline styles, no `<form>`, at least 120 words, the word "Example" on the sample data.
5. Write `<slug>.js`: `import { mount, ... } from './kit.js'`, import your logic, call `mount('<slug>', init)` once at the top level. In `init(root, api)`, build controls with the kit helpers and replace the stage's content with `replace(api.stage, ...)`. Recompute from the logic on every change and announce the result.
6. Write `<slug>.css`: first line `@import "./kit.css";`, every other selector starts with `#dm-<slug>`. Only add what the kit does not give you; colours only from the tokens.
7. Build and check: `python3 automation/pages/build_demos.py --only <slug>` (no PROBLEM lines; prints nothing on success but the count), then `python3 automation/pages/build.py --only <slug> --out _preview` and `python3 automation/qa/check_site.py --overlay _preview --only <slug>`.
8. In a browser at `/_preview/<path>/`: read the static example with the button unpressed; press it; use every control with the keyboard only (Tab, arrows in choice groups, Enter or Space on buttons); press "Show the worked example again" and confirm the example is back exactly as it was; repeat at 360 px wide and in dark mode (toggle `dark` on `<html>`); check the console has no errors and the network panel shows no requests from the demo.

### The reference demo in brief

`pest-control` is about 90 lines of DOM code on top of a 230-line logic file. The pattern, which suits most demos:

- `pest-control.logic.js` exports the spec's option lists and defaults word for word, the message templates, small date rules (`schedule`, `offerTimes`, `weekdayBefore`) and one `run(input, more)` that returns plain data: dates, `state`, `events` (already in the shape `steps()` takes), `messages` (the shape `message()` takes) and office `tasks`. It never formats HTML.
- `pest-control.test.js` checks every spec rule and test vector, that the templates equal the spec's messages, and that the static fragment contains every date and message of the sample run (it reads `content/pest-control.demo.html`).
- `pest-control.js` keeps the inputs in one object `s`, builds the controls once (left column) and has one `update()` that runs the logic and rebuilds the result column (`replace(out, ...)`) and announces one sentence. Controls are built once so focus stays where the visitor is; only the result is rebuilt.
- The static fragment uses the same kit classes the live result uses, so going live changes content, not style.

### Static markup the kit styles

Write these by hand in `<slug>.demo.html`. The JS helpers produce the same markup, so the static and live versions match.

| Class | Use on | What it is |
| --- | --- | --- |
| `dm-root` | root `div` | Glass card around the whole example. Gets `dm-live` added while interactive (style live-only differences with `#dm-<slug>.dm-live ...`). |
| `dm-tag` | `p` | The small "Example" label at the top. |
| `dm-stage` | `div` | Grid with gaps. Holds the example; your `init` usually replaces its children. |
| `dm-cols` | `div` | One column, two equal columns from 900 px. Put inputs in the first child, result in the second. |
| `dm-actions`, `dm-btn`, `dm-run`, `dm-note` | footer | As in the contract. `dm-btn-ghost` is the outlined variant. |
| `dm-card` (+ `dm-card-title` on its `h4`) | `div` | Inner glass panel. |
| `dm-dl` > `dm-row` > `dt` + `dd` | `dl` | Label and value rows: `<dl class="dm-dl"><div class="dm-row"><dt>Due</dt><dd>Tuesday 3 March 2026</dd></div></dl>`. |
| `dm-label` | `p`, `label` | Small monospace uppercase label. |
| `dm-steps` > `dm-step` (+ `dm-step-done`, `dm-step-now`, `dm-step-fail`) | `ol` > `li` | Numbered timeline. Inside each `li`: optional `p.dm-step-when` (date, mono, accent), `p.dm-step-title`, `p.dm-step-text`. `dm-step-fail` swaps the number for "!" with a dashed ring. |
| `dm-thread` | `div` | Column of messages when you do not want a phone frame. |
| `dm-msg dm-msg-in` / `dm-msg dm-msg-out` | `div` | Message bubble: received (left, glass) or sent (right, accent, white text). Inside: optional `p.dm-msg-meta` then `p.dm-msg-text`. |
| `dm-msg-sys` | `p` | Centred small system line in a thread ("No reply after 2 days"). |
| `dm-phone` > `p.dm-phone-bar` + `div.dm-phone-screen` | `div` | Phone frame, 320 px wide at most, centred. The screen is a message column. In live mode the screen scrolls past 30rem; give it `data-lenis-prevent` (the helper does). |
| `dm-pill` (+ `dm-pill-ok`, `dm-pill-wait`, `dm-pill-fail`) | `span` | Status pill: text in `--text`, the tone is a coloured dot, so it never fails contrast. |
| `dm-choices`, `dm-choice` | live only | Choice group (from `choiceGroup`). |
| `dm-field`, `dm-input`, `dm-hint`, `dm-error` | live only | Labelled field (from `field`). |
| `dm-sr` | any | Visually hidden, still read by screen readers. |

Headings inside the demo (`h3`, `h4`) are Newsreader italic automatically. `dt`, labels, pills and message meta are monospace automatically. Focus rings (`:focus-visible`, 2 px `--accent`) apply to everything inside `.dm-root`. Under `prefers-reduced-motion: reduce` every transition and animation inside `.dm-root` is switched off.

The kit sets a private custom property `--dm-line` on `.dm-root`: the border colour for controls (it is `--text-faint` in light and `--text-muted` in dark, because `--text-faint` is too faint for a control border in dark). Use `var(--dm-line)` for any outline a control needs to be seen by.

### Mounting

#### `mount(slug, init)`

Finds `#dm-<slug>`, and waits for a click on its `[data-dm-run]` button. Nothing else happens before that press. On press it:

1. snapshots the root's `innerHTML` and `className` (first press only);
2. adds `dm-live` to the root and creates a polite live region just after the root;
3. replaces the `data-dm-run` button with a "Show the worked example again" button (`.dm-btn.dm-btn-ghost[data-dm-reset]`), so every demo always has it in `.dm-actions` next to the note;
4. calls `init(root, api)` inside a try/catch. If it throws, the snapshot is restored and focus returns to "Try it yourself";
5. if focus is no longer inside the root, focuses the first input, or the first button that is not a non-selected radio, in `.dm-stage` (or the reset button);
6. announces "Interactive version ready."

Returns `{ root, start, reset, announce }`, or `null` when the root is not on the page. Call it once, at the top level of `<slug>.js` (it needs `document`, so never call it from a logic file or a test).

```js
import { mount, replace, h } from './kit.js';
mount('pest-control', (root, api) => {
  replace(api.stage, h('p', null, 'Live now'));
});
```

Errors thrown later (in a click handler, an `api.later` callback) also restore the example, as long as the handler was attached by the kit: through `h()` `on...` props, `field({ onInput })`, `choiceGroup({ onChange })`, `button()`, `api.on()` or `api.later()`. A listener you attach yourself with `addEventListener` is not guarded: use `api.on` instead.

#### The `api` object passed to `init`

| Member | Type | What it does |
| --- | --- | --- |
| `api.root` | Element | The `#dm-<slug>` element. |
| `api.slug` | string | The slug. |
| `api.stage` | Element or null | The `.dm-stage` element at the moment of pressing. |
| `api.reducedMotion` | boolean | True when the visitor prefers reduced motion. Skip purely decorative delays and sequences when true. |
| `api.announce(text)` | void | Puts `text` in the polite live region (cleared and set after 80 ms, so repeating the same text is announced again). Call it after every result change, with one short sentence. |
| `api.reset()` | void | Clears timers and cleanups, restores the snapshot exactly (root `innerHTML` and `className`), focuses "Try it yourself" and announces "The worked example is shown again." Pressing "Try it yourself" again calls `init` again on the fresh markup. The "Show the worked example again" button the kit puts in `.dm-actions` calls this. |
| `api.later(fn, ms)` | timeout id | `setTimeout` that is guarded and cancelled by a reset. Use it for every delay. |
| `api.on(target, type, fn, options?)` | the wrapped listener | Guarded `addEventListener`, removed on reset. Use it for listeners on the root itself (which survives a reset) or delegation. |
| `api.onReset(fn)` | void | Runs `fn` on reset or failure (for example to drop a reference). |
| `api.fail(err)` | void | Logs the error (`console.error`) and restores the example. You rarely need it. |
| `api.id(name)` | string | `"dm-<slug>-<name>"`: use it for every id you create, so ids keep the slug prefix. |

If you want a second "Show the worked example again" button (say at the end of a long flow), make it with `button('Show the worked example again', api.reset, 'ghost')`.

### DOM helpers

#### `h(tag, props?, ...children)` returns Element

Creates an element. `props` (may be `null`) keys: `class` (className), `text` (textContent), `value` and `disabled` (set as properties); any key whose value is a function becomes a guarded event listener, the event name being the key without its first two letters, lower-cased (`onclick`, `onClick`, `onkeydown`); anything else becomes an attribute (`true` gives an empty attribute; `null`, `undefined` and `false` are skipped, so `'aria-current': isNow && 'step'` works). Children may be strings, numbers, nodes, arrays, or `null`/`false`/`true` (skipped). Text is always set as text, never parsed as HTML, so it is safe for visitor input.

```js
h('p', { class: 'dm-note' }, 'Due on ', h('strong', null, 'Tuesday 3 March 2026'), '.');
h('button', { type: 'button', class: 'dm-btn', onclick: go }, 'Send reminder');
```

#### `replace(el, ...children)` returns el

Empties `el` and appends the children (same rules as `h`).

#### `append(el, children[])` returns el

Appends an array of children (same rules as `h`).

### Building blocks

Each returns either an element, or an object `{ el, ... }` when it has state. Put `el` in the page.

#### `button(label, onClick, variant?)` returns HTMLButtonElement

`<button type="button" class="dm-btn">`; `variant` `'ghost'` adds `dm-btn-ghost`. `onClick` is guarded.

#### `field(options)` returns `{ el, input, value, error(msg) }`

A labelled input: `div.dm-field` > `label.dm-label[for]`, optional `p.dm-hint`, `input.dm-input`, `p.dm-error`. The input's `aria-describedby` points at the hint and the error. There is no select: use `choiceGroup` for a fixed list of options (it is easier to use on a phone and shows every option).

| Option | Meaning |
| --- | --- |
| `id` | Input id. Use `api.id('last')`. Generated if missing. |
| `label` | Visible label text (required). |
| `type` | `'text'` (default), `'number'`, `'date'`, `'time'` and so on. A date input's value is ISO `YYYY-MM-DD`, and `''` while the visitor is part way through typing one. |
| `value` | Starting value. |
| `hint` | Help line under the label. |
| `attrs` | Extra input attributes, for example `{ min: '2020-01-01', inputmode: 'numeric' }`. |
| `onInput(value)` | Called on every edit (`input` event). Guarded. |

`value` is a getter and setter. `error('Message')` shows the message, sets `aria-invalid="true"` and colours the border; `error('')` clears both. Announce errors too: the error text is only read when focus is on the field.

```js
const last = field({ id: api.id('last'), label: 'Date of last treatment', type: 'date', value: '2025-09-02', onInput: update });
```

#### `choiceGroup(options)` returns `{ el, group, value, set(v), disable(flag) }`

Radio semantics on buttons: `div.dm-field` > `p.dm-label` + `div.dm-choices[role=radiogroup][aria-labelledby]` > `button.dm-choice[role=radio][aria-checked]`. One tab stop (roving `tabindex`); Arrow keys move and select (wrapping), Home and End jump, Enter, Space and click select. The checked choice shows a filled dot as well as a colour, so it does not rely on colour alone.

| Option | Meaning |
| --- | --- |
| `id` | Group id (use `api.id(...)`). |
| `label` | Visible group label (required). |
| `options` | Strings, or `{ value, label, hint? }`. Values are compared with `===`. |
| `value` | The starting value. |
| `onChange(value)` | Called when the visitor picks (not when you call `set`). Guarded. |

`value` is a getter; `set(v)` selects without calling `onChange`. `disable(true)` disables every choice (they drop out of the tab order) and sets `aria-disabled` on the group; say why in a hint next to it, as the reference demo does for the reply group when there is no consent to text.

#### `message({ text, meta?, side? })` returns Element

`side` `'in'` (default, received, left), `'out'` (sent, right, accent) or `'system'` (centred small line, returns a `p.dm-msg-sys`). `meta` is the small line above the text ("SMS, Thu 2 Sep 2027, 9:00 am"); leave it out or `''` for none. The text keeps line breaks (`white-space: pre-line`). The object shape is the same one a logic file can return, so `messages.map(message)` works.

#### `phone({ title?, label? }, ...children)` returns Element

Phone frame with a top bar (`title`, default "Messages") and a screen (`div.dm-phone-screen[data-lenis-prevent]`) holding the children. `label` is the frame's accessible name (default "Phone preview"). In live mode the screen scrolls past 30rem, so after adding messages scroll it to the newest one: `screen.scrollTop = screen.scrollHeight` (get it with `el.querySelector('.dm-phone-screen')`).

#### `steps(items)` returns HTMLOListElement

`items`: `{ title, text?, when?, state? }`, `state` one of `'done'`, `'now'` (gets `aria-current="step"`), `'fail'`, or nothing. Rebuild the list to update it. If your logic returns events in this shape, pass them straight in, as the reference demo does.

#### `summary({ title?, level?, rows, note? })` returns Element

`div.dm-card` with an `h4` (or `h<level>`) title, a `dl.dm-dl` of `rows` (`[[label, value], ...]`, values may be nodes) and an optional `p.dm-note`.

#### `pill(text, tone?)` returns HTMLSpanElement

`tone`: `'ok'`, `'wait'`, `'fail'`, or nothing (neutral).

#### `copyText(text)` returns Promise of boolean

Clipboard write; resolves `false` when the browser refuses or has no clipboard. Show a fallback message then (for example "Select the text and copy it").

#### `uid(prefix?)` returns string

`"<prefix>-<n>"` with a counter that never repeats on the page. Used for ids you did not pass to `field` or `choiceGroup`; prefer `api.id(name)`.

### Environment

#### `prefersReducedMotion()` returns boolean

Live check of the media query. `api.reducedMotion` holds the value at press time.

### Dates

Pure functions on ISO date strings (`"YYYY-MM-DD"`), with no time zones and no locale data, so they behave the same in Node tests and every browser. Safe to import from a logic file.

| Function | Returns |
| --- | --- |
| `parseISODate(s)` | `{ y, m, d }` (month 1 to 12), or `null` if `s` is not a real calendar date (`"2025-02-29"` is null, `"2024-02-29"` is fine). |
| `isValidISODate(s)` | boolean. |
| `daysInMonth(y, m)` | 28 to 31 (`m` is 1 to 12). |
| `addDays(s, n)` | ISO date `n` days later (negative goes back). Throws `RangeError` on an invalid date. |
| `addMonths(s, n)` | ISO date `n` calendar months later, clamped to the month's last day: `addMonths('2025-01-31', 1)` is `'2025-02-28'`, `addMonths('2024-01-31', 1)` is `'2024-02-29'`. Throws on an invalid date. |
| `daysBetween(a, b)` | Whole days from `a` to `b` (negative when `b` is earlier). |
| `weekday(s)` | 0 (Sunday) to 6 (Saturday). |
| `formatDate(s, { short?, weekday?, year? })` | Australian style: `"Tuesday 3 March 2026"`; `short: true` gives `"Tue 3 Mar 2026"`; `weekday: false` and `year: false` drop those parts. Empty string for an invalid date. |
| `todayISO(now?)` | Today in the visitor's local time zone. Not pure: call it in `<slug>.js` and pass the result to your logic. |

### Pitfalls

- **Reset replaces every node in the root.** Do not keep references to elements across a reset; `init` runs again from scratch on the next press. Listeners attached to the root itself survive a reset: attach them with `api.on`, which removes them.
- **Anything outside the root is not restored.** Only change what is inside `#dm-<slug>`, and do not add attributes or classes to the root other than through CSS on `.dm-live`.
- **Classes in the static fragment need CSS.** `check_site.py` fails any class in the page with no rule in `tailwind.min.css`, `style.css` or the demo stylesheet. Every kit class listed above has a rule; a new class you invent for the static markup needs a rule in `<slug>.css`, even an empty-looking one such as `#dm-<slug> .dm-x{display:block}`.
- **`build_demos.py` scans the source text, comments removed.** An absolute URL anywhere in your JS fails the build, including the SVG namespace string `http://www.w3.org/2000/svg`: draw SVG in the static markup instead of with `createElementNS`. The words `Notification` and `IntersectionObserver` fail it in any position, even inside a string. In a logic file the words `document`, `window` and `navigator` fail it even inside a string or a message text ("a two-hour window" will not build: say "a two-hour slot"). Only whole-line `//` comments and `/* */` comments are removed before the scan; a `//` comment after code on the same line is scanned.
- **Do not use `hidden` or `display:none` to stage content.** The static markup may not hide anything; in live mode, build what you need instead of revealing hidden parts.
- **No `<a href="#...">`.** The site hijacks those for smooth scrolling. Controls are buttons.
- **No Tailwind classes.** The site's Tailwind build is prebuilt; a utility class that is not already in it does nothing.
- **Text contrast.** `--text-faint` is not text-safe in dark mode (15 percent white). Use `--text-muted` for secondary text and `--accent-light` (not `--accent`) for accent-coloured text. White text is only for `--accent` backgrounds.
- **Keep the static example and the logic in step.** Test that the logic reproduces the exact dates and messages of the static example; when the spec changes, both change.
- **Do not read the clock in logic.** Pass "today" in. Otherwise tests break on a later day.
- **Size.** With every export used the kit is about 6.4 KB of the 24 KB script budget; `mount`, `h`, `replace` and `button` alone are about 2.5 KB. The kit stylesheet is about 5.5 KB of the 12 KB budget, all of it always included, so keep `<slug>.css` small (the reference demo's is under 1 KB). `build_demos.py` prints a PROBLEM line when a bundle is over; it says nothing about sizes otherwise, so run `ls -l demos/<slug>.min.*`. The pest control bundle is about 14.6 KB: a text-heavy spec fills the budget fast.
- **Tree shaking needs plain values.** esbuild drops an unused export only when it can prove it has no side effects. A string built with `+`, a `.split()`, `.map()` or any call at the top level is kept in every bundle even if nothing uses it. Write top-level constants as plain literals; put templates that only the static example needs in their own export (see `SLOT_TAKEN` and `POST_TREATMENT` in `pest-control.logic.js`).
- **esbuild deletes empty CSS rules.** A rule like `#dm-x .dm-y{}` vanishes from the bundle, and then `check_site.py` reports the class as having no CSS. Give it a real declaration.
- **Re-rendering moves focus.** If a button rebuilds the part of the page it sits in, the button is gone and focus falls to `<body>`. After the rebuild, focus the next sensible control or the result card (give it `tabindex="-1"`). The reference demo does this for the follow-up reply buttons.
- **Keep the static note.** Lines that are the same in static and live (the example-values note, a regulator line) can be moved from the snapshot instead of retyped: `const note = api.stage.querySelector(':scope > .dm-note')`, then pass `note` to `replace(api.stage, ..., note)`. It saves bytes and keeps the wording identical.
- **Date inputs and typing.** A date input reports `''` until the whole date is typed, so validate gently (show the error, keep the controls) and do not treat `''` as a crash.
- **Em and en dashes** fail the page build and the site check, including in strings your script writes to the page. Use commas, colons or "to".
<!-- kit-api:end -->
