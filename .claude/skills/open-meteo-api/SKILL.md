---
name: open-meteo-api
description: 'How Unify calls the Open-Meteo weather API. Use when fetching forecasts, choosing variables or units, mapping WMO weather codes, caching weather, showing attribution, or building weather-aware delivery ETAs and menu suggestions.'
when_to_use: '"weather", "forecast", "rain delay", "ETA buffer", "weather promo", "Open-Meteo", "WMO code".'
---

# Open-Meteo API at Unify

## Licence first (DR-01)
- We use the **free API for non-commercial academic prototyping only** (FAU final project). No key, no paid plan.
- Open-Meteo's terms call "commercial products or promotional activities" commercial use. A real launch needs the API Standard plan first; that is an owner decision, never ours.
- Data is **CC BY 4.0**. Every screen or card that shows weather data, or anything derived from it (ETA note, weather promo), shows the link:
  `<a href="https://open-meteo.com/">Weather data by Open-Meteo.com</a>`.
  Build it once as a shared component.

## The call
Only the Netlify Function `weather` calls Open-Meteo. The browser never does, even though CORS is allowed.

```
GET https://api.open-meteo.com/v1/forecast
  ?latitude=<store lat>&longitude=<store lon>
  &current=temperature_2m,apparent_temperature,precipitation,weather_code,wind_speed_10m,wind_gusts_10m
  &hourly=precipitation_probability,precipitation,weather_code,wind_gusts_10m,visibility
  &temperature_unit=fahrenheit&wind_speed_unit=mph&precipitation_unit=inch
  &timezone=auto&forecast_days=2
```
- Always pass units explicitly. Wind defaults to km/h even when °F is requested.
- `timezone=auto` resolves the zone from the coordinates; `daily` variables require `timezone`.
- Keep each request to **≤ 10 variables and ≤ 2 weeks** so it counts as one call.
- Read the base URL from `OPEN_METEO_BASE_URL` (default `https://api.open-meteo.com`) so a later commercial endpoint needs no code change.
- Errors are HTTP 400 with `{"error": true, "reason": "..."}`. Log `reason`.

Variable table, WMO codes and the ETA buffer table: see [reference.md](reference.md). Read it when choosing variables or writing mapping rules.

## Location and privacy
- Use **store coordinates only** (hard-coded or config). Never send customer addresses or device location to Open-Meteo.
- The returned coordinate is the grid-cell centre, a few km from the request. That is expected.

## Caching
- Cache per store location for **15–30 minutes** (current/hourly) and **60 minutes** for daily summaries, in the function (Netlify Blobs or CDN cache headers).
- Never cache longer than 60 minutes: the North America model updates hourly.
- Free limits: < 10,000 calls/day, 5,000/hour, 600/minute. Netlify shares IPs, so we may be limited earlier; caching is mandatory, not optional.

## What the function returns
`GET /api/weather` (DR-19): anonymous, read-only, accepts **no coordinates** (store location only: Boca Raton prototype location, DR-16). It returns a small, normalised object (`WeatherSignal` in `netlify/lib/weather.ts`; abridged). Raw JSON never reaches the UI or Claude:
```json
{ "condition": "wet", "etaBufferMin": 5, "windy": false, "promoMood": "cozy",
  "feelsLikeF": 68, "fetchedAt": "2026-12-13T17:00:00Z",
  "stale": false, "source": "open-meteo",
  "attribution": { "text": "Weather data by Open-Meteo.com", "href": "https://open-meteo.com/" } }
```
`condition` is one of `normal | wet | severe | hazard | unknown`.

## Failure fallback (weather never blocks ordering)
1. Timeout ~3 s, at most one retry.
2. On 400/5xx/timeout: serve the last cached value with `stale: true`.
3. No cache: `condition: "unknown"`, `etaBufferMin: 0`, hide weather promos.
4. Never show an error to the customer because of weather.

## Interpretation rules
- Precipitation and precipitation codes cover the **preceding hour**.
- `precipitation_probability` comes from ~27 km ensemble models; treat it as a hint.
- Hail codes 96/99 come only from some models.
- No severe-weather alert feed is included; do not claim to give storm warnings.
- ETA buffers follow DR-20 (wet +5, severe +15, hazard +20, wind-only capped at +5, no scooter warnings); the weather→menu-mood mapping is DR-36 (DECIDED (owner) 2026-12-14).

Sources: https://open-meteo.com/en/docs, https://open-meteo.com/en/terms, https://open-meteo.com/en/licence, https://open-meteo.com/en/pricing, https://github.com/open-meteo/open-meteo; `docs/01-open-meteo-weather-api.md`, `docs/decisions.md` (DR-01, DR-16, DR-19, DR-20, DR-36), `netlify/lib/weather.ts`
