# 02 — Progressive Web App (PWA) Foundations for Unify (MDN-led research)

Project: **Unify** — "Connecting customers, businesses and AI." — mobile PWA for **Slice & Soul** (pizza).
Stack assumption: static frontend on Netlify + Netlify Functions, Supabase Auth, Claude API (server-side only).
Stage: RESEARCH ONLY. No application code. Snippets below are illustrative.
Retrieval date for all sources: 2026-12-13.

Legend: **[VERIFIED]** = stated by the cited official source. **[PROPOSED]** = our recommendation, not a source claim. **Not verified** = could not confirm from an official source during this session.

---

## 1. Summary

- A PWA is made installable by a **web app manifest** linked from every page, served over **HTTPS** (or localhost). Chromium requires `name`/`short_name`, 192px + 512px icons, `start_url`, `display`/`display_override`, and `prefer_related_applications` absent/false. A service worker is **not** a strict installability requirement per MDN, but is needed for offline behaviour.
- Service workers have a strict lifecycle (register -> install -> waiting -> activate -> control) and a **scope** that defaults to the directory of the script. Placing `/sw.js` at site root is the simplest way to control the whole app.
- Caching strategies (cache-first, network-first, stale-while-revalidate, network-only, cache-only) should be chosen **per resource type**. For Unify, authenticated, personal, order, payment and admin data must be **network-only** and never written to Cache Storage.
- Android/Chrome supports a custom install button (`beforeinstallprompt`, and per MDN the newer `<install>` element / `Navigator.install()`). iOS/iPadOS has **no** `beforeinstallprompt`; users install via the Share menu "Add to Home Screen". Since iOS/iPadOS 16.4, Home Screen web apps can receive **Web Push** after a user-gesture permission request.
- Lighthouse no longer has a PWA category (removed in Lighthouse 12); installability must be checked with Chrome DevTools Application panel and manual device testing.

---

## 2. Verified facts (with inline sources)

