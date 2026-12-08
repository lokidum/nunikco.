"""Render a rebuilt (v2) page: hero, worked example, body sections, FAQ, related, booking.

Called by build.py. A page is described by:
  content/<slug>.json       head fields, hero, FAQ, related links, schema fields
  content/<slug>.body.html  the page's own sections, as <section data-eyebrow data-title>
  content/<slug>.demo.html  the worked example's static markup (optional while drafting)
See FORMAT.md for the full contract and RULES.md for the writing and demo rules.
"""
import html
import json
import re
from html.parser import HTMLParser
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
CONTENT = HERE / "content"
SITE = "https://nunik.co"
ORG = {"@type": "ProfessionalService", "@id": f"{SITE}/#organization", "name": "Nunik Co.", "url": f"{SITE}/"}

ARROW = ('<svg width="14" height="14" viewBox="0 -960 960 960" fill="currentColor" aria-hidden="true">'
         '<path d="M647-440H160v-80h487L423-744l57-56 320 320-320 320-57-56 224-224Z"/></svg>')

BODY_TAGS = {"figure", "img", "figcaption", "section", "p", "ul", "ol", "li", "h3", "h4", "strong", "em", "a", "table", "thead", "tbody",
             "tr", "th", "td", "div", "span", "code", "br"}
BODY_CLASSES = {"ra-founder", "ra-table", "ra-stats", "ra-stat", "ra-fig", "ra-lab", "ra-card", "ra-label", "ra-pull",
                "ra-takeaways", "ra-xref", "glass-card", "rounded-xl", "p-6", "md:p-8"}
DEMO_BANNED = [
    (r"reveal-(item|container)", "must not use the scroll reveal classes (main.js would hide it)"),
    (r"<form\b", "no <form> element"),
    (r"<script\b", "no <script> in the fragment"),
    (r"<(template|noscript|iframe)\b", "no template, noscript or iframe"),
    (r"<[^>]*\shidden(\s|>|=)", "nothing may be hidden in the static example"),
    (r'<a\s[^>]*href="#', 'no "#" links (main.js intercepts them); use <button type="button">'),
    (r"\son[a-z]+\s*=", "no inline event handlers"),
    (r"\sstyle\s*=", "no inline styles; put them in the demo stylesheet"),
]


def esc(s):
    return html.escape(s, quote=True)


def words(text):
    return len(re.findall(r"[A-Za-z0-9$%']+", html.unescape(re.sub(r"<[^>]+>", " ", text))))


def md_links(sentence):
    """Escape a sentence and turn [anchor](/path/) into links. Returns (html, [hrefs])."""
    hrefs, out, pos = [], [], 0
    for m in re.finditer(r"\[([^\]]+)\]\(([^)\s]+)\)", sentence):
        out.append(esc(sentence[pos:m.start()]))
        hrefs.append(m.group(2))
        art = re.fullmatch(r"/research/([a-z0-9-]+)/", m.group(2))
        # research links carry data-article so the publisher can show a queued one as plain text
        attr = f' data-article="{art.group(1)}"' if art else ""
        out.append(f'<a href="{esc(m.group(2))}"{attr}>{esc(m.group(1))}</a>')
        pos = m.end()
    out.append(esc(sentence[pos:]))
    return "".join(out), hrefs


class Lint(HTMLParser):
    """Collect tags, classes, ids and hrefs from a fragment."""

    def __init__(self):
        super().__init__()
        self.tags, self.classes, self.ids, self.hrefs = set(), set(), [], []
        self.svg_depth = 0
        self.aria_hidden_non_svg = 0

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if tag == "svg":
            self.svg_depth += 1
        if not self.svg_depth:
            self.tags.add(tag)
            if a.get("aria-hidden") == "true":
                self.aria_hidden_non_svg += 1
        for c in (a.get("class") or "").split():
            self.classes.add(c)
        if a.get("id"):
            self.ids.append(a["id"])
        if tag == "a" and a.get("href"):
            self.hrefs.append(a["href"])

    def handle_endtag(self, tag):
        if tag == "svg" and self.svg_depth:
            self.svg_depth -= 1


