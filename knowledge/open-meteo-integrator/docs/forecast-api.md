Source: https://open-meteo.com/en/docs (retrieved 2026-12-13)
Source: live call to https://api.open-meteo.com/v1/forecast for Boca Raton, FL (captured 2026-12-13, see `../examples/fixtures/boca-raton-forecast-2026-12-13.json`)

# Open-Meteo Forecast API: what Unify uses

## Endpoint
- `GET https://api.open-meteo.com/v1/forecast` (free, non-commercial, no key).
- Paid plans use the same syntax on `customer-api.open-meteo.com` plus `&apikey=...` ("Only required to commercial use ... The server URL requires the prefix customer-").
- "For API stability, no required parameters will be added in the future!"

## Parameters we care about (from the docs parameter table)
| Parameter | Default | Notes for Unify |
|---|---|---|
| `latitude`, `longitude` | required | WGS84. North/South America use **negative longitudes**. Comma-separated lists return a list of structures. |
| `hourly` | none | Comma-separated variable list. |
| `current` | none | Variables for current conditions. |
| `daily` | none | If any daily variable is requested, `timezone` is **required**. |
| `temperature_unit` | `celsius` | Use `fahrenheit` for Boca Raton customers. |
| `wind_speed_unit` | `kmh` | Other values: `ms`, `mph`, `kn`. Use `mph`. |
| `precipitation_unit` | `mm` | Other value: `inch`. |
| `timezone` | `GMT` | `auto` resolves the zone from the coordinates. The UTC offset is fixed **at request time** (`utc_offset_seconds`); DST changes inside the range are ignored. For DST-aware times use `timeformat=unixtime`. |
| `timeformat` | `iso8601` | `unixtime` = seconds since epoch (UTC). |
| `forecast_days` | 7 | Integer 0-16. Unify needs 1-2. |
| `past_days` | 0 | Integer 0-92. |
| `forecast_hours`, `past_hours` | none | Count from the current hour instead of the current day. |
| `models` | `auto` (docs table, 2026-12-13) | Default combines the best models for the coordinates ("best_match" in the model section). |
| `cell_selection` | `land` | `sea` and `nearest` also exist. |
| `apikey` | none | Commercial customers only. Never put a key in the browser or the repo. |

## Hourly variables Unify requests (all from the docs variable table)
| Variable | Valid time | Unit | Why |
|---|---|---|---|
| `temperature_2m` | Instant | °C (°F) | Menu mood |
| `apparent_temperature` | Instant | °C (°F) | "Feels like" (wind chill, humidity, solar radiation) |
| `precipitation_probability` | Preceding hour probability | % | Chance of more than 0.1 mm in the preceding hour; ensemble models at 0.25° (~27 km) |
| `precipitation` | Preceding hour sum | mm (inch) | Rain + showers + snow |
| `weather_code` | Instant for clouds/fog, **preceding hour** for precipitation | WMO code | "A rain code at 14:00 reflects precipitation accumulated from 13:00 to 14:00. The rain may have stopped by 14:00." |
| `wind_speed_10m` | Instant | km/h (mph, m/s, knots) | Scooter/bike riders |
| `wind_gusts_10m` | Preceding hour max | km/h (mph, m/s, knots) | Rider safety |

Practical rule: the hourly value stamped `T` describes the hour **ending** at `T` for precipitation, gusts and precipitation codes. To look at "the next two hours" from 18:20, read the entries stamped 19:00 and 20:00.

## WMO weather codes (docs table)
0 clear sky · 1 mainly clear · 2 partly cloudy · 3 overcast · 45 fog · 48 depositing rime fog · 51/53/55 light/moderate/dense drizzle · 56/57 freezing drizzle · 61/63/65 slight/moderate/heavy rain · 66/67 freezing rain · 71/73/75 snowfall · 77 snow grains · 80/81/82 slight/moderate/violent rain showers · 85/86 snow showers · 95 thunderstorm · 96 thunderstorm with slight hail · 97 heavy thunderstorm · 99 thunderstorm with heavy hail.
- Codes 96 and 99 come only from models with an explicit hail forecast (e.g. DWD ICON, UKMO). Other models report 95 and 97.
- The API returns numbers only; the app maps them to text.

## Errors
HTTP 400 with `{"error": true, "reason": "..."}` (example in docs: an invalid variable name). Log `reason`; never show it raw to customers.

## Models and freshness
- Every forecast is built on DWD ICON, NOAA GFS and ECMWF IFS, plus regional models for the location.
- The docs model table lists "GFS & RRFS" (Global & North America, NOAA) as updating **every hour**; ECMWF IFS updates every 6 hours. Caching current/hourly data for 15-30 minutes is therefore reasonable; caching longer than 60 minutes would serve stale nowcasts.

## What the live call showed (2026-12-13, Boca Raton)
- HTTP 200, `application/json; charset=utf-8`. Requested 26.3587, -80.0831; the API returned the grid cell **26.373821, -80.10058** (a few km away), elevation 9 m.
- `timezone=auto` resolved to `America/New_York`, `utc_offset_seconds` -18000, abbreviation `GMT-5`.
- With `wind_speed_unit=mph`, the unit label in `hourly_units` is the string **`"mp/h"`**, not `"mph"`. Code that checks units must accept `"mp/h"`.
- Precipitation stayed in `mm` because `precipitation_unit` was not sent. Always send every unit explicitly, or read `hourly_units` before using a value.
- `current.interval` was 900 (15-minute data); `current.time` was `2026-12-13T12:45` local.
- 48 hourly entries for `forecast_days=2`, starting at local midnight of the current day.

## Not needed for Unify: Marine Weather API
Slice & Soul is a pizza delivery business near Boca Raton, FL (an assumption recorded in the project docs). Delivery decisions depend on rain, wind and heat over land, so the Marine Weather API (`open-meteo.com/en/docs/marine-weather-api`) is not used. Its page was **not retrieved** for this note. Revisit only if the owner adds something like a beach-delivery or waterfront promotion.
