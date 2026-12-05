#!/usr/bin/env python3
"""Make one counted, asserted edit to the header, mobile nav or footer of every hand-maintained page.

The site has no includes: nav and footer are pasted into every page. Generated pages take their
chrome from automation/pages/chrome.html (edited here too), so they are skipped and rebuilt afterwards:

  python3 automation/site/chrome_edit.py [--dry]
  python3 automation/pages/build.py
  python3 automation/research-queue/build.py && python3 automation/research-queue/publish.py

Each edit is an exact string replacement inside one region. A page that does not contain the old
string exactly once (and does not already contain the new one) is reported and nothing is written.
"""
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
SKIP_DIRS = {"automation", "_queue", "_preview", "node_modules", ".git", "seo", ".claude", ".vscode", ".github", "demos"}
REGIONS = {
    "header": r'<header id="site-header".*?</header>',
    "mobile": r'<div id="mobile-nav".*?</nav>\s*</div>',
    "footer": r"<footer.*?</footer>",
}
HEAD = 'class="font-mono text-xs t-accent uppercase tracking-widest mb-2'
MOBILE = '<a class="nav-link t-text text-sm font-medium tracking-[0.15em] uppercase block py-3" href="{}">{}</a>'
DESK = ('<a class="nav-link t-muted text-[10px] md:text-[11px] font-medium tracking-[0.12em] md:tracking-[0.15em] '
        'uppercase whitespace-nowrap" href="{}">{}</a>')

# (name, region, old, new). {WEB} is the page's own link to the web service (the home page uses #artha).
EDITS = [
    ("footer: Services heading links to /services/", "footer",
     f'<p {HEAD}" style="opacity:0.6;">Services</p>',
     f'<a href="/services/" {HEAD} nav-link block hover:t-text" style="opacity:0.6;">Services</a>'),
    ("footer: Locations heading links to /locations/", "footer",
     f'<p {HEAD}" style="opacity:0.6;">Locations</p>',
     f'<a href="/locations/" {HEAD} nav-link block hover:t-text" style="opacity:0.6;">Locations</a>'),
    ("footer: Australia-wide line", "footer",
     '<p class="t-faint text-[10px] tracking-widest mt-3">Delivered remotely worldwide.</p>',
     '<p class="t-faint text-[10px] tracking-widest mt-3">Working with businesses across Australia.</p>'),
    ("footer: About link", "footer",
     '<li><a class="nav-link hover:t-text" href="/locations/canberra/">Web design Canberra</a></li>',
     '<li><a class="nav-link hover:t-text" href="/locations/canberra/">Web design Canberra</a></li>\n'
     '                    <li><a class="nav-link hover:t-text" href="/about/">About Nunik Co.</a></li>'),
    ("mobile nav: Industries", "mobile",
     MOBILE.format("{WEB}", "Web") + "\n",
     MOBILE.format("{WEB}", "Web") + "\n            " + MOBILE.format("/industries/", "Industries") + "\n"),
]


# The booking page's footer has no Locations column on purpose.
OPTIONAL = {"book/index.html": {"footer: About link", "footer: Locations heading links to /locations/", "footer: Australia-wide line"}}


def generated_paths():
    reg = json.loads((ROOT / "automation/pages/pages.json").read_text())["pages"]
    return {p["path"] for p in reg if p.get("mode") in ("legacy", "v2")}


def main(argv):
    dry = "--dry" in argv
    skip = generated_paths()
    pages = []
    for f in sorted(ROOT.glob("**/*.html")):
        parts = f.relative_to(ROOT).parts
        if parts[0] in SKIP_DIRS or "/".join(parts[:-1]) in skip:
            continue
        pages.append(f)
    pages.append(ROOT / "automation/pages/chrome.html")  # the generated pages' template
    problems, writes = [], []
    for f in pages:
        text = orig = f.read_text(encoding="utf-8")
        rel = str(f.relative_to(ROOT))
        web = "#artha" if rel == "index.html" else "/services/web/"
        for name, region, old, new in EDITS:
            old, new = old.replace("{WEB}", web), new.replace("{WEB}", web)
            m = re.search(REGIONS[region], text, re.S)
            if not m:
                problems.append(f"{rel}: no {region} region ({name})")
                continue
            block = m.group(0)
            if new in block:
                continue  # already applied
            if block.count(old) == 0 and name in OPTIONAL.get(rel, ()):
                continue
            if block.count(old) != 1:
                problems.append(f"{rel}: expected one match, found {block.count(old)} ({name})")
                continue
            text = text[:m.start()] + block.replace(old, new) + text[m.end():]
        if text != orig:
            writes.append((f, text))
    for p in problems:
        print("PROBLEM", p)
    if problems:
        print("nothing written")
        return 1
    if not dry:
        for f, text in writes:
            f.write_text(text, encoding="utf-8")
    print(f"{len(pages)} hand-maintained pages, {len(writes)} {'would change' if dry else 'changed'}")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