def lint(fragment):
    p = Lint()
    p.feed(fragment)
    p.close()
    return p


def internal_ok(href):
    """True when an internal href points at a page that exists (or will, from the registry)."""
    if not href.startswith("/"):
        return True
    path = href.split("#")[0].split("?")[0]
    if path in ("", "/"):
        return True
    return (ROOT / path.strip("/") / "index.html").exists() or path.strip("/") in KNOWN_PATHS


KNOWN_PATHS = set()
FAQ_KINDS = ("niche", "city", "service", "product")
BUILD_KINDS = ("niche", "hub", "city", "service")  # pages that end with "what we build" and the standard terms
LIST_KINDS = ("index", "locations", "services", "about", "products")  # pages that list other pages: no FAQ, CollectionPage schema


# ── pieces ──────────────────────────────────────────────────────────────

def crumbs(page, by_slug):
    """Home, then the page's parents from the registry, then the page."""
    trail = []
    cur = page
    while cur:
        trail.append(cur)
        cur = by_slug.get(cur.get("parent"))
    trail.reverse()
    return [("Home", "/")] + [(p["label"], "/" + p["path"] + "/") for p in trail]


def breadcrumb_html(items):
    parts = []
    for label, href in items[:-1]:
        parts.append(f'<a href="{href}" class="nav-link t-muted">{esc(label)}</a>')
        parts.append('<span class="t-faint">/</span>')
    parts.append(f'<span class="t-accent">{esc(items[-1][0])}</span>')
    return ('<nav class="text-xs font-mono t-muted mb-8 md:mb-12 flex items-center gap-2 flex-wrap" aria-label="Breadcrumb">\n'
            + "".join(f"                    {x}\n" for x in parts) + "                </nav>")


def hero(c, items, has_demo=True):
    # The page's own call to action goes to the worked example when its label is about trying it
    # ("Test three service areas"), otherwise to the booking calendar. The second link is the other one.
    if c.get("cta_target") == "demo" and has_demo:
        first, second = (c["cta_label"], "#demo"), ("Book a 15-minute call", "#book")
    elif has_demo:
        first, second = (c["cta_label"], "#book"), ("See the worked example", "#demo")
    else:
        first, second = (c["cta_label"], "#book"), ("Send a brief instead", "/contact/")
    if c.get("cta_href"):  # a product page: the first link goes to the product's own site
        first, second = (c["cta_label"], c["cta_href"]), ("Book a 15-minute call", "#book")
    h1 = esc(c["h1"]) + (f"<br><em>{esc(c['h1_em'])}</em>" if c.get("h1_em") else "")
    return f'''        <section class="page-hero relative px-6 md:px-12 lg:px-24">
            <div class="max-w-[1440px] mx-auto">
                {breadcrumb_html(items)}
                <div class="max-w-5xl">
                    <span class="font-mono text-xs t-accent block eyebrow-rule" style="opacity:0.6;">{esc(c["eyebrow"])}</span>
                    <h1 class="font-headline italic text-4xl sm:text-5xl md:text-7xl leading-[1.05] t-text">{h1}</h1>
                    <p class="text-base md:text-xl leading-relaxed t-muted max-w-3xl mt-8 md:mt-10">{esc(c["intro"])}</p>
                    <div class="flex flex-wrap items-center gap-4 mt-10 md:mt-12">
                        <a href="{first[1]}" class="inline-flex items-center gap-2 t-accent uppercase tracking-[0.3em] text-xs md:text-sm font-semibold nav-link" style="border-bottom:1px solid var(--accent);padding-bottom:4px;">{esc(first[0])} {ARROW}</a>
                        <a href="{second[1]}" class="inline-flex items-center gap-2 t-muted uppercase tracking-[0.3em] text-xs md:text-sm font-medium nav-link" style="border-bottom:1px solid var(--divider);padding-bottom:4px;">{second[0]}</a>
                    </div>
                </div>
            </div>
        </section>'''


