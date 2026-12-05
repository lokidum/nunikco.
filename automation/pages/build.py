#!/usr/bin/env python3
"""Build the industry and city pages.

Every page listed in pages.json is rendered from the site chrome (head, header, nav,
footer and scripts, held in chrome.html) plus that page's own content. chrome.html is
a full page whose title, description, canonical, social tags, JSON-LD and <main> are
replaced; automation/site/chrome_edit.py keeps its header, nav and footer in step with
the hand-maintained pages, and the test harness fails if they drift apart.

Two modes per page:
  legacy  the page's current <main> and head tags, stored verbatim in legacy/. Rendering
          a legacy page must reproduce the published file byte for byte; that is the
          proof the chrome is right.
  v2      the rebuilt page, rendered from content/<slug>.json, .body.html and .demo.html.

Usage:
  python3 automation/pages/build.py                 build every page into the site
  python3 automation/pages/build.py --check         validate only, write nothing
  python3 automation/pages/build.py --only SLUG     one page (repeatable)
  python3 automation/pages/build.py --out DIR       preview: write under DIR instead of the site root,
                                                    and render any page that has content as v2
  python3 automation/pages/build.py --extract       (re)capture legacy/ from the published pages
"""
import html
import json
import re
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
CHROME_SRC = HERE / "chrome.html"
SITE = "https://nunik.co"
LEGACY = HERE / "legacy"
CONTENT = HERE / "content"



def _load(name, path):
    """Import a sibling script by path (both generators are called build.py)."""
    import importlib.util
    spec = importlib.util.spec_from_file_location(name, path)
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


research_build = _load("research_build", ROOT / "automation/research-queue/build.py")
check_fragment = research_build.check_fragment  # unbalanced tags, em and en dashes
toggle_links = _load("research_publish", ROOT / "automation/research-queue/publish.py").toggle_links
sys.path.insert(0, str(HERE))

# Each slot must match exactly once in the chrome source and in every legacy page.
SLOTS = [
    ("title", r"<title>.*?</title>"),
    ("description", r'<meta name="description" content="[^"]*"/>'),
    ("canonical", r'<link rel="canonical" href="[^"]*"/>'),
    ("hreflang_au", r'<link rel="alternate" hreflang="en-au" href="[^"]*"/>'),
    ("hreflang_x", r'<link rel="alternate" hreflang="x-default" href="[^"]*"/>'),
    ("og_title", r'<meta property="og:title" content="[^"]*"/>'),
    ("og_description", r'<meta property="og:description" content="[^"]*"/>'),
    ("og_url", r'<meta property="og:url" content="[^"]*"/>'),
    ("twitter_title", r'<meta name="twitter:title" content="[^"]*"/>'),
    ("twitter_description", r'<meta name="twitter:description" content="[^"]*"/>'),
    ("jsonld", r'<script type="application/ld\+json">.*?</script>'),
    ("main", r"<main>.*?</main>"),
]
MAIN_JS = '<script defer src="/main.min.js"></script>'


def ph(name):
    return "{{" + name.upper() + "}}"


def one(rx, text, what):
    found = re.findall(rx, text, flags=re.S)
    assert len(found) == 1, f"{what}: expected one match for {rx[:50]!r}, found {len(found)}"
    return found[0]


def load_template():
    t = CHROME_SRC.read_text(encoding="utf-8")
    for name, rx in SLOTS:
        one(rx, t, "chrome source")
        t = re.sub(rx, lambda _m, n=name: ph(n), t, count=1, flags=re.S)
    assert t.count("</head>") == 1 and t.count(MAIN_JS) == 1
    t = t.replace("</head>", ph("head_extra") + "</head>")
    t = t.replace(MAIN_JS, MAIN_JS + ph("body_extra"))
    return t


def fill(template, slots, head_extra="", body_extra=""):
    out = template
    for name, _ in SLOTS:
        out = out.replace(ph(name), slots[name])
    out = out.replace(ph("head_extra"), head_extra).replace(ph("body_extra"), body_extra)
    assert "{{" not in out.split("<main>")[0], "unfilled placeholder in head"
    return out


NAV_LINK = ('<a class="nav-link t-muted text-[10px] md:text-[11px] font-medium tracking-[0.12em] md:tracking-[0.15em] '
            'uppercase whitespace-nowrap" href="{href}">')
NAV_LINK_ACTIVE = ('<a class="nav-link t-accent text-[10px] md:text-[11px] font-medium tracking-[0.12em] md:tracking-[0.15em] '
                   'uppercase whitespace-nowrap" style="border-bottom:1px solid var(--accent);padding-bottom:3px;" href="{href}">')


def mark_nav(text, href):
    """Highlight one item in the desktop nav, the way the hand-written service pages do."""
    old, new = NAV_LINK.format(href=href), NAV_LINK_ACTIVE.format(href=href)
    assert text.count(old) == 1, f"nav link {href} not found once"
    return text.replace(old, new)


