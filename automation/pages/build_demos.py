#!/usr/bin/env python3
"""Bundle each page's demo and check it against the kit contract (demos/KIT.md).

  automation/pages/demos/<slug>.js  (+ kit.js, <slug>.logic.js)  ->  demos/<slug>.min.js
  automation/pages/demos/<slug>.css (+ kit.css)                  ->  demos/<slug>.min.css

Usage:
  python3 automation/pages/build_demos.py                bundle every demo
  python3 automation/pages/build_demos.py --only SLUG    one demo (repeatable)
  python3 automation/pages/build_demos.py --check        check sources only, write nothing
"""
import re
import subprocess
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
SRC = HERE / "demos"
OUT = ROOT / "demos"
JS_LIMIT, CSS_LIMIT = 24 * 1024, 12800

BANNED_JS = [
    (r"\bfetch\s*\(", "fetch"), (r"XMLHttpRequest", "XMLHttpRequest"), (r"sendBeacon", "sendBeacon"),
    (r"\bWebSocket\b", "WebSocket"), (r"\bEventSource\b", "EventSource"), (r"\bimport\s*\(", "dynamic import"),
    (r"localStorage", "localStorage"), (r"sessionStorage", "sessionStorage"), (r"indexedDB", "indexedDB"),
    (r"document\.cookie", "cookies"), (r"\bgtag\b", "gtag"), (r"dataLayer", "dataLayer"),
    (r"window\.open", "window.open"), (r"\blocation\.(href|assign|replace)", "navigation"),
    (r"geolocation", "geolocation"), (r"getUserMedia", "camera or microphone"), (r"new Notification|Notification\.", "notifications"),
    (r"IntersectionObserver", "IntersectionObserver (demos start on a button press, not on scroll)"),
    (r"""["'](tel|sms|mailto):""", "tel, sms or mailto links"), (r"wa\.me|api\.whatsapp", "WhatsApp links"),
    (r"https?://(?!www\.w3\.org/)", "an absolute URL"), (r"\bgsap\b|\bLenis\b|ScrollTrigger", "a dependency on the page's own scripts"),
]
TOKENS = {"--bg", "--text", "--text-muted", "--text-faint", "--glass-bg", "--glass-bg-hover", "--glass-border",
          "--glass-border-hover", "--glass-shadow", "--accent", "--accent-light", "--accent-glow", "--teal",
          "--divider", "--terminal-green", "--frosted-bg", "--frosted-border",
          "--brand-teal", "--brand-tan", "--brand-ink", "--brand-bone", "--brand-rust", "--heading-sub"}


def strip_comments(text):
    text = re.sub(r"/\*.*?\*/", "", text, flags=re.S)
    text = re.sub(r"(?m)^\s*//.*$", "", text)
    return re.sub(r"""(?m)(?<=[;{}),\s])//(?![^\n]*["'`])[^\n]*$""", "", text)  # trailing comments


def slugs():
    return sorted(p.stem for p in SRC.glob("*.js")
                  if p.stem != "kit" and not p.name.endswith((".logic.js", ".test.js")) and " " not in p.name)


