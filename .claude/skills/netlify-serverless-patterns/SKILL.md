---
name: netlify-serverless-patterns
description: 'How Unify writes and configures Netlify Functions and netlify.toml. Use when creating a function, choosing sync/streaming/background/scheduled mode, setting environment variables or secrets, using Blobs, rate limits, headers, or reasoning about deploys and Free-plan credits.'
when_to_use: '"Netlify function", "netlify.toml", "env var", "timeout", "Blobs", "rateLimit", "deploy credits", "redeploy".'
---

# Netlify serverless patterns

## Plan reality: Free plan (DR-02)
- **300 credits/month, hard limit.** When they run out, **all projects pause** ("Site not available").
- **Each production deploy costs 15 credits** (failed deploys and rollbacks are free). Every Approve on the Agents page is a production deploy (DR-05), so ~20 deploys a month is the ceiling before compute and bandwidth. Batch changes; report deploy count to the owner.
- Compute: 10 credits per GB-hour. Bandwidth: 20 credits per GB. Web requests: 2 per 10,000.
- Free plan has **no env-var scopes** (every variable reaches builds and functions), **2 code-based rate-limit rules** per project, 1 concurrent build, function logs kept 24 h.

## Function syntax
```ts
// netlify/functions/weather.mts
import type { Context, Config } from "@netlify/functions";

export default async (req: Request, context: Context) => {
  // 1. auth guard first (see secure-by-design), 2. validate input, 3. work
  return Response.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
};

export const config: Config = { path: "/api/weather", method: "GET" };
```
- Default directory `netlify/functions/`, kept **outside** the publish directory. Shared helpers go outside it too (for example `netlify/lib/`).
- With `config.path`, the function is served **only** at that path; otherwise at `/.netlify/functions/<name>`. Restrict `method`.
- One responsibility per function. Every function calls the shared auth/validation guard first.

## Pick the mode
| Mode | Limit | Use at Unify |
|---|---|---|
| Synchronous | **60 s**, 6 MB buffered payload | Orders, weather, **recommendations (buffered JSON, C-13)**, approve/commit |
| Streaming (return a `ReadableStream`; pass an upstream SSE `res.body` through with `content-type: text/event-stream`) | **60 s**, 20 MB | Agents-page chat only (`/api/agent-chat`, server timeout 50 s) |
| Background (`config.background: true`) | **15 min**, returns `202` immediately, 256 KB payload, retried after 1 and 2 min | Long agent work; must be **idempotent**; write results to Supabase |
| Scheduled (`config.schedule`, UTC cron or `@hourly`) | **30 s**, production deploys only | Optional weather cache warm-up |
| Edge functions | 50 ms CPU | Not for Claude or Supabase logic |

## Environment variables and secrets
- Set values in the **Netlify UI or CLI**, entered by the owner. Variables declared in `netlify.toml` are **not visible to functions**, and `netlify.toml` lives in git: never put secrets there.
- Mark secrets **"Contains secret values"**. Secret scanning fails the build if a flagged value appears in the repo or build output.
- Read with `process.env.NAME`. Values are fixed at deploy time: rotating a key needs a redeploy.
- Names we use: `ANTHROPIC_API_KEY`, `GITHUB_TOKEN` (secrets); `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, `GITHUB_OWNER`, `GITHUB_REPO`, `GITHUB_BRANCH`, `OPEN_METEO_BASE_URL` (non-secret).
- Only public values may get a client-exposed prefix (for example `VITE_`). Never a secret.
- Commit an `.env.example` with **names only**; `.env*` is git-ignored.

## Netlify Blobs
- Key/value store for **caches and large immutable artifacts** only (weather, AI answers, big diffs).
- Eventually consistent (updates within 60 s), **last write wins**, no queries. Never use it for counters, budgets, state machines or the audit log; those live in Supabase.
- Pass `region` explicitly on every call (site-wide stores otherwise default to `us-east-2`). Never let callers choose arbitrary keys.

## Rate limiting
- `config.rateLimit = { windowLimit, windowSize /* ≤180 s */, aggregateBy: ["ip", "domain"] }`; needs `path`; cannot be set in `netlify.toml` for functions. Up to 10 s lag. Invalid rules don't fail the deploy: check the deploy log.
- Free plan: **2 rules**. Spend them on the costly paths: the Claude chat/recommend function and the Agents-page functions. Per-user limits live in Supabase.

## netlify.toml (no secrets)
```toml
[build]
  command = "npm run build"
  publish = "dist"
[functions]
  directory = "netlify/functions"
[[headers]]
  for = "/sw.js"
  [headers.values]
    Cache-Control = "no-cache"
```
Security headers (CSP, HSTS, `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`, `frame-ancestors 'none'`) are defined with `security-engineer`; see `secure-by-design`.

## Deploys
- Pushing to `main` on the linked GitHub repo builds and deploys. A commit landing does not mean the site is live; check the deploy state.
- Deploy Previews are **off** (guide step 13, DR-05).
- Functions are immutable per deploy; instant rollback is available and free.

Sources: https://docs.netlify.com/build/functions/overview/, https://docs.netlify.com/build/functions/api/, https://docs.netlify.com/build/functions/configuration/, https://docs.netlify.com/build/functions/background-functions/, https://docs.netlify.com/build/functions/scheduled-functions/, https://docs.netlify.com/build/environment-variables/overview/, https://docs.netlify.com/build/environment-variables/secrets-controller/, https://docs.netlify.com/build/data-and-storage/netlify-blobs/, https://docs.netlify.com/manage/security/secure-access-to-sites/rate-limiting/, https://docs.netlify.com/manage/billing/billing-for-credit-based-plans/how-credits-work/, https://www.netlify.com/pricing/; `docs/03-netlify-platform.md`, `docs/07-architecture.md`, `docs/decisions.md`
