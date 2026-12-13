import { test } from 'node:test';
import assert from 'node:assert/strict';
import { chooseStrategy, STRATEGY } from './sw-routing.mjs';

const ORIGIN = 'https://unify.example';
const s = (url, extra = {}) => chooseStrategy({ url, method: 'GET', ...extra }, ORIGIN).strategy;

test('Netlify Functions are always network-only, whatever the method', () => {
  assert.equal(s('/.netlify/functions/weather'), STRATEGY.NETWORK_ONLY);
  assert.equal(s('/.netlify/functions/agent-chat?x=1'), STRATEGY.NETWORK_ONLY);
  assert.equal(chooseStrategy({ url: '/.netlify/functions/orders', method: 'POST' }, ORIGIN).strategy, STRATEGY.NETWORK_ONLY);
});

test('auth, account, orders, checkout, loyalty, admin and agents are network-only', () => {
  for (const p of ['/auth/callback', '/login', '/account', '/profile', '/orders', '/orders/123', '/order/abc', '/checkout', '/loyalty', '/admin', '/admin/reports', '/agents']) {
    assert.equal(s(p), STRATEGY.NETWORK_ONLY, p);
  }
});

test('admin and orders stay network-only even as page navigations', () => {
  assert.equal(s('/admin', { mode: 'navigate' }), STRATEGY.NETWORK_ONLY);
  assert.equal(s('/orders/42', { mode: 'navigate' }), STRATEGY.NETWORK_ONLY);
});

test('any request with an Authorization header is network-only (object or Headers)', () => {
  assert.equal(s('/menu.json', { headers: { Authorization: 'Bearer dummy' } }), STRATEGY.NETWORK_ONLY);
  assert.equal(s('/assets/app.1a2b.js', { headers: new Headers({ authorization: 'Bearer dummy' }) }), STRATEGY.NETWORK_ONLY);
});

test('cross-origin requests (Supabase Auth, payments) are network-only', () => {
  assert.equal(s('https://abcd.supabase.co/auth/v1/token'), STRATEGY.NETWORK_ONLY);
  assert.equal(s('https://api.open-meteo.com/v1/forecast'), STRATEGY.NETWORK_ONLY);
});

test('non-GET requests are never cached', () => {
  for (const method of ['POST', 'PUT', 'PATCH', 'DELETE', 'post']) {
    assert.equal(chooseStrategy({ url: '/menu.json', method }, ORIGIN).strategy, STRATEGY.NETWORK_ONLY);
  }
});

test('tricky paths cannot sneak private routes into the cache', () => {
  assert.equal(s('/ADMIN/users'), STRATEGY.NETWORK_ONLY);
  assert.equal(s('/assets/../admin/export.csv'), STRATEGY.NETWORK_ONLY);
  assert.equal(s('/assets/%2e%2e/orders/1'), STRATEGY.NETWORK_ONLY);
  assert.equal(s('/.netlify/functions/../functions/x'), STRATEGY.NETWORK_ONLY);
});

test('sw.js and the manifest go to the network so updates are seen', () => {
  assert.equal(s('/sw.js'), STRATEGY.NETWORK_ONLY);
  assert.equal(s('/manifest.webmanifest'), STRATEGY.NETWORK_ONLY);
});

test('hashed static assets, icons and fonts are cache-first', () => {
  assert.equal(s('/assets/app.1a2b3c.js'), STRATEGY.CACHE_FIRST);
  assert.equal(s('/icons/icon-192.png'), STRATEGY.CACHE_FIRST);
  assert.equal(s('/fonts/inter.woff2'), STRATEGY.CACHE_FIRST);
});

test('public menu data is stale-while-revalidate', () => {
  assert.equal(s('/menu.json'), STRATEGY.STALE_WHILE_REVALIDATE);
  assert.equal(s('/images/menu/margherita.webp'), STRATEGY.STALE_WHILE_REVALIDATE);
});

test('public page navigations are network-first (offline fallback)', () => {
  assert.equal(s('/', { mode: 'navigate' }), STRATEGY.NETWORK_FIRST);
  assert.equal(s('/menu', { mode: 'navigate' }), STRATEGY.NETWORK_FIRST);
});

test('anything not on the allow-list defaults to network-only', () => {
  assert.equal(s('/something-new.json'), STRATEGY.NETWORK_ONLY);
  assert.equal(s('/assetsx/file.js'), STRATEGY.NETWORK_ONLY);
});
