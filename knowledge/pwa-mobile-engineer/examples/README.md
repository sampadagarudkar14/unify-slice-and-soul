# pwa-mobile-engineer examples (Juno)

Node 22 built-ins only; no npm installs, no network at test time.

| Folder | What it shows |
|---|---|
| `manifest/` | `unify.webmanifest` (PROPOSED Unify manifest: `id`, `name`, `short_name`, `start_url=/?source=pwa`, `scope=/`, `display=standalone`, 192 + 512 `any` icons, 512 `maskable` icon, design-system colours) and `validate-manifest.mjs`, a checker for installability-relevant members (MDN Chromium list + Unify rules). `manifest.test.mjs` proves the manifest passes and that broken variants fail. |
| `sw-routing/` | `sw-routing.mjs`: the pure routing decision a service worker calls in its `fetch` handler. Default is **network-only**; auth, `/.netlify/functions/*`, orders, checkout, loyalty, admin, Agents page, cross-origin, non-GET and `Authorization` requests are always network-only. Only hashed assets (cache-first), public menu data (stale-while-revalidate) and public page navigations (network-first with offline fallback) use caches. `sw-routing.test.mjs` covers each rule, plus path tricks like `/ADMIN`, `..` and `%2e%2e`. |

## Limits (say these out loud)
- The manifest test checks JSON members only. It does **not** prove the icon files exist, have the right pixel sizes or keep the logo in the maskable safe zone. Check those in Chrome DevTools > Application > Manifest/Icons and on a real Android phone and iPhone.
- `sw-routing.mjs` decides the strategy; it does not implement caching. The real `sw.js` (later, when the owner says build) maps each strategy to Cache API code.
- Brand colours come from the `slice-and-soul-design-system` skill: forest green `#1E5631` and cream `#FAF6EC` (DR-15). The "U" monogram icon is DECIDED (owner) 2026-12-14.

## Run log
| Date | Command (from this folder) | Result |
|---|---|---|
| 2026-12-13 | `node --test` (Node v22.23.5) | 22 tests, 22 pass, 0 fail (10 in `manifest/manifest.test.mjs`, 12 in `sw-routing/sw-routing.test.mjs`) |