def check_sources(slug):
    probs = []
    for name in (f"{slug}.js", f"{slug}.logic.js", "kit.js"):
        p = SRC / name
        if not p.exists():
            probs.append(f"{name}: missing")
            continue
        code = strip_comments(p.read_text(encoding="utf-8"))
        for rx, what in BANNED_JS:
            if re.search(rx, code):
                probs.append(f"{name}: uses {what}")
    logic = SRC / f"{slug}.logic.js"
    if logic.exists() and re.search(r"\b(document|window|navigator)\s*[.\[]", strip_comments(logic.read_text(encoding="utf-8"))):
        probs.append(f"{slug}.logic.js: must be pure (no document, window or navigator)")
    if not (SRC / f"{slug}.test.js").exists():
        probs.append(f"{slug}.test.js: missing")
    css = SRC / f"{slug}.css"
    if not css.exists():
        probs.append(f"{slug}.css: missing")
        return probs
    for name in (f"{slug}.css", "kit.css"):
        text = strip_comments((SRC / name).read_text(encoding="utf-8"))
        for m in re.finditer(r"#[0-9a-fA-F]{3,8}\b", text):
            if m.group(0).lower() not in ("#fff", "#ffffff") and not re.match(r"#dm-", text[m.start():m.start() + 4]):
                probs.append(f"{name}: colour {m.group(0)} (use the site tokens)")
        if re.search(r"\b(rgba?|hsla?)\s*\(", text):
            probs.append(f"{name}: rgb or hsl colour (use the site tokens)")
        for tok in set(re.findall(r"var\(\s*(--[a-z0-9-]+)", text)):
            if tok not in TOKENS and not tok.startswith("--dm-"):
                probs.append(f"{name}: unknown token {tok}")
        if re.search(r"position\s*:\s*(fixed|sticky)", text):
            probs.append(f"{name}: position fixed or sticky")
        if re.search(r"url\(", text):
            probs.append(f"{name}: url() (no external assets)")
    text = strip_comments(css.read_text(encoding="utf-8"))
    if '@import "./kit.css";' not in text and "@import './kit.css';" not in text:
        probs.append(f'{slug}.css: must start with @import "./kit.css";')
    body = re.sub(r"@import[^;]*;", "", text)
    body = re.sub(r"@media[^{]*\{", "", body)
    body = re.sub(r"@keyframes[^{]*\{(?:[^{}]*\{[^{}]*\})*[^{}]*\}", "", body)
    for sel in re.findall(r"(?:^|\})\s*([^{}@]+)\{", body):
        for part in sel.split(","):
            part = part.strip()
            if part and not part.startswith((f"#dm-{slug}", f".dark #dm-{slug}")):
                probs.append(f"{slug}.css: selector {part[:50]!r} must start with #dm-{slug}")
    return probs


def bundle(slug):
    OUT.mkdir(exist_ok=True)
    js_out, css_out = OUT / f"{slug}.min.js", OUT / f"{slug}.min.css"
    runs = [
        ["npx", "--yes", "esbuild", str(SRC / f"{slug}.js"), "--bundle", "--format=iife", "--minify",
         "--target=es2020", f"--outfile={js_out}", "--log-level=warning"],
        ["npx", "--yes", "esbuild", str(SRC / f"{slug}.css"), "--bundle", "--minify",
         f"--outfile={css_out}", "--log-level=warning"],
    ]
    probs = []
    for cmd in runs:
        r = subprocess.run(cmd, capture_output=True, text=True, cwd=ROOT)
        if r.returncode != 0:
            probs.append(f"{slug}: esbuild failed: {(r.stderr or r.stdout).strip()[:400]}")
    if probs:
        return probs
    if js_out.stat().st_size > JS_LIMIT:
        probs.append(f"{slug}.min.js is {js_out.stat().st_size} bytes (limit {JS_LIMIT})")
    if css_out.stat().st_size > CSS_LIMIT:
        probs.append(f"{slug}.min.css is {css_out.stat().st_size} bytes (limit {CSS_LIMIT})")
    print(f"  {slug}: script {js_out.stat().st_size} of {JS_LIMIT} bytes, stylesheet {css_out.stat().st_size} of {CSS_LIMIT} bytes")
    return probs


def main(argv):
    only = [argv[i + 1] for i, a in enumerate(argv) if a == "--only" and i + 1 < len(argv)]
    todo = only or slugs()
    problems = []
    for s in todo:
        probs = check_sources(s)
        if not probs and "--check" not in argv:
            probs += bundle(s)
        problems += probs
    print(f"demos: {len(todo)} checked" + ("" if "--check" in argv else ", bundled where clean"))
    for p in problems:
        print("PROBLEM", p)
    return 1 if problems else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
