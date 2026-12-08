#!/usr/bin/env python3
"""Check the built site before anything is pushed.

Runs on the files, not the live site (the live crawl is crawl_check.py, after a push).

Usage:
  python3 automation/qa/check_site.py                    whole site
  python3 automation/qa/check_site.py --overlay _preview  prefer files under _preview/ where they exist
  python3 automation/qa/check_site.py --only SLUG         report on one page (still read against the whole site)
  python3 automation/qa/check_site.py --warnings          also print warnings

Exit code 1 if any ERROR. Rebuilt pages (mode v2 in automation/pages/pages.json, and core pages
listed in automation/qa/strict.json) are held to every rule; pages not rebuilt yet get warnings.
"""
import hashlib
import html
import json
import re
import sys
from collections import defaultdict
from html.parser import HTMLParser
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
SITE = "https://nunik.co"
SKIP_DIRS = {"automation", "_queue", "_preview", "node_modules", ".git", "seo", ".claude", ".vscode", ".github"}
JS_ONLY_CLASSES = {"reveal-container", "reveal-item", "group", "parallax-img", "cursor-project", "hoverable-glass",
                   "custom-cursor-active", "dark", "ra-xref"}
SHARED_H2 = {"Pick a time. Talk to us.", "START YOUR TRANSFORMATION.", "Related pages"}
AMOUNT = r"\$\d{1,3}(?:,\d{3})+|\$\d+"
ALLOWED_AMOUNTS = {"$1,250", "$2,400", "$600", "$650", "$45", "$300", "$550", "$5,000", "$5,500"}
GATING = [r"every happy customer", r"happy customers a link", r"for the happy ones", r"only (the )?happy",
          r"if they(?:'re| are) happy[^.]{0,60}review", r"review link (?:only )?to (?:the )?(?:happy|satisfied)"]
BANNED_PHRASES = [(r"clicks a month", "a click figure written as a monthly rate"),
                  (r"impressions a month", "an impression figure written as a monthly rate"),
                  (r"\b24/7\b", "a 24/7 promise"), (r"guaranteed? (?:rankings?|results?|leads?)", "a guarantee")]
BUNDLE_BANNED = [r"\bfetch\(", r"XMLHttpRequest", r"sendBeacon", r"WebSocket", r"localStorage", r"sessionStorage",
                 r"indexedDB", r"document\.cookie", r"dataLayer", r"window\.open", r"geolocation"]


