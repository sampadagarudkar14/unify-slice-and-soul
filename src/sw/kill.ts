/// <reference lib="webworker" />
// Emergency kill-switch worker (Juno). To use: copy dist/sw-kill.js over sw.js in a
// deploy. It deletes Unify caches, unregisters itself and reloads open pages.
declare const self: ServiceWorkerGlobalScope;
self.addEventListener('install', () => { void self.skipWaiting(); });
self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    for (const key of await caches.keys()) if (key.startsWith('unify-')) await caches.delete(key);
    await self.registration.unregister();
    for (const c of await self.clients.matchAll({ type: 'window' })) (c as WindowClient).navigate(c.url);
  })());
});
