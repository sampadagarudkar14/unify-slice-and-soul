// Netlify Blobs cache for the raw forecast (Blobs = cache only; never counters, C-14).
import { getStore } from '@netlify/blobs';
import type { CachedForecast, WeatherCache } from './weather';

export function blobsWeatherCache(): WeatherCache | null {
  try {
    const store = getStore({ name: 'weather-cache', region: 'us-east-2' });
    return {
      async get(key) {
        return ((await store.get(key, { type: 'json' })) as CachedForecast | null) ?? null;
      },
      async set(key, value) {
        await store.setJSON(key, value);
      },
    };
  } catch {
    return null; // no Blobs context (local dev): run without a cache
  }
}
