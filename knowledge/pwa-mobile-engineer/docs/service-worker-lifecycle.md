Source: https://developer.mozilla.org/en-US/docs/Web/API/Service_Worker_API/Using_Service_Workers (retrieved 2026-12-13)
Source: https://developer.mozilla.org/en-US/docs/Web/API/ServiceWorkerContainer/register (facts carried from docs/02-pwa-mdn.md, verified there on 2026-12-13; not re-read for this note)

# Service worker lifecycle, scope and updates

## Requirements
- Service workers run only over **HTTPS** ("restricted to running across HTTPS for security reasons"); `localhost` counts as secure for development. MDN names Netlify as a suitable host.
- They run in a `ServiceWorkerGlobalScope`: a worker context off the main thread with **no DOM access**.

## Lifecycle (MDN "Using Service Workers")
1. Registered, downloaded, executed.
2. `install` is always the first event. Use it to precache the app shell.
3. The **first** service worker activates without waiting for open pages to close.
4. After activation it controls pages opened afterwards. Already-open pages stay uncontrolled until reloaded, unless the worker calls `clients.claim()`.
5. A **new version** installs next to the old one and waits until no page uses the old one. `skipWaiting()` asks to activate immediately and take over pages. `activate` is the place to delete old caches.
- Consequence: a service worker cannot intercept the very first page load of a visitor.

## Scope (register(), via docs/02)
- Default scope = the directory of the worker script. Put `/sw.js` at the site root to control the whole app.
- A broader scope needs the `Service-Worker-Allowed` header. Script and scope must be same-origin.

## Unify update policy (PROPOSED, docs/02 §3.2)
- Serve `/sw.js` and `/manifest.webmanifest` with `Cache-Control: no-cache` (Netlify `_headers`, owned by netlify-engineer), hashed assets as immutable.
- Version cache names (`unify-static-v<build>`), delete old ones in `activate`.
- Do **not** call `skipWaiting()` automatically during checkout. Show "New version available - refresh" and apply on next navigation.
- Keep a "kill switch" worker ready (one that unregisters itself and clears caches) in case a bad worker ships.
- `sw.js` is on the Agents-page **deny-list** (`docs/09-security.md` §3.3): agents may never change it from the Agents page, because a malicious worker persists on customers' phones.
