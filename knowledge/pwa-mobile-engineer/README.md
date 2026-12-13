# knowledge/pwa-mobile-engineer (Juno)

Read this folder before answering any install, offline, service-worker or mobile-performance question, and prefer it over memory. Project research: `docs/02-pwa-mdn.md` and `docs/10-accessibility-performance-testing-analytics.md`. Shared skill: `.claude/skills/pwa-offline-install/`.

## What to read, and when
| Read | When |
|---|---|
| `docs/installability-and-manifest.md` | Writing or reviewing the manifest, icons (incl. maskable), install buttons, or answering "why doesn't Chrome offer install?" |
| `docs/service-worker-lifecycle.md` | Registering `/sw.js`, scope questions, update banners, `skipWaiting`/`clients.claim`, cache clean-up, kill switch. |
| `docs/caching-strategies-and-offline.md` | Deciding what may be cached and how, the offline page, and the never-cache list. |
| `docs/ios-home-screen-and-push.md` | Anything iPhone/iPad: Add to Home Screen instructions, `apple-touch-icon`, Web Push rules. |
| `docs/core-web-vitals-mobile.md` | Performance budgets, LCP/INP/CLS targets, field vs lab measurement. |
| `examples/README.md` | Before writing manifest or service-worker code: worked examples and the test run log. |
| `examples/manifest/` | Template manifest + validator. |
| `examples/sw-routing/` | Template routing table for the service worker (network-only by default). |

## Rules to remember
- HTTPS only; root-scoped `/sw.js`; `no-cache` headers for `sw.js` and the manifest (ask netlify-engineer).
- Never cache auth, orders, personal data, AI replies, admin or Agents-page data. No offline ordering in v1.
- Test on one real Android phone (Chrome with GMS) and one real iPhone before saying "done".
- `sw.js` is on the Agents-page deny-list; changes to it go through a normal reviewed build, never through Approve.

## Not verified
- Browser support for `<install>` / `Navigator.install()`.
- iOS storage eviction and Background Sync behaviour for Home Screen apps.
- A hard `short_name` length limit.
- `ServiceWorkerContainer.register()` scope details were taken from `docs/02-pwa-mdn.md` (verified there today) and not re-read for this folder.
