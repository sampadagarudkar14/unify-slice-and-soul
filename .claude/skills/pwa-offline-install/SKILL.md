---
name: pwa-offline-install
description: 'How Unify is installable and works offline. Use when writing the web app manifest, icons, service worker, cache rules, offline fallback page, update banner, or install prompts and instructions for iPhone and Android.'
when_to_use: '"manifest", "service worker", "offline", "cache", "Add to Home Screen", "install button", "push notifications".'
---

# PWA: install and offline

## Installability checklist
- Serve over **HTTPS** (Netlify) or `localhost` in development.
- Every page links the manifest: `<link rel="manifest" href="/manifest.webmanifest">`.
- Manifest has `id`, `name`, `short_name`, `start_url` (`/?source=pwa`), `scope: "/"`, `display: "standalone"`, `background_color`, `theme_color`, and icons **192 px and 512 px** plus a **maskable** 512 px icon (`purpose: "maskable"`, key art inside the central circle of radius 40%).
- Never set `prefer_related_applications: true`.
- Add `<link rel="apple-touch-icon" href="/icons/apple-touch-180.png">`; iOS prefers it over manifest icons.
- `description` and `screenshots` show in the install prompt on Android only.
- Colours come from the `slice-and-soul-design-system` tokens; app name and icon art are owner decisions.
- Lighthouse 12 has **no PWA category**. Check installability in Chrome DevTools → Application, and on real phones.

## Service worker
- One worker at **`/sw.js`** (site root), so its scope is `/`.
- Netlify headers: `Cache-Control: no-cache` for `/sw.js` and `/manifest.webmanifest`; long-lived immutable caching for hashed assets.
- Versioned cache names: `unify-static-v<build>`. Delete old caches in `activate`.
- Do **not** call `skipWaiting()` automatically. Show "New version available — Refresh" and apply on the next navigation, never in the middle of checkout.
- A new worker controls only newly opened pages unless `clients.claim()` runs; the very first page load is never intercepted. The app must work cache-cold.
- Workbox (via `vite-plugin-pwa`) or hand-written: an architect/owner decision (DR-08). Either way, the rules below apply.

## Cache rules: allow-list, default network-only
| Request | Strategy |
|---|---|
| App shell: HTML shell, CSS, JS bundles, fonts, icons | Pre-cache on install; cache-first (hashed names) |
| Public menu data and images (no auth) | Stale-while-revalidate; show "prices may have changed" offline |
| Navigations | Network-first with short timeout → cached shell → `/offline.html` |
| `/.netlify/functions/*`, `/api/*` | **Network only** |
| Supabase Auth, any request with `Authorization` or session cookies | **Network only** |
| Agents page and admin routes | **Network only**, excluded from pre-cache |
| Any non-GET request | Never cached |

**Never cache:** orders, order history, receipts, addresses, phone numbers, loyalty balances, AI responses, profile data, analytics, anything per-user. Functions also send `Cache-Control: no-store` for these responses.

## Offline behaviour
- `/offline.html` is pre-cached: brand header, the shop phone number as a `tel:` link, opening hours (marked "may be out of date"), and a **Retry** button.
- The cart may persist locally, but **ordering requires the network**. No background-sync of orders (avoids duplicate orders). Order submission uses an idempotency key.
- Show a clear offline banner; disable the Order button with a text reason, not colour alone.
- On sign-out: clear user-scoped IndexedDB/localStorage and message the worker to purge runtime caches.

## Install UX
- **Android / Chromium:** feature-detect `<install>` / `navigator.install()` first, `beforeinstallprompt` as fallback (`preventDefault()`, keep the event, reveal an "Install app" button, call `prompt()` on tap, record `userChoice`).
- **iOS / iPadOS:** no `beforeinstallprompt`. If not standalone (`display-mode: standalone` media query / `navigator.standalone`), show a dismissible sheet: "Tap Share, then Add to Home Screen". Remember the dismissal.
- Ask only after engagement (for example after the first order or second visit). Never block content behind install.

## Push (phase 2, owner decision)
- Ask permission only from an explicit button after an order. On iOS 16.4+ push works only for Home Screen apps and only after a user gesture; explain this in the UI.
- Subscriptions in Supabase under RLS; sending from a Function with the VAPID private key as a Netlify secret.

## Not verified (do not depend on)
iOS storage eviction rules, Background Sync on iOS, browser support of `<install>`/`navigator.install()`.

## Test before "done"
Playwright offline emulation shows `/offline.html`; Cache Storage contains no `/.netlify/functions/`, `/api/` or auth URLs; manual install on one iPhone and one Android (Chrome) per release. See `testing-standards`.

Sources: https://developer.mozilla.org/en-US/docs/Web/Progressive_web_apps/Guides/Making_PWAs_installable, https://developer.mozilla.org/en-US/docs/Web/API/Service_Worker_API/Using_Service_Workers, https://developer.mozilla.org/en-US/docs/Web/Progressive_web_apps/Guides/Caching, https://developer.mozilla.org/en-US/docs/Web/API/Window/beforeinstallprompt_event, https://web.dev/learn/pwa/serving, https://web.dev/articles/maskable-icon, https://webkit.org/blog/13878/web-push-for-web-apps-on-ios-and-ipados/; `docs/02-pwa-mdn.md`, `docs/07-architecture.md` §3.6
