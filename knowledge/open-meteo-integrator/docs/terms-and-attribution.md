Source: https://open-meteo.com/en/terms (retrieved 2026-12-13)
Source: https://open-meteo.com/en/licence (retrieved 2026-12-13)

# Open-Meteo terms, non-commercial use and attribution

## Free API terms (quoted rules)
- "Less than 10'000 API calls per day, 5'000 per hour and 600 per minute." The comparison table also lists **300.000 calls / month** for the free tier.
- "You may only use the free API services for non-commercial purposes."
- You accept the CC-BY 4.0 licence.
- Open-Meteo may "block applications and IP addresses that misuse our service without prior notice."
- "Rate limits are applied by IP addresses and application. If you are using providers like Vercel, **Netlify**, Render, or Google Sheets you might be rate-limited earlier then expected." (Cloudflare Workers are limited per Cloudflare user.)
- Data comes with no warranty; Open-Meteo disclaims liability for inaccuracies, omissions or availability.

## What counts as commercial (terms page examples)
Non-commercial: private or non-profit sites/apps without subscriptions or ads; personal home automation; public research at public institutions; **use in educational content**; tip-jar donations.
Commercial: sites/apps with subscriptions or ads; **commercial products or promotional activities**; undisclosed research at commercial entities. "Non-commercial use is defined as elaborated by creative commons."

**Unify position (DR-01, `docs/decisions.md`):** the free API is used only for the non-commercial academic prototype (FAU final project). Weather-driven *promotions* for a real business would be commercial use and need a paid plan first (see `pricing-and-limits.md`). Flag any feature that looks like a live promotion to the orchestrator as an owner decision.

## Attribution (licence page)
- API data is CC BY 4.0: give appropriate credit, link to the licence, indicate changes.
- "You must include a link next to any location Open-Meteo data are displayed", for example:
  ```html
  <a href="https://open-meteo.com/">Weather data by Open-Meteo.com</a>
  ```
- Geocoding location data: GeoNames (CC BY). Server code: AGPLv3.
- Unify rule (CLAUDE.md rule 5): every screen, card or banner that shows weather-derived content carries this link, including the delivery-delay note at checkout and weather-themed menu cards.

## Privacy notes (terms page)
- Free API: IP addresses may be collected for technical reasons; web server logs "may contain sensitive information such as geographical coordinates" and are deleted after 90 days.
- Operator: OpenMeteo GmbH, Switzerland; Swiss law governs.
- Unify sends only store coordinates (never customer addresses), so no customer location reaches Open-Meteo.
