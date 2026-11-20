#!/usr/bin/env python3
"""Rewrite the Services, Industries and Locations sections of llms.txt from the page registry.

Each line is the page's label and its meta description, so llms.txt never says anything the page
does not. Everything from "## Booking" down (including the research list that publish.py manages)
is left alone.

Usage: python3 automation/site/llms_sync.py [--check]
"""
import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
SITE = "https://nunik.co"


def main(argv):
    reg = json.loads((ROOT / "automation/pages/pages.json").read_text(encoding="utf-8"))["pages"]
    content = ROOT / "automation/pages/content"

    def line(p, label=None):
        c = json.loads((content / f"{p['slug']}.json").read_text(encoding="utf-8"))
        return f"- [{label or p['label']}]({SITE}/{p['path']}/): {c['description']}"

    by = {p["slug"]: p for p in reg}
    kids = lambda slug: [p for p in reg if p.get("parent") == slug]
    out = ["## Services", line(by["services"], "Services: which one first")]
    out += [line(p) for p in kids("services")]
    out += ["", "## Industries", "", line(by["industries"], "Industries: find your page")]
    for hub in kids("industries"):
        out += ["", f"### {hub['label']}", line(hub, f"{hub['label']} hub")]
        out += [line(p) for p in kids(hub["slug"])]
    out += ["", "## Locations", line(by["locations"], "Where we work")]
    canberra = by["canberra"]
    out.append(f"- [Canberra (home base)]({SITE}/{canberra['path']}/): {canberra['card_blurb']}")
    out += [line(p) for p in kids("locations") if p["kind"] == "city"]
    out.append("")

    ll = ROOT / "llms.txt"
    text = ll.read_text(encoding="utf-8")
    a, b = text.index("## Services"), text.index("## Booking")
    new = text[:a] + "\n".join(out) + "\n" + text[b:]
    if new != text and "--check" not in argv:
        ll.write_text(new, encoding="utf-8")
    print("llms.txt", "unchanged" if new == text else ("would change" if "--check" in argv else "updated"))
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