def heading_block(eyebrow, title, lede=None):
    lede_html = (f'\n                    <p class="t-muted text-sm md:text-base max-w-2xl mt-4 md:mt-5 reveal-item leading-relaxed">{esc(lede)}</p>'
                 if lede else "")
    return f'''                <div class="mb-10 md:mb-14 reveal-container">
                    <span class="t-accent text-xs font-bold tracking-[0.3em] uppercase reveal-item eyebrow-rule">{esc(eyebrow)}</span>
                    <h2 class="font-headline italic text-4xl sm:text-5xl md:text-6xl tracking-tighter reveal-item t-text">{esc(title)}</h2>{lede_html}
                </div>'''


def section(inner, frosted, sid=None, shared=False):
    cls = "relative py-20 md:py-28" + (" frosted-section" if frosted else "")
    ident = (f' id="{sid}"' if sid else "") + (" data-shared" if shared else "")
    return f'''        <section class="{cls}"{ident}>
            <div class="max-w-[1440px] mx-auto px-6 md:px-12 lg:px-24">
{inner}
            </div>
        </section>'''


def demo_section(c, demo_html, frosted):
    d = c["demo"]
    # the example box scrolls on its own; tell the site's smooth scroller to leave the wheel alone there
    demo_html = demo_html.replace('class="dm-stage"', 'class="dm-stage" data-lenis-prevent', 1)
    inner = heading_block("Worked example", d["heading"], d.get("lede")) + "\n" + demo_html.strip("\n")
    return section(inner, frosted, "demo")


def body_sections(body, start_frosted):
    """Split the body fragment into its <section> blocks and wrap each in the site layout."""
    blocks = re.findall(r'<section\b([^>]*)>(.*?)</section>', body, flags=re.S)
    out, frosted = [], start_frosted
    for attrs, inner in blocks:
        a = dict(re.findall(r'data-([a-z]+)="([^"]*)"', attrs))
        eyebrow, title = html.unescape(a["eyebrow"]), html.unescape(a["title"])
        prose = f'<div class="research-article">\n{inner.strip()}\n                    </div>'
        if a.get("layout") == "wide":
            content = heading_block(eyebrow, title) + "\n                " + prose
        else:
            content = f'''                <div class="grid grid-cols-1 md:grid-cols-2 gap-12 md:gap-24 items-start">
                    <div class="reveal-container">
                        <span class="font-mono text-xs t-accent block eyebrow-rule reveal-item">{esc(eyebrow)}</span>
                        <h2 class="font-headline italic text-3xl md:text-5xl leading-tight reveal-item t-text">{esc(title)}</h2>
                    </div>
                    {prose}
                </div>'''
        out.append(section(content, frosted))
        frosted = not frosted
    return out, frosted, [html.unescape(dict(re.findall(r'data-([a-z]+)="([^"]*)"', a))["title"]) for a, _ in blocks]


def faq_section(c, frosted):
    cards = "\n".join(
        # native <details>: folded for visitors, but the answer is in the HTML for search engines and AI assistants
        f'                    <details class="faq-item glass-card rounded-xl reveal-item"><summary><h3 class="font-headline italic text-xl md:text-2xl t-text">{esc(f["q"])}</h3></summary>'
        f'<p class="text-sm t-muted leading-relaxed">{esc(f["a"])}</p></details>' for f in c["faq"])
    inner = (heading_block("Common questions", c["faq_heading"]) + "\n"
             + '                <div class="faq-list reveal-container">\n' + cards + "\n                </div>")
    return section(inner, frosted)


