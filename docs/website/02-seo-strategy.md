# MEDORA website — SEO strategy

> **Data status.** No keyword-research provider (Ahrefs, Semrush, Google Keyword Planner) is connected. All volumes and
> difficulties below are **unknown** and every keyword is an **unverified hypothesis**, based on (a) how Serbian clinic owners
> and dentists phrase things, (b) a manual look at current search results. Validate with Google Search Console data
> (after launch) and Keyword Planner before investing in content at scale.

## Observations from current search results (manual, 2026-11-28)

- Serbian queries ("softver za stomatološke ordinacije", "program za stomatologe") return mostly **Croatian-language** vendor
  pages, app-store listings and international directories — very little Serbian-language vendor content.
  → A well-structured Serbian site has a realistic chance to rank; Serbian-language content is the main opportunity.
- English queries around AI voice notes are dominated by large US vendors (Dentrix Ascend, Denticon/Planet DDS, Curve,
  CareStack) and AI-scribe startups. → For English, target **specific long-tail** intents and the Serbian/regional angle
  rather than head terms.

## Search intent types

I = informational, C = commercial investigation, T = transactional/navigational

## Serbian keywords (hypotheses)

| Keyword | Intent | Landing page | Priority | Content opportunity |
|---|---|---|---|---|
| softver za stomatološke ordinacije | C | `/sr/resenja/stomatoloske-ordinacije` | 1 | Pillar page for dental clinics |
| program za stomatološke ordinacije | C | same | 1 | Synonym used by owners ("program" is common in Serbian) |
| program za stomatologe / softver za stomatologe | C | same | 1 | |
| program za vođenje stomatološke ordinacije | C | `/sr/resursi/program-za-vodjenje-stomatoloske-ordinacije` | 1 | Short guide: how to choose and use a program |
| softver za upravljanje ordinacijom | C | `/sr` (home) | 1 | Home targets the platform-level term |
| informacioni sistem za ordinacije | C | `/sr/platforma` | 2 | Platform/architecture page |
| softver za privatne klinike / softver za medicinske ordinacije | C | `/sr/resenja` | 3 | Honest: dental now, other practices planned |
| program za zakazivanje pacijenata | C | `/sr/funkcije/zakazivanje-pacijenata` | 1 | |
| zakazivanje termina ordinacija | C | same | 2 | |
| evidencija pacijenata | C | `/sr/funkcije/evidencija-pacijenata` | 1 | |
| elektronski karton pacijenta | C/I | same | 2 | |
| stomatološki karton / digitalni stomatološki karton | C/I | `/sr/funkcije/digitalni-stomatoloski-karton` | 1 | |
| digitalni odontogram / odontogram | I/C | same | 2 | Article "Kako funkcioniše digitalni odontogram" |
| glasovno diktiranje medicinske dokumentacije | C | `/sr/funkcije/ai-glasovno-diktiranje` | 1 | Differentiator |
| AI za stomatologe / veštačka inteligencija u stomatologiji | I/C | same + article | 2 | Article "Kako AI može pomoći stomatolozima" |
| propušteni termini pacijenti / podsetnici za pacijente | I/C | `/sr/funkcije/pracenje-pacijenata` + article | 2 | Article "Kako smanjiti broj propuštenih termina" |
| automatizacija stomatološke ordinacije | I/C | `/sr/platforma` | 3 | |
| naplata i izveštaji ordinacija / fiskalni račun stomatolog | C/I | `/sr/funkcije/naplata-i-izvestaji` | 3 | Factual note on fiscal receipts (no legal advice) |
| kako izabrati softver za stomatološku ordinaciju | I | article | 1 | Article |
| digitalizacija stomatološke ordinacije | I | article | 2 | Article |
| MEDORA (brand) | T | home | — | |

## English keywords (hypotheses)