### 2.1 Web app manifest
- [VERIFIED] A manifest is a JSON file linked with `<link rel="manifest" href="manifest.json">`; "If the PWA has more than one page, every page must reference the manifest." ([MDN: Making PWAs installable](https://developer.mozilla.org/en-US/docs/Web/Progressive_web_apps/Guides/Making_PWAs_installable))
- [VERIFIED] Chromium-based browsers (Chrome, Samsung Internet, Edge) require: `name` or `short_name`; `icons` containing a **192px and a 512px** icon; `start_url`; `display` and/or `display_override`; `prefer_related_applications` must be `false` or absent. An `id` field is recommended though not required. (same MDN page)
- [VERIFIED] `display: "standalone"` makes the PWA look like a platform app without browser UI; `"browser"` opens it in a tab. Unsupported modes fall back along a predefined sequence, which `display_override` can redefine. (same MDN page)
- [VERIFIED] `description` and `screenshots` are shown in the install prompt **on Android only**. (same MDN page)
- [VERIFIED] Maskable icons: the important parts of the icon must be within a central circle of **radius 40% of icon width**; the outer edge may be cropped. `purpose` defaults to `"any"`; set `"maskable"` for adaptive icons. Android 8.0+ renders non-maskable icons on a white background. ([web.dev: Maskable icons](https://web.dev/articles/maskable-icon))
- [VERIFIED] On iOS/iPadOS 16.4, a manifest with `display` set to `standalone` or `fullscreen` makes an added site open as a Home Screen web app; manifest `icons` supported since iOS 15.4; if both are present, `apple-touch-icon` takes precedence over manifest icons. iOS 16.4 supports the manifest `id` member. ([WebKit: Web Push for Web Apps on iOS and iPadOS](https://webkit.org/blog/13878/web-push-for-web-apps-on-ios-and-ipados/))
- `scope` and `theme_color`: [PROPOSED] include both (`scope: "/"`, brand `theme_color`). Their precise browser behaviours were **not re-verified** in this session beyond MDN's manifest reference listing; see [MDN Manifest reference](https://developer.mozilla.org/en-US/docs/Web/Progressive_web_apps/Manifest).

### 2.2 HTTPS
- [VERIFIED] Installable PWAs must be served over `https`, or from `localhost`/`127.0.0.1`; this is stricter than "secure context" (which allows `file://`). ([MDN: Making PWAs installable](https://developer.mozilla.org/en-US/docs/Web/Progressive_web_apps/Guides/Making_PWAs_installable))
- [VERIFIED] Service workers are restricted to HTTPS; `localhost` is treated as secure for development; MDN names Netlify as a suitable HTTPS host. ([MDN: Using Service Workers](https://developer.mozilla.org/en-US/docs/Web/API/Service_Worker_API/Using_Service_Workers))

### 2.3 Service worker registration, scope and lifecycle
- [VERIFIED] Default registration scope is the **directory where the service worker script is located**; scope should cover the same or deeper directories; a broader scope requires the `Service-Worker-Allowed` HTTP header. Script URL and scope must be same-origin with the registering page. One registration exists per unique scope. ([MDN: ServiceWorkerContainer.register()](https://developer.mozilla.org/en-US/docs/Web/API/ServiceWorkerContainer/register))
- [VERIFIED] Lifecycle (MDN):
  1. Script fetched and registered; runs in `ServiceWorkerGlobalScope` with **no DOM access**.
  2. `install` event fires first — used to pre-cache assets.
  3. First-ever worker activates without waiting for pages to close.
  4. After activation it controls **newly opened** pages in scope; existing pages need reload unless `clients.claim()` is called.
  5. An updated worker installs alongside the old one and **waits** until all old-controlled pages close; `skipWaiting()` forces activation. `activate` is the place to delete old caches.
  ([MDN: Using Service Workers](https://developer.mozilla.org/en-US/docs/Web/API/Service_Worker_API/Using_Service_Workers))
- [VERIFIED] MDN notes a service worker is **not** a requirement for installability, though many PWAs use one for offline. ([MDN: Making PWAs installable](https://developer.mozilla.org/en-US/docs/Web/Progressive_web_apps/Guides/Making_PWAs_installable))

### 2.4 Caching strategies
- [VERIFIED] web.dev defines: **Cache First** (cache, fall back to network); **Network First** (network, fall back to cache; prioritises fresh content over speed); **Stale While Revalidate** (serve cache immediately, always fetch update in background for next time); **Network Only** ("often useful for resources like online-only API requests"); **Cache Only** (assets must be pre-cached). Network-first can be combined with a timeout. ([web.dev Learn PWA: Serving](https://web.dev/learn/pwa/serving))
- [VERIFIED] MDN describes caching at install time, on fetch, on user request, and periodically; strategies include cache-first, cache-first-with-refresh and network-first, and stresses deleting outdated caches and that freshness is the main trade-off. ([MDN: PWA Caching guide](https://developer.mozilla.org/en-US/docs/Web/Progressive_web_apps/Guides/Caching))

### 2.5 Installation on phones
- [VERIFIED] `beforeinstallprompt` is **not Baseline**: supported in Chrome/Edge/Opera/Samsung Internet/Chrome Android; **not supported** in Firefox, Safari (desktop), Safari on iOS, or WebView on iOS. No guaranteed firing time. Typical pattern: `preventDefault()`, store the event, reveal a hidden install button, call `prompt()` on click. ([MDN: beforeinstallprompt](https://developer.mozilla.org/en-US/docs/Web/API/Window/beforeinstallprompt_event))
- [VERIFIED] MDN now advises using the `<install>` element or `Navigator.install()` for in-app install UI, with `beforeinstallprompt` only as a fallback. (same MDN page; and [Making PWAs installable](https://developer.mozilla.org/en-US/docs/Web/Progressive_web_apps/Guides/Making_PWAs_installable)). Browser support of `<install>` / `Navigator.install()`: **Not verified** in this session — treat as progressive enhancement only.
- [VERIFIED] Android: only Chrome (on devices with Google Mobile Services) and Samsung Internet (on Samsung devices) install PWAs as **WebAPKs** (real launcher/app-settings entry); Firefox, Edge, Opera etc. add a browser-badged shortcut. iOS 16.3 and earlier: install only via Safari. iOS 16.4+: install from the Share menu in Safari, Chrome, Edge, Firefox and Orion. (MDN: Making PWAs installable)
- [VERIFIED] iOS: "Add to Home Screen" via Share menu; without a web-app manifest (or meta tag), the site is saved as a bookmark that opens in the default browser. (WebKit blog 13878)
- [VERIFIED] web.dev recommends prompting when users are engaged and using `userChoice` to measure outcomes, with manual instructions as fallback. ([web.dev Learn PWA: Installation prompt](https://web.dev/learn/pwa/installation-prompt))

### 2.6 Web Push
- [VERIFIED] Web Push uses the Push API, Notifications API and Service Workers together. On iOS/iPadOS 16.4+, **Home Screen web apps** (not Safari tabs) can request notification permission **only in response to direct user interaction** (e.g. tapping "subscribe"). Notifications appear on Lock Screen, Notification Center and paired Apple Watch, integrate with Focus. No Apple Developer Program membership required; allow `*.push.apple.com` if you control server push endpoints. Badging API (`setAppBadge`/`clearAppBadge`) supported. ([WebKit blog 13878](https://webkit.org/blog/13878/web-push-for-web-apps-on-ios-and-ipados/))
- [VERIFIED] It is the same W3C-standard Web Push as Safari 16.1 on macOS; feature-detect rather than browser-detect. (same source)
- Push API details (VAPID keys, subscription object): see [MDN Push API](https://developer.mozilla.org/en-US/docs/Web/API/Push_API). Specific VAPID mechanics **not re-verified** this session.

### 2.7 Tooling
- [VERIFIED] Lighthouse 12.0 removed the PWA category (shipped with Chrome 126 DevTools); Chrome docs mark Lighthouse PWA testing as deprecated. ([Chrome: installable-manifest audit](https://developer.chrome.com/docs/lighthouse/pwa/installable-manifest), [Lighthouse issue #15535](https://github.com/GoogleChrome/lighthouse/issues/15535))
- [VERIFIED] Chrome DevTools > Application > Icons can show only the maskable safe area. ([web.dev: Maskable icons](https://web.dev/articles/maskable-icon))

---

## 3. Practical application to Unify (all PROPOSED)

### 3.1 Manifest (illustrative)
```json
{
  "id": "/",
  "name": "Unify by Slice & Soul",
  "short_name": "Slice & Soul",
  "description": "Order pizza, track orders and chat with our AI assistant.",
  "start_url": "/?source=pwa",
  "scope": "/",
  "display": "standalone",
  "background_color": "#FFFFFF",
  "theme_color": "#B22222",
  "icons": [
    { "src": "/icons/icon-192.png", "sizes": "192x192", "type": "image/png", "purpose": "any" },
    { "src": "/icons/icon-512.png", "sizes": "512x512", "type": "image/png", "purpose": "any" },
    { "src": "/icons/maskable-512.png", "sizes": "512x512", "type": "image/png", "purpose": "maskable" }
  ],
  "screenshots": [ { "src": "/screens/menu.png", "sizes": "1080x1920", "type": "image/png", "form_factor": "narrow" } ]
}
```
- Colours are placeholders pending brand approval (and contrast check, see doc 10).
- Add `<link rel="apple-touch-icon" href="/icons/apple-touch-180.png">` for iOS (iOS prefers it over manifest icons).
- `?source=pwa` lets privacy-friendly analytics count installed-app launches without identifiers.

### 3.2 Service worker placement and update policy
- Serve `/sw.js` from site root so default scope is `/` (no `Service-Worker-Allowed` header needed).
- Netlify headers: `Cache-Control: no-cache` for `/sw.js` and `/manifest.webmanifest` so updates are picked up; long-lived immutable caching for hashed assets.
- Versioned cache names (`unify-static-v{build}`); delete old caches on `activate`.
- Do **not** auto-`skipWaiting()` during an active checkout; instead show a "New version available — refresh" banner, and apply on next navigation.

### 3.3 Caching matrix

| Resource | Strategy | Notes |
|---|---|---|
| App shell (HTML shell, CSS, JS bundles, fonts, icons) | Pre-cache on install; Cache First | Hashed filenames |
| Public menu JSON / images (no auth) | Stale-While-Revalidate | Show "prices may have changed" if offline; server re-prices at checkout |
| Navigation requests | Network First with short timeout -> cached shell -> `/offline.html` | |
| `/.netlify/functions/*` (orders, cart sync, AI chat, profile, loyalty) | **Network Only** | Never cached |
| Supabase Auth endpoints / any request with `Authorization` header | **Network Only** | Never cached |
| `/admin/*` pages and admin APIs | **Network Only**, excluded from pre-cache | Consider separate deploy/subpath |
| Payment provider pages/scripts | Not intercepted (pass-through) | Third-party origin |

### 3.4 Never cache (explicit deny-list)
- Any response to a request carrying `Authorization` or Supabase session cookies.
- Order creation/status, order history, receipts, addresses, phone numbers, loyalty balances.
- Claude/AI chat responses (may contain personal data; also non-deterministic).
- Admin dashboards, analytics exports, staff data.
- Any non-GET request (Cache API only stores GET anyway; enforce explicitly).
- Server responses should also send `Cache-Control: no-store` for these routes as defence in depth.

### 3.5 Offline fallback page
- `/offline.html` pre-cached: brand header, phone number to call the shop (as a `tel:` link), opening hours (static, flagged "may be out of date"), and a "Retry" button. No cart submission offline.
- Cart can persist locally (IndexedDB/localStorage) but **ordering requires network**; no background-sync of orders in v1 (avoid duplicate/ghost orders).

### 3.6 Install UX
- Android/Chromium: hidden "Install app" button revealed on `beforeinstallprompt` (fallback) or via `<install>`/`Navigator.install()` where feature-detected. Show only after a meaningful engagement (e.g. after first successful order or second visit).
- iOS: detect iOS Safari non-standalone (`navigator.standalone === false` / `display-mode` media query) and show a dismissible instruction sheet: "Tap Share, then Add to Home Screen". Remember dismissal.
- Never block content behind install.

### 3.7 Push notifications (phase 2)
- Use cases: "Your order is out for delivery", opt-in promos. Permission requested only from an explicit button after an order (required on iOS; good practice everywhere).
- Subscriptions stored in Supabase tied to user ID with RLS; sending done from a Netlify Function holding VAPID private key in env vars.
- On iOS, push only works once the app is added to the Home Screen; UI must explain this.

---

## 4. Architecture recommendations (PROPOSED)

1. **Root-scoped single service worker** (`/sw.js`), hand-written or generated by Workbox at build time; keep it small and auditable. Workbox use is a decision for the owner (Section 7).
2. **Route-based strategy table** in the SW with an explicit allow-list of cacheable paths (default = network-only), rather than a deny-list default. Safer for a business handling personal data.
3. **Netlify `_headers`**: `no-cache` for `sw.js`/manifest, `no-store` for function responses, immutable for hashed assets, plus security headers (CSP allowing only self, Supabase, payment provider).
4. **Logout hygiene**: on sign-out, clear any user-scoped IndexedDB/localStorage, and post a message to the SW to purge any runtime caches (should be none for auth data, but belt and braces).
5. **Separate admin surface**: admin UI either on a separate path excluded from SW pre-cache, or a separate Netlify site; protected by Supabase role claims enforced server-side.
6. **Testing**: Chrome DevTools Application panel (manifest, SW, cache inspection, maskable preview); Playwright E2E with offline emulation for offline page; real-device checks on one Android (Chrome, GMS) and one iPhone (iOS current) per release.

---

## 5. Technical limitations

- `beforeinstallprompt` unavailable in Safari/iOS and Firefox — no programmatic install on iOS. [VERIFIED, MDN]
- iOS Web Push only for Home Screen web apps, only after user gesture. [VERIFIED, WebKit]
- Only Chrome (GMS) and Samsung Internet create WebAPKs on Android; other Android browsers create shortcuts. [VERIFIED, MDN]
- Lighthouse PWA audits removed; no single automated "PWA score". [VERIFIED]
- iOS storage eviction / quota policies for Home Screen apps: **Not verified** in this session — assume caches can be evicted; app must work cache-cold.
- Background Sync / Periodic Background Sync support on iOS: **Not verified** — do not depend on them.
- `<install>` / `Navigator.install()` support matrix: **Not verified** — progressive enhancement only.
- Service workers do not intercept the very first page load (page not yet controlled). [VERIFIED, MDN lifecycle]

---

## 6. Risks and mitigations

| Risk | Impact | Mitigation |
|---|---|---|
| Personal/order data cached in Cache Storage on shared phone | Privacy breach, GDPR exposure | Allow-list caching; network-only for auth/API; `no-store` headers; tests asserting caches contain no `/.netlify/functions/` URLs |
| Stale menu prices shown offline | Customer dispute | SWR + "prices may have changed" banner; server is source of truth at checkout |
| Stuck old service worker after deploy | Users on broken old version | `no-cache` on `sw.js`; versioned caches; update banner; kill-switch SW ready to deploy |
| Duplicate orders from retries | Financial/customer harm | No offline order queueing in v1; idempotency key per order in Netlify Function |
| Over-eager install/push prompts | Annoyance, churn, permission permanently denied | Prompt only after engagement; push only on explicit button |
| iOS users can't get push without install | Lower notification reach | Clear in-app explanation; SMS/email fallback (owner decision) |
| Admin data reachable from customer app cache | Data leak | Admin excluded from SW; server-side role checks |

---

## 7. Decisions requiring owner approval

1. Final app name / `short_name` (12 chars or fewer recommended for home screen — **Not verified** as a hard limit), brand `theme_color`, `background_color`, and icon artwork including a maskable variant.
2. Whether push notifications are in v1 or phase 2, and which notification types (transactional only vs marketing).
3. Use of Workbox (build dependency) vs hand-written service worker.
4. Whether any offline ordering is ever permitted (recommendation: no).
5. Admin UI hosting: same PWA path vs separate Netlify site.
6. Whether to pursue app-store packaging later (e.g. Google Play via PWABuilder — mentioned by MDN; not evaluated here).
7. Fallback channel for order updates on iOS users who don't install (SMS/email cost).

---

## 8. Sources

| Title | URL | Retrieved |
|---|---|---|
| MDN — Making PWAs installable | https://developer.mozilla.org/en-US/docs/Web/Progressive_web_apps/Guides/Making_PWAs_installable | 2026-12-13 |
| MDN — Using Service Workers | https://developer.mozilla.org/en-US/docs/Web/API/Service_Worker_API/Using_Service_Workers | 2026-12-13 |
| MDN — ServiceWorkerContainer.register() | https://developer.mozilla.org/en-US/docs/Web/API/ServiceWorkerContainer/register | 2026-12-13 |
| MDN — PWA Caching guide | https://developer.mozilla.org/en-US/docs/Web/Progressive_web_apps/Guides/Caching | 2026-12-13 |
| MDN — Window: beforeinstallprompt event | https://developer.mozilla.org/en-US/docs/Web/API/Window/beforeinstallprompt_event | 2026-12-13 |
| MDN — Web app manifest reference | https://developer.mozilla.org/en-US/docs/Web/Progressive_web_apps/Manifest | 2026-12-13 (linked, not fully re-read) |
| MDN — Push API | https://developer.mozilla.org/en-US/docs/Web/API/Push_API | 2026-12-13 (linked, not fully re-read) |
| web.dev — Learn PWA: Serving (caching strategies) | https://web.dev/learn/pwa/serving | 2026-12-13 |
| web.dev — Learn PWA: Installation prompt | https://web.dev/learn/pwa/installation-prompt | 2026-12-13 |
| web.dev — Adaptive icon support with maskable icons | https://web.dev/articles/maskable-icon | 2026-12-13 |
| WebKit — Web Push for Web Apps on iOS and iPadOS | https://webkit.org/blog/13878/web-push-for-web-apps-on-ios-and-ipados/ | 2026-12-13 |
| Chrome for Developers — Lighthouse installable-manifest (deprecated) | https://developer.chrome.com/docs/lighthouse/pwa/installable-manifest | 2026-12-13 |
| GitHub — GoogleChrome/lighthouse #15535 Remove PWA Category | https://github.com/GoogleChrome/lighthouse/issues/15535 | 2026-12-13 |
