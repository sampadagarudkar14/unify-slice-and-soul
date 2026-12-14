// GET /api/weather (Skye, DR-19).
// PUBLIC POLICY: anonymous, read-only, no parameters accepted (store location only),
// returns only public forecast data, cached at the CDN and in Blobs (T-M4).
import type { Config } from '@netlify/functions';
import { guard } from '../lib/guard';
import { errorResponse, json } from '../lib/http';
import { getWeather } from '../lib/weather';
import { blobsWeatherCache } from '../lib/weatherCache';

export default async (req: Request): Promise<Response> => {
  try {
    const { config } = await guard(req, {
      route: 'weather', methods: ['GET'],
      access: { kind: 'public', policy: 'anonymous read-only forecast for the demo store; no input accepted' },
    });
    const signal = await getWeather({ fetch, cache: blobsWeatherCache(), baseUrl: config.openMeteoBaseUrl });
    const cacheable = signal.source === 'open-meteo' && !signal.stale;
    return json(200, signal, cacheable
      ? { 'Cache-Control': 'public, max-age=300', 'Netlify-CDN-Cache-Control': 'public, durable, s-maxage=900, stale-while-revalidate=1800' }
      : { 'Cache-Control': 'public, max-age=60' });
  } catch (err) {
    return errorResponse(err);
  }
};

export const config: Config = { path: '/api/weather', method: ['GET'] };
