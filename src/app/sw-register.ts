// Service worker registration (Juno). No automatic skipWaiting: the user taps "Refresh".
type Listener = (reg: ServiceWorkerRegistration) => void;
const listeners = new Set<Listener>();
let waiting: ServiceWorkerRegistration | null = null;

export function onUpdateReady(fn: Listener): () => void {
  listeners.add(fn);
  if (waiting) fn(waiting);
  return () => listeners.delete(fn);
}

export function applyUpdate(reg: ServiceWorkerRegistration): void {
  navigator.serviceWorker.addEventListener('controllerchange', () => window.location.reload(), { once: true });
  reg.waiting?.postMessage({ type: 'SKIP_WAITING' });
}

export function registerServiceWorker(): void {
  if (!('serviceWorker' in navigator) || !import.meta.env.PROD) return;
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js', { scope: '/' }).then((reg) => {
      const notify = () => { if (reg.waiting && navigator.serviceWorker.controller) { waiting = reg; listeners.forEach((l) => l(reg)); } };
      notify();
      reg.addEventListener('updatefound', () => reg.installing?.addEventListener('statechange', notify));
    }).catch(() => { /* the app works without a service worker */ });
  });
}
