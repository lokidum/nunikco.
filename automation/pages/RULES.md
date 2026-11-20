# Rules for every rebuilt page

Read this before writing a word or a line of demo code. The build and the test harness enforce most of it; the rest is checked by a reviewer who tries to prove the page is a copy of another one.

## 1. What each page is for

- One page, one buyer decision. The brief names it. Everything on the page helps a business owner make that decision.
- The page must be useful to someone who never contacts us. If the call to action were deleted, an owner should still leave with a workflow they can copy and questions they can ask any provider.
- Swap test: if you can replace the industry (or the city) with another one and the page still reads true, it is not finished. Use the details only this kind of business has: its job types, its paperwork, what its customers ask first, what goes wrong.
- No fictional stories told as if they happened ("Monday morning starts with the day already sequenced", "the Mortdale ant job"). Examples are labelled as examples.

## 2. Facts you may state about Nunik Co.

Only these. Anything else about the studio needs the owner.

- Nunik Co. is a small web design, brand and automation studio based in Canberra, run by its founder, Lokesh (Loki) Barani Kumar. It works with businesses across Australia remotely. It has no office in any other city.
- You deal with the founder, not an account manager.
- Published prices: small business website from $1,250; business website of 6 to 15 pages $2,400; SEO, AEO and GEO foundation bundled with a build $600; logo design $650; hosting and support $45 a month; SEO retainer $300 or $550 a month with a 3 month minimum. Not registered for GST, so nothing is added on top. You own the site and the domain once it is paid for. No lock-in contract.
- Prices live at `/locations/canberra/#pricing` and in `/research/how-much-does-a-website-cost-australia/`. Point to them; do not invent a price for an industry.
- Automation is built with n8n workflows and GoHighLevel. Say this only where it helps; never claim a partnership or certification.
- Enquiries: a short brief at `/contact/` or a 15 minute call at `/book/`.

**Client proof (the only two clients you may name), wording fixed:**
- Adelaide Confident Driving Academy: rebrand, domain move with 301 redirects, WhatsApp booking site. "More than 150 clicks and 7,400 impressions from Google Search in the 28 days to 19 November 2026 (Search Console)." Never as a monthly rate. Live at `https://www.adelaideconfidentdriving.com/`.
- Rams Driving Academy: website, Google Business Profile setup and management. "More than 100 Google reviews." Students: only as "the owner reports about 5 new paying students a month from the website". Live at `https://ramsdrivingacademy.com/`.

Nunik Co. has not published work for the other industries on this site. Never write or imply "our pest control clients", "sites we have built for plumbers", a testimonial, a logo or a result for them. Write "what we build", "how we set this up" and "example".

## 3. Facts about the industry

- Never invent a statistic, regulation, licence rule, typical price, software feature or standard interval.
- Every factual claim about the industry goes in `<slug>.sources.json` with the URL that supports it and the exact sentence it supports. Prefer primary sources: a government or regulator page, a standards body, the vendor's own documentation. No blogs, no agency sites, no AI summaries.
- If you cannot source it, cut it or rewrite it as a question the owner should ask ("Ask your state regulator how long treatment records must be kept").
- Australia has eight sets of state and territory rules. Name the state when a rule is state-specific, or say that it varies and link the national directory. Do not present one state's rule as national.
- You may describe how common tools work in general terms ("most job-management software can send a reminder when a job is marked complete"). Naming a product needs its own documentation as the source, and never a claim that we are its partner.
- No health, safety, legal or financial advice. No "24/7", "guaranteed", "number one", "ranks first" or promised results. No criticism of named competitors.
- Reviews: never describe asking only happy customers, or sending the review link only to people who answered positively. That is review gating and breaks Google's rules and Australian consumer law.

## 4. Voice

- Plain, direct Australian English (enquiry, organise, licence as a noun, tyre, colour). Write to the owner as "you".
- No em dashes or en dashes anywhere. Use a comma, a full stop or "to".
- Short sentences. No hype words (seamless, unlock, elevate, leverage, cutting-edge, game-changing, robust, supercharge, effortless, revolutionary).
- Section headings are specific to this page and say what the section tells you. Not "How it works", "Why choose us", "Before you brief us" or "More".
- The Sanskrit names on the site (Yukti, Rasa, Artha) are display words. Do not use them in body copy.

## 5. Search basics

- Title: 60 characters at most, primary query near the front, ends with ` | Nunik Co.`. Description: 110 to 160 characters, says who it is for and what they get.
- H1 comes from the brief. The intro is 40 to 60 words and answers the buyer's question in its first sentence.
- Use the primary query naturally in the H1 or intro and in one section heading. No repetition for its own sake.
- Links: the page links to its parent hub, to at least two sibling pages with a reason in the sentence, to one service page (`/services/web/`, `/services/automation/` or `/services/brand/`), and to a research article where one fits. A link to a research article that is not live yet is written `<a href="/research/<slug>/" data-article="<slug>">text</a>`; the build shows it as plain text until the article publishes.

## 6. The worked example (demo)

Full contract in `demos/KIT.md`. The rules that matter most:

- The static HTML is the finished example with every step visible. Nothing is hidden, collapsed or loaded later. It reads as a complete worked example with JavaScript off.
- It becomes interactive only when the visitor presses the "Try it yourself" button.
- Sample data is fictional and the example is labelled "Example". Business names are obviously made up and include the word "Example" (for instance "Example Pest Control"). No real company names, logos, phone numbers, addresses, registration plates or people.
- It never sends, stores or requests anything: no network calls, no forms, no storage, no analytics, no real phone or WhatsApp links.
- It works by keyboard, at 360 px wide, in light and dark themes, and with reduced motion.
- Each page's example uses a different interaction, named in its brief. Do not build a generic stepper.

## 7. Files and ownership

You may only write the files your task names. Never edit `build.py`, `v2.py`, `pages.json`, `style.css`, `main.js`, `sitemap.xml`, `llms.txt`, anything under `automation/research-queue/`, or another page's files. If you think a shared file needs changing, say so in your final message instead.