def related_section(c, frosted):
    items, hrefs = [], []
    for s in c["related"]:
        h, hs = md_links(s)
        items.append(f"                        <li>{h}</li>")
        hrefs += hs
    inner = (heading_block("Related", "Related pages")
             + '\n                <div class="research-article">\n                    <ul>\n' + "\n".join(items)
             + "\n                    </ul>\n                </div>")
    return section(inner, frosted), hrefs


def booking_section(c, frosted):
    lede = c.get("book_lede", "Fifteen minutes. We scope the right first move. No pitch deck.")
    inner = f'''                <div class="mb-12 md:mb-16 reveal-container">
                    <span class="t-accent text-xs font-bold tracking-[0.3em] uppercase reveal-item eyebrow-rule">Book directly</span>
                    <h2 class="font-headline italic text-4xl sm:text-5xl md:text-7xl tracking-tighter reveal-item t-text">Pick a time. Talk to us.</h2>
                    <p class="t-muted text-sm md:text-base max-w-2xl mt-4 md:mt-5 reveal-item leading-relaxed">{esc(lede)} Prefer to write it down? <a href="/contact/" class="t-accent nav-link">Send a short brief</a>.</p>
                </div>
                <div class="glass-card rounded-xl p-2 md:p-4 reveal-item overflow-hidden">
                    <div id="booking-widget" style="width:100%;min-height:570px;overflow:auto;" aria-busy="true"></div>
                </div>'''
    return section(inner, frosted, "book", shared=True)


TERMS = ('Website prices are published: a small business website starts at $1,250 and a business website of 6 to 15 pages '
         'is $2,400, with nothing added for GST. You own the site and the domain once it is paid for, and there is no '
         'lock-in contract. Automation is quoted after a short brief. See <a href="/locations/canberra/#pricing">the full '
         'price list</a> and <a href="/research/how-much-does-a-website-cost-australia/">what a website costs in '
         'Australia</a>.')


def build_section(c, frosted):
    """What we build for this page (its own heading and note), then the studio's standard terms."""
    note, _ = md_links(c["build_note"])
    inner = f'''                <div class="grid grid-cols-1 md:grid-cols-2 gap-12 md:gap-24 items-start">
                    <div class="reveal-container">
                        <span class="font-mono text-xs t-accent block eyebrow-rule reveal-item">What we build</span>
                        <h2 class="font-headline italic text-3xl md:text-5xl leading-tight reveal-item t-text">{esc(c["build_heading"])}</h2>
                    </div>
                    <div class="research-article">
                        <p>{note}</p>
                        <p data-shared>{TERMS}</p>
                    </div>
                </div>'''
    return section(inner, frosted)


def child_cards(page, pages, contents, frosted):
    """Hub or locations page: one card per child, from the registry and each child's content."""
    kids = [p for p in pages if p.get("parent") == page["slug"]]
    cards = []
    for k in kids:
        kc = contents.get(k["slug"], {})
        blurb = kc.get("card_blurb") or k.get("card_blurb", "")
        demo = (kc.get("demo") or {}).get("name")
        extra = (f'\n                        <p class="font-mono text-xs t-muted mt-4">Worked example: {esc(demo)}</p>' if demo else "")
        cards.append(f'''                    <a href="/{k["path"]}/" class="glass-card rounded-xl p-6 md:p-8 reveal-item nav-link block group">
                        <p class="font-mono text-xs t-accent mb-3" style="opacity:0.6;">{esc(page["label"])}</p>
                        <h3 class="font-headline italic text-2xl md:text-3xl t-text mb-2">{esc(k["label"])}</h3>
                        <p class="text-sm t-muted leading-relaxed">{esc(blurb)}</p>{extra}
                        <span class="inline-flex items-center gap-1 mt-4 text-xs uppercase tracking-widest t-accent group-hover:translate-x-1 transition-transform">Explore {ARROW}</span>
                    </a>''')
    c = contents[page["slug"]]
    inner = (heading_block(c.get("children_eyebrow", "Pick your fit"), c["children_heading"], c.get("children_lede")) + "\n"
             + '                <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5 md:gap-6 reveal-container">\n'
             + "\n".join(cards) + "\n                </div>")
    return section(inner, frosted)


