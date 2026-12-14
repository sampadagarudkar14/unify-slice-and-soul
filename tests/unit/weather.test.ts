import { describe, expect, it } from 'vitest';
import fixture from '../fixtures/open-meteo-boca-raton.json';
import { forecastUrl, getWeather, normalizeForecast, bufferFor, hourCondition, moodFor, type CachedForecast } from '../../netlify/lib/weather';
import { safeOpenMeteoBase } from '../../netlify/lib/env';

const forecast = (fixture as { response: Record<string, unknown> }).response;
// 2026-12-13 12:45 local (UTC-5) = 17:45Z
const NOW = new Date('2026-12-13T17:45:00Z');

function withHours(patch: (h: Record<string, unknown[]>) => void) {
  const f = structuredClone(forecast) as { hourly: Record<string, unknown[]> };
  patch(f.hourly);
  return f;
}

describe('weather rules (Skye, DR-20)', () => {
  it('builds a store-only URL with fahrenheit/mph/inch and 2 days', () => {
    const url = forecastUrl('https://api.open-meteo.com');
    expect(url).toMatch(/^https:\/\/api\.open-meteo\.com\/v1\/forecast\?latitude=26\.3587&longitude=-80\.0831/);
    expect(url).toContain('temperature_unit=fahrenheit');
    expect(url).toContain('wind_speed_unit=mph');
    expect(url).toContain('precipitation_unit=inch');
    expect(url).toContain('forecast_days=2');
  });
  it('accepts only https Open-Meteo hosts', () => {
    expect(safeOpenMeteoBase('https://evil.example.com')).toBe('https://api.open-meteo.com');
    expect(safeOpenMeteoBase('http://api.open-meteo.com')).toBe('https://api.open-meteo.com');
    expect(safeOpenMeteoBase('https://customer-api.open-meteo.com/v1')).toBe('https://customer-api.open-meteo.com');
  });
  it('normalizes the recorded Boca Raton fixture with attribution', () => {
    const s = normalizeForecast(forecast, NOW);
    expect(s.source).toBe('open-meteo');
    expect(s.attribution.text).toBe('Weather data by Open-Meteo.com');
    expect(s.store.prototype).toBe(true);
    expect(s.hours.length).toBeGreaterThan(0);
    expect(['normal', 'wet', 'severe', 'hazard']).toContain(s.condition);
    expect(s).not.toHaveProperty('pauseScooters');
  });
  it('caps wind-only delays at +5 minutes', () => {
    const f = withHours((h) => { h.wind_gusts_10m = h.wind_gusts_10m.map(() => 45); h.weather_code = h.weather_code.map(() => 1); h.precipitation_probability = h.precipitation_probability.map(() => 0); });
    const s = normalizeForecast(f, NOW);
    expect(s.condition).toBe('normal');
    expect(s.windy).toBe(true);
    expect(s.etaBufferMin).toBe(5);
  });
  it('uses the worst condition in the next two hours', () => {
    const f = withHours((h) => { h.weather_code = h.weather_code.map(() => 95); });
    const s = normalizeForecast(f, NOW);
    expect(s.condition).toBe('hazard');
    expect(s.etaBufferMin).toBe(20);
    expect(s.promoMood).toBe('cozy');
  });
  it('maps codes and probabilities', () => {
    expect(hourCondition(61, 0)).toBe('wet');
    expect(hourCondition(1, 60)).toBe('wet');
    expect(hourCondition(65, 0)).toBe('severe');
    expect(hourCondition(45, 0)).toBe('hazard');
    expect(bufferFor('severe', true)).toBe(15);
    expect(moodFor('normal', 90)).toBe('hot');
    expect(moodFor('normal', 55)).toBe('cool');
  });
  it('returns unknown with 0 minutes when the forecast is broken', () => {
    const s = normalizeForecast({}, NOW);
    expect(s.condition).toBe('unknown');
    expect(s.etaBufferMin).toBe(0);
  });
});

describe('getWeather cache and fallback', () => {
  const memCache = () => {
    const m = new Map<string, CachedForecast>();
    return { m, cache: { get: async (k: string) => m.get(k) ?? null, set: async (k: string, v: CachedForecast) => { m.set(k, v); } } };
  };
  it('fetches once, then serves from cache', async () => {
    let calls = 0;
    const { cache } = memCache();
    const f = (async () => { calls++; return new Response(JSON.stringify(forecast)); }) as typeof fetch;
    await getWeather({ fetch: f, cache, baseUrl: 'https://api.open-meteo.com', now: () => NOW });
    const s = await getWeather({ fetch: f, cache, baseUrl: 'https://api.open-meteo.com', now: () => new Date(NOW.getTime() + 60_000) });
    expect(calls).toBe(1);
    expect(s.source).toBe('open-meteo');
  });
  it('retries once, then serves stale data marked stale', async () => {
    let calls = 0;
    const { cache, m } = memCache();
    m.set('forecast/boca-raton-demo', { savedAt: new Date(NOW.getTime() - 60 * 60_000).toISOString(), forecast: forecast as never });
    const failing = (async () => { calls++; throw new Error('down'); }) as typeof fetch;
    const s = await getWeather({ fetch: failing, cache, baseUrl: 'https://api.open-meteo.com', now: () => NOW });
    expect(calls).toBe(2);
    expect(s.stale).toBe(true);
  });
  it('never throws: unknown when there is no cache and the API is down', async () => {
    const s = await getWeather({ fetch: (async () => new Response('x', { status: 500 })) as typeof fetch, cache: null, baseUrl: 'https://api.open-meteo.com', now: () => NOW });
    expect(s.condition).toBe('unknown');
  });
});
