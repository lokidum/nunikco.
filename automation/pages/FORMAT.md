# Page content format

Each rebuilt page is five files in `automation/pages/content/`, named by its slug in `pages.json`. `build.py` wraps them in the site chrome.

| File | Written by | What it is |
| --- | --- | --- |
| `<slug>.workflow.json` | writer | The spec of the real workflow. The page copy and the demo are both built from it, so they describe the same thing. |
| `<slug>.sources.json` | writer | Every factual claim and the URL that supports it. |
| `<slug>.json` | writer | Head fields, hero, FAQ, related links, schema fields. |
| `<slug>.body.html` | writer | The page's own sections. |
| `<slug>.demo.html` | demo builder | The worked example's static markup. |

Preview a page without touching the live files:

```bash
python3 automation/pages/build.py --only <slug> --out _preview
```

It prints `PROBLEM` lines and exits 1 if anything breaks a rule. The page lands in `_preview/<path>/index.html`.

## `<slug>.workflow.json`

```json
{
  "slug": "pest-control",
  "buyer_decision": "How do I get repeat treatments rebooked without chasing every customer by hand?",
  "demo_name": "Treatment reminder and rebooking",
  "interaction": "date calculation with message preview",
  "example_business": "Example Pest Control",
  "actors": ["customer", "office", "technician"],
  "inputs": [
    {"id": "pest", "label": "Pest treated", "type": "choice", "options": ["..."], "default": "..."}
  ],
  "rules": ["Plain statements the demo implements, one per line, each testable."],
  "steps": [
    {"n": 1, "trigger": "...", "customer_sees": "...", "staff_see": "...", "failure_path": "..."}
  ],
  "states": ["due", "reminded", "booked", "rescheduled", "lapsed"],
  "sample_run": {"the input values and results shown in the static example": "..."},
  "messages": [{"channel": "SMS", "when": "...", "text": "..."}],
  "terminology": {"use": ["words this industry uses"], "avoid": ["words it does not"]}
}
```

- `inputs`, `rules`, `sample_run` and `messages` are the contract with the demo builder. Be exact: option lists, defaults, how each result is worked out.
- Add `"test_vectors"`: five to eight worked cases (the inputs and the exact expected results), including the awkward ones (month ends, empty or invalid input, the boundary of every rule). The demo builder turns them into unit tests, so work them out by hand and get them right.
- Every step has a failure path (no reply, out of area, fully booked, wrong details).
- You may add keys the example needs (a routing table, slot data, message templates, further vector lists) and use whatever input `type` describes the control (`choice`, `date`, `counter`, `toggle-set`, `list`). The demo builder reads every key literally.
- `content/pest-control.workflow.json` is the reference for the level of detail expected.
- Anything in `rules` that states a fact about the industry (an interval, a legal requirement) must also be in `sources.json`. If it is only an example value, say so in the rule ("example interval, the business sets its own").

## `<slug>.sources.json`

```json
[
  {"sentence": "The exact sentence on the page or in the workflow.", "where": "body | faq | workflow | demo", "url": "https://...", "supports": "What on that page supports it."}
]
```

An empty list is acceptable only when the page states no facts about the industry.

## `<slug>.json`

```json
{
  "title": "Pest Control Website Design and Rebooking | Nunik Co.",
  "description": "110 to 160 characters.",
  "eyebrow": "Pest control websites",
  "h1": "Get the next pest treatment booked on time",
  "h1_em": "optional second line, shown in italics",
  "intro": "40 to 60 words. Answers the buyer decision in the first sentence.",
  "cta_label": "Map your rebooking flow",
  "service_name": "Pest control websites and rebooking automation",
  "service_type": "Website design and booking automation for pest control businesses",
  "card_blurb": "One sentence, under 110 characters, for the card on the hub page.",
  "build_heading": "Pest control website design: what we build for repeat work",
  "build_note": "One to three sentences, 75 words at most: what we would build for this workflow, in this page's own terms. No prices, terms or clients here; the build adds the studio's standard prices paragraph straight after it.",
  "demo": {
    "name": "Treatment reminder and rebooking",
    "heading": "A heading for the example section, specific to this page",
    "lede": "One or two sentences saying what the example shows and that the data is made up."
  },
  "faq_heading": "A heading specific to this page",
  "faq": [{"q": "A question a real owner asks", "a": "A direct answer in 40 to 90 words."}],
  "related_heading": "optional",
  "related": [
    "A full sentence with a reason and a link, like [plumbers triaging call-outs](/industries/trades/plumbing/)."
  ],
  "book_lede": "optional, replaces the line above the booking calendar"
}
```

- `allowed_amounts`: optional list of dollar amounts on the page that are sourced facts and not our prices (for example `["$750"]` for a regulatory threshold). Each must be in `sources.json`.
- `related`: three to six sentences. Link syntax is `[anchor](/path/)`. Every target must exist.
- FAQ answers are plain text (no HTML). The same text is written into the page's structured data, so it must read well on its own.
- Hubs, the industries index and the locations page use `children_heading` (and optional `children_eyebrow`, `children_lede`) instead of `faq`; their cards are generated from the registry and each child's `card_blurb` and `demo.name`. Do not write those cards yourself.
- Service pages (`web`, `automation`, `brand`) are written like niche pages, with an FAQ. A service page may add `"industry_block": {"eyebrow": "...", "heading": "...", "lede": "..."}`: the build then adds a block that links every industry page, so do not list the industries by hand.
- City pages are written like niche pages, with an FAQ. Their breadcrumb and structured data come from the registry.

## `<slug>.body.html`

Semantic HTML only. Each block is a `<section>` with its own heading; the build adds the layout.

```html
<section data-eyebrow="The workflow" data-title="How a rebooking runs, step by step">
  <p>...</p>
  <ol>
    <li><strong>Trigger.</strong> ...</li>
  </ol>
</section>

<section data-eyebrow="Before you start" data-title="What to have ready, and what to ask" data-layout="wide">
  <div class="ra-table"><table>
    <thead><tr><th>Have ready</th><th>Why</th></tr></thead>
    <tbody><tr><td>...</td><td>...</td></tr></tbody>
  </table></div>
</section>
```

- Allowed tags: `section p ul ol li h3 h4 strong em a table thead tbody tr th td div span code br`.
- Allowed classes: `ra-table`, `ra-stats`, `ra-stat`, `ra-fig`, `ra-lab`, `ra-pull`, `ra-takeaways`, `ra-label`, and `glass-card rounded-xl p-6 md:p-8 ra-card` for one call-out card. No other classes, no inline styles, no images, no scripts.
- `data-layout="wide"` puts the heading above a full-width block (use it for tables). The default puts the heading on the left and the text on the right.
- Two to four sections for a niche or city page: how the workflow runs step by step; what to prepare and what to ask any provider; and one more only if the page needs it. Do not write a "what we build" or prices section: that comes from `build_heading` and `build_note` in the JSON, followed by a standard prices paragraph the build adds to every page. Do not restate prices, GST, ownership, lock-in, the founder or which clients Nunik Co. has, anywhere in the body.
- 450 to 800 words across the sections. Lists and tables over paragraphs where the content is a list.

## `<slug>.demo.html`

See `demos/KIT.md`.
