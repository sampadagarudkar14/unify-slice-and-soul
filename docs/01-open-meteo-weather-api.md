# 01 — Open-Meteo Weather API: delivery planning and weather-aware recommendations

> **Superseded notes (2026-12-13, orchestrator):** Gust rule "gusts ≥ 30 mph → severe" (§4) is superseded by **DR-20**: wind-only delays are capped at +5 min and there are no scooter warnings. Buffers: wet +5, severe +15, hazard +20 (DR-20). Store location: DR-16. Endpoint: store-only `GET /api/weather` (DR-19).

> Project: **Unify** for **Slice & Soul**, "Connecting customers, businesses and AI."
> Stage: RESEARCH ONLY. No application code.
> Retrieval date for all sources: **2026-12-13**
> Labels used: **VERIFIED FACT** (from official Open-Meteo pages, the official GitHub, or a live API call), **PROPOSED FEATURE** (our design idea), **ASSUMPTION** (unverified belief; needs testing or owner input).

---

## 1. Summary

- Open-Meteo is a keyless JSON weather API. Its forecast endpoint (`/v1/forecast`) returns current, 15-minutely, hourly and daily data for any coordinate, up to 16 days ahead. Its geocoding endpoint turns place names and postcodes into coordinates.
- **Licensing is the critical finding.** The free API is **for non-commercial use only**. Open-Meteo's own terms list "commercial products or promotional activities" as commercial use. Slice & Soul is a business, and the feature would drive promotions, so **production use needs a paid plan**. The smallest plan is API Standard at **$29/month** (1M calls/month, commercial licence). It uses an API key on `customer-api.open-meteo.com`.
- The data is CC BY 4.0 on every plan, so **attribution is required**: a link to Open-Meteo next to any place its data is shown.
- **Live test passed on 2026-12-13** through the Firecrawl scrape tool. The forecast and geocoding calls for Boca Raton, FL both returned HTTP 200 JSON. A direct `curl` from the sandbox was blocked by the agent proxy (HTTP 403, `connect_rejected`). That was our sandbox's network policy, not Open-Meteo.
- Recommended architecture: one Netlify Function proxy that caches results for 15–30 minutes and keeps the key server-side. It turns raw weather into simple "delivery conditions" and "menu mood" signals for the PWA and for Claude prompts.

---

## 2. Verified facts

