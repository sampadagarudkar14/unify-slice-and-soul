// Decides the caching strategy for one request inside Unify's service worker.
// Pure function, so it can be unit-tested in Node and imported by sw.js.
// Default is NETWORK-ONLY: only allow-listed public, static resources are ever cached.
// Strategy names follow web.dev "Serving" (retrieved 2026-12-13).

export const STRATEGY = Object.freeze({
  NETWORK_ONLY: 'network-only',
  CACHE_FIRST: 'cache-first',
  STALE_WHILE_REVALIDATE: 'stale-while-revalidate',
  NETWORK_FIRST: 'network-first', // navigations: network, then cached shell, then /offline.html
});

// Checked first. Matching is case-insensitive on purpose (defence in depth).
const NEVER_CACHE_PREFIXES = [
  '/.netlify/functions/', '/.netlify/', '/api/',
  '/auth', '/login', '/logout', '/signup', '/account', '/profile',
  '/orders', '/order/', '/checkout', '/cart/sync', '/loyalty',
  '/admin', '/agents',
];
const NEVER_CACHE_EXACT = ['/sw.js', '/manifest.webmanifest'];

const CACHE_FIRST_PREFIXES = ['/assets/', '/icons/', '/fonts/'];
const SWR_PATHS = ['/menu.json'];
const SWR_PREFIXES = ['/images/menu/'];

function headerValue(headers, name) {
  if (!headers) return undefined;
  if (typeof headers.get === 'function') return headers.get(name) ?? undefined;
  const key = Object.keys(headers).find((k) => k.toLowerCase() === name);
  return key ? headers[key] : undefined;
}

/**
 * @param {{url: string, method?: string, mode?: string, headers?: object}} request
 * @param {string} appOrigin e.g. self.location.origin inside the worker
 * @returns {{strategy: string, reason: string}}
 */
export function chooseStrategy(request, appOrigin) {
  const method = (request.method ?? 'GET').toUpperCase();
  if (method !== 'GET') return { strategy: STRATEGY.NETWORK_ONLY, reason: 'non-GET is never cached' };

  let url;
  try { url = new URL(request.url, appOrigin); } catch { return { strategy: STRATEGY.NETWORK_ONLY, reason: 'unparseable URL' }; }
  if (url.origin !== new URL(appOrigin).origin) return { strategy: STRATEGY.NETWORK_ONLY, reason: 'cross-origin (Supabase, payments, third parties)' };

  if (headerValue(request.headers, 'authorization')) return { strategy: STRATEGY.NETWORK_ONLY, reason: 'carries Authorization header' };

  // WHATWG URL parsing has already resolved "..", "%2e%2e" and duplicate dot segments.
  const path = url.pathname.toLowerCase();
  if (NEVER_CACHE_EXACT.includes(path)) return { strategy: STRATEGY.NETWORK_ONLY, reason: 'update-critical file' };
  if (NEVER_CACHE_PREFIXES.some((p) => path === p.replace(/\/$/, '') || path.startsWith(p))) {
    return { strategy: STRATEGY.NETWORK_ONLY, reason: 'private, personal or admin route' };
  }

  if (request.mode === 'navigate') return { strategy: STRATEGY.NETWORK_FIRST, reason: 'page navigation with offline fallback' };
  if (CACHE_FIRST_PREFIXES.some((p) => path.startsWith(p))) return { strategy: STRATEGY.CACHE_FIRST, reason: 'hashed static asset' };
  if (SWR_PATHS.includes(path) || SWR_PREFIXES.some((p) => path.startsWith(p))) {
    return { strategy: STRATEGY.STALE_WHILE_REVALIDATE, reason: 'public menu data' };
  }
  return { strategy: STRATEGY.NETWORK_ONLY, reason: 'not on the cache allow-list' };
}