| Keyword | Intent | Landing page | Priority | Note |
|---|---|---|---|---|
| dental practice management software | C | `/en/solutions/dental-clinics` | 1 | Very competitive head term; long-tail support needed |
| dental clinic management software | C | same | 1 | |
| clinic management platform / healthcare practice management software | C | `/en` and `/en/platform` | 2 | |
| dental appointment scheduling software | C | `/en/features/appointment-scheduling` | 2 | |
| dental charting software / digital dental records | C | `/en/features/dental-charting` | 2 | |
| AI dental documentation / voice-to-text clinical documentation | C | `/en/features/ai-voice-documentation` | 1 | Angle: Serbian-language dictation, human review |
| AI medical documentation in Serbian | C | same | 2 | Niche, low competition (hypothesis) |
| patient management software / electronic patient records | C | `/en/features/patient-records` | 3 | |
| patient recall / missed appointment follow-up software | C | `/en/features/patient-follow-up` | 3 | |
| how to choose dental practice management software | I | article | 1 | |
| how to reduce missed dental appointments | I | article | 2 | |

## Keyword-to-page mapping (cannibalization rules)

- **Home** owns the platform-level terms ("softver za upravljanje ordinacijom", "clinic management platform").
- **Dental solution page** owns all "software for dentists/dental clinics" head terms in each language.
- Each **feature page** owns exactly one functional intent (scheduling, records, chart, dictation, follow-up, billing,
  administration). Feature pages link up to the dental page and home; they do not repeat the head term in H1/title.
- **Articles** own informational "how/what" queries and link to the matching feature page (not the other way round in titles).
- Planned modules get **no landing pages** until they exist (no thin or misleading pages).

## Page metadata

Titles ≤ ~60 characters, descriptions ≤ ~155 characters, one H1 per page, written per language (not translated
keyword-for-keyword). All values live in `website/messages/{sr,en}.json` under `<page>.meta`.

## Content plan (resources)

Published at launch (written for people, no clinical advice, no invented statistics):

| sr | en |
|---|---|
| Kako izabrati softver za stomatološku ordinaciju | How to choose dental practice management software |
| Kako smanjiti broj propuštenih termina | How to reduce missed dental appointments |
| Prelazak na novi program za ordinaciju: kako preneti podatke (→ /funkcije/karton-pacijenta) | — (to translate) |
| Kako organizovati naplatu u stomatološkoj ordinaciji (→ /funkcije/finansije-i-izvestaji) | — (to translate) |
| Kako otvoriti stomatološku ordinaciju u Srbiji (→ digitalni stomatološki karton; Serbian law, not for translation) | — |

Next, by priority (each article links to one feature page; Serbian first):
1. Zaštita podataka o pacijentima u privatnoj ordinaciji. Reference the ZZPL ("Sl. glasnik RS", br. 87/2018) cautiously and have it reviewed by a lawyer before publishing.
2. Šta je digitalni stomatološki karton i odontogram. Needs review by a dentist.
3. Kako organizovati kontrole i praćenje pacijenata.
4. AI diktiranje u stomatologiji: šta radi, a šta ne radi.

Backlog (write when a reviewer is available; clinical topics need review by a dentist):
Kako digitalizovati stomatološku ordinaciju · Šta je digitalni stomatološki karton · Kako funkcioniše digitalni odontogram ·
Kako AI može pomoći stomatolozima · Prednosti automatizacije administracije · Healthcare workflow automation explained ·
Benefits of digital dental records · How AI can help dental professionals.

## Technical SEO checklist

- [x] Static generation of all public pages; crawlable `<a href>` links; semantic HTML; one H1
- [x] Localized URLs (`/sr/...` Serbian slugs, `/en/...`), canonical per page, hreflang `sr-Latn`, `en`, `x-default`
- [x] `sitemap.xml` with alternates, `robots.txt`; preview deployments `noindex` unless `NEXT_PUBLIC_ALLOW_INDEXING=true`
- [x] Open Graph / Twitter metadata and generated OG images per locale
- [x] Structured data: Organization, WebSite, SoftwareApplication (no price/rating), BreadcrumbList, Article, FAQPage
      (only where the FAQ is visible on the page)
- [x] Custom 404; no broken internal links (tested)
- [x] Demo route `noindex` is **not** applied — the demo is a public, useful page; it contains only fictional data
- [ ] After launch: Search Console + Bing verification (env vars), submit sitemap, monitor queries

## Measurement (after launch)

Set `NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION` and `NEXT_PUBLIC_BING_SITE_VERIFICATION`, verify, submit
`https://<domain>/sitemap.xml`. Track organic landing pages and form conversions. No rankings or traffic figures are
claimed anywhere until they are measured.
