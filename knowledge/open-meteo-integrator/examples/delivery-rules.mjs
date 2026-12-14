// Turns an Open-Meteo forecast response into a small, Claude-friendly delivery signal.
// Node 22 built-ins only. Thresholds come from docs/01-open-meteo-weather-api.md §4.1, §4.3;
// DR-20 (owner, 2026-12-13): wet +5, severe +15, hazard +20; wind-only delays capped at +5 min;
// no scooter-specific warnings (pauseScooters removed). Mirrors netlify/lib/weather.ts.

export const PROPOSED_THRESHOLDS = Object.freeze({
  windowHours: 2,            // look at the next 2 hourly entries
  wetPrecipProbability: 60,  // % -> "wet"
  gustMph: 30,               // gusts -> "windy": adds at most windOnlyBufferMin, never raises the condition
  windOnlyBufferMin: 5,      // DR-20 wind-only cap
  hotApparentF: 88,          // feels-like -> cold drinks / gelato
  coolApparentF: 60,         // feels-like -> soups / calzones (rare in Boca Raton)
  bufferMinutes: { normal: 0, wet: 5, severe: 15, hazard: 20 },
});

// WMO codes from https://open-meteo.com/en/docs (retrieved 2026-12-13)
const HAZARD_CODES = new Set([45, 48, 95, 96, 97, 99]);           // fog, thunderstorms
const SEVERE_CODES = new Set([63, 65, 66, 67, 81, 82]);           // moderate/heavy/freezing rain, heavy showers
const WET_CODES = new Set([51, 53, 55, 56, 57, 61, 80]);          // drizzle, slight rain, slight showers
const RANK = { normal: 0, wet: 1, severe: 2, hazard: 3 };

export const ATTRIBUTION = Object.freeze({ text: 'Weather data by Open-Meteo.com', href: 'https://open-meteo.com/' });

function windToMph(value, unit) {
  // Live API returns the label "mp/h" when wind_speed_unit=mph (observed 2026-12-13).
  if (unit === 'mp/h' || unit === 'mph') return value;
  if (unit === 'km/h') return value / 1.609344;
  if (unit === 'm/s') return value * 2.2369363;
  if (unit === 'kn') return value * 1.150779;
  throw new RangeError(`unknown wind unit: ${unit}`);
}
function tempToF(value, unit) {
  if (unit === '°F') return value;
  if (unit === '°C') return value * 9 / 5 + 32;
  throw new RangeError(`unknown temperature unit: ${unit}`);
}
function precipToInch(value, unit) {
  if (unit === 'inch') return value;
  if (unit === 'mm') return value / 25.4;
  throw new RangeError(`unknown precipitation unit: ${unit}`);
}

// Naive local ISO strings ("2026-12-13T18:00") are compared as text; arithmetic is done
// on a UTC Date purely as a calculator (Open-Meteo fixes the offset at request time anyway).
function addHours(localIso, hours) {
  const d = new Date(`${localIso.slice(0, 13)}:00:00Z`);
  d.setUTCHours(d.getUTCHours() + hours);
  return d.toISOString().slice(0, 16);
}

function unknown(reason) {
  // Weather must never block ordering: unknown means no buffer and no weather promo.
  return { condition: 'unknown', etaBufferMin: 0, windy: false, menuMood: null, suggestion: null, reasons: [reason], hours: [], attribution: ATTRIBUTION, source: 'open-meteo' };
}

/**
 * @param {object} forecast  Open-Meteo JSON (the `response` object of our fixture)
 * @param {string} nowLocal  local time "YYYY-MM-DDTHH:MM" in the forecast's time zone
 */
export function deliverySignal(forecast, nowLocal, thresholds = PROPOSED_THRESHOLDS) {
  const h = forecast?.hourly;
  const u = forecast?.hourly_units;
  const need = ['time', 'apparent_temperature', 'precipitation_probability', 'precipitation', 'weather_code', 'wind_gusts_10m'];
  if (!h || !u || need.some((k) => !Array.isArray(h[k]))) return unknown('forecast missing required hourly fields');
  if (typeof nowLocal !== 'string' || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(nowLocal)) return unknown('bad nowLocal');

  const from = `${nowLocal.slice(0, 13)}:00`;            // floor to the hour
  const to = addHours(from, thresholds.windowHours);
  const idx = h.time.map((t, i) => [t, i]).filter(([t]) => t > from && t <= to).map(([, i]) => i);
  if (idx.length === 0) return unknown('no forecast hours in window');

  let condition = 'normal';
  const reasons = [];
  const raise = (level, why) => {
    reasons.push(why);
    if (RANK[level] > RANK[condition]) condition = level;
  };

  const hours = idx.map((i) => ({
    time: h.time[i],
    code: h.weather_code[i],
    precipProbability: h.precipitation_probability[i],
    precipInch: Math.round(precipToInch(h.precipitation[i], u.precipitation) * 1000) / 1000,
    gustMph: Math.round(windToMph(h.wind_gusts_10m[i], u.wind_gusts_10m) * 10) / 10,
    feelsLikeF: Math.round(tempToF(h.apparent_temperature[i], u.apparent_temperature) * 10) / 10,
  }));

  let wetFromPrecip = false;
  let windy = false;
  for (const x of hours) {
    if (HAZARD_CODES.has(x.code)) raise('hazard', `${x.time}: WMO ${x.code} (fog or thunderstorm)`);
    else if (SEVERE_CODES.has(x.code)) { raise('severe', `${x.time}: WMO ${x.code} (heavy rain)`); wetFromPrecip = true; }
    else if (WET_CODES.has(x.code)) { raise('wet', `${x.time}: WMO ${x.code} (drizzle/light rain)`); wetFromPrecip = true; }
    if (x.precipProbability >= thresholds.wetPrecipProbability) { raise('wet', `${x.time}: rain chance ${x.precipProbability}%`); wetFromPrecip = true; }
    if (x.gustMph >= thresholds.gustMph) { windy = true; reasons.push(`${x.time}: gusts ${x.gustMph} mph (capped at +${thresholds.windOnlyBufferMin} min)`); }
  }

  const maxFeels = Math.max(...hours.map((x) => x.feelsLikeF));
  const minFeels = Math.min(...hours.map((x) => x.feelsLikeF));
  let menuMood; let suggestion;
  if (condition === 'hazard' || wetFromPrecip) { menuMood = 'cozy'; suggestion = 'Cozy night in: comfort bundle with garlic knots'; }
  else if (maxFeels >= thresholds.hotApparentF) { menuMood = 'hot'; suggestion = 'Cool down: cold drinks, salads, gelato add-on'; }
  else if (minFeels <= thresholds.coolApparentF) { menuMood = 'cool'; suggestion = 'Warm up: soups and calzones'; }
  else { menuMood = 'mild'; suggestion = 'Lovely out: pickup or patio specials'; }

  return {
    condition,
    etaBufferMin: windy ? Math.max(thresholds.bufferMinutes[condition], thresholds.windOnlyBufferMin) : thresholds.bufferMinutes[condition],
    windy,
    menuMood,
    suggestion,
    reasons,
    hours,
    attribution: ATTRIBUTION,
    source: 'open-meteo',
  };
}
