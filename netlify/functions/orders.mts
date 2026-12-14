// POST /api/orders (Theo). Signed-in users only. Prices are computed in the database
// (place_order ignores client prices); the weather buffer is computed here, server-side.
import type { Config } from '@netlify/functions';
import { guard } from '../lib/guard';
import { errorResponse, HttpError, json, readJsonBody } from '../lib/http';
import { validateOrderBody, type OrderBody } from '../lib/orders';
import { getWeather } from '../lib/weather';
import { blobsWeatherCache } from '../lib/weatherCache';

const DB_ERRORS: Record<string, [number, string]> = {
  'ordering is paused': [503, 'ordering_paused'],
  'not enough points for a reward': [409, 'not_enough_points'],
  'item not available': [409, 'item_unavailable'],
};

export default async (req: Request): Promise<Response> => {
  try {
    const { config, db } = await guard(req, { route: 'orders', methods: ['POST'], access: { kind: 'user' } });
    const input = validateOrderBody(await readJsonBody<OrderBody>(req, 8 * 1024));
    const weather = await getWeather({ fetch, cache: blobsWeatherCache(), baseUrl: config.openMeteoBaseUrl, timeoutMs: 2000 });
    const { data, error } = await db!.rpc('place_order', {
      p_lines: input.lines,
      p_idempotency_key: input.key,
      p_eta_buffer_min: weather.etaBufferMin,
      p_weather_condition: weather.condition,
      p_redeem: input.redeem,
      p_notes: input.notes,
    });
    if (error) {
      const hit = Object.entries(DB_ERRORS).find(([msg]) => error.message?.startsWith(msg));
      if (hit) throw new HttpError(hit[1][0], hit[1][1]);
      throw new HttpError(400, 'order_rejected');
    }
    return json(201, { ...data, weather: { condition: weather.condition, summary: weather.summary, attribution: weather.attribution } });
  } catch (err) {
    return errorResponse(err);
  }
};

export const config: Config = { path: '/api/orders', method: ['POST'] };