def hub_cards(page, pages, contents, frosted, heading=None):
    """One large card per industry hub with a pill link to each of its niches.

    Used on the industries index, and on service pages that set "industry_block"."""
    blocks = []
    for hub in [p for p in pages if p.get("parent") == "industries"]:
        hc = contents.get(hub["slug"], {})
        pills = " ".join(
            f'<a href="/{k["path"]}/" class="text-xs font-mono px-3 py-1.5 rounded-full t-text nav-link hover:bg-white/5" style="border:1px solid var(--glass-border);">{esc(k["label"])}</a>'
            for k in pages if k.get("parent") == hub["slug"])
        if heading:  # on a service page: the links only, without repeating the hubs' own descriptions
            all_pill = (f'<a href="/{hub["path"]}/" class="text-xs font-mono px-3 py-1.5 rounded-full t-accent nav-link hover:bg-white/5" '
                        f'style="border:1px solid var(--glass-border);">All {esc(hub["label"].lower())}</a>')
            blocks.append(f'''                <div class="glass-card rounded-xl p-6 md:p-8 reveal-item">
                    <h3 class="font-headline italic text-2xl md:text-3xl t-text mb-5">{esc(hub["label"])}</h3>
                    <div class="flex flex-wrap gap-2">{pills} {all_pill}</div>
                </div>''')
            continue
        blocks.append(f'''                <div class="glass-card rounded-xl p-8 md:p-12 reveal-item">
                    <p class="font-mono text-xs t-accent mb-3" style="opacity:0.6;">{esc(hc.get("eyebrow", hub["label"]))}</p>
                    <h3 class="font-headline italic text-4xl md:text-5xl t-text mb-5">{esc(hub["label"])}</h3>
                    <p class="t-muted text-sm md:text-base leading-relaxed max-w-2xl mb-7">{esc(hc.get("card_blurb") or hub.get("card_blurb", ""))}</p>
                    <div class="flex flex-wrap gap-2 mb-7">{pills}</div>
                    <a href="/{hub["path"]}/" class="inline-flex items-center gap-2 t-accent uppercase tracking-[0.3em] text-xs md:text-sm font-semibold nav-link" style="border-bottom:1px solid var(--accent);padding-bottom:4px;">
                        Open {esc(hub["label"].lower())} {ARROW}
                    </a>
                </div>''')
    c = heading or contents[page["slug"]]
    inner = (heading_block(c.get("children_eyebrow", c.get("eyebrow", "By industry")), c.get("children_heading") or c["heading"],
                           c.get("children_lede") or c.get("lede")) + "\n"
             + '                <div class="space-y-5 md:space-y-7 reveal-container">\n' + "\n".join(blocks) + "\n                </div>")
    return section(inner, frosted)


