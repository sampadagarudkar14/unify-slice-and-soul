Source: https://web.dev/learn/pwa/serving (retrieved 2026-12-13)
Source: https://developer.mozilla.org/en-US/docs/Web/Progressive_web_apps/Guides/Caching (retrieved 2026-12-13)

# Caching strategies and the offline page

## Strategies (web.dev "Serving")
| Strategy | Behaviour (web.dev) | Priority |
|---|---|---|
| Cache first | Cache, else network (optionally store the result). Errors if neither. | Performance over freshness |
| Network first | Network, else cache. Errors if neither. Can be combined with a timeout. | Freshness over performance |
| Stale while revalidate | Return the cached response immediately, **always** fetch an update in the background for next time. | Speed, eventually fresh |
| Network only | Like having no service worker. "Often useful for resources like online-only API requests." | Correctness |
| Cache only | Never touches the network; needs precached items. | Offline-only assets |
"You are in charge of your service worker": custom strategies are allowed.

## When to cache (MDN Caching guide)
- In `install` (precaching), in `fetch` (runtime caching), on user request, or periodically (Periodic Background Sync).
- The main drawback is **freshness**. "For some types of requests, such as POST requests, caching is never appropriate."
- Service worker install time is not PWA install time: the worker installs on a normal visit, even if the user never installs the app.
- A PWA typically uses different strategies for different resources.

## Unify routing table (PROPOSED, docs/02 §3.3-3.4; implemented in `../examples/sw-routing/`)
| Request | Strategy |
|---|---|
| Any non-GET | network-only |
| Request with `Authorization` header, any cross-origin request (Supabase Auth, Claude never called from the browser, payment pages) | network-only |
| `/.netlify/functions/*`, `/api/*`, `/auth*`, `/account*`, `/orders*`, `/checkout*`, `/admin*`, `/agents*` | network-only (never stored) |
| `/sw.js`, `/manifest.webmanifest` | network-only (browser update checks) |
| Hashed build assets `/assets/*`, `/icons/*`, `/fonts/*` | cache-first |
| Public menu `/menu.json`, `/images/menu/*` | stale-while-revalidate ("prices may have changed" note offline; server re-prices at checkout) |
| Other same-origin page navigations | network-first, then cached shell, then `/offline.html` |
| Anything else | network-only (allow-list: default is never cache) |

## Offline page (PROPOSED)
`/offline.html` is precached: brand header, `tel:` link to the shop, opening hours marked "may be out of date", Retry button. No ordering offline and no background-sync of orders in v1 (avoids duplicate orders).

## Never cache
Auth, order creation/status/history, addresses, loyalty balances, AI chat replies, admin and Agents-page data. Server responses for these also send `Cache-Control: no-store` (defence in depth). QA asserts Cache Storage contains no `/.netlify/functions/` URL.
