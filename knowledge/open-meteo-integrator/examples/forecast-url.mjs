// Builds the Open-Meteo forecast URL that a Unify Netlify Function would call.
// Node 22 built-ins only. Runs server-side; never put an API key in browser code.
// Source of parameter rules: https://open-meteo.com/en/docs (retrieved 2026-12-13).

export const FREE_BASE_URL = 'https://api.open-meteo.com/v1/forecast';
export const CUSTOMER_BASE_URL = 'https://customer-api.open-meteo.com/v1/forecast';

// PROPOSED defaults. Store coordinates are an ASSUMPTION (Boca Raton city centre)
// until the owner confirms the real store location(s).
export const UNIFY_DEFAULTS = Object.freeze({
  latitude: 26.3587,
  longitude: -80.0831,
  hourly: Object.freeze([
    'temperature_2m',
    'apparent_temperature',
    'precipitation_probability',
    'precipitation',
    'weather_code',
    'wind_speed_10m',
    'wind_gusts_10m',
  ]),
  current: Object.freeze(['temperature_2m', 'weather_code', 'precipitation', 'wind_speed_10m']),
  timezone: 'auto',
  forecastDays: 2,
  temperatureUnit: 'fahrenheit',
  windSpeedUnit: 'mph',
  precipitationUnit: undefined, // docs default is mm; set 'inch' to convert
});

// Only variables Unify has reviewed. Unknown names would produce an HTTP 400.
const ALLOWED_VARIABLES = new Set([
  'temperature_2m', 'apparent_temperature', 'precipitation_probability', 'precipitation',
  'rain', 'showers', 'weather_code', 'wind_speed_10m', 'wind_gusts_10m', 'visibility',
]);
const ALLOWED = {
  temperatureUnit: new Set(['celsius', 'fahrenheit']),
  windSpeedUnit: new Set(['kmh', 'ms', 'mph', 'kn']),
  precipitationUnit: new Set(['mm', 'inch']),
};

function checkVariables(list, field) {
  if (!Array.isArray(list) || list.length === 0) throw new TypeError(`${field} must be a non-empty array`);
  for (const v of list) {
    if (!ALLOWED_VARIABLES.has(v)) throw new RangeError(`${field}: variable not allowed: ${v}`);
  }
}

/**
 * Returns { url, distinctVariables }. Keep distinctVariables <= 10 and forecastDays <= 14
 * so a request counts as 1.0 call (https://open-meteo.com/en/pricing FAQ).
 */
export function buildForecastUrl(options = {}) {
  const o = { ...UNIFY_DEFAULTS, ...options };
  if (!Number.isFinite(o.latitude) || o.latitude < -90 || o.latitude > 90) throw new RangeError('latitude out of range');
  if (!Number.isFinite(o.longitude) || o.longitude < -180 || o.longitude > 180) throw new RangeError('longitude out of range');
  if (!Number.isInteger(o.forecastDays) || o.forecastDays < 0 || o.forecastDays > 16) throw new RangeError('forecastDays must be an integer 0-16');
  checkVariables(o.hourly, 'hourly');
  if (o.current !== undefined) checkVariables(o.current, 'current');
  for (const key of ['temperatureUnit', 'windSpeedUnit', 'precipitationUnit']) {
    if (o[key] !== undefined && !ALLOWED[key].has(o[key])) throw new RangeError(`${key} not allowed: ${o[key]}`);
  }
  if (typeof o.timezone !== 'string' || !/^(auto|GMT|UTC|[A-Za-z_]+(\/[A-Za-z_]+)+)$/.test(o.timezone)) {
    throw new RangeError('timezone must be "auto" or an IANA name');
  }
  if (o.apiKey !== undefined && (typeof o.apiKey !== 'string' || o.apiKey.length === 0)) throw new TypeError('apiKey must be a non-empty string');

  // Parameter order matches the recorded fixture request, so the test can compare strings.
  // Variable names come from an allow-list ([a-z0-9_]), so commas are written literally.
  const parts = [
    `latitude=${o.latitude}`,
    `longitude=${o.longitude}`,
    `hourly=${o.hourly.join(',')}`,
  ];
  if (o.current) parts.push(`current=${o.current.join(',')}`);
  parts.push(`timezone=${encodeURIComponent(o.timezone)}`);
  parts.push(`forecast_days=${o.forecastDays}`);
  if (o.temperatureUnit) parts.push(`temperature_unit=${o.temperatureUnit}`);
  if (o.windSpeedUnit) parts.push(`wind_speed_unit=${o.windSpeedUnit}`);
  if (o.precipitationUnit) parts.push(`precipitation_unit=${o.precipitationUnit}`);

  // A key (commercial plans only) switches to the customer host. The key comes from a
  // server environment variable at runtime; it is never hard-coded.
  const base = o.apiKey ? CUSTOMER_BASE_URL : FREE_BASE_URL;
  if (o.apiKey) parts.push(`apikey=${encodeURIComponent(o.apiKey)}`);

  const distinctVariables = new Set([...o.hourly, ...(o.current ?? [])]).size;
  return { url: `${base}?${parts.join('&')}`, distinctVariables };
}
