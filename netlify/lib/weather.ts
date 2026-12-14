// Weather-aware pickup estimates and delivery planning (Skye, open-meteo-integrator).
// Only the server calls Open-Meteo, only for the demo store (DR-19), with the free
// non-commercial API (DR-01). Rules: next-2-hour worst case (DR-20):
//   wet +5 · severe +15 · hazard +20 · wind-only gusts capped at +5 · no scooter warnings.
// Weather never blocks ordering: any failure gives condition 'unknown' and 0 minutes.
import type { Mood, WeatherCondition, WeatherHour, WeatherSignal } from '../../src/shared/types';
import { OPEN_METEO_ATTRIBUTION } from '../../src/shared/types';

export const STORE = Object.freeze({
  id: 'boca-raton-demo',
  name: 'Slice & Soul, Boca Raton (prototype location)',
  latitude: 26.3587,
  longitude: -80.0831,
  prototype: true as const,
});

export const RULES = Object.freeze({
  windowHours: 2,
  wetPrecipProbability: 60,
  gustMph: 30,
  windOnlyBufferMin: 5,
  hotFeelsLikeF: 88,
  coolFeelsLikeF: 60,
  bufferMin: { normal: 0, wet: 5, severe: 15, hazard: 20, unknown: 0 } as Record<WeatherCondition, number>,
});

const HAZARD = new Set([45, 48, 95, 96, 97, 99]);
const SEVERE = new Set([63, 65, 66, 67, 81, 82]);
const WET = new Set([51, 53, 55, 56, 57, 61, 80]);
const RANK: Record<WeatherCondition, number> = { unknown: -1, normal: 0, wet: 1, severe: 2, hazard: 3 };

export const HOURLY = ['precipitation_probability', 'precipitation', 'weather_code', 'wind_gusts_10m', 'apparent_temperature'];
export const CURRENT = ['temperature_2m', 'apparent_temperature', 'precipitation', 'weather_code', 'wind_speed_10m', 'wind_gusts_10m'];

export function forecastUrl(base: string, store = STORE): string {
  const p = [
    `latitude=${store.latitude}`,
    `longitude=${store.longitude}`,
    `current=${CURRENT.join(',')}`,
    `hourly=${HOURLY.join(',')}`,
    'temperature_unit=fahrenheit',
    'wind_speed_unit=mph',
    'precipitation_unit=inch',
    'timezone=auto',
    'forecast_days=2',
  ];
  return `${base}/v1/forecast?${p.join('&')}`;
}

function toMph(v: number, unit: string | undefined): number {
  if (unit === 'mp/h' || unit === 'mph' || unit === undefined) return v; // live API labels mph as "mp/h"
  if (unit === 'km/h') return v / 1.609344;
  if (unit === 'm/s') return v * 2.2369363;
  if (unit === 'kn') return v * 1.150779;
  return v;
}
function toF(v: number, unit: string | undefined): number {
  return unit === '°C' ? (v * 9) / 5 + 32 : v;
}

export function hourCondition(code: number, precipProbability: number): WeatherCondition {
  if (HAZARD.has(code)) return 'hazard';
  if (SEVERE.has(code)) return 'severe';
  if (WET.has(code) || precipProbability >= RULES.wetPrecipProbability) return 'wet';
  return 'normal';
}

export function bufferFor(condition: WeatherCondition, windy: boolean): number {
  const base = RULES.bufferMin[condition];
  return windy ? Math.max(base, RULES.windOnlyBufferMin) : base;
}

export function moodFor(condition: WeatherCondition, feelsLikeF: number | null): Mood | null {
  if (condition === 'unknown') return null;
  if (condition !== 'normal') return 'cozy';
  if (feelsLikeF === null) return 'mild';
  if (feelsLikeF >= RULES.hotFeelsLikeF) return 'hot';
  if (feelsLikeF <= RULES.coolFeelsLikeF) return 'cool';
  return 'mild';
}

const SUMMARY: Record<WeatherCondition, string> = {
  normal: 'Clear for pickup.',
  wet: 'Rain expected soon: allow a few extra minutes.',
  severe: 'Heavy rain expected: pickup may take longer.',
  hazard: 'Storms or fog expected: pickup may take longer. Stay safe.',
  unknown: 'Weather unavailable right now. Pickup times use the standard estimate.',
};

export function unknownSignal(reason: string, fetchedAt: string | null = null): WeatherSignal {
  return {
    store: STORE, condition: 'unknown', etaBufferMin: 0, windy: false, promoMood: null, feelsLikeF: null,
    summary: SUMMARY.unknown, reasons: [reason], hours: [], fetchedAt, stale: fetchedAt !== null,
    source: 'none', attribution: OPEN_METEO_ATTRIBUTION,
  };
}

export interface Forecast {
  utc_offset_seconds?: number;
  current?: Record<string, number | string>;
  current_units?: Record<string, string>;
  hourly?: Record<string, (number | string)[]>;
  hourly_units?: Record<string, string>;
}

export function localNow(forecast: Forecast, now = new Date()): string {
  const offset = Number(forecast.utc_offset_seconds ?? 0);
  return new Date(now.getTime() + offset * 1000).toISOString().slice(0, 16);
}

