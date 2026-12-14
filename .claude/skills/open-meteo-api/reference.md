# Open-Meteo reference for Unify

Source: https://open-meteo.com/en/docs (retrieved 2026-12-13), via `docs/01-open-meteo-weather-api.md`.

## Forecast parameters
| Parameter | Notes |
|---|---|
| `latitude`, `longitude` | Required, WGS84. US longitudes are negative. |
| `current`, `hourly`, `daily`, `minutely_15` | Comma-separated variable lists. Every hourly variable is also available as `current`. |
| `timezone` | Default GMT. `auto` resolves from coordinates. Required with `daily`. DST shifts inside the range are ignored; use `timeformat=unixtime` if that matters. |
| `temperature_unit` | `fahrenheit` (default celsius) |
| `wind_speed_unit` | `mph` (default km/h); also `ms`, `kn` |
| `precipitation_unit` | `inch` (default mm) |
| `forecast_days` | 0–16, default 7 |
| `past_days` | 0–92 |
| `models` | default `best_match` (adds NOAA RRFS in North America) |

## Variables useful for delivery
| Variable | Valid time | Use |
|---|---|---|
| `precipitation` | preceding-hour sum | Rain/snow amount |
| `precipitation_probability` | preceding hour | Chance of > 0.1 mm |
| `rain`, `showers`, `snowfall` | preceding-hour sum | Type of precipitation |
| `weather_code` | instant (clouds/fog), preceding hour (precip) | Overall condition |
| `wind_speed_10m` | instant | Scooter/bike riders |
| `wind_gusts_10m` | preceding-hour max | Rider safety |
| `temperature_2m`, `apparent_temperature` | instant | Menu mood, feels-like |
| `visibility` | instant (metres) | Fog, heavy rain |
| `cape` | instant (J/kg) | Thunderstorm potential |

Daily summary (staffing hints): `precipitation_sum`, `precipitation_probability_max`, `temperature_2m_max`, `wind_gusts_10m_max`, `weather_code`.

## WMO weather codes (the API returns numbers; the app maps them to text)
| Code | Meaning |
|---|---|
| 0 | Clear sky |
| 1, 2, 3 | Mainly clear, partly cloudy, overcast |
| 45, 48 | Fog |
| 51–57 | Drizzle (56, 57 freezing) |
| 61–67 | Rain (66, 67 freezing) |
| 71–77 | Snow |
| 80–82 | Rain showers (82 violent) |
| 85, 86 | Snow showers |
| 95 | Thunderstorm |
| 96, 99 | Thunderstorm with hail (only from models with an explicit hail forecast) |
| 97 | Heavy thunderstorm |

The exact intensity label for each code (for example 61 vs 63 vs 65) is on the official docs page; copy it from there when writing UI text. The ETA table below treats 51–55, 61 and 80 as light and 63, 65, 81, 82 as moderate-to-heavy, as `docs/01` does.

## ETA buffer table (DR-20; as built in `netlify/lib/weather.ts`)
Worst case over the next 2 hours. Wind cap and "no scooter warnings" DECIDED by the owner; other thresholds ADOPTED from Skye.
| Next 2 h | `condition` | Buffer |
|---|---|---|
| Codes 0–3 | `normal` | +0 min |
| Codes 51–55, 61, 80, or probability ≥ 60% | `wet` | +5 min |
| Codes 63, 65, 81, 82 | `severe` | +15 min |
| Codes 95–99, 45, 48 | `hazard` | +20 min |
| Gusts ≥ 30 mph (any condition) | sets `windy`, never raises `condition` | at least +5, **capped at +5 when wind is the only cause** |
| Forecast missing or failed | `unknown` | +0 (weather never blocks ordering) |
No scooter-specific warnings or pause flags (`pauseScooters` removed, C-20).

## Menu mood (DR-36, DECIDED (owner) 2026-12-14)
- Rain or hazard → "cozy" (comfort bundle).
- Feels-like ≥ 88 °F → "hot" (cold drinks, salads, gelato add-on).
- Feels-like ≤ 60 °F → "cool" (soups, calzones).
- Otherwise → "mild" (pickup or patio). Suggestions only, never price changes.
Show the Open-Meteo credit next to any weather-driven card. Keep suggestions helpful, never pressuring.

## Free-API limits and terms (https://open-meteo.com/en/terms)
- < 10,000 calls/day, 5,000/hour, 600/minute (300,000/month in the comparison table).
- Non-commercial use only; CC BY 4.0 accepted; misuse can be blocked without notice.
- "If you are using providers like Vercel, Netlify … you might be rate-limited earlier."
- No uptime guarantee on the free API.
