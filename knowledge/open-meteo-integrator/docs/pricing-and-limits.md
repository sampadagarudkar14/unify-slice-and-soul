Source: https://open-meteo.com/en/pricing (retrieved 2026-12-13)

# Open-Meteo pricing, call counting and limits

## Plans (pricing page, monthly prices in USD)
| Plan | Price | Calls/month | Notes |
|---|---|---|---|
| Free / Open-Access | $0 | 300,000 (600/min, 5,000/h, 10,000/day) | Non-commercial only, no uptime guarantee |
| API Standard | $29/month | 1M | Commercial licence; Forecast, Air Quality, Marine, Flood, Elevation, Geocoding |
| API Professional | $99/month | 5M | Adds Historical Weather, Climate, Ensemble, Historical Forecast, Previous Model Runs, Seasonal, Single Runs |
| API Professional (10M calls) | from $185/month | per 10M | High volume |
| API Enterprise | contact | 50M+ | SLA, priority support |

- A subscription gives a commercial-use licence and an API key for `customer-api.open-meteo.com`. "The API syntax is identical to the free tier — only the domain and key parameter differ."
- "Use the free tier for evaluation and prototyping."
- Paid plans: reserved servers, 99.9% uptime target, status at status.open-meteo.com. Servers in Europe and North America.
- Over-budget on a paid plan: email alerts at 80/90/100%; the page says monthly limits are not yet enforced while a usage portal is in development.

## How one call is counted (FAQ, quoted)
"Requests for data covering more than 10 weather variables or extending over a period of more than 2 weeks for a single location are considered multiple API calls." Fractional counts are used: "2 weeks of data with 15 weather variables will be calculated as 1.5 API calls, while 4 weeks of data equals 3.0 API calls."

Unify request budget (PROPOSED):
- Keep each request at **10 or fewer distinct variables** and **2 days or fewer**, so it counts as 1.0 call. The example request uses 7 distinct variables (the 4 `current` variables are a subset of the 7 hourly ones).
- Whether a variable listed in both `hourly` and `current` counts once or twice is **Not verified** (the FAQ does not say). Staying at 7 hourly + 4 current = 11 listed is still at most 1.1 calls.
- One store, refreshed every 15 minutes by a server-side cache: about 96 calls/day, far below every free limit. Netlify's shared IPs are the real risk (see terms note), so the cache is mandatory.

## Decision reminders
- DR-01: no paid plan is bought for the academic prototype. A public, commercial launch needs API Standard ($29/month) first. That purchase is an **owner decision**; never make it silently.
- Marine API is included in Standard but Unify does not need it (see `forecast-api.md`, last section).