/** Turns an Open-Meteo response into Unify's normalized signal. Pure; `now` is injected. */
export function normalizeForecast(forecast: Forecast, now = new Date(), fetchedAt = now.toISOString()): WeatherSignal {
  const h = forecast?.hourly;
  const u = forecast?.hourly_units ?? {};
  const need = ['time', ...HOURLY];
  if (!h || need.some((k) => !Array.isArray(h[k]))) return unknownSignal('forecast missing hourly fields');

  const nowLocal = localNow(forecast, now);
  const fromHour = `${nowLocal.slice(0, 13)}:00`;
  const hours: WeatherHour[] = [];
  (h.time as string[]).forEach((t, i) => {
    if (t < fromHour) return;
    const code = Number(h.weather_code[i]);
    const precipProbability = Number(h.precipitation_probability[i] ?? 0);
    const gustMph = Math.round(toMph(Number(h.wind_gusts_10m[i]), u.wind_gusts_10m) * 10) / 10;
    const feelsLikeF = Math.round(toF(Number(h.apparent_temperature[i]), u.apparent_temperature) * 10) / 10;
    const condition = hourCondition(code, precipProbability);
    const windy = gustMph >= RULES.gustMph;
    hours.push({ time: t, code, precipProbability, gustMph, feelsLikeF, condition, bufferMin: bufferFor(condition, windy) });
  });
  const window = hours.filter((x) => x.time > fromHour).slice(0, RULES.windowHours);
  if (window.length === 0) return unknownSignal('no forecast hours in window');

  let condition: WeatherCondition = 'normal';
  const reasons: string[] = [];
  let windy = false;
  for (const x of window) {
    if (RANK[x.condition] > RANK[condition]) condition = x.condition;
    if (x.condition !== 'normal') reasons.push(`${x.time}: ${x.condition} (WMO ${x.code}, rain chance ${x.precipProbability}%)`);
    if (x.gustMph >= RULES.gustMph) { windy = true; reasons.push(`${x.time}: gusts ${x.gustMph} mph (capped at +${RULES.windOnlyBufferMin} min)`); }
  }
  const c = forecast.current ?? {};
  const cu = forecast.current_units ?? {};
  const feelsLikeF = typeof c.apparent_temperature === 'number'
    ? Math.round(toF(c.apparent_temperature, cu.apparent_temperature) * 10) / 10
    : window[0].feelsLikeF;
  const etaBufferMin = bufferFor(condition, windy);
  return {
    store: STORE,
    condition,
    etaBufferMin,
    windy,
    promoMood: moodFor(condition, feelsLikeF),
    feelsLikeF,
    summary: condition === 'normal' && windy ? 'Gusty winds: allow a few extra minutes.' : SUMMARY[condition],
    reasons,
    hours: hours.slice(0, 48),
    fetchedAt,
    stale: false,
    source: 'open-meteo',
    attribution: OPEN_METEO_ATTRIBUTION,
  };
}

// The RAW forecast is cached (not the signal), so the 2-hour window is always computed
// for the current time, even when serving a stale copy.
export interface CachedForecast { savedAt: string; forecast: Forecast }
export interface WeatherCache {
  get(key: string): Promise<CachedForecast | null>;
  set(key: string, value: CachedForecast): Promise<void>;
}

export const FRESH_MS = 20 * 60 * 1000;          // 15-30 min TTL (Skye)
export const STALE_LIMIT_MS = 6 * 60 * 60 * 1000; // serve stale up to 6 h, marked stale

async function fetchOnce(fetchImpl: typeof fetch, url: string, timeoutMs: number): Promise<Forecast> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetchImpl(url, { signal: ctrl.signal, headers: { Accept: 'application/json' } });
    if (!res.ok) throw new Error(`open-meteo ${res.status}`);
    return (await res.json()) as Forecast;
  } finally {
    clearTimeout(timer);
  }
}

/** Cache-first weather with one retry and stale fallback. Never throws. */
export async function getWeather(deps: {
  fetch: typeof fetch; cache: WeatherCache | null; baseUrl: string; now?: () => Date; timeoutMs?: number;
}): Promise<WeatherSignal> {
  const now = deps.now ?? (() => new Date());
  const key = `forecast/${STORE.id}`;
  let cached: CachedForecast | null = null;
  try { cached = deps.cache ? await deps.cache.get(key) : null; } catch { cached = null; }
  const age = cached ? now().getTime() - Date.parse(cached.savedAt) : Infinity;
  if (cached && age < FRESH_MS) {
    const fresh = normalizeForecast(cached.forecast, now(), cached.savedAt);
    if (fresh.source === 'open-meteo') return fresh;
  }

  const url = forecastUrl(deps.baseUrl);
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const forecast = await fetchOnce(deps.fetch, url, deps.timeoutMs ?? 3000);
      const signal = normalizeForecast(forecast, now());
      if (signal.source === 'open-meteo' && deps.cache) {
        try { await deps.cache.set(key, { savedAt: now().toISOString(), forecast }); } catch { /* cache is best effort */ }
      }
      return signal;
    } catch {
      /* retry once */
    }
  }
  if (cached && age < STALE_LIMIT_MS) {
    const stale = normalizeForecast(cached.forecast, now(), cached.savedAt);
    if (stale.source === 'open-meteo') return { ...stale, stale: true };
  }
  return unknownSignal('weather service unavailable');
}
