Source: https://open-meteo.com/en/docs/geocoding-api (retrieved 2026-12-13)

# Open-Meteo Geocoding API

## Endpoint
`GET https://geocoding-api.open-meteo.com/v1/search` returns matching locations for a name or postal code.

| Parameter | Required | Default | Notes |
|---|---|---|---|
| `name` | yes | — | Location name or postal code. Optional qualifier after a comma: `Boca Raton, Florida` or `Boca Raton, FL`. |
| `count` | no | 10 | Up to 100. Country/admin filters are applied before the limit. |
| `format` | no | `json` | `protobuf` also supported. |
| `language` | no | `en` | Lower-case. Translated names when available. |
| `countryCode` | no | — | ISO-3166-1 alpha-2, e.g. `US`. Use this for unambiguous country filtering. |
| `apikey` | no | — | Commercial customers only, on the `customer-` prefixed host. |

Matching rules (docs "Location Search"):
- Two characters match an exact name; three or more use normalized prefix matching (case- and diacritic-insensitive). Empty and one-character searches return nothing.
- The qualifier after the comma must match exactly (country name, ISO code, admin1 name or admin1 abbreviation). `Los Angeles, Calif` does **not** match.
- If an abbreviation is both an admin1 abbreviation and a country code, admin1 wins. Use `countryCode` to avoid ambiguity.
- With several commas, only the text between the first and second comma is used as the qualifier.

## Response
`{"results":[{id, name, latitude, longitude, elevation, feature_code, country_code, admin1..admin4, timezone, population, postcodes[], country, country_id, admin*_id}]}`. Empty fields are omitted. IDs resolve via `/v1/get?id=...`.

Errors: HTTP 400 with `{"error": true, "reason": "..."}` (docs example: "Parameter count must be between 1 and 100.").

Attribution: location data is based on GeoNames.

## How Unify uses it (PROPOSED)
- **Not at runtime for customers.** Slice & Soul has fixed store location(s); store coordinates are configured once (owner confirms). This avoids sending customer addresses to a third party (see `docs/01-open-meteo-weather-api.md` §4.5).
- Use geocoding only as a one-off setup helper, e.g. `?name=Boca%20Raton&countryCode=US&count=1`. On 2026-12-13 the research live call returned Boca Raton at 26.35869, -80.0831, timezone America/New_York (docs/01 §3.2). Our example request uses 26.3587, -80.0831.
- Free-tier geocoding is "Only for non-commercial use and less than 10.000 daily API calls" (docs page usage note).