class Page(HTMLParser):
    """One pass over a page: head tags, headings, links, classes, visible text by region."""

    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.title = None
        self.meta, self.links_rel = {}, defaultdict(list)
        self.h1, self.h2 = [], []
        self.hrefs_main, self.hrefs_all = [], []
        self.classes_main = set()
        self.ld, self.robots = [], ""
        self.text_main, self.text_demo, self.text_all = [], [], []
        self._stack = []
        self._in = defaultdict(int)
        self._cap = None
        self._buf = []
        self._demo_depth = None
        self.demo_simple = False  # root has data-pattern="simple" (the short three-step demo)
        self._shared_depth = None  # inside a block the build marks as shared boilerplate

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        self._stack.append(tag)
        if tag in ("main", "script", "style", "header", "footer", "svg", "title", "nav"):
            self._in[tag] += 1
        if tag == "meta":
            key = a.get("name") or a.get("property")
            if key:
                self.meta[key] = a.get("content", "")
            if a.get("name") == "robots":
                self.robots = a.get("content", "")
        if tag == "link" and a.get("rel"):
            self.links_rel[a["rel"] + ("|" + a["hreflang"] if a.get("hreflang") else "")].append(a.get("href", ""))
        if tag == "script" and a.get("type") == "application/ld+json":
            self._cap = "ld"
            self._buf = []
        if tag in ("h1", "h2", "title") and self._cap is None:
            self._cap = tag
            self._buf = []
        if tag == "a" and a.get("href"):
            self.hrefs_all.append(a["href"])
            if self._in["main"] and not self._in["nav"]:
                self.hrefs_main.append(a["href"])
        if self._in["main"]:
            for c in (a.get("class") or "").split():
                self.classes_main.add(c)
        if "dm-root" in (a.get("class") or "").split():
            self._demo_depth = len(self._stack)
            self.demo_simple = a.get("data-pattern") == "simple"
        if "data-shared" in a and self._shared_depth is None:
            self._shared_depth = len(self._stack)

    def handle_startendtag(self, tag, attrs):
        self.handle_starttag(tag, attrs)
        self._stack.pop()
        if tag in self._in and self._in[tag]:
            self._in[tag] -= 1

    def handle_endtag(self, tag):
        if self._cap == "ld" and tag == "script":
            self.ld.append("".join(self._buf))
            self._cap = None
        elif self._cap == tag and tag in ("h1", "h2", "title"):
            text = re.sub(r"\s+", " ", "".join(self._buf)).strip()
            if tag == "title":
                self.title = text
            else:
                getattr(self, tag).append(text)
            self._cap = None
        if tag in self._in and self._in[tag]:
            self._in[tag] -= 1
        while self._stack:
            if self._stack.pop() == tag:
                break
        if self._demo_depth is not None and len(self._stack) < self._demo_depth:
            self._demo_depth = None
        if self._shared_depth is not None and len(self._stack) < self._shared_depth:
            self._shared_depth = None

    def handle_data(self, data):
        if self._cap:
            self._buf.append(data)
        if self._in["script"] or self._in["style"]:
            return
        self.text_all.append(data)
        if self._shared_depth is not None:
            return  # standard terms and the booking block: not this page's own text
        if self._in["main"] and not self._in["nav"]:
            (self.text_demo if self._demo_depth is not None else self.text_main).append(data)


def norm(s):
    return re.sub(r"\s+", " ", html.unescape(s or "")).strip()


def css_classes(text):
    out = set()
    for m in re.finditer(r"\.((?:\\.|[A-Za-z0-9_-])+)", text):
        out.add(re.sub(r"\\(.)", r"\1", m.group(1)))
    return out


def shingles(text, n=5):
    w = re.findall(r"[a-z0-9$']+", text.lower())
    return {" ".join(w[i:i + n]) for i in range(len(w) - n + 1)}


