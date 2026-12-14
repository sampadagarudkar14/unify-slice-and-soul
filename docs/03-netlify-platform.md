# 03 — Netlify Platform: Deploys, Functions, Env Vars, Blobs, Limits

> **Superseded notes (2026-12-13, orchestrator):** Superseded by **DR-02/DR-28** (Free plan, no purchases), **DR-05** (Approve commits to `main`; no PR or Deploy Preview flow; Deploy Previews off), **DR-03** (no `SUPABASE_SERVICE_ROLE_KEY`/secret key; `SUPABASE_PUBLISHABLE_KEY` instead of `SUPABASE_ANON_KEY`), and **C-14** (counters live in Postgres, Blobs only cache weather).

> Research topic 3 · Retrieved **2026-12-13** · Status: research only (no application code)
> Labels: **VERIFIED FACT** = read in official Netlify docs/pricing on the retrieval date · **PROPOSED** = our design suggestion · **Not verified** = could not be confirmed from an official source
> Docs tip (VERIFIED FACT): every docs.netlify.com page has a Markdown version if you append `.md` to its URL ([Functions overview](https://docs.netlify.com/build/functions/overview/)).

## 1. Summary

Netlify fits Unify well. The PWA is a static build (`npm run build` → `dist/`) served from the CDN. All privileged work runs in **Netlify Functions**: calling Claude, writing to Supabase with the service role, committing to GitHub, and fetching weather. Pushing to the production branch of the linked GitHub repo builds and deploys the site automatically. The Agent Console depends on this.

Key numbers as of 2026-12-13. All are VERIFIED FACT from the [Functions configuration — Default values](https://docs.netlify.com/build/functions/configuration/) table unless noted:

| Limit | Value | Configurable? |
|---|---|---|
| Synchronous function execution | **60 s** | No (but see discrepancy D1) |
| Scheduled function execution | **30 s** | No |
| Background function execution | **15 min** | No |
| Buffered request/response payload | **6 MB** (≈4.5 MB effective for binary uploads, because Base64 adds ~30%) | No |
| Streamed response payload | **20 MB** (streaming functions also capped at 60 s, [API ref](https://docs.netlify.com/build/functions/api/)) | No |
| Background request/response payload | **256 KB** | No |
| Memory | **1024 MB** default, configurable **1024–4096 MB** (or `vcpu` 0.5–2.0) | Yes (plan caveat, D2) |
| Default region | `cmh` (US East, Ohio) | Yes |
| Blobs object max / metadata / key / store name | **5 GB / 2 KB / 600 bytes / 64 bytes** ([Blobs](https://docs.netlify.com/build/data-and-storage/netlify-blobs/)) | No |
| Blobs eventual-consistency propagation | updates and deletes reach all edges **within 60 s**; `strong` consistency is opt-in | Per store / per read |
| Edge Functions | **50 ms CPU** per request, **512 MB** memory, **20 MB** compressed bundle, **40 s** response-header timeout ([Edge limits](https://docs.netlify.com/build/edge-functions/limits/)) | No |

Pricing has been **credit-based** for all accounts created since **4 Sep 2025**: Free 300 credits/mo (hard limit), Personal $9/mo with 1,000 credits, Pro from $20/mo with 3,000+ credits. Each **production deploy costs 15 credits**. Deploy Previews and branch deploys cost 0 credits. Compute costs 10 credits per GB-hour ([How credits work](https://docs.netlify.com/manage/billing/billing-for-credit-based-plans/how-credits-work/), [Pricing](https://www.netlify.com/pricing/)). This matters for the Agent Console: every merged agent change triggers a production deploy, and each one spends credits.

## 2. Verified facts

### 2.1 Static deployment and continuous deployment (VERIFIED FACT)
- `netlify.toml` normally sits at the repo root. Its `[build]` section supports `base`, `command` and `publish`. The build command runs in Bash. Values in `netlify.toml` **override** the same settings in the UI ([File-based configuration](https://docs.netlify.com/build/configure-builds/file-based-configuration/)).
- Context-aware keys (`[build]`, `[[plugins]]`) can be overridden per context: `[context.production]`, `[context.deploy-preview]`, `[context.branch-deploy]`, `[context.dev]` and `[context.<branchname>]`. The branch-name context is the most specific. `[[redirects]]` and `[[headers]]` are **not** context-aware (same source).
- Netlify publishes a JSON schema for `netlify.toml`, which you enable with a `$schema` key (same source).
- Netlify skips the build if nothing changed in the base directory. You can override this check with `ignore` (same source).
- Continuous deployment links a Git repo through OAuth or the **Netlify GitHub App**. After that, "Netlify will run your build command and deploy the result whenever you push to your Git repo." Manual deploys (drag-and-drop, API) do **not** run a build command ([Create deploys](https://docs.netlify.com/deploy/create-deploys/)).
- A **Deploy Preview** is built automatically for every PR against the production branch (or against a branch with branch deploys enabled). Its URL is `deploy-preview-<PR#>--<site>.netlify.app`, and every deploy also gets an immutable permalink. Netlify adds `X-Robots-Tag: noindex` to previews. Password protection is available ([Deploy Previews](https://docs.netlify.com/deploy/deploy-types/deploy-previews/)).
- **Build hooks** are unique URLs. A `POST` to one triggers a build. Optional query params are `trigger_branch`, `trigger_title` and `clear_cache=true`, and the POST body is exposed to the build as `INCOMING_HOOK_BODY`. Builds must be active ([Build hooks](https://docs.netlify.com/build/configure-builds/build-hooks/)).
- Functions are immutable per deploy. Updating production does not change functions in previews or branch deploys, and instant rollbacks are supported ([Functions overview](https://docs.netlify.com/build/functions/overview/)).
- Concurrent builds: Free 1, Personal 1, Pro 3. Each extra costs $40 ([Pricing](https://www.netlify.com/pricing/)).

### 2.2 Functions: syntax, routing, config (VERIFIED FACT)
- Modern syntax is a default export `async (req: Request, context: Context) => Response`, plus `export const config = { path: "/hello" }`. An alternative "Fetchable" form exports `{ fetch, config }` ([Functions overview](https://docs.netlify.com/build/functions/overview/), [API reference](https://docs.netlify.com/build/functions/api/)).
- The default directory is `netlify/functions/`. An entry file can be `name.mjs`, `name/name.mjs` or `name/index.mjs`. If a `.js` and a `.ts` file share a name, the `.js` one wins ([Get started](https://docs.netlify.com/build/functions/get-started/)). Keep the functions directory **outside** the publish dir ([Configuration](https://docs.netlify.com/build/functions/configuration/)).
- Without `path`, a function is served at `/.netlify/functions/<name>`. With `path`, it is served **only** at that path. `path` accepts arrays and `URLPattern` syntax, and named groups appear on `context.params`. Other config options: `excludedPath`, `preferStatic`, `method` (restricts HTTP methods), `region`, `memory`/`vcpu` (mutually exclusive), `schedule` (mutually exclusive with `path`), `background`, and `rateLimit` (same sources).
- Each function runs in exactly one region. Self-serve regions are `cmh, dub, fra, gru, iad, lhr, nrt, pdx, sfo, sin, syd, yul`; `cdg` and `mxp` are available via support. You can set the region site-wide in the UI or per function with `config.region` ([Configuration](https://docs.netlify.com/build/functions/configuration/)).
- The Node runtime follows the build's Node version if that version is a supported, non-deprecating AWS Lambda runtime. Otherwise it falls back to **Node.js 24**. You can override it with `AWS_LAMBDA_JS_RUNTIME` (same source).
- Functions can also subscribe to **platform events** such as `deploySucceeded`. These handlers always run in the background ([Functions overview](https://docs.netlify.com/build/functions/overview/)).

### 2.3 Response streaming (VERIFIED FACT — [API reference § Streaming responses](https://docs.netlify.com/build/functions/api/))
- To stream, return a `Response` whose body is a `ReadableStream`. If an upstream API returns a streaming `Response`, you can pass `res.body` straight through with `content-type: text/event-stream`. The docs show this pattern for SSE LLM APIs.
- "Streaming functions have a **60-second execution limit** and a **20 MB** response size limit."
- Background and scheduled functions **do not support** streaming ([Background](https://docs.netlify.com/build/functions/background-functions/), [Scheduled](https://docs.netlify.com/build/functions/scheduled-functions/)).

### 2.4 Background Functions (VERIFIED FACT — [Background Functions](https://docs.netlify.com/build/functions/background-functions/))
- These run for up to **15 minutes**. The client gets an immediate empty **`202`**, and the handler's return value is discarded.
- On error, Netlify retries after **1 minute**, then again **2 minutes** later.
- The preferred way to enable one is `config.background: true` (or `[functions.<name>] background = true` in `netlify.toml`). The legacy **`-background` filename suffix** "is still fully supported".
- Plans: available on **credit-based Free, Personal and Pro**, and on Enterprise. On **Legacy plans**, only Enterprise has it ([Usage and billing](https://docs.netlify.com/build/functions/usage-and-billing/)).
- Payload limit is 256 KB ([Configuration](https://docs.netlify.com/build/functions/configuration/)). Write results to another destination, such as Supabase or Blobs.

### 2.5 Scheduled Functions (VERIFIED FACT — [Scheduled Functions](https://docs.netlify.com/build/functions/scheduled-functions/))
- Available on all plans. Set `config.schedule` to a cron expression in **UTC**, or use `@hourly`, `@daily`, `@weekly`, `@monthly` or `@yearly` (`@reboot` and `@annually` are not supported). You can also set the schedule in `netlify.toml` under `[functions."name"] schedule`.
- **30 s** execution limit. No payloads; the body is JSON containing `next_run`. They can't be called by URL. They run **only on published (production) deploys**, but **Run now** in the UI works for previews.

### 2.6 Environment variables and secrets (VERIFIED FACT)
- Variables can be site-level or shared (team-level); site overrides shared. You set them in the UI, CLI or API. Variables set in the UI, CLI or API are available to builds **and** functions. Variables declared in **`netlify.toml` are NOT available to functions** ([Env vars overview](https://docs.netlify.com/build/environment-variables/overview/), [Env vars & functions](https://docs.netlify.com/build/functions/environment-variables/)).
- **Scopes** (Builds, Functions, Runtime, Post processing) are available on **Pro and Enterprise**. On lower plans every variable applies to every scope. To be read at runtime, a variable's scope must include Functions (same sources).
- **Deploy contexts** for values: Production, Deploy Previews, Branch deploys (plus per-branch values and wildcards such as `release/*`), Preview server, and Local development (same source).
- Functions read values with `process.env.NAME`. Values are **fixed at deploy time**, so a change needs a new deploy. At runtime the only read-only vars are `URL`, `SITE_NAME` and `SITE_ID` (same source).
- Limits: a key can be up to 255 characters and a value up to 5,000 characters. Keys must start with a letter and contain only `[A-Za-z0-9_]`. In Lambda-compatibility mode, all env vars together are capped at **4 KB**; the modern runtime removes this cap ([overview](https://docs.netlify.com/build/environment-variables/overview/), [functions](https://docs.netlify.com/build/functions/environment-variables/)).
- **Secrets Controller** ("Contains secret values", or CLI `env:set --secret`):
  - Secret values are write-only, and the flag can't be removed.
  - Secrets need explicit contexts and scopes and can't use the post-processing scope.
  - Only code running on Netlify sees the unmasked value.
  - **Secret scanning** checks the repo and build output for plaintext, base64 and URI-encoded copies of secret values longer than 4 characters, and **fails the build** if it finds one. You can tune it with `SECRETS_SCAN_OMIT_KEYS` and `SECRETS_SCAN_OMIT_PATHS`.
  - **Smart detection**, which finds unflagged secrets, is on **Personal, Pro and Enterprise** ([Secrets Controller](https://docs.netlify.com/build/environment-variables/secrets-controller/)).
- All env-var changes are written to the team audit log. Audit-log history is 7 days on Pro and not included on Free or Personal ([Env overview](https://docs.netlify.com/build/environment-variables/overview/), [Pricing](https://www.netlify.com/pricing/)).

### 2.7 Netlify Blobs (VERIFIED FACT — [Netlify Blobs](https://docs.netlify.com/build/data-and-storage/netlify-blobs/))
- Blobs is a key/value store "optimized for frequent reads and infrequent writes". Each site has namespaces called *stores*. `getStore` is site-wide and persists across deploys; `getDeployStore` is scoped to a single deploy.
- **Consistency:** the default is **eventual**. New blobs are available globally right away, and updates and deletes propagate within **60 s**. You can opt into `consistency: "strong"` per store or per read, at the cost of slower reads. The CLI always uses strong consistency. When writes conflict, **last write wins**.
- **Conditional writes:** `set`/`setJSON` accept `onlyIfMatch` (ETag) and `onlyIfNew`, which give you atomic compare-and-set.
- **Regions:** `us-east-1`, `us-east-2`, `eu-central-1`, `ap-southeast-1`, `ap-southeast-2`. Site-wide stores default to **`us-east-2` regardless of the functions region**, so you must pass `region` on *every* call. Changing a store's region does not move existing data.
- Data is encrypted at rest and in transit. The docs advise against letting callers choose arbitrary keys.
- For "complex queries, concurrency control, or a relational data model", the docs point you to an external database.

### 2.8 Rate limiting (VERIFIED FACT — [Rate limiting](https://docs.netlify.com/manage/security/secure-access-to-sites/rate-limiting/))
- Code-based `config.rateLimit` takes `windowLimit`, `windowSize` (max 180 s), `aggregateBy: ["ip","domain"]` and an optional `action: "rewrite"` with `to`. It requires `path` and **cannot be set in `netlify.toml`** for functions.
- Rule quota: **2 rules per project** on Free and Personal, **5** on Pro and Enterprise, **100** on Enterprise with HP Edge. Enforcement can lag by up to **10 s**. An invalid rule does not fail the deploy, so check the deploy log.

### 2.9 Plans and credits (VERIFIED FACT — [How credits work](https://docs.netlify.com/manage/billing/billing-for-credit-based-plans/how-credits-work/), [Pricing](https://www.netlify.com/pricing/))

| Meter | Credits |
|---|---|
| Production deploy | 15 each (failed deploys and rollbacks are free) |
| Deploy Preview / branch deploy | 0 |
| Compute (functions, scheduled, background) | 10 per GB-hour (runtime × configured memory) |
| Bandwidth | 20 per GB |
| Web requests (incl. function calls, edge functions) | 2 per 10,000 |
| AI inference (Netlify AI Gateway only) | 180 per USD |

- Plans: **Free** has 300 credits with a hard limit. **Personal** costs $9/mo for 1,000 credits, with top-ups of 500 for $5. **Pro** costs $20/mo for 3,000 credits (tiers go up to 20,000), with top-ups of 1,500 for $10. When credits run out, **all projects are paused** and show "Site not available". Auto-recharge is off by default.
- Log retention for functions: 24 h on Free and 7 days on Personal and Pro. Observability history: 1 day on Free and Personal, 7 days on Pro.

### 2.10 Discrepancies between docs pages (flagged)
- **D1, sync timeout.** The configuration page says the 60 s execution limit is **not configurable**. The pricing table lists "Custom deployment options for functions — *Increase execution limits*, increase memory, or set a custom AWS region" as **Pro+**. Older material says **10 s**, for example the [2020 Background Functions blog](https://www.netlify.com/blog/2020/10/29/announcing-background-functions/) and older forum threads. Treat **60 s** as current; whether Pro can raise it is **Not verified**.
- **D2, memory.** The configuration page documents 1024–4096 MB with no plan note. The [usage & billing page](https://docs.netlify.com/build/functions/usage-and-billing/) says increasing memory needs **credit-based Pro or Enterprise**, and pricing agrees (Pro+). Assume **Pro is required**.
- **D3, region.** The configuration page describes changing the region in the UI with no plan note. The pricing page bundles "custom AWS region" into the Pro+ row. Plan gating is **Not verified**.
- **D4, per-context env values.** The env-vars overview shows contextual values with no plan badge; only *scopes* are badged Pro/Enterprise. The pricing page lists "Scope environment variables per deploy context" as **Pro only**. If Unify needs different Supabase or Claude keys for production and previews, **assume Pro**.
- **D5, stale anchors.** The Scheduled Functions page and the API reference link to `overview#default-deployment-options`, which no longer exists. The defaults now live on the configuration page.

## 3. Practical application to Unify (PROPOSED)

Illustrative `netlify.toml` (Vite SPA; no secrets in this file):
```toml
[build]
  command = "npm run build"
  publish = "dist"

[functions]
  directory = "netlify/functions"

[[headers]]
  for = "/*"
  [headers.values]
    X-Frame-Options = "DENY"
    Referrer-Policy = "strict-origin-when-cross-origin"

[[redirects]]          # SPA fallback; functions with config.path take precedence
  from = "/*"
  to = "/index.html"
  status = 200
```
- **Function inventory:**

  | Function | Path | Mode |
  |---|---|---|
  | `menu` | `/api/menu` | sync |
  | `orders` | `/api/orders` | sync, POST |
  | `recommend` | `/api/recommend` | **streaming** SSE from Claude, `rateLimit` |
  | `weather` | `/api/weather` | sync + Blobs cache |
  | `agent-propose` | `/api/agent/propose` | **background**: writes the proposal to Supabase |
  | `agent-approve` | `/api/agent/approve` | sync: GitHub commit, super-admin only |
  | `weather-refresh` | — | **scheduled** `@hourly` (optional cache warm-up) |
  | `on-deploy` | — | `deploySucceeded` event: marks the proposal "deployed" |

- **Secrets:** `ANTHROPIC_API_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `GITHUB_TOKEN` (fine-grained, single repo) and an optional `NETLIFY_BUILD_HOOK_URL`. All go in the Netlify UI, flagged **Contains secret values**, with scope Functions (Pro) and explicit contexts. `SUPABASE_URL` and `SUPABASE_ANON_KEY` are public by design and may be exposed to the client build. Secret scanning plus smart detection (Personal+) will fail any build that leaks a flagged value into `dist/`.
- **Blobs usage:**
  - `weather-cache`, eventual consistency, keyed by rounded lat/lon. A ≤60 s staleness is fine here.
  - `ai-cache`, eventual, for memoised recommendations per menu version.
  - `ratelimit`, **strong** consistency with `onlyIfMatch`, only as a secondary per-user daily counter.
  - Pass `region` explicitly on every call (e.g. `eu-central-1` if the business is in Europe).
- **Do not** use Blobs as the audit log of record. Last-write-wins, eventual consistency and no queries make it weak for compliance; use the Supabase `audit_log` table. Blobs can hold large artefacts such as full diffs, referenced by key from Postgres.

## 4. Architecture recommendations (PROPOSED)
1. **Plan: start on Personal** for smart secret detection and credit top-ups, so the site is never hard-paused like on Free. **Move to Pro** if you need per-context secrets (D4), scopes, memory >1 GB, audit logs, or more rate-limit rules.
2. **Agent changes go through a PR.** After Claude proposes, the agent pipeline should commit to an `agent/<id>` branch and open a PR, which produces a **Deploy Preview at 0 credits**. The super admin then checks the preview, and the approve function merges. Only the merge costs a production deploy (15 credits). Use direct commits to `main` only as an explicit fallback.
3. **Keep Claude calls under 60 s.** Stream short customer-facing responses. Run long agent reasoning in a background function (15 min) that persists results to Supabase, with the UI polling or using Supabase Realtime.
4. **Set a `rateLimit` on `/api/recommend` and `/api/agent/*`** (2 rules on Free/Personal), and keep a per-user quota in Supabase as defence in depth.
5. **Put functions in the same region as Supabase** (e.g. `fra` or `dub` for an EU project) and Blobs in the matching AWS region.
6. **Use the `deploySucceeded` event** to close the loop on agent proposals instead of polling the Netlify API.

## 5. Technical limitations
- 60 s hard cap on sync and streaming functions. Long Claude generations with large `max_tokens` can be cut off mid-stream.
- 6 MB buffered payload (≈4.5 MB for binary uploads). Product images should go to Supabase Storage, not through functions.
- Background functions return no result to the caller and are capped at 256 KB payload.
- Scheduled functions don't fire on previews.
- Env vars are baked in at deploy, so rotating a key needs a redeploy.
- Variables in `netlify.toml` are invisible to functions.
- Blobs: eventual by default, last-write-wins, no queries, and the site-wide region default is a trap.
- Edge functions: 50 ms CPU. They are not the right place for Claude or Supabase logic.
- Rate limiting is per IP+domain only on non-Enterprise plans and lags by up to 10 s.

## 6. Risks (with mitigation)

| Risk | Impact | Mitigation |
|---|---|---|
| Credits exhausted (300 on Free) pauses **all** sites | Shop app offline | Personal/Pro with auto-recharge; usage alerts; PR + preview flow to cut production deploys |
| Agent spam-commits trigger many production deploys | Credit burn, unstable prod | One approved proposal = one merge; daily cap on approvals; no auto-merge |
| Claude stream exceeds 60 s | Truncated UX | Cap `max_tokens`; use Haiku/Sonnet for customer paths; background mode for agent |
| Secret leaked into client bundle | Key compromise | Secrets flagged; scanning fails build; only `VITE_`-prefixed public values in client (Vite behaviour, Not verified here) |
| Blobs region mismatch / stale reads | Wrong cache data, residency breach | Wrapper that always passes `region`; strong reads where correctness matters |
| Docs/pricing inconsistencies (D1–D4) | Wrong plan assumption | Confirm in the Netlify dashboard or with support before buying |
| Function abuse / cost spike on AI endpoints | Claude + compute cost | `config.rateLimit`, Supabase auth required, per-user quotas |

## 7. Decisions requiring owner approval
1. Netlify plan: Free vs **Personal ($9/mo, recommended minimum)** vs Pro ($20/mo, needed for scopes, per-context secrets and memory >1 GB).
2. Whether to enable **auto-recharge** and set a monthly credit ceiling.
3. Agent deploy policy: **PR + Deploy Preview + manual merge (recommended)** vs direct commit to `main`.
4. Functions/Blobs region (data residency for customer and order data).
5. Whether Deploy Previews should be password-protected (Pro feature) or the project set to private.

## 8. Sources

| Title | URL | Retrieved |
|---|---|---|
| Functions overview | https://docs.netlify.com/build/functions/overview/ | 2026-12-13 |
| Functions API reference (incl. streaming) | https://docs.netlify.com/build/functions/api/ | 2026-12-13 |
| Functions configuration (default values) | https://docs.netlify.com/build/functions/configuration/ | 2026-12-13 |
| Get started with functions | https://docs.netlify.com/build/functions/get-started/ | 2026-12-13 |
| Background Functions | https://docs.netlify.com/build/functions/background-functions/ | 2026-12-13 |
| Scheduled Functions | https://docs.netlify.com/build/functions/scheduled-functions/ | 2026-12-13 |
| Environment variables and functions | https://docs.netlify.com/build/functions/environment-variables/ | 2026-12-13 |
| Functions usage and billing | https://docs.netlify.com/build/functions/usage-and-billing/ | 2026-12-13 |
| Environment variables overview | https://docs.netlify.com/build/environment-variables/overview/ | 2026-12-13 |
| Secrets Controller & secret scanning | https://docs.netlify.com/build/environment-variables/secrets-controller/ | 2026-12-13 |
| Netlify Blobs | https://docs.netlify.com/build/data-and-storage/netlify-blobs/ | 2026-12-13 |
| Edge Functions limits | https://docs.netlify.com/build/edge-functions/limits/ | 2026-12-13 |
| Rate limiting | https://docs.netlify.com/manage/security/secure-access-to-sites/rate-limiting/ | 2026-12-13 |
| File-based configuration (netlify.toml) | https://docs.netlify.com/build/configure-builds/file-based-configuration/ | 2026-12-13 |
| Build hooks | https://docs.netlify.com/build/configure-builds/build-hooks/ | 2026-12-13 |
| Create deploys (Git CD) | https://docs.netlify.com/deploy/create-deploys/ | 2026-12-13 |
| Deploy Previews | https://docs.netlify.com/deploy/deploy-types/deploy-previews/ | 2026-12-13 |
| How credits work | https://docs.netlify.com/manage/billing/billing-for-credit-based-plans/how-credits-work/ | 2026-12-13 |
| Netlify pricing | https://www.netlify.com/pricing/ | 2026-12-13 |
| Announcing Background Functions (historical 10 s limit) | https://www.netlify.com/blog/2020/10/29/announcing-background-functions/ | 2026-12-13 |
