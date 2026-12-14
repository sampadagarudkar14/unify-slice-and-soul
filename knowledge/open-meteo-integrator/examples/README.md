# open-meteo-integrator examples (Skye)

Small, correct worked examples. Node 22 built-ins only: no npm installs, no network at test time.

| File | What it shows |
|---|---|
| `forecast-url.mjs` + `forecast-url.test.mjs` | Builds the Unify forecast request (°F, mph, `timezone=auto`, 7 hourly variables, 2 days) with input validation and an allow-list of variables. The test proves the default URL is byte-for-byte the URL that produced the recorded fixture. |
| `delivery-rules.mjs` + `delivery-rules.test.mjs` | Turns a forecast into `{condition, etaBufferMin, menuMood, suggestion, reasons, attribution}` for checkout banners and Claude prompts. Tested against the **real** recorded response, plus a few clearly labelled synthetic inputs for branches the real day does not reach (thunderstorm, heat, km/h/°C conversion). |
| `fixtures/boca-raton-forecast-2026-12-13.json` | Real Open-Meteo response, unchanged in content, wrapped with a `_capture` note. |

## The fixture
- Request URL: `https://api.open-meteo.com/v1/forecast?latitude=26.3587&longitude=-80.0831&hourly=temperature_2m,apparent_temperature,precipitation_probability,precipitation,weather_code,wind_speed_10m,wind_gusts_10m&current=temperature_2m,weather_code,precipitation,wind_speed_10m&timezone=auto&forecast_days=2&temperature_unit=fahrenheit&wind_speed_unit=mph`
- Captured 2026-12-13 (response `current.time` = `2026-12-13T12:45` America/New_York) with the Firecrawl scrape tool: HTTP 200, `application/json; charset=utf-8`. A direct `curl` from this sandbox is blocked by the agent proxy, which is our network policy, not Open-Meteo.
- Not trimmed: all 48 hours kept. Re-serialised with `JSON.stringify`, so `0.00` appears as `0`; no value changed.
- Data licence: CC BY 4.0, "Weather data by Open-Meteo.com". Free API = non-commercial use only (DR-01).

## Thresholds are PROPOSED
Every number in `PROPOSED_THRESHOLDS` (60% rain chance, 30 mph gusts, 88 °F / 60 °F feels-like, +0/+5/+15/+20 minutes) comes from the ASSUMPTION table in `docs/01-open-meteo-weather-api.md` §4.1 and §4.3; the owner adopted them in DR-20 and **decided** that wind-only delays are capped at +5 minutes and that there are no scooter-specific warnings (`pauseScooters` removed, C-20). The example mirrors `netlify/lib/weather.ts`.

What the real data taught us: on 2026-12-13 evening, Boca Raton gusts reached 34-37 mph with dry skies. With the old rule (gusts → severe) the app added 15 minutes all evening; under DR-20 those gusts set `windy: true` and add only +5. Tune the gust threshold with real rider feedback before launch.

## Run log
| Date | Command (from this folder) | Result |
|---|---|---|
| 2026-12-13 | `node --test` (Node v22.23.5) | 19 tests, 19 pass, 0 fail (7 in `forecast-url.test.mjs`, 12 in `delivery-rules.test.mjs`) |
| 2026-12-14 | `node --test knowledge/open-meteo-integrator/examples/*.test.mjs` (Node v22.23.5), after the DR-20 wind cap | 21 tests, 21 pass, 0 fail (7 + 14) |
