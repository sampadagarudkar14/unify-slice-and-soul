// Rule-based automation suggestions for the owner (Remy + Skye). Human-in-the-loop:
// these are suggestions only; nothing is sent or changed automatically.
import type { WeatherHour } from '../../shared/types';

export interface Suggestion { title: string; detail: string }

export function planningSuggestions(hours: WeatherHour[], kpis: { orders: number; repeat_purchase_rate: number } | null): Suggestion[] {
  const out: Suggestion[] = [];
  const next12 = hours.slice(0, 12);
  const rough = next12.filter((h) => h.condition === 'severe' || h.condition === 'hazard');
  const wet = next12.filter((h) => h.condition === 'wet');
  const windy = next12.filter((h) => h.gustMph >= 30);
  if (rough.length) out.push({ title: 'Storm or heavy rain in the next 12 hours', detail: `Expect slower pickups around ${rough[0].time.slice(11, 16)}. Consider featuring the cozy bundle (pizza + garlic knots) and pausing time-limited promotions.` });
  else if (wet.length) out.push({ title: 'Rain likely later today', detail: `Pickup estimates will add 5 minutes around ${wet[0].time.slice(11, 16)}. A "rainy day comfort" special may lift orders.` });
  if (windy.length && !rough.length) out.push({ title: 'Gusty winds', detail: 'Pickup estimates add at most 5 minutes. No other change needed.' });
  const hot = next12.filter((h) => h.feelsLikeF >= 88);
  if (hot.length) out.push({ title: 'Hot afternoon', detail: 'Put cold drinks, salads and lemon gelato first on the menu board.' });
  if (kpis && kpis.orders >= 5 && kpis.repeat_purchase_rate < 0.25) out.push({ title: 'Few repeat customers', detail: 'Repeat purchase rate is under 25%. A "second order" reward could help (loyalty rules are an owner decision).' });
  if (!out.length) out.push({ title: 'Calm conditions', detail: 'No weather-related changes suggested for the next 12 hours.' });
  return out;
}

/** Future delivery planning (v2): hours where a delivery service would need extra time. */
export function deliveryWindows(hours: WeatherHour[]): { from: string; to: string; bufferMin: number }[] {
  const windows: { from: string; to: string; bufferMin: number }[] = [];
  for (const h of hours) {
    const last = windows[windows.length - 1];
    if (h.bufferMin === 0) continue;
    if (last && last.bufferMin === h.bufferMin && Date.parse(`${h.time}:00Z`) - Date.parse(`${last.to}:00Z`) === 3600_000) last.to = h.time;
    else windows.push({ from: h.time, to: h.time, bufferMin: h.bufferMin });
  }
  return windows;
}
