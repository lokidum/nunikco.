# Demo kit contract

Every rebuilt page carries one worked example ("demo") of the real workflow for that kind of business. This file is the contract for building one. `RULES.md` section 6 has the short version; the build (`v2.py`) and the harness (`automation/qa/check_site.py`) enforce what they can.

## Files for a page with slug `<slug>`

| File | Purpose |
| --- | --- |
| `automation/pages/content/<slug>.demo.html` | The static, finished example. This is what Google and a visitor without JavaScript read. |
| `automation/pages/demos/<slug>.logic.js` | Pure functions only (no `document`, no `window`). Named exports. Everything the demo calculates lives here. |
| `automation/pages/demos/<slug>.js` | DOM wiring. Imports `./kit.js` and `./<slug>.logic.js`. |
| `automation/pages/demos/<slug>.css` | Starts with `@import "./kit.css";`. Every other selector is scoped under `#dm-<slug>`. |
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
- Size: the bundled script 15 KB or less minified, the bundled stylesheet 8 KB or less.
- No external assets: no images, fonts or icons from a URL. Inline SVG is fine.

## Design rules

- Colours only from the site tokens: `--bg`, `--text`, `--text-muted`, `--text-faint`, `--glass-bg`, `--glass-bg-hover`, `--glass-border`, `--glass-border-hover`, `--glass-shadow`, `--accent`, `--accent-light`, `--accent-glow`, `--teal`, `--divider`, `--terminal-green`, `--frosted-bg`, `--frosted-border`. No hex or rgb values, except `#fff` for text on an `--accent` background. The tokens switch for the dark theme (`.dark` on `<html>`), so a demo that only uses tokens is themed for free.
- Type: inherit the page font for text. Headings inside the demo use `font-family: 'Newsreader', Georgia, serif; font-style: italic; font-weight: 400`. Small labels use `ui-monospace, SFMono-Regular, Menlo, monospace`.
- Shape language matches the site's glass cards: `border-radius: 0.75rem`, `1px solid var(--glass-border)`, `background: var(--glass-bg)`.
- Layout: one column at 360 px with no horizontal scroll; two columns allowed from 900 px (controls on the left, result on the right). A phone frame is at most 320 px wide.
- Touch targets at least 44 px high. Visible `:focus-visible` outline in `--accent`. Text contrast at least 4.5 to 1 in both themes.
- Motion: short transitions only, and none at all under `@media (prefers-reduced-motion: reduce)`.
- Nothing `position: fixed` or `sticky`. The page has a fixed "Book a call" button at the bottom right; keep `z-index` below 30.
- An inner scrolling area needs `data-lenis-prevent` or the page's smooth scrolling swallows the wheel.
- Every control has a visible label. Results that change are announced through the kit's live region (`api.announce`).
- Desktop visitors see a custom cursor dot instead of the system pointer; the kit keeps it reacting to controls you create.

## Each demo is different

The brief names the interaction for the page (a calendar that fits durations, a phone layout that rearranges, a routing table, a checklist on a diagram). Build that. Two pages must not end up as the same stepper with different nouns: if the kit's helpers push you towards a generic wizard, write the interaction by hand.

## Kit API reference

Written by the kit's author. Keep it exact: demo builders read only this section and the reference demo (`pest-control`).

<!-- kit-api:start -->
(to be filled in when the kit is built)
<!-- kit-api:end -->
