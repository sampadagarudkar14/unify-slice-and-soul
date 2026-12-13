Source: https://docs.netlify.com/build/functions/configuration/ (retrieved 2026-12-13)
Also: https://docs.netlify.com/manage/security/secure-access-to-sites/rate-limiting/ and https://docs.netlify.com/build/environment-variables/secrets-controller/ (retrieved 2026-12-13); deploy, credit and Blobs facts as verified and cited in `docs/03-netlify-platform.md`

# Netlify: the constraints that shape Unify's architecture

## Function limits (verified, "Default values" table)

| Limit | Value | Configurable |
|---|---|---|
| Synchronous execution | **60 s** | No |
| Scheduled execution | **30 s** | No |
| Background execution | **15 min** | No |
| Buffered request/response payload | **6 MB** | No |
| Streamed response payload | **20 MB** | No |
| Background request/response payload | **256 KB** | No |
| Memory | 1024 MB default, 1024–4096 MB (or `vcpu` 0.5–2.0); billing scales with size | Yes (plan caveat in `docs/03` D2) |

- The Node runtime follows the build's Node version when it is a supported Lambda runtime; otherwise it falls back to **Node.js 24**. Override with `AWS_LAMBDA_JS_RUNTIME`.
- From `docs/03` (verified there): streaming = return a `Response` whose body is a `ReadableStream` (60 s, 20 MB); background functions answer 202 at once, retry after 1 and 2 minutes, and cannot stream; scheduled functions run only on published deploys, in UTC cron; a function with `config.path` is served only at that path.

## Rate limiting (verified)
Code-based `config.rateLimit` on all plans: **2 rules per project** on Free/Starter/Personal, **5** on Pro; window at most 180 s; per IP + domain; up to 10 s enforcement lag; cannot be set in `netlify.toml` for functions.

## Secrets (verified)
Variables flagged "Contains secret values" are write-only, need explicit contexts and scopes, and are scanned for in the repo and build output (a hit fails the build). Variables in `netlify.toml` are invisible to functions (`docs/03`). Values are fixed at deploy time.

## Deploys and credits (from `docs/03`, verified there)
- Pushing to the linked repository's production branch builds and deploys (Git CD). Manual deploys run no build.
- Credit-based plans: Free **300 credits/month, hard limit**; a production deploy costs **15 credits**; Deploy Previews 0; compute 10 credits per GB-hour; when credits run out, all projects pause.
- Blobs: eventually consistent by default (up to 60 s), last write wins; good for caches, not for counters or audit logs.

## Architectural consequences for Unify (PROPOSED)
1. Customer AI replies stream and finish well inside 60 s (`max_tokens` cap). Long agent work would need a background function plus Postgres status.
2. Background functions receive an ID, never a big diff (256 KB).
3. Spend the two Free rate-limit rules on Agents chat and Approve; per-user limits in Postgres.
4. Every approved change is a production deploy (DR-05): at most 20 per month on Free if nothing else deploys. Budget approvals.
5. Use `../examples/function-plan-check/` to test any new function plan against these limits.