### 2.1 Endpoints and parameters
- **VERIFIED FACT** — Forecast endpoint: `https://api.open-meteo.com/v1/forecast`. It takes a WGS84 coordinate and a list of variables. By default it returns 7 days; `forecast_days` goes from 0 to 16. ([Docs](https://open-meteo.com/en/docs))
- **VERIFIED FACT** — Key parameters ([Docs](https://open-meteo.com/en/docs)):
  - `latitude` and `longitude`: required. Several locations can be comma-separated. US longitudes are negative.
  - `hourly`, `daily`, `current`, `minutely_15`: lists of variables. `daily` requires `timezone`.
  - `timezone`: default GMT. `auto` resolves the zone from the coordinates. DST changes inside the requested range are ignored; for DST-aware times, use `timeformat=unixtime`.
  - `temperature_unit=fahrenheit`, `wind_speed_unit=mph|ms|kn` (default km/h), `precipitation_unit=inch` (default mm).
  - `past_days` (0–92), `forecast_hours`, `forecast_minutely_15`, `start_date` / `end_date`.
  - `models`: default `best_match`.
  - `cell_selection`: default `land`.
  - `apikey`: "Only required to commercial use … The server URL requires the prefix customer-."
- **VERIFIED FACT** — The docs say: "For API stability, no required parameters will be added in the future." ([Docs](https://open-meteo.com/en/docs))
- **VERIFIED FACT** — Errors come back as HTTP 400 with `{"error": true, "reason": "..."}`. ([Docs](https://open-meteo.com/en/docs))

### 2.2 Variables relevant to delivery
All from the hourly variable table in the [Docs](https://open-meteo.com/en/docs):

| Variable | Valid time | Unit | Delivery relevance |
|---|---|---|---|
| `precipitation` | preceding-hour sum | mm (inch) | Rain or snow amount |
| `precipitation_probability` | preceding hour | % | Chance of more than 0.1 mm, from ensemble models at about 27 km resolution |
| `rain`, `showers`, `snowfall` | preceding-hour sum | mm / cm | Type of precipitation |
| `weather_code` | instant (clouds/fog); preceding hour (precip) | WMO code | Overall condition |
| `wind_speed_10m` | instant | km/h (mph) | Scooter and bike riders |
| `wind_gusts_10m` | preceding-hour max | km/h (mph) | Rider safety |
| `temperature_2m`, `apparent_temperature` | instant | °C (°F) | Menu "mood"; feels-like temperature |
| `visibility` | instant | meters | Fog and heavy rain |
| `cape` | instant | J/kg | Thunderstorm potential |

- **VERIFIED FACT** — "Every weather variable available in hourly data, is available as current condition as well." Current conditions use 15-minutely model data. ([Docs](https://open-meteo.com/en/docs))
- **VERIFIED FACT** — WMO codes: 0 Clear sky; 1–3 mainly clear / partly cloudy / overcast; 45, 48 fog; 51–57 drizzle (56, 57 freezing); 61–67 rain (66, 67 freezing); 71–77 snow; 80–82 rain showers (82 violent); 85, 86 snow showers; 95 thunderstorm; 96 and 99 thunderstorm with hail (only from models with an explicit hail forecast); 97 heavy thunderstorm. The API returns only numbers; the app maps them to text. ([Docs](https://open-meteo.com/en/docs))

### 2.3 Models and update frequency
- **VERIFIED FACT** — `best_match` uses a global backbone of DWD ICON, NOAA GFS and ECMWF IFS, plus regional models. For **North America** it adds **NOAA RRFS**, which has 15-minutely data. ([Docs](https://open-meteo.com/en/docs))
- **VERIFIED FACT** — The GFS & RRFS model updates "every hour"; ECMWF IFS updates every 6 hours. Exact timings are on the [model updates page](https://open-meteo.com/en/docs/model-updates) (not retrieved). ([Docs](https://open-meteo.com/en/docs))
- **VERIFIED FACT** — The returned coordinate is the grid-cell centre and may be "a few kilometres away" from the requested point. ([Docs](https://open-meteo.com/en/docs))

### 2.4 Geocoding
- **VERIFIED FACT** — Endpoint: `https://geocoding-api.open-meteo.com/v1/search`.
  - Parameters: `name` (required; place name or postal code, with optional ", country/admin1"), `count` (default 10, max 100), `language`, `countryCode` (ISO alpha-2), `format` (json or protobuf), `apikey`.
  - Data comes from GeoNames. Errors are HTTP 400 JSON.

  ([Geocoding docs](https://open-meteo.com/en/docs/geocoding-api))

### 2.5 Licensing, commercial use and rate limits
- **VERIFIED FACT** — Free API terms ([Terms](https://open-meteo.com/en/terms)):
  - Fewer than 10,000 calls per day, 5,000 per hour and 600 per minute. The comparison table also shows **300,000 per month**.
  - "You may only use the free API services for non-commercial purposes."
  - You must accept CC BY 4.0.
  - Open-Meteo may block misusing apps or IPs "without prior notice".
- **VERIFIED FACT** — Terms list these as commercial: "Websites or apps that have subscriptions or display advertisements" and "Commercial products or promotional activities." ([Terms](https://open-meteo.com/en/terms))
- **VERIFIED FACT** — Platform warning in the terms: "Rate limits are applied by IP addresses and application. If you are using providers like Vercel, **Netlify**, Render, or Google Sheets you might be rate-limited earlier then expected." Open-Meteo suggests Cloudflare Workers, which are limited per Cloudflare user. ([Terms](https://open-meteo.com/en/terms))
- **VERIFIED FACT** — Paid plans ([Pricing](https://open-meteo.com/en/pricing)):

  | Plan | Price | Calls per month | Includes |
  |---|---|---|---|
  | API Standard | $29/month | 1M | Forecast, Geocoding, Air Quality, Marine, Flood, Elevation |
  | API Professional | $99/month | 5M | Adds historical, ensemble and climate APIs |
  | API Enterprise | Contact sales | 50M+ | — |

  A subscription gives a commercial licence and an API key for `customer-api.open-meteo.com`. The syntax is the same as the free API; only the domain and `&apikey=` change. Paid plans run on reserved servers with a **99.9% uptime target**. The free API "carries no uptime guarantee."
- **VERIFIED FACT** — How calls are counted: a request with more than 10 variables, or more than 2 weeks of data, counts as fractional extra calls. For example, 15 variables over 2 weeks counts as 1.5 calls. ([Pricing](https://open-meteo.com/en/pricing))
- **VERIFIED FACT** — Attribution: data is CC BY 4.0. "You must include a link next to any location Open-Meteo data are displayed", for example `<a href="https://open-meteo.com/">Weather data by Open-Meteo.com</a>`. Geocoding data is GeoNames (CC BY). The server code is AGPLv3. ([Licence](https://open-meteo.com/en/licence))
- **VERIFIED FACT** — Privacy: free-API server logs may contain coordinates and are deleted after 90 days. Payments go through Stripe. Operator: OpenMeteo GmbH, Switzerland; Swiss law governs. ([Terms](https://open-meteo.com/en/terms))

### 2.6 HTTPS / CORS
- **VERIFIED FACT** — All documented endpoints use HTTPS. ([Docs](https://open-meteo.com/en/docs))
- **VERIFIED FACT** — The official GitHub README says: "No API key required, CORS supported, no ads, no tracking, not even cookies." ([GitHub](https://github.com/open-meteo/open-meteo))
- A CORS preflight (OPTIONS) bug was reported in [issue #526](https://github.com/open-meteo/open-meteo/issues/526) and fixed by a merged PR ([#528](https://github.com/open-meteo/open-meteo/issues/528)). Not verified by us: response headers were not visible through our tools.

---

## 3. API verification results (2026-12-13)

### 3.1 API directory listing — https://mcp-api.netlify.app/
- The landing page shows only the first 60 of 4,142 cards, so Open-Meteo is not visible there. The full listing is in the site's data file, `https://mcp-api.netlify.app/data/apis.json`. We decoded it using the field mapping in the site's JS bundle. Open-Meteo's entry:
  - **Name:** Open-Meteo. **Category:** Weather & Science. **Pricing tier:** Free.
  - **Auth:** "No key" (key code 0). **Level:** Beginner. **Top pick:** yes.
  - **Description:** "Weather forecasts, history, air quality, and marine data with no signup."
  - **Build ideas:** Weather dashboard; Beach-day predictor; Hurricane season tracker.
  - **Free limit:** "Free for non-commercial use, no key."
  - **Docs link:** https://open-meteo.com/en/docs
  - **Access steps** (generic for no-key APIs): "No sign-up needed. Call the URL straight from your code, even in the browser … Be polite: cache results and stay under the rate limit."
- **The directory has no HTTPS or CORS fields.** For those, see section 2.6 (from the official GitHub).
- **Note:** the directory's "Free" label does not cover Slice & Soul's commercial situation. Its own limit text says "non-commercial", which matches the official terms.

### 3.2 Live calls
| Test | Method | Result |
|---|---|---|
| Forecast, Boca Raton (FAU area), hourly + current, °F, `timezone=auto`, 2 days | Firecrawl scrape of the API URL | **Success**: HTTP 200, `application/json` |
| Geocoding `name=Boca Raton&countryCode=US&count=1` | Firecrawl scrape | **Success**: HTTP 200 |
| Forecast via `curl -s` from the sandbox shell | Direct | **Blocked by the sandbox agent proxy**: HTTP 403 `connect_rejected` for `api.open-meteo.com:443`. This is our network policy, not an Open-Meteo error. |

Trimmed forecast sample:
```json
{"latitude":26.373821,"longitude":-80.10058,"generationtime_ms":0.49,
 "utc_offset_seconds":-18000,"timezone":"America/New_York","timezone_abbreviation":"GMT-5",
 "elevation":7.0,
 "current_units":{"time":"iso8601","interval":"seconds","temperature_2m":"°F","weather_code":"wmo code"},
 "current":{"time":"2026-12-13T12:15","interval":900,"temperature_2m":80.0,"weather_code":1},
 "hourly_units":{"temperature_2m":"°F","precipitation_probability":"%","precipitation":"mm","weather_code":"wmo code","wind_speed_10m":"km/h"},
 "hourly":{"time":["2026-12-13T16:00","2026-12-13T17:00","…"],
   "temperature_2m":[78.6,78.6,"…"],"precipitation_probability":[22,26,"…"],
   "precipitation":[0.00,0.00,"…"],"weather_code":[2,2,"…"],"wind_speed_10m":[31.5,33.8,"…"]}}
```
Observations from the live result:
- Wind defaults to km/h even when °F is requested. Pass `wind_speed_unit=mph` and `precipitation_unit=inch` explicitly.
- The returned grid point (26.3738, -80.1006) differs slightly from the request.
- Geocoding returned Boca Raton at 26.35869, -80.0831, with timezone America/New_York and 15 postcodes.

---

## 4. Practical application to Unify (all PROPOSED FEATURE unless marked)

**4.1 Delivery ETA buffer** (PROPOSED FEATURE). Add minutes to the quoted ETA based on next-hour conditions. All thresholds are **ASSUMPTIONS** to be tuned with real delivery data:

| Condition (next 1–2 h) | Signal | Suggested buffer |
|---|---|---|
| Clear/cloudy (codes 0–3), wind under 20 mph | normal | +0 min |
| Drizzle or light rain (51–55, 61, 80), or `precipitation_probability` ≥ 60% | wet | +5–10 min |
| Moderate or heavy rain (63, 65, 81, 82), or gusts ≥ 30 mph | severe | +10–20 min; show a banner |
| Thunderstorm (95–99), fog (45, 48) or visibility under 1 km | hazard | +20 min, or pause scooter delivery; manager alert |

**4.2 Driver staffing hints** (PROPOSED FEATURE). A daily morning summary for the manager, built from `daily` variables (`precipitation_sum`, `precipitation_probability_max`, `temperature_2m_max`, `wind_gusts_10m_max`, `weather_code`). Example: "Rain likely 5–8 pm. Expect more delivery orders; consider +1 driver." **ASSUMPTION:** rain raises delivery demand. Check this against Slice & Soul's own order history before relying on it.

**4.3 Weather-aware menu and promo cards** (PROPOSED FEATURE). Claude receives a compact signal, not raw JSON. Example: `{condition:"rainy", feels_like_f:68, period:"evening"}`. Mapping ideas:
- Hot (apparent temperature ≥ 88°F): cold drinks, salads, gelato add-on.
- Rainy or stormy: "Cozy night in" comfort bundle, free garlic knots over a threshold.
- Mild and clear: pickup or patio promotion.
- Cool (≤ 60°F, which is rare in Boca): soups or calzones.

  Under the CC BY terms, show "Weather data by Open-Meteo.com" next to any weather-driven card.

**4.4 Customer transparency** (PROPOSED FEATURE). Show a small "Rain in your area, deliveries may take ~10 min longer" note at checkout. This sets expectations and should reduce support complaints (**ASSUMPTION**).

**4.5 Geocoding** (PROPOSED FEATURE, optional). Because Slice & Soul has fixed store location(s), hard-code the store coordinates. Per-customer weather is unnecessary within a typical delivery radius (**ASSUMPTION**: conditions are uniform within about 5–8 km). Using only store coordinates also avoids sending customer addresses to a third party.

---

## 5. Architecture recommendations

1. **Server-side proxy.** A Netlify Function `weather` calls Open-Meteo. Even though CORS is supported, the browser must not call Open-Meteo directly, because:
   - a commercial API key would be exposed;
   - per-IP limits would be spread over customers' devices in an uncontrolled way;
   - attribution and caching would be harder to keep consistent.
2. **Endpoint configured by environment variables.** Use `OPEN_METEO_BASE_URL` and `OPEN_METEO_API_KEY` (key stored only in Netlify environment variables, never in the repo). This allows a free-API prototype to switch to `customer-api.open-meteo.com` without code changes.
3. **Caching.** Cache per store location for **15–30 minutes** for current and hourly data, and **60 minutes** for the daily staffing summary. Use Netlify Blobs or the function's CDN cache headers (`Cache-Control` / `Netlify-CDN-Cache-Control`). One store refreshing every 15 minutes is about 96 calls/day, far below every limit. The North America model updates hourly, so caching longer than 60 minutes would serve stale nowcasts.
4. **One request, few variables.** Keep each request to 10 variables or fewer and at most 2 days, so it counts as 1.0 call. Request explicit units: `temperature_unit=fahrenheit&wind_speed_unit=mph&precipitation_unit=inch&timezone=America/New_York`.
5. **Normalise before using it with AI.** The function returns a small object, e.g. `{condition, etaBufferMin, promoMood, fetchedAt, source:"open-meteo"}`. Claude only sees this object, which keeps prompts short and deterministic.
6. **Failure handling:**
   - Timeout of about 3 s, with at most one retry.
   - On a 400 or 5xx error, serve the last cached value marked `stale:true`.
   - With no cache, return `condition:"unknown"`, `etaBufferMin:0`, and hide weather promos.
   - Log `error.reason`.
   - Weather must never block ordering.

---

## 6. Technical limitations

- The free tier allows no commercial use and has **no uptime guarantee** (VERIFIED).
- Netlify Functions run on shared IPs, so free-tier rate limits may hit "earlier than expected" (VERIFIED warning in the terms).
- `precipitation_probability` comes from ensemble models at about 27 km resolution. It is coarse for neighbourhood-level decisions (VERIFIED resolution; the impact is an ASSUMPTION).
- Precipitation and weather codes cover the preceding hour. A rain code at 14:00 means rain between 13:00 and 14:00, which may already have stopped (VERIFIED).
- Hail codes 96 and 99 appear only from certain models. Elsewhere, thunderstorms are reported as 95 or 97 (VERIFIED).
- Forecasts are probabilistic, and Open-Meteo disclaims accuracy and liability (VERIFIED, Terms).
- Timezone offsets are fixed at request time; DST shifts inside the range are ignored (VERIFIED). This only matters on DST transition days.
- No severe-weather or hurricane alert feed was found in the docs reviewed. For alerts, the NWS API would be needed. Not verified in this research.

---

## 7. Risks (with mitigation)

| Risk | Likelihood / impact | Mitigation |
|---|---|---|
| Launching on the free API breaches the non-commercial terms | High / High (blocking, reputational) | Buy API Standard ($29/mo) before any public or production use. Use the free API only for internal prototyping. |
| Netlify shared-IP rate limiting on the free tier | Medium / Medium | Server-side caching; move to the paid customer endpoint, which has no daily limit. |
| Open-Meteo outage or slow responses | Low–Medium / Low | Stale cache fallback; weather is optional for checkout. |
| Wrong ETA buffers frustrate customers | Medium / Medium | Start with conservative buffers; tune against actual delivery times; manager override. |
| Missing attribution (CC BY breach) | Medium / Low–Medium | Shared "Weather data by Open-Meteo.com" component on every weather surface. |
| Promo logic perceived as manipulative | Low / Low | Keep suggestions helpful, not pressure-based; owner approves the promo mapping. |
| Privacy: sending customer locations to a third party | Low / Medium | Use store coordinates only. |
| API key leakage | Low / Medium | Key only in Netlify env vars; never in client bundle or git. |

---

## 8. Decisions requiring owner approval

1. **Buy an Open-Meteo commercial plan** (API Standard, $29/month, USD). This is required before production use because Slice & Soul is a business.
2. Confirm whether **free-tier use during development and prototyping** is acceptable. Open-Meteo's pricing page says "Use the free tier for evaluation and prototyping."
3. Approve the **ETA buffer table** and whether the app may **pause scooter or bike delivery** in hazard conditions.
4. Approve the **weather → promo mapping** and any discounts tied to weather.
5. Approve the **attribution placement and wording** in the UI.
6. Confirm the **store location(s) and coordinates**, and whether per-customer weather is ever wanted (privacy trade-off).
7. Choose the **cache duration** (15 vs 30 minutes) and whether to use Netlify Blobs.

---

## 9. Sources

| Title | URL | Retrieved |
|---|---|---|
| Open-Meteo Weather Forecast API docs | https://open-meteo.com/en/docs | 2026-12-13 |
| Open-Meteo Terms & Privacy | https://open-meteo.com/en/terms | 2026-12-13 |
| Open-Meteo Pricing | https://open-meteo.com/en/pricing | 2026-12-13 |
| Open-Meteo Licence | https://open-meteo.com/en/licence | 2026-12-13 |
| Open-Meteo Geocoding API docs | https://open-meteo.com/en/docs/geocoding-api | 2026-12-13 |
| open-meteo/open-meteo GitHub README | https://github.com/open-meteo/open-meteo | 2026-12-13 |
| GitHub issue #526: CORS preflight | https://github.com/open-meteo/open-meteo/issues/526 | 2026-12-13 |
| GitHub PR #528: CORS preflight fix | https://github.com/open-meteo/open-meteo/issues/528 | 2026-12-13 |
| Live forecast call (Boca Raton) | https://api.open-meteo.com/v1/forecast?latitude=26.37&longitude=-80.10&hourly=temperature_2m,precipitation_probability,precipitation,weather_code,wind_speed_10m&current=temperature_2m,weather_code&timezone=auto&forecast_days=2&temperature_unit=fahrenheit | 2026-12-13 |
| Live geocoding call (Boca Raton) | https://geocoding-api.open-meteo.com/v1/search?name=Boca%20Raton&count=1&language=en&format=json&countryCode=US | 2026-12-13 |
| Vibe Coding API Directory | https://mcp-api.netlify.app/ | 2026-12-13 |
| Vibe Coding API Directory data file | https://mcp-api.netlify.app/data/apis.json | 2026-12-13 |
