import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { buildForecastUrl, UNIFY_DEFAULTS } from './forecast-url.mjs';

const fixture = JSON.parse(readFileSync(new URL('./fixtures/boca-raton-forecast-2026-12-13.json', import.meta.url), 'utf8'));

test('default Unify request equals the URL that produced the recorded fixture', () => {
  const { url } = buildForecastUrl();
  assert.equal(url, fixture._capture.request_url);
});

test('defaults ask for fahrenheit, mph and timezone=auto', () => {
  const u = new URL(buildForecastUrl().url);
  assert.equal(u.searchParams.get('temperature_unit'), 'fahrenheit');
  assert.equal(u.searchParams.get('wind_speed_unit'), 'mph');
  assert.equal(u.searchParams.get('timezone'), 'auto');
  assert.equal(u.searchParams.get('hourly').split(',').length, UNIFY_DEFAULTS.hourly.length);
});

test('request stays within one counted call (<= 10 distinct variables)', () => {
  assert.equal(buildForecastUrl().distinctVariables, 7);
});

test('precipitation_unit=inch is added only when asked', () => {
  assert.ok(!buildForecastUrl().url.includes('precipitation_unit'));
  assert.ok(buildForecastUrl({ precipitationUnit: 'inch' }).url.endsWith('&precipitation_unit=inch'));
});

test('an API key switches to the customer host (dummy value, not a real key)', () => {
  const { url } = buildForecastUrl({ apiKey: 'dummy-test-value' });
  assert.ok(url.startsWith('https://customer-api.open-meteo.com/v1/forecast?'));
  assert.ok(url.endsWith('&apikey=dummy-test-value'));
});

test('IANA time zone is URL-encoded', () => {
  assert.ok(buildForecastUrl({ timezone: 'America/New_York' }).url.includes('timezone=America%2FNew_York'));
});

test('rejects bad input before any network call could happen', () => {
  assert.throws(() => buildForecastUrl({ latitude: 95 }), RangeError);
  assert.throws(() => buildForecastUrl({ longitude: -181 }), RangeError);
  assert.throws(() => buildForecastUrl({ forecastDays: 17 }), RangeError);
  assert.throws(() => buildForecastUrl({ hourly: ['tempeture_2m'] }), RangeError);
  assert.throws(() => buildForecastUrl({ hourly: [] }), TypeError);
  assert.throws(() => buildForecastUrl({ windSpeedUnit: 'mp/h' }), RangeError);
  assert.throws(() => buildForecastUrl({ timezone: 'auto&apikey=x' }), RangeError);
});
