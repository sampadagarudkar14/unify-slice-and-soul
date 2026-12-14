import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { deliverySignal, ATTRIBUTION } from './delivery-rules.mjs';

// REAL recorded response (Open-Meteo, Boca Raton, captured 2026-12-13). See fixtures/.
const recorded = JSON.parse(readFileSync(new URL('./fixtures/boca-raton-forecast-2026-12-13.json', import.meta.url), 'utf8'));
const forecast = recorded.response;

test('fixture is the real response we expect (units as returned by the live API)', () => {
  assert.equal(forecast.timezone, 'America/New_York');
  assert.equal(forecast.hourly.time.length, 48);
  assert.equal(forecast.hourly_units.wind_gusts_10m, 'mp/h');
  assert.equal(forecast.hourly_units.precipitation, 'mm');
  assert.equal(forecast.hourly_units.apparent_temperature, '°F');
});

test('midday 2026-12-13: calm, no buffer, mild mood', () => {
  const s = deliverySignal(forecast, '2026-12-13T12:45');
  assert.equal(s.condition, 'normal');
  assert.equal(s.etaBufferMin, 0);
  assert.equal(s.menuMood, 'mild');
  assert.deepEqual(s.hours.map((x) => x.time), ['2026-12-13T13:00', '2026-12-13T14:00']);
});

test('evening 2026-12-13: real gusts of 34-36.9 mph are wind-only, capped at +5 min (DR-20)', () => {
  const s = deliverySignal(forecast, '2026-12-13T18:00');
  assert.equal(s.condition, 'normal');
  assert.equal(s.windy, true);
  assert.equal(s.etaBufferMin, 5);
  assert.equal('pauseScooters' in s, false);
  assert.ok(s.reasons.some((r) => r.includes('gusts 36.9 mph')));
  assert.equal(s.menuMood, 'mild'); // windy but dry: no comfort-food push
});

test('morning 2026-12-14: drizzle (WMO 51) gives wet (+5) and a comfort-food suggestion', () => {
  const s = deliverySignal(forecast, '2026-12-14T08:00');
  assert.equal(s.condition, 'wet');
  assert.equal(s.etaBufferMin, 5);
  assert.equal(s.menuMood, 'cozy');
  assert.match(s.suggestion, /Cozy night in/);
  assert.equal(s.hours[1].precipInch, 0.016); // 0.40 mm converted to inch
});

test('drizzle plus strong gusts: wet (+5); wind adds nothing beyond its cap', () => {
  const s = deliverySignal(forecast, '2026-12-14T03:00');
  assert.equal(s.condition, 'wet');
  assert.equal(s.windy, true);
  assert.equal(s.etaBufferMin, 5);
  assert.equal(s.menuMood, 'cozy');
  assert.equal(s.reasons.length, 3);
});

test('outside the forecast range: unknown, zero buffer, never blocks ordering', () => {
  const s = deliverySignal(forecast, '2026-12-14T23:10');
  assert.equal(s.condition, 'unknown');
  assert.equal(s.etaBufferMin, 0);
  assert.equal(s.suggestion, null);
});

test('every result carries the Open-Meteo attribution link', () => {
  for (const t of ['2026-12-13T12:45', '2026-12-14T08:00', '2030-01-01T00:00']) {
    assert.deepEqual(deliverySignal(forecast, t).attribution, ATTRIBUTION);
  }
  assert.equal(ATTRIBUTION.href, 'https://open-meteo.com/');
});

// SYNTHETIC inputs (clearly not real data) for branches the recorded day does not reach.
function synthetic({ code = 1, gust = 5, feels = 75, prob = 0, units = {} } = {}) {
  return {
    hourly_units: { apparent_temperature: '°F', precipitation: 'mm', wind_gusts_10m: 'mp/h', ...units },
    hourly: {
      time: ['2026-07-01T17:00', '2026-07-01T18:00'],
      apparent_temperature: [feels, feels],
      precipitation_probability: [prob, prob],
      precipitation: [0, 0],
      weather_code: [code, code],
      wind_gusts_10m: [gust, gust],
    },
  };
}

test('synthetic: thunderstorm is a hazard (+20), no scooter flag', () => {
  const s = deliverySignal(synthetic({ code: 95 }), '2026-07-01T16:30');
  assert.equal(s.condition, 'hazard');
  assert.equal(s.etaBufferMin, 20);
  assert.equal('pauseScooters' in s, false);
});

test('synthetic: wind alone never adds more than +5 min, even at 80 mph (DR-20)', () => {
  const s = deliverySignal(synthetic({ gust: 80 }), '2026-07-01T16:30');
  assert.equal(s.condition, 'normal');
  assert.equal(s.etaBufferMin, 5);
});

test('synthetic: hazard plus wind keeps the hazard buffer (+20)', () => {
  assert.equal(deliverySignal(synthetic({ code: 95, gust: 50 }), '2026-07-01T16:30').etaBufferMin, 20);
});

test('synthetic: heat (feels like 95 F) suggests cold drinks', () => {
  assert.equal(deliverySignal(synthetic({ feels: 95 }), '2026-07-01T16:30').menuMood, 'hot');
});

test('synthetic: 60% rain chance alone is wet', () => {
  assert.equal(deliverySignal(synthetic({ prob: 60 }), '2026-07-01T16:30').condition, 'wet');
});

test('synthetic: km/h and Celsius are converted (50 km/h ~ 31 mph -> windy +5; 10 C -> cool)', () => {
  const s = deliverySignal(synthetic({ gust: 50, feels: 10, units: { wind_gusts_10m: 'km/h', apparent_temperature: '°C' } }), '2026-07-01T16:30');
  assert.equal(s.windy, true);
  assert.equal(s.etaBufferMin, 5);
  assert.equal(s.menuMood, 'cool');
});

test('missing fields or bad time give unknown instead of throwing', () => {
  assert.equal(deliverySignal({}, '2026-12-13T12:00').condition, 'unknown');
  assert.equal(deliverySignal(forecast, 'tomorrow').condition, 'unknown');
});
