Source: https://docs.netlify.com/build/functions/configuration/ (retrieved 2026-12-13)
Source: https://docs.netlify.com/build/functions/overview/ (retrieved 2026-12-13, via docs/03-netlify-platform.md)
Source: https://docs.netlify.com/build/functions/api/ (retrieved 2026-12-13, via docs/03-netlify-platform.md)
Source: https://docs.netlify.com/build/functions/background-functions/ (retrieved 2026-12-13, via docs/03-netlify-platform.md)
Source: https://docs.netlify.com/build/functions/scheduled-functions/ (retrieved 2026-12-13, via docs/03-netlify-platform.md)

# Netlify Functions: syntax, routing and limits

The limits table was re-read on the configuration page on 2026-12-13. The other facts come from `docs/03-netlify-platform.md` §2.2–2.5 (VERIFIED there the same day).

## 1. Modern syntax
```js
// netlify/functions/menu.mjs
export default async (req, context) => Response.json({ ok: true });
export const config = { path: '/api/menu', method: ['GET'] };
```
- Default export: `async (req: Request, context: Context) => Response`. An alternative "Fetchable" form exports `{ fetch, config }`.
- Default directory `netlify/functions/`. Entry file: `name.mjs`, `name/name.mjs` or `name/index.mjs`. Keep the functions directory **outside** the publish directory.
- Without `path`, a function is served at `/.netlify/functions/<name>`. With `config.path`, it is served **only** at that path. `path` accepts arrays and `URLPattern` syntax; named groups appear on `context.params`.
- Other `config` keys: `excludedPath`, `preferStatic`, `method`, `region`, `memory` or `vcpu` (mutually exclusive), `schedule` (mutually exclusive with `path`), `background`, `rateLimit`.
- Node runtime follows the build's Node version when it is a supported AWS Lambda runtime; otherwise Node.js 24.

## 2. Default limits (configuration page, "Default values")
| Limit | Value | Configurable |
|---|---|---|
| Synchronous execution | 60 seconds | No |
| Scheduled execution | 30 seconds | No |
| Background execution | 15 minutes | No |
| Buffered request/response payload | 6 MB | No |
| Streamed response payload | 20 MB | No |
| Background request/response payload | 256 KB | No |

- Memory: 1024 MB default; `memory` accepts 1024–4096 MB (or `vcpu` 0.5–2.0). `docs/03` (D2) found that raising memory needs a credit-based Pro or Enterprise plan; Unify is on Free (DR-02), so leave it at the default.
- The 6 MB buffered limit is about 4.5 MB effective for binary uploads because Base64 adds about 30% (`docs/03`).
- Discrepancy D1 in `docs/03`: pricing mentions "Increase execution limits" for Pro+. Whether Pro can raise 60 s is **Not verified**; Unify treats 60 s as fixed.

## 3. Modes
| Mode | How | Limit | Notes |
|---|---|---|---|
| Sync | default | 60 s | Returns the handler's `Response` |
| Streaming | return a `Response` whose body is a `ReadableStream` (`text/event-stream` for SSE) | 60 s, 20 MB | Used for the Agents-page chat |
| Background | `config.background: true` (legacy `-background` filename suffix still works) | 15 min, 256 KB payload | Client gets an empty `202`; return value discarded; retried after 1 min, then 2 min on error, so handlers must be idempotent. No streaming |
| Scheduled | `config.schedule` cron in UTC or `@hourly`/`@daily`/`@weekly`/`@monthly`/`@yearly` | 30 s | Runs only on published production deploys; not callable by URL; no streaming |

## 4. Unify rules
- Every Function checks the Supabase bearer token and the role on the server (CLAUDE.md rule 4).
- Claude and GitHub calls happen only inside Functions, never in the browser.
- Keep each sync/streaming turn under about 50 s so the Function can still send a clean error before the 60 s cut.
