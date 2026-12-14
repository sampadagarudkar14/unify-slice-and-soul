// Cache routing for Unify's service worker (Juno). Default NETWORK-ONLY: only public,
// static, allow-listed resources are cached. Never /api, auth, account, orders, agents,
// cross-origin, non-GET, or anything carrying an Authorization header.
export type Strategy = 'network-only' | 'cache-first' | 'stale-while-revalidate' | 'network-first';

const NEVER_PREFIXES = ['/api/', '/.netlify/', '/auth', '/sign-in', '/reset-password', '/account', '/orders', '/order-confirmed', '/cart', '/agents', '/business'];
const NEVER_EXACT = ['/sw.js', '/sw-kill.js', '/manifest.webmanifest', '/version.json'];
const CACHE_FIRST = ['/assets/', '/icons/', '/fonts/'];
const SWR = ['/menu.json'];

export function chooseStrategy(req: { url: string; method?: string; mode?: string; headers?: { get(n: string): string | null } }, origin: string): Strategy {
  if ((req.method ?? 'GET').toUpperCase() !== 'GET') return 'network-only';
  let url: URL;
  try { url = new URL(req.url, origin); } catch { return 'network-only'; }
  if (url.origin !== new URL(origin).origin) return 'network-only';
  if (req.headers?.get('authorization')) return 'network-only';
  const path = url.pathname.toLowerCase();
  if (NEVER_EXACT.includes(path)) return 'network-only';
  if (req.mode === 'navigate') return 'network-first'; // shell or /offline.html; HTML only, no user data
  if (NEVER_PREFIXES.some((p) => path === p.replace(/\/$/, '') || path.startsWith(p))) return 'network-only';
  if (CACHE_FIRST.some((p) => path.startsWith(p))) return 'cache-first';
  if (SWR.includes(path)) return 'stale-while-revalidate';
  return 'network-only';
}
