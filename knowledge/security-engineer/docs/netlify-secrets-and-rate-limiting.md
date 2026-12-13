Source: https://docs.netlify.com/build/environment-variables/secrets-controller/ (retrieved 2026-12-13)
Also: https://docs.netlify.com/manage/security/secure-access-to-sites/rate-limiting/ (retrieved 2026-12-13); environment-variable scopes and `netlify.toml` behaviour from https://docs.netlify.com/build/environment-variables/overview/ as cited in `docs/03-netlify-platform.md`

# Netlify: secret environment variables and rate limiting

## Secret values (Secrets Controller, verified)
- Flag a variable as secret with **Contains secret values** in the UI, `netlify env:set --secret` in the CLI, or `is_secret: true` in the API.
- Secret values are **write-only**: after saving, no human-readable value is shown in the UI, CLI or API. The flag **cannot be removed**.
- Secrets must be set for **explicit deploy contexts and scopes**, and can never have the `post processing` scope.
- Only code running on Netlify (builds, functions, edge functions) sees the unmasked value. Values in the `dev` context are exempt from the policy and stay readable.
- **Secret scanning** runs automatically once any variable is flagged. It scans repository code and build output for plaintext, base64 and URI-encoded copies of secret values longer than four characters, and **fails the build** before publish if it finds one. Tuning variables: `SECRETS_SCAN_ENABLED`, `SECRETS_SCAN_OMIT_KEYS`, `SECRETS_SCAN_OMIT_PATHS`.
- **Smart detection** (unflagged secrets) is available on Personal, Pro and Enterprise, not on Free.
- From `docs/03-netlify-platform.md` (verified there): variables declared in `netlify.toml` are not visible to functions and override UI values; scopes (Builds/Functions/Runtime) need Pro or Enterprise, so on Free every variable reaches builds too; values are fixed at deploy time, so rotating a key needs a redeploy.

**Unify:** `ANTHROPIC_API_KEY` and `GITHUB_TOKEN` are flagged secrets entered by the owner in the Netlify UI. Never use a `VITE_`/`PUBLIC_` prefix for them. The Supabase URL and publishable key are public by design.

## Rate limiting (verified)
- Code-based rules are available on **all plans**. Free, Starter and Personal: **2 rules per project**. Pro and Enterprise: **5**. Enterprise with high-performance edge: **100**, plus UI rules and IP, geo, header or cookie targeting.
- A rule lives in the function's exported `config.rateLimit` with `windowLimit`, `windowSize` (in seconds, **maximum 180**) and `aggregateBy: ["ip", "domain"]`. The action is block (HTTP **429**) or rewrite to another path. Function rate limits **cannot** be set in `netlify.toml` (redirect limits can).
- Below Enterprise HP Edge, aggregation is per domain **and** IP only; there is no per-user limit.
- Enforcement can lag by **up to 10 seconds** after a client crosses the threshold. A rule with a syntax error may not be detected at all, with no error in the deploy log, so check the log after deploy.
- Rate limiting is applied after DDoS protection, firewall and WAF rules.

**Unify:** spend the two Free-plan rules on the costliest paths (Agents-page chat and Approve). Per-user and per-day limits must live in Postgres (atomic `insert ... on conflict ... do update ... returning`), because Netlify limits are per IP and Blobs is last-write-wins.
