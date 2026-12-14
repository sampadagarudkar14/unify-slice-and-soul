// POST /api/recommend (Remy). Signed-in users; Netlify rate-limit rule 1 of 2 (Free plan).
import type { Config } from '@netlify/functions';
import Anthropic from '@anthropic-ai/sdk';
import { guard } from '../lib/guard';
import { errorResponse, json, readJsonBody } from '../lib/http';
import { getWeather } from '../lib/weather';
import { blobsWeatherCache } from '../lib/weatherCache';
import { parsePrefs, recommend, type ClaudeLike } from '../lib/recommend';

export default async (req: Request): Promise<Response> => {
  try {
    const { config, db, claims } = await guard(req, { route: 'recommend', methods: ['POST'], access: { kind: 'user' } });
    const prefs = parsePrefs(await readJsonBody(req, 4 * 1024));
    const weather = await getWeather({ fetch, cache: blobsWeatherCache(), baseUrl: config.openMeteoBaseUrl, timeoutMs: 2000 });
    const claude = config.anthropic
      ? (new Anthropic({ apiKey: config.anthropic.apiKey, authToken: null, baseURL: config.anthropic.baseURL, maxRetries: 1, timeout: 20_000 }) as unknown as ClaudeLike)
      : null;
    const result = await recommend({ db: db!, userId: claims!.sub, mood: weather.promoMood, prefs, claude });
    return json(200, { ...result, attribution: weather.source === 'open-meteo' ? weather.attribution : null });
  } catch (err) {
    return errorResponse(err);
  }
};

export const config: Config = {
  path: '/api/recommend',
  method: ['POST'],
  rateLimit: { windowLimit: 30, windowSize: 60, aggregateBy: ['ip', 'domain'] },
};
