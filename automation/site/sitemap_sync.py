#!/usr/bin/env python3
"""Keep sitemap.xml in step with the page registry.

For every page in automation/pages/pages.json that is live (mode v2, or hand-maintained) and has a
`lastmod` date: update that URL's <lastmod>, or add the URL if the sitemap does not list it yet.
New URLs go in a block between <!-- pages:start --> and <!-- pages:end -->, placed just before the
research queue's own block, which publish.py manages and this script never touches.

Only set `lastmod` in the registry when a page's content really changed: the date is a claim to
search engines.

Usage:
  python3 automation/site/sitemap_sync.py            write
  python3 automation/site/sitemap_sync.py --check    report what would change, write nothing
"""
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
SITE = "https://nunik.co"
START, END = "  <!-- pages:start -->", "  <!-- pages:end -->"
PRIORITY = {"city": "0.8", "niche": "0.8", "hub": "0.85", "index": "0.85", "service": "0.9",
            "services": "0.9", "locations": "0.8", "core": "0.9"}


def entry(loc, lastmod, kind):
    return (f"  <url>\n    <loc>{loc}</loc>\n    <lastmod>{lastmod}</lastmod>\n"
            f"    <changefreq>monthly</changefreq>\n    <priority>{PRIORITY.get(kind, '0.8')}</priority>\n  </url>\n")


def main(argv):
    check = "--check" in argv
    sm = ROOT / "sitemap.xml"
    text = orig = sm.read_text(encoding="utf-8")
    pages = json.loads((ROOT / "automation/pages/pages.json").read_text(encoding="utf-8"))["pages"]
    block = re.search(re.escape(START) + r"\n(.*?)" + re.escape(END), text, re.S)
    added = block.group(1) if block else ""
    changes = []
    for p in pages:
        if p.get("mode") not in ("v2", "hand") or not p.get("lastmod"):
            continue
        if not (ROOT / p["path"] / "index.html").exists():
            continue
        loc = f"{SITE}/{p['path']}/" if p["path"] else f"{SITE}/"
        rx = re.compile(r"(<loc>" + re.escape(loc) + r"</loc>\s*<lastmod>)([^<]*)")
        m = rx.search(text)
        if m:
            if m.group(2) != p["lastmod"]:
                text = rx.sub(lambda x: x.group(1) + p["lastmod"], text, count=1)
                changes.append(f"lastmod {m.group(2)} -> {p['lastmod']}  {loc}")
        else:
            added += entry(loc, p["lastmod"], p["kind"])
            changes.append(f"added  {loc}")
    new_block = f"{START}\n{added}{END}"
    if block:
        text = text[:block.start()] + new_block + text[block.end():]
    elif added:
        anchor = "<!-- queue:start -->" if "<!-- queue:start -->" in text else "</urlset>"
        i = text.index(anchor)
        i = text.rfind("\n", 0, i) + 1 if anchor != "</urlset>" else i
        text = text[:i] + new_block + "\n" + text[i:]
    for c in changes:
        print(c)
    print(f"{len(changes)} change(s)" + (" (check only)" if check else ""))
    if text != orig and not check:
        sm.write_text(text, encoding="utf-8")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
