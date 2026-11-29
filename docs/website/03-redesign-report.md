# MEDORA website redesign — report

## 1. Positioning

- **Primary message:** "Sve za vašu stomatološku ordinaciju. Povezano u jednom sistemu."
- **Product description (single source, `brand.description`):** "MEDORA povezuje svakodnevni rad stomatološke ordinacije — od zakazivanja i kartona do AI dokumentacije, praćenja pacijenata i finansija."
- **Promise:** "Manje administracije. Više kontrole nad ordinacijom."
- **Brand tagline:** "Zdravstvo, pametno povezano." It now appears as a secondary brand statement (hero microcopy, footer), no longer the headline.
- **Differentiation:** the connected workflow, a demonstrable AI experience (source quote for every field, human sign-off), business visibility and usability. There are no "first / only / best" claims, and AI dictation is not presented as unique.

## 2. Pages changed

Every page except the legal pages and the article bodies was changed:

- Home, Platforma, Funkcije, all 7 feature pages (same URLs), Za stomatologe (`/sr/resenja/stomatoloske-ordinacije`), Cene, O nama, Kontakt, Rani pristup, Demo.
- Rešenja keeps its route but is reworded and removed from the main navigation.
- Header, mobile navigation and footer.

## 3. Important copy changes

- **Shared texts come from one place.** The `brand` namespace in `website/messages/{sr,en}.json` holds the tagline, description, promise, audience, AI disclaimer, simulation notice, data-protection wording and every CTA label.
- **Homepage:** rebuilt into the 10 sections of the brief, with no repeated module catalogue.
- **Platforma:** organized around the six-step patient journey (each step with a real screen), followed by roles. Technical details moved into the trust section.
- **Funkcije:** four categories with 15 cards. Each card has its own value proposition, a screen, its status and a link. Planned items are in a separate section.
- **Feature pages:** each follows the structure headline → intro → screen → how it works → in practice → limitations → FAQ → related → contextual CTA.
- **Scheduling wording:** no longer says it "guarantees" anything. It now says the system checks overlaps for the same dentist or chair, and that double booking is possible only with explicit confirmation when the clinic allows it.
- **Cene:** the hypothetical package cards and pricing toggle are removed. The page now shows only early access, what it includes, and that terms are agreed individually.
- **O nama:** the five topics from the brief. No founders, numbers, history or partnerships are mentioned.
- **Forms:** one lead form with a "Vrsta zahteva" field (presentation / early access / general question). The success message is the one from the brief, shown only after the server confirms delivery.
- **Contextual CTAs:** each page has its own closing call to action. The old repeated "Dajte svojoj ordinaciji pametniji način rada" is gone.
- **Final Serbian copy:** `website/messages/sr.json` is the source of every visible text.

## 4. Visual and UX changes

- **Product screens instead of decoration.** Twelve product screens are rendered as HTML from fictional demo data, using the same terms and statuses as the app, and each is labelled "Izmišljeni podaci". They cover: calendar, patient record, odontogram, plan, follow-up, finances, AI draft, roles, locations, documents, balance and expenses.
- **Hero:** text first, then a large application view (calendar and patient record) with the AI draft card.
- **Showcase:** six keyboard-accessible tabs with a stable height.
- **Navigation:** Platforma · Funkcije · Za stomatologe · Cene · O nama. The header buttons are "Zakažite prezentaciju" (primary) and "Interaktivni demo".
- **Demo page:** a "what you can try" jump list, a slow-load notice, an error state with retry and a link to the product screens, and a contextual "Zakažite prezentaciju" prompt after three sections have been explored.

## 5. Broken flows fixed

- **Form fill-time check:** it compared the browser clock with the server clock, so visitors whose clock runs ahead were always rejected. The fill time is now measured in the browser.
- **Duplicate submission:** prevented while a request is sending (the button is disabled and further submits are ignored).
- **Showcase:** switching tabs no longer shifts the page.

## 6. Claims that still need product or business confirmation

- **Early access contents:** individual onboarding, initial setup, training, migration assessment, direct contact and feedback. Confirm these are really offered.
- **Response times on the contact page:** "within a few working days" and "presentation takes about 30 minutes".
- **Data processing agreement:** "We sign a data processing agreement before working with real patients." This is a process commitment, and a DPA template is needed.
- **Phone and tablet:** "works on computer, tablet and phone". The app has responsive layouts, but it was not tested on real devices.
- **Data location:** "database and documents stored in Frankfurt (EU)". Verified from the production database host (`aws-0-eu-central-1`). The region of the app's Vercel functions was not checked.
- **Feature screens:** they reflect real functionality, but the numbers are fictional.

## 7. Legal and privacy items for a qualified Serbian lawyer

- **Data controller identity:** not set. The privacy page shows a placeholder until the `NEXT_PUBLIC_OPERATOR_*` variables are filled in.
- **Processors and hosting:** the policy now names Vercel Inc. (USA, hosting) and Supabase (database in Frankfurt, EU) and says form data may be processed outside Serbia and the EU. Counsel should confirm the legal basis for that transfer (e.g. contractual clauses with Vercel) and whether the Commissioner's transfer rules require more wording.
- **Retention:** now enforced. The clinic app's daily cron deletes website requests 24 months after their last update (`purgeExpiredLeads`, tested); the policy wording was aligned. Counsel should confirm 24 months is proportionate.
- **Legal basis and consent wording:** the form consent text and the "consent + pre-contractual steps" basis need review.
- **Cookies:** only the next-intl locale cookie is used; no analytics. Confirm that no consent banner is needed.
- **Website vs. application:** keep the website privacy policy (lead data) and the clinic DPA (patient data in the app) as separate documents. The policy already states this.
- **Terms of use:** a draft, to be reviewed.

## 8. SEO

- URLs are unchanged, so existing search value is kept.
- New, more specific titles and descriptions in both languages.
- One H1 per page; canonical and hreflang (`sr-Latn`, `en`, `x-default`); sitemap and robots unchanged.
- Structured data: FAQPage on pages with a visible FAQ, BreadcrumbList, Organization, WebSite, SoftwareApplication (no offers or ratings).
- Crawl of the production build: 44 pages, no broken links or metadata problems.

## 9. Not implemented or not verified

- **Articles:** two new Serbian articles were added (moving to a new program and data migration; organizing billing). They have no English versions yet. Still to write: patient data protection in a clinic, digital chart and odontogram. The 2 older articles were not expanded.
- **Phone layouts:** checked with Lighthouse's mobile emulation (412 px) on the home and contact pages. This found and fixed a bug where the login and demo links showed on phones and pushed the menu button off screen. Not tested on real devices.
- **Lighthouse (live, mobile, after the redesign):** home 92 / 100 / 100, features 93 / 100 / 100 (performance / accessibility / best practices), LCP 3.2 s, CLS 0. SEO 66 only because indexing is off on the Vercel URL.
- **English copy:** fully updated, but not reviewed by a native speaker.