def jsonld(page, c, items, url):
    area = ({"@type": "City", "name": page["label"]} if page["kind"] == "city"
            else {"@type": "Country", "name": "Australia"})
    if page["kind"] in LIST_KINDS:
        first = {"@type": "AboutPage" if page["kind"] == "about" else "CollectionPage", "@id": f"{url}#page", "name": c["h1"], "description": c["description"],
                 "url": url, "inLanguage": "en-AU", "publisher": ORG}
    elif page["kind"] == "product":
        pr = c["product"]
        first = {"@type": "SoftwareApplication", "@id": pr["url"] + "#software", "name": pr["name"], "url": pr["url"],
                 "applicationCategory": "BusinessApplication", "applicationSubCategory": pr["category"],
                 "operatingSystem": "Any modern web browser", "inLanguage": "en-AU", "description": c["description"],
                 "publisher": ORG, "areaServed": area, "mainEntityOfPage": url, "featureList": pr["features"],
                 "offers": [{"@type": "Offer", "name": o["name"] + " plan", "price": o["price"], "priceCurrency": "AUD",
                             "category": "subscription", "url": pr["url"] + "#pricing",
                             "availability": "https://schema.org/InStock"} for o in pr["offers"]]}
    else:
        first = {"@type": "Service", "@id": f"{url}#service", "name": c["service_name"], "serviceType": c["service_type"],
                 "provider": ORG, "areaServed": area, "description": c["description"], "url": url}
    graph = [first, {
        "@type": "BreadcrumbList", "itemListElement": [
            {"@type": "ListItem", "position": i + 1, "name": label, "item": SITE + href}
            for i, (label, href) in enumerate(items)],
    }]
    if c.get("faq"):
        graph.append({"@type": "FAQPage", "@id": f"{url}#faq", "mainEntity": [
            {"@type": "Question", "name": f["q"], "acceptedAnswer": {"@type": "Answer", "text": f["a"]}} for f in c["faq"]]})
    data = json.dumps({"@context": "https://schema.org", "@graph": graph}, ensure_ascii=False, separators=(",", ":"))
    return '<script type="application/ld+json">' + data.replace("</", "<\\/") + "</script>"


# ── validation ──────────────────────────────────────────────────────────

def check_content(page, c, body, demo, check_fragment):
    s, probs = page["slug"], []
    need = ["title", "description", "h1", "eyebrow", "intro", "cta_label", "related"]
    if page["kind"] == "product":
        need += ["product", "cta_href"]
    elif page["kind"] not in LIST_KINDS:
        need += ["service_name", "service_type"]
    if page["kind"] in FAQ_KINDS:
        need += ["faq", "faq_heading"]
    if page["kind"] in ("niche", "city", "hub", "service", "product"):
        need += ["card_blurb"]
    if page["kind"] in ("hub",) + LIST_KINDS and page["kind"] != "about":
        need += ["children_heading"]
    if page["kind"] in BUILD_KINDS and c.get("terms_block", True):
        need += ["build_heading", "build_note"]
    for k in need:
        if not c.get(k):
            probs.append(f"{s}: content is missing {k!r}")
    if probs:
        return probs
    if len(c["title"]) > 60:
        probs.append(f"{s}: title is {len(c['title'])} characters (60 at most)")
    if not 110 <= len(c["description"]) <= 160:
        probs.append(f"{s}: description is {len(c['description'])} characters (110 to 160)")
    n = len(c["intro"].split())
    if not 35 <= n <= 70:
        probs.append(f"{s}: intro is {n} words (aim for 40 to 60)")
    if c.get("build_note"):
        if len(c["build_note"].split()) > 75:
            probs.append(f"{s}: build_note is {len(c['build_note'].split())} words (75 at most)")
        if re.search(r"\$\d|GST|lock-in|published work", c["build_note"]):
            probs.append(f"{s}: build_note must not repeat prices or terms (the build adds the standard terms after it)")
    if page["kind"] in FAQ_KINDS and not 3 <= len(c["faq"]) <= 5:
        probs.append(f"{s}: {len(c['faq'])} FAQ items (3 to 5)")
    blob = json.dumps(c, ensure_ascii=False)
    for ch, label in (("—", "em dash"), ("–", "en dash")):
        if ch in blob:
            probs.append(f"{s}: {label} in content json")
    probs += check_fragment(f"{s}.body.html", body)
    b = lint(body)
    for t in sorted(b.tags - BODY_TAGS):
        probs.append(f"{s}.body.html: <{t}> is not allowed")
    for cl in sorted(b.classes - BODY_CLASSES):
        probs.append(f"{s}.body.html: class {cl!r} is not allowed")
    if "style=" in body:
        probs.append(f"{s}.body.html: inline styles are not allowed")
    for href in b.hrefs:
        if not internal_ok(href):
            probs.append(f"{s}.body.html: link target {href} does not exist")
    if not re.search(r"<section\b", body):
        probs.append(f"{s}.body.html: no <section data-eyebrow data-title> blocks")
    for attrs in re.findall(r"<section\b([^>]*)>", body):
        if 'data-eyebrow="' not in attrs or 'data-title="' not in attrs:
            probs.append(f"{s}.body.html: a <section> is missing data-eyebrow or data-title")
    if demo is not None:
        probs += check_demo(s, c, demo, check_fragment)
    return probs