SECTION_RX = re.compile(r'<section class="(relative py-\d+ md:py-\d+)( frosted-section)?"')


def alternate_sections(text):
    """Make the page's bands strictly alternate: frosted, plain, frosted, ... after the hero."""
    a, b = text.find("<main>"), text.find("</main>")
    if a < 0 or b < 0:
        return text
    n = [0]

    def swap(m):
        n[0] += 1
        return f'<section class="{m.group(1)}{" frosted-section" if n[0] % 2 else ""}"'
    return text[:a] + SECTION_RX.sub(swap, text[a:b]) + text[b:]


def registry():
    return json.loads((HERE / "pages.json").read_text(encoding="utf-8"))["pages"]


def out_path(page, base):
    return base / page["path"] / "index.html"


# ── legacy ──────────────────────────────────────────────────────────────

def extract_legacy(page):
    src = (ROOT / page["path"] / "index.html").read_text(encoding="utf-8")
    slots = {name: one(rx, src, page["slug"]) for name, rx in SLOTS}
    main = slots.pop("main")
    LEGACY.mkdir(exist_ok=True)
    (LEGACY / f"{page['slug']}.json").write_text(json.dumps(slots, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    (LEGACY / f"{page['slug']}.main.html").write_text(main, encoding="utf-8")


def render_legacy(template, page):
    slots = json.loads((LEGACY / f"{page['slug']}.json").read_text(encoding="utf-8"))
    slots["main"] = (LEGACY / f"{page['slug']}.main.html").read_text(encoding="utf-8")
    return fill(template, slots), []


# ── main ────────────────────────────────────────────────────────────────

def main(argv):
    check_only = "--check" in argv
    only = [argv[i + 1] for i, a in enumerate(argv) if a == "--only" and i + 1 < len(argv)]
    base = ROOT
    preview = "--out" in argv
    if preview:
        base = (ROOT / argv[argv.index("--out") + 1]).resolve()
    pages = registry()
    if "--extract" in argv:
        for p in pages:
            if p.get("mode") == "legacy" and (not only or p["slug"] in only):
                extract_legacy(p)
        print("captured legacy content")
        return 0

    template = load_template()
    problems, built = [], 0
    queries = {}
    for p in pages:
        if p.get("mode") == "hand":
            continue
        q = p.get("primary_query")
        if q:
            if q in queries:
                problems.append(f"{p['slug']}: primary query {q!r} is already used by {queries[q]}")
            queries[q] = p["slug"]
    for p in pages:
        if only and p["slug"] not in only:
            continue
        # A page renders as v2 once it is switched over in pages.json. In a preview build
        # (--out) it renders as v2 as soon as its content file exists, so work in progress
        # can be looked at without touching the published page.
        has_content = (CONTENT / f"{p['slug']}.json").exists()
        use_v2 = p.get("mode") == "v2" or (preview and has_content)
        if p.get("mode") == "hand":
            if not p.get("demo") or not (CONTENT / f"{p['slug']}.demo.html").exists():
                continue  # hand-maintained page with no worked example to place
            from v2 import inject_demo
            source = (ROOT / p["path"] / "index.html").read_text(encoding="utf-8")
            text, probs = inject_demo(p, source, check_fragment)
            text = alternate_sections(text)
            if preview and not p["path"]:
                # the home page uses relative asset paths; in a preview folder they must resolve from the site root
                text = text.replace("<head>", '<head>\n    <base href="/"/>', 1)
            problems += probs
            if not check_only and not probs:
                dest = out_path(p, base)
                dest.parent.mkdir(parents=True, exist_ok=True)
                dest.write_text(text, encoding="utf-8")
                built += 1
            continue
        if not use_v2 and p.get("mode") != "legacy":
            continue  # planned page with nothing to show yet
        try:
            if not use_v2:
                text, probs = render_legacy(template, p)
            else:
                from v2 import render_v2  # rebuilt pages
                text, probs = render_v2(template, p, pages, fill, check_fragment, toggle_links)
        except (AssertionError, FileNotFoundError, KeyError) as e:
            problems.append(f"{p['slug']}: {e}")
            continue
        if text:
            text = alternate_sections(text)
        if p.get("nav_active") and text:
            text = mark_nav(text, p["nav_active"])
        problems += probs
        if not check_only and not probs:
            dest = out_path(p, base)
            dest.parent.mkdir(parents=True, exist_ok=True)
            dest.write_text(text, encoding="utf-8")
            built += 1
    print(f"built {built} of {len(pages) if not only else len(only)} pages" + (" (check only)" if check_only else ""))
    for x in problems:
        print("PROBLEM", x)
    return 1 if problems else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
