Source: https://ico.org.uk/for-organisations/direct-marketing-and-privacy-and-electronic-communications/guide-to-pecr/cookies-and-similar-technologies/ (retrieved 2026-12-13)

# Privacy and consent for analytics and personalization

**Jurisdiction warning:** this is **UK** guidance (PECR, UK GDPR). Slice & Soul is assumed to be near Boca Raton, **Florida, USA** (docs/11, an unconfirmed ASSUMPTION). Whether UK PECR/GDPR applies, and which US federal or Florida privacy rules apply instead, is **Not verified**. We use the ICO page as a cautious design baseline only, not as legal advice. Owner/legal decision (docs/10 §7 item 2).

## VERIFIED (ICO page; it notes it is based on the previous version of the guidance and that a revised version on "storage and access technologies" is under consultation)
- "You must tell people if you set cookies, and clearly explain what the cookies do and why. You must also get the user's consent. Consent must be actively and clearly given."
- Exception: storage "essential to provide an online service at someone's request (eg to remember what's in their online basket…)".
- "The same rules also apply if you use any other type of technology to store or gain access to information on someone's device" (this covers localStorage and similar, and apps).
- Valid consent: "freely given, specific and informed", an "unambiguous positive action"; not just continuing to use the site; "you cannot set non-essential cookies on your website's homepage before the user has consented". Users should be able to enable or disable non-essential cookies easily.
- Exemptions are narrow: strictly necessary for the service the user requested; "helpful or convenient but not essential, or that are only essential for your own purposes, will still require consent".
- PECR applies even if the data is anonymous. If personal data is involved, UK GDPR also applies; consider whether anonymised data would do.
- Apps: give clear information before install and "avoid switching optional features on by default".
- Checklist items include keeping records of consent and reviewing periodically.
- docs/10 also notes the UK Data (Use and Access) Act 2025 may change analytics-cookie exemptions: **Not verified**.

## Applied to Remy's work (PROPOSED, from docs/10 §3.6)
- KPIs come from order data already held to fulfil orders, computed server-side as aggregates (SQL views). No third-party trackers or ad pixels.
- Behavioural events (sessions, `recommendation_shown`, `recommendation_added`) are **off until consent**. Granular toggles: Necessary / Analytics / Marketing / Push; "Reject all" as prominent as "Accept all"; consent record (timestamp, version) stored; withdraw any time.
- Personalization uses only the signed-in customer's own history, opt-in, with a visible "why" ("because you ordered Margherita").
- Data minimisation: no AI chat text in analytics, pseudonymous IDs, exclude staff/admin accounts, retention period for raw events (e.g. 13 months, owner decision).
- Never recommend against stated dietary flags (docs/11 §6 risk); the post-processor enforces this.