def check_demo(s, c, demo, check_fragment):
    """The rules every worked example's static markup must meet (demos/KIT.md)."""
    probs = []
    if True:
        probs += check_fragment(f"{s}.demo.html", demo)
        for rx, why in DEMO_BANNED:
            if re.search(rx, demo, flags=re.I):
                probs.append(f"{s}.demo.html: {why}")
        d = lint(demo)
        if d.aria_hidden_non_svg:
            probs.append(f"{s}.demo.html: aria-hidden is only allowed on decorative <svg>")
        for cl in sorted(x for x in d.classes if not x.startswith("dm-")):
            probs.append(f"{s}.demo.html: class {cl!r} must start with dm-")
        for i in d.ids:
            if not i.startswith(f"dm-{s}"):
                probs.append(f"{s}.demo.html: id {i!r} must start with dm-{s}")
        if not re.search(rf'id="dm-{re.escape(s)}"[^>]*data-demo="{re.escape(s)}"|data-demo="{re.escape(s)}"[^>]*id="dm-{re.escape(s)}"', demo):
            probs.append(f'{s}.demo.html: root element needs id="dm-{s}" and data-demo="{s}"')
        least = 60 if re.search(r'<div\b[^>]*\bclass="dm-root\b[^>]*\bdata-pattern="simple"', demo) else 120
        if words(demo) < least:
            probs.append(f"{s}.demo.html: only {words(demo)} words visible ({least} at least)")
        if "example" not in re.sub(r"<[^>]+>", " ", demo).lower():
            probs.append(f"{s}.demo.html: the word Example must label the sample data")
        if not c.get("demo") or not all(c["demo"].get(k) for k in ("heading", "lede", "name")):
            probs.append(f"{s}: content needs demo.heading, demo.lede and demo.name")
    return probs


# ── hand-maintained pages ───────────────────────────────────────────────

MARKS = {
    "main": ("<!-- demo:start -->", "<!-- demo:end -->"),
    "css": ("<!-- demo:css:start -->", "<!-- demo:css:end -->"),
    "js": ("<!-- demo:js:start -->", "<!-- demo:js:end -->"),
}


def inject_demo(page, source, check_fragment):
    """Place a worked example into a hand-maintained page, between its three marker pairs."""
    s = page["slug"]
    c = load_content(s)
    demo_path = CONTENT / f"{s}.demo.html"
    if not c or not demo_path.exists():
        return "", [f"{s}: needs content/{s}.json (demo block) and content/{s}.demo.html"]
    demo = demo_path.read_text(encoding="utf-8")
    probs = check_demo(s, c, demo, check_fragment)
    blocks = {
        "main": "\n" + demo_section(c, demo, page.get("demo_frosted", True)) + "\n        ",
        "css": f'<link href="/demos/{s}.min.css" rel="stylesheet"/>',
        "js": f'<script defer src="/demos/{s}.min.js"></script>',
    }
    out = source
    for key, (a, b) in MARKS.items():
        if out.count(a) != 1 or out.count(b) != 1:
            probs.append(f"{s}: the page needs exactly one {a} ... {b} pair")
            continue
        i, j = out.index(a) + len(a), out.index(b)
        out = out[:i] + blocks[key] + out[j:]
    return out, probs


# ── page ────────────────────────────────────────────────────────────────