def main(argv):
    overlay = None
    if "--overlay" in argv:
        overlay = (ROOT / argv[argv.index("--overlay") + 1]).resolve()
    only = [argv[i + 1] for i, a in enumerate(argv) if a == "--only" and i + 1 < len(argv)]
    show_warn = "--warnings" in argv

    registry = json.loads((ROOT / "automation/pages/pages.json").read_text())["pages"]
    strict_file = ROOT / "automation/qa/strict.json"
    strict_paths = set(json.loads(strict_file.read_text())) if strict_file.exists() else set()
    slug_of = {p["path"]: p["slug"] for p in registry}
    v2_paths = {p["path"] for p in registry if p.get("mode") == "v2"}
    if overlay:  # generated pages built into the overlay are under test (hand-maintained pages keep their own chrome)
        v2_paths |= {p["path"] for p in registry
                     if p.get("mode") != "hand" and (overlay / p["path"] / "index.html").exists()}

    def file_for(path):
        rel = (path.strip("/") + "/index.html").lstrip("/")
        if overlay and (overlay / rel).exists():
            return overlay / rel
        return ROOT / rel

    # discover pages
    paths = set()
    for f in ROOT.glob("**/index.html"):
        parts = f.relative_to(ROOT).parts
        if parts[0] in SKIP_DIRS:
            continue
        paths.add("/".join(parts[:-1]))
    if overlay:
        for f in overlay.glob("**/index.html"):
            paths.add("/".join(f.relative_to(overlay).parts[:-1]))

    pages, errors, warns = {}, defaultdict(list), defaultdict(list)
    for path in sorted(paths):
        p = Page()
        raw = file_for(path).read_text(encoding="utf-8")
        p.feed(raw)
        p.close()
        p.raw = raw
        pages[path] = p

    def strict(path):
        return path in v2_paths or path in strict_paths

    def report(path, msg, hard=True):
        (errors if hard and strict(path) else warns)[path].append(msg)

    def err(path, msg):
        errors[path].append(msg)

    sitemap = (ROOT / "sitemap.xml").read_text(encoding="utf-8")
    locs = re.findall(r"<loc>([^<]+)</loc>", sitemap)
    loc_paths = {u.replace(SITE, "").strip("/") for u in locs}

    css_known = css_classes((ROOT / "tailwind.min.css").read_text()) | css_classes((ROOT / "style.css").read_text())

    # ── per page ──
    for path, p in pages.items():
        url = f"{SITE}/{path}/" if path else f"{SITE}/"
        noindex = "noindex" in p.robots
        indexable = not noindex and path not in ("404",)
        # sitemap
        if indexable and path not in loc_paths and not (overlay and path in v2_paths):
            report(path, "indexable page is not in sitemap.xml", hard=False)
        if noindex and path in loc_paths:
            err(path, "noindex page is listed in sitemap.xml")
        if not indexable:
            continue
        # head parity
        t = norm(p.title)
        if not t:
            err(path, "no <title>")
        for key in ("og:title", "twitter:title"):
            if norm(p.meta.get(key)) != t:
                report(path, f"{key} differs from <title>")
        d = norm(p.meta.get("description"))
        for key in ("og:description", "twitter:description"):
            if norm(p.meta.get(key)) != d:
                report(path, f"{key} differs from the meta description")
        if len(t) > 60:
            report(path, f"title is {len(t)} characters")
        if not 110 <= len(d) <= 160:
            report(path, f"description is {len(d)} characters")
        canon = p.links_rel.get("canonical", [])
        if canon != [url]:
            err(path, f"canonical is {canon}, expected {url}")
        for key in ("alternate|en-au", "alternate|x-default"):
            if p.links_rel.get(key, []) != [url]:
                report(path, f"hreflang {key.split('|')[1]} is not the page's own URL")
        if norm(p.meta.get("og:url")) != url:
            report(path, "og:url is not the page's own URL")
        if len(p.h1) != 1:
            err(path, f"{len(p.h1)} H1 elements")
        # structured data
        faq_texts = []
        for block in p.ld:
            try:
                data = json.loads(block)
            except ValueError as e:
                err(path, f"JSON-LD does not parse: {e}")
                continue
            for node in data.get("@graph", [data]) if isinstance(data, dict) else []:
                if node.get("@type") == "FAQPage":
                    for q in node.get("mainEntity", []):
                        faq_texts += [q.get("name", ""), q.get("acceptedAnswer", {}).get("text", "")]
        squash = lambda s: re.sub(r"\s+", "", html.unescape(s or ""))  # links split the visible text
        visible = squash(" ".join(p.text_all))
        for ft in faq_texts:
            if squash(ft) and squash(ft) not in visible:
                report(path, f"FAQ markup text is not on the page: {norm(ft)[:60]!r}")
        # wording
        main_text = norm(" ".join(p.text_main))
        demo_text = norm(" ".join(p.text_demo))
        for ch, label in (("—", "em dash"), ("–", "en dash")):
            if ch in main_text or ch in demo_text or ch in t or ch in d:
                report(path, f"{label} in the page text")
        for sentence in re.split(r"(?<=[.!?])\s+", main_text + " " + demo_text):
            if re.search(r"\b(never|don't|do not|avoid|not ask|without|instead of|breaks?)\b", sentence, flags=re.I):
                continue  # advice against gating is fine
            for rx in GATING:
                if re.search(rx, sentence, flags=re.I):
                    err(path, f"review gating wording: {sentence[:100]!r}")
        for rx, what in BANNED_PHRASES:
            if re.search(rx, main_text + " " + demo_text + " " + d, flags=re.I):
                report(path, what)
        for sentence in re.split(r"(?<=[.!?])\s+", main_text):
            if re.search(r"\b(5|five) (new )?(paying )?students\b", sentence, flags=re.I) and "owner" not in sentence.lower():
                err(path, f"students figure without 'the owner reports': {sentence[:90]!r}")
        if strict(path):
            allowed = set(ALLOWED_AMOUNTS)
            cj = ROOT / "automation/pages/content" / f"{slug_of.get(path, '')}.json"
            if cj.exists():  # sourced amounts that are not our prices (a regulatory threshold, say)
                allowed |= set(json.loads(cj.read_text()).get("allowed_amounts", []))
            for m in re.finditer(AMOUNT, main_text):
                amt = m.group(0)
                if main_text[m.end():m.end() + 9].lstrip().startswith(("million", "billion")):
                    continue
                if amt not in allowed:
                    err(path, f"price {amt} is not one of the published prices")
        # classes (rebuilt pages only: older pages carry classes with no CSS)
        if strict(path):
            demo_css = set()
            for block in re.findall(r"<style[^>]*>(.*?)</style>", p.raw, flags=re.S):
                demo_css |= css_classes(block)  # the page's own inline rules (.page-hero)
            for href in re.findall(r'<link href="(/demos/[^"]+\.min\.css)"', p.raw):
                f = ROOT / href.lstrip("/")
                if f.exists():
                    demo_css |= css_classes(f.read_text())
                else:
                    err(path, f"{href} has not been built")
            for c in sorted(p.classes_main - css_known - demo_css - JS_ONLY_CLASSES):
                err(path, f"class {c!r} has no CSS (not in tailwind.min.css, style.css or the demo stylesheet)")
        # demo
        if "dm-root" in p.classes_main:
            if "example" not in demo_text.lower():
                err(path, "demo is not labelled Example")
            if len(demo_text.split()) < (60 if p.demo_simple else 120):
                err(path, f"demo has only {len(demo_text.split())} visible words")
            for src in re.findall(r'<script defer src="(/demos/[^"]+\.min\.js)"', p.raw):
                f = ROOT / src.lstrip("/")
                if not f.exists():
                    err(path, f"{src} has not been built")
                    continue
                code = f.read_text()
                for rx in BUNDLE_BANNED:
                    if re.search(rx, code):
                        err(path, f"{src} contains /{rx}/")
        elif strict(path) and path in v2_paths and path != "about" and not path.startswith("products"):
            err(path, "rebuilt page has no worked example yet")

    # ── across pages ──
    indexable = [pa for pa, p in pages.items() if "noindex" not in p.robots and pa != "404"]
    for attr, label in (("title", "title"), ("h1", "H1")):
        seen = defaultdict(list)
        for pa in indexable:
            v = pages[pa].title if attr == "title" else (pages[pa].h1[0] if pages[pa].h1 else "")
            seen[norm(v)].append(pa)
        for v, where in seen.items():
            if v and len(where) > 1:
                for pa in where:
                    report(pa, f"{label} is shared with {[w for w in where if w != pa]}")
    seen = defaultdict(list)
    for pa in indexable:
        seen[norm(pages[pa].meta.get("description"))].append(pa)
    for v, where in seen.items():
        if v and len(where) > 1:
            for pa in where:
                report(pa, f"description is shared with {[w for w in where if w != pa]}")

    # links
    inbound = defaultdict(set)
    for pa, p in pages.items():
        for href in p.hrefs_all:
            if not href.startswith("/") or href.startswith("//"):
                continue
            target = href.split("#")[0].split("?")[0].strip("/")
            if re.search(r"\.[a-z0-9]{2,5}$", target):
                if not (ROOT / target).exists():
                    report(pa, f"broken link to /{target}")
                continue
            if target not in pages:
                report(pa, f"broken internal link {href}")
        for href in p.hrefs_main:
            if href.startswith("/") and not href.startswith("//"):
                target = href.split("#")[0].split("?")[0].strip("/")
                if target in pages and target != pa:
                    inbound[target].add(pa)
    for pa in indexable:
        n = len(inbound[pa])
        if pa and n < 3:
            report(pa, f"only {n} contextual inbound links ({sorted(inbound[pa])})", hard=pa in v2_paths)

    # sameness between rebuilt pages
    rebuilt = [pa for pa in indexable if strict(pa)]
    h2_owner = defaultdict(list)
    for pa in rebuilt:
        for h in set(pages[pa].h2) - SHARED_H2:
            h2_owner[h].append(pa)
    for h, where in h2_owner.items():
        if len(where) > 1:
            for pa in where:
                err(pa, f"section heading {h!r} is shared with {[w for w in where if w != pa]}")
    sh = {pa: shingles(norm(" ".join(pages[pa].text_main + pages[pa].text_demo))) for pa in rebuilt}
    for i, a in enumerate(rebuilt):
        for b in rebuilt[i + 1:]:
            if not sh[a] or not sh[b]:
                continue
            j = len(sh[a] & sh[b]) / len(sh[a] | sh[b])
            if j > 0.05:
                err(a, f"text overlap with /{b}/ is {j:.1%} (5% at most)")
    interactions = defaultdict(list)
    for f in (ROOT / "automation/pages/content").glob("*.workflow.json"):
        try:
            interactions[norm(json.loads(f.read_text()).get("interaction", "")).lower()].append(f.name.split(".")[0])
        except ValueError:
            errors["automation"].append(f"{f.name} does not parse")
    for k, where in interactions.items():
        if k and len(where) > 1:
            errors["automation"].append(f"workflow interaction {k!r} is used by {where}")

    # chrome census
    def h(rx, raw):
        m = re.search(rx, raw, re.S)
        if not m:
            return "missing"
        block = m.group(0)  # the highlighted nav item is the one allowed difference
        block = block.replace(' style="border-bottom:1px solid var(--accent);padding-bottom:3px;"', "")
        block = block.replace("nav-link t-accent text-[10px]", "nav-link t-muted text-[10px]")
        return hashlib.md5(block.encode()).hexdigest()[:8]
    rx = {"header": r'<header id="site-header".*?</header>', "mobile nav": r'<div id="mobile-nav".*?</nav>\s*</div>',
          "footer": r"<footer.*?</footer>"}
    ref_raw = (ROOT / "automation/pages/chrome.html").read_text(encoding="utf-8")
    census = {k: defaultdict(int) for k in rx}
    for pa, p in pages.items():
        for k, r in rx.items():
            v = h(r, p.raw)
            census[k][v] += 1
            if pa in v2_paths and v != h(r, ref_raw):
                err(pa, f"{k} differs from the chrome source (automation/pages/chrome.html)")

    # ── report ──
    def label(pa):
        return "/" + pa + ("/" if pa else "")
    shown = [pa for pa in sorted(set(errors) | set(warns))
             if not only or slug_of.get(pa) in only or pa in only]
    n_err = sum(len(errors[pa]) for pa in shown)
    n_warn = sum(len(warns[pa]) for pa in shown)
    for pa in shown:
        for m in errors.get(pa, []):
            print(f"ERROR {label(pa)}: {m}")
        if show_warn:
            for m in warns.get(pa, []):
                print(f"warn  {label(pa)}: {m}")
    print(f"\n{len(pages)} pages, {len(rebuilt)} held to the full rules. {n_err} errors, {n_warn} warnings"
          + ("" if show_warn else " (add --warnings to list them)") + ".")
    print("chrome variants: " + ", ".join(f"{k} {len(v)}" for k, v in census.items()))
    return 1 if n_err else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
