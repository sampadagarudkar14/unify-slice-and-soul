Source: https://developer.mozilla.org/en-US/docs/Web/Progressive_web_apps (retrieved 2026-12-13, page last modified 2026-08-31)
Also: installability, HTTPS and service-worker facts from MDN pages verified and cited in `docs/02-pwa-mdn.md`

# Progressive web apps (MDN overview) — architectural view

## What MDN says a PWA is (verified)
- An app built with web platform technologies that gives a user experience like a platform-specific app.
- Like a website, it runs on many platforms and devices **from one codebase**. Like a platform app, it can be **installed**, can **work offline and in the background**, and can integrate with the device and other apps.
- Building blocks MDN lists: the **web app manifest**; **service worker** APIs (`Cache`, `Clients`, `FetchEvent`, `Client.postMessage()`, Broadcast Channel); background APIs (Background Sync, Periodic Background Sync, Background Fetch); and other web APIs (IndexedDB, Badging, Notifications, Web Share, Window Controls Overlay).

## Constraints carried over from `docs/02-pwa-mdn.md` (verified there)
- Installable PWAs must be served over **HTTPS** (or localhost). Netlify serves HTTPS.
- A service worker's default scope is the directory of its script; it has no DOM access; an updated worker waits until old pages close unless `skipWaiting()` is used.
- A service worker is **not** required for installability, but Unify needs one for offline.
- `beforeinstallprompt` is not available in Safari or Firefox; iOS installs via Share → Add to Home Screen; iOS web push works only for Home Screen apps (16.4+).

## Architectural consequences for Unify (PROPOSED)
1. The front end is a **static build** served by the Netlify CDN; no server-rendered pages (keeps function credits low and fits the 60 s function model).
2. The service worker is part of the attack surface: a malicious one persists in clients. Its file is **deny-listed** for agent edits (`docs/09` §3.3).
3. Never cache `/api/*` writes or auth responses in the service worker; the menu can be cached for offline browsing with ordering disabled.
4. Weather and AI features must degrade gracefully offline (cached weather with a flag; Open-Meteo attribution still shown).
5. The pwa-mobile-engineer owns the details; the architect owns the boundaries above.