def load_content(slug):
    p = CONTENT / f"{slug}.json"
    return json.loads(p.read_text(encoding="utf-8")) if p.exists() else {}


def render_v2(template, page, pages, fill, check_fragment, toggle_links=None):
    s = page["slug"]
    by_slug = {p["slug"]: p for p in pages}
    KNOWN_PATHS.update(p["path"] for p in pages)
    schedule = json.loads((ROOT / "automation/research-queue/schedule.json").read_text(encoding="utf-8"))["articles"]
    KNOWN_PATHS.update("research/" + a["slug"] for a in schedule)  # queued articles are valid link targets
    contents = {p["slug"]: load_content(p["slug"]) for p in pages}
    c = contents[s]
    if not c:
        return "", [f"{s}: content/{s}.json is missing"]
    body = (CONTENT / f"{s}.body.html").read_text(encoding="utf-8")
    demo_path = CONTENT / f"{s}.demo.html"
    demo = demo_path.read_text(encoding="utf-8") if demo_path.exists() else None
    probs = check_content(page, c, body, demo, check_fragment)
    if probs:
        return "", probs

    url = f"{SITE}/{page['path']}/"
    items = crumbs(page, by_slug)
    parts = [hero(c, items, demo is not None)]
    frosted = True
    if demo is not None:
        parts.append(demo_section(c, demo, frosted))
        frosted = not frosted
    if page["kind"] in ("hub", "locations", "services", "products"):
        parts.append(child_cards(page, pages, contents, frosted))
        frosted = not frosted
    if page["kind"] == "index":
        parts.append(hub_cards(page, pages, contents, frosted))
        frosted = not frosted
    sections, frosted, titles = body_sections(body, frosted)
    parts += sections
    if page["kind"] in BUILD_KINDS and c.get("terms_block", True):
        parts.append(build_section(c, frosted))
        frosted = not frosted
    if c.get("industry_block"):
        parts.append(hub_cards(page, pages, contents, frosted, heading=c["industry_block"]))
        frosted = not frosted
    if c.get("faq"):
        parts.append(faq_section(c, frosted))
        frosted = not frosted
    rel, hrefs = related_section(c, frosted)
    for h in hrefs:
        if not internal_ok(h):
            probs.append(f"{s}: related link {h} does not exist")
    if len(hrefs) < 3:
        probs.append(f"{s}: related needs at least three links, found {len(hrefs)}")
    parts.append(rel)
    parts.append(booking_section(c, not frosted))
    main = "<main>\n" + "\n".join(parts) + "\n    </main>"
    if toggle_links:
        live = {p.name for p in (ROOT / "research").iterdir() if (p / "index.html").exists()}
        main = toggle_links(main, live)

    t, d = esc(c["title"]), esc(c["description"])
    slots = {
        "title": f"<title>{t}</title>",
        "description": f'<meta name="description" content="{d}"/>',
        "canonical": f'<link rel="canonical" href="{url}"/>',
        "hreflang_au": f'<link rel="alternate" hreflang="en-au" href="{url}"/>',
        "hreflang_x": f'<link rel="alternate" hreflang="x-default" href="{url}"/>',
        "og_title": f'<meta property="og:title" content="{t}"/>',
        "og_description": f'<meta property="og:description" content="{d}"/>',
        "og_url": f'<meta property="og:url" content="{url}"/>',
        "twitter_title": f'<meta name="twitter:title" content="{t}"/>',
        "twitter_description": f'<meta name="twitter:description" content="{d}"/>',
        "jsonld": jsonld(page, c, items, url),
        "main": main,
    }
    head_extra = body_extra = ""
    if demo is not None:
        head_extra = f'    <link href="/demos/{s}.min.css" rel="stylesheet"/>\n'
        body_extra = f'\n    <script defer src="/demos/{s}.min.js"></script>'
    return fill(template, slots, head_extra, body_extra), probs
