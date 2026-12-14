/// <reference lib="webworker" />
// Unify service worker (Juno). Built by scripts/postbuild.mjs with esbuild; BUILD_ID and
// PRECACHE are injected at build time. No automatic skipWaiting: the app shows "Refresh".
import { chooseStrategy } from './routing';

declare const self: ServiceWorkerGlobalScope;
declare const BUILD_ID: string;
declare const PRECACHE: string[];

const STATIC = `unify-static-${BUILD_ID}`;
const RUNTIME = `unify-runtime-${BUILD_ID}`;

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(STATIC).then((c) => c.addAll(PRECACHE)));
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    for (const key of await caches.keys()) if (key.startsWith('unify-') && key !== STATIC && key !== RUNTIME) await caches.delete(key);
    await self.clients.claim();
  })());
});

self.addEventListener('message', (event) => {
  if (event.data?.type === 'SKIP_WAITING') void self.skipWaiting();
  if (event.data?.type === 'PURGE_USER_DATA') event.waitUntil(caches.delete(RUNTIME));
});

async function cacheFirst(req: Request): Promise<Response> {
  const hit = await caches.match(req);
  if (hit) return hit;
  const res = await fetch(req);
  if (res.ok) await (await caches.open(STATIC)).put(req, res.clone());
  return res;
}

async function staleWhileRevalidate(req: Request, event: FetchEvent): Promise<Response> {
  const cache = await caches.open(RUNTIME);
  const hit = await cache.match(req);
  const update = fetch(req).then(async (res) => { if (res.ok) await cache.put(req, res.clone()); return res; });
  if (hit) { event.waitUntil(update.catch(() => undefined)); return hit; }
  try { return await update; } catch { return (await caches.match(req)) ?? Response.error(); }
}

async function networkFirstNavigation(req: Request): Promise<Response> {
  try {
    return await fetch(req);
  } catch {
    return (await caches.match('/index.html')) ?? (await caches.match('/offline.html')) ?? Response.error();
  }
}

self.addEventListener('fetch', (event) => {
  const strategy = chooseStrategy(event.request, self.location.origin);
  if (strategy === 'network-only') return; // browser default
  if (strategy === 'cache-first') event.respondWith(cacheFirst(event.request));
  else if (strategy === 'stale-while-revalidate') event.respondWith(staleWhileRevalidate(event.request, event));
  else event.respondWith(networkFirstNavigation(event.request));
});
