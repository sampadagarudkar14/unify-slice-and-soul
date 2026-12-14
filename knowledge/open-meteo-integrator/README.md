# knowledge/open-meteo-integrator (Skye)

Read this folder before answering any weather question, and prefer it over memory. The project research is `docs/01-open-meteo-weather-api.md`; the shared skill is `.claude/skills/open-meteo-api/`.

## What to read, and when
| Read | When |
|---|---|
| `docs/forecast-api.md` | Building or reviewing any forecast request: parameters, units, `timezone=auto`, hourly variables, WMO codes, errors, what the live call returned (`"mp/h"` label, grid-cell shift). Also why the Marine API is not used. |
| `docs/terms-and-attribution.md` | Any question about free vs commercial use, rate limits on Netlify, privacy, or where the "Weather data by Open-Meteo.com" link must appear. |
| `docs/pricing-and-limits.md` | Estimating calls, keeping a request at 1.0 counted call, or preparing the owner decision on a paid plan. |
| `docs/geocoding-api.md` | Setting store coordinates once, or if anyone proposes per-customer weather (privacy trade-off). |
| `examples/README.md` | Before writing weather code: shows the URL builder, the delivery/menu rules, the real fixture and the test run log. |
| `examples/forecast-url.mjs` | Template for the server-side request builder in a Netlify Function. |
| `examples/delivery-rules.mjs` | Template for ETA buffers and menu-mood suggestions (buffers DR-20 and menu mood DR-36 are owner-decided). |

## Rules to remember
- Call Open-Meteo only from a Netlify Function, with a 15-30 minute cache per store. Weather must never block ordering.
- Send every unit explicitly (`temperature_unit`, `wind_speed_unit`, `precipitation_unit`) or read `hourly_units` before using values.
- Free API = non-commercial academic prototype only (DR-01). A paid plan before any commercial launch is an owner decision.
- Every weather-driven surface shows the attribution link.

## Not verified
- How the call counter treats a variable listed in both `hourly` and `current`.
- The Marine Weather API page (not retrieved; not needed for Unify).
- The exact free-tier rate-limit behaviour from Netlify's shared IPs (the terms only warn it may come "earlier then expected").
