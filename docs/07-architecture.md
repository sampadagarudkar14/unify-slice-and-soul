# 07 — Recommended Architecture: Static PWA + Netlify Functions + Supabase + Claude

> **Superseded notes (2026-12-13, orchestrator):** Superseded in part by `docs/decisions.md`: roles (**DR-03**, C-01), no secret key (**DR-03**, C-02), publishable key names (C-03), Approve commits to `main` with no Deploy Preview (**DR-05**), store-only weather endpoint (**DR-19**, C-12), synchronous recommendations (C-13), folder `netlify/lib/` (not `functions/_shared`). The built app follows `README.md` and `docs/decisions.md`.

> Research topic 7 · Retrieved **2026-12-13** · Status: research only (no application code; snippets are illustrative)
> Labels: **VERIFIED FACT** = confirmed in official docs on the retrieval date (Netlify facts are sourced in `03-netlify-platform.md`) · **PROPOSED** = design suggestion for owner review · **Not verified** = not confirmed in this document (check the topic-specific research doc)

## 1. Summary

**PROPOSED.** Unify should be a **static, installable PWA** built with **Vite**, with a lightweight UI framework (React or Svelte; see §3.7). Netlify's CDN serves it. All privileged logic lives in **Netlify Functions** under `/api/*`.

- **Supabase** provides authentication and Postgres. Row-Level Security (RLS) is the authorisation boundary, so the browser talks to Supabase directly with the publishable key for safe reads and its own rows.
- **Functions** handle anything that needs a secret or cross-user writes: Claude, GitHub, the service-role key, and order pricing.
- **Weather** comes from Open-Meteo and is cached in Netlify Blobs.
- **Agent Console:** an admin asks for a change, and Claude (in a background function) produces a proposal with a unified diff, stored in `agent_proposals`. A super admin reviews the proposal and its Deploy Preview, then approves. A function then commits through the GitHub REST API, and Netlify redeploys automatically from Git.

Every step is written to an append-only `audit_log`.

## 2. Design principles & verified constraints

### 2.1 Principles (PROPOSED)
1. **Secrets never reach the browser.** Only the Supabase URL and publishable key are public.
2. **RLS first.** Every table has RLS enabled. Functions use the service role only where a policy can't express the rule.
3. **Server is source of truth for money.** Order totals and loyalty points are computed server-side from `menu_items`, never taken from the client.
4. **Human-in-the-loop for code.** Claude can only *propose*. Only a `super_admin` can approve, and approval is a separate request with re-authentication.
5. **Cheap by default.** The static site, cached weather and AI responses, and the PR/preview flow keep production deploys and compute low.
6. **Everything auditable.** Every AI call, approval, commit and deploy leaves an `audit_log` row.

### 2.2 Constraints that shape the design (VERIFIED FACT, Netlify; see 03 doc for sources)

| Constraint | Value | Design consequence |
|---|---|---|
| Sync / streaming function limit | 60 s; streamed body ≤ 20 MB | Customer Claude calls must be short and streamed |
| Background function | 15 min, immediate 202, payload ≤ 256 KB, retries at +1 and +2 min | Agent proposal generation runs in background; must be **idempotent** |
| Scheduled function | 30 s, production deploys only, UTC cron | Weather warm-up / cleanup jobs only |
| Buffered payload | 6 MB (≈4.5 MB binary) | Images go direct to Supabase Storage, not through functions |
| Env vars | Fixed at deploy; `netlify.toml` vars not visible to functions; scopes need Pro | Secrets in UI, flagged secret; rotation = redeploy |
| Blobs | Eventual (≤ 60 s) by default, strong opt-in, last write wins, site-wide default region `us-east-2` | Cache only; audit lives in Postgres |
| Production deploy cost | 15 credits each; previews 0 | Agent flow uses PR → Deploy Preview → merge |
| Git CD | Push to linked repo ⇒ build + deploy | GitHub commit from function is the deploy trigger; no build hook required |
| Code rate limits | 2 rules/project (Free, Personal), 5 (Pro) | Use them on `/api/recommend` and `/api/agent/*` |
| Platform events | `deploySucceeded` handler available | Mark proposals "deployed" automatically |

Supabase, Claude, GitHub and Open-Meteo specifics are **Not verified in this document**; rely on their dedicated research docs. Two facts are already verified in `04-claude-api.md`: Claude streaming uses SSE, and the API key belongs server-side only.

## 3. Proposed design

### 3.1 Component diagram (PROPOSED)
```mermaid
flowchart LR
  subgraph Client["Customer / Staff device"]
    PWA["Unify PWA (Vite build)\nService worker + manifest"]
  end
  subgraph Netlify
    CDN["CDN: static assets (dist/)"]
    subgraph Fn["Netlify Functions (/api/*)"]
      F1["orders (sync)"]
      F2["recommend (streaming SSE)"]
      F3["weather (sync + cache)"]
      F4["agent-propose (background)"]
      F5["agent-approve (sync)"]
      F6["on-deploy (deploySucceeded)"]
      F7["weather-refresh (scheduled)"]
    end
    Blobs[("Netlify Blobs\nweather-cache, ai-cache")]
    Build["Netlify Build (Git CD)"]
  end
  subgraph Supabase
    Auth["Supabase Auth (JWT)"]
    DB[("Postgres + RLS")]
    RT["Realtime"]
  end
  Claude["Claude API"]
  GH["GitHub repo (REST API)"]
  OM["Open-Meteo"]

  PWA -->|HTML/JS/CSS| CDN
  PWA -->|login| Auth
  PWA -->|publishable key + JWT, RLS reads| DB
  PWA -->|Bearer JWT| Fn
  F1 & F2 & F4 & F5 & F6 -->|service role| DB
  F2 & F4 --> Claude
  F3 & F7 --> OM
  F3 & F7 & F2 --> Blobs
  F5 -->|branch, commit, PR / merge| GH
  GH -->|push to production branch| Build
  Build -->|deploy| CDN
  Build -. event .-> F6
  DB --> RT --> PWA
```

### 3.2 Request flows (PROPOSED)

**A. Customer ordering**
1. The PWA loads the menu directly from Supabase. RLS allows `select` on `menu_items where is_available`.
2. On checkout, the PWA sends `POST /api/orders` with the Supabase JWT and the cart lines (item IDs and quantities only).
3. The function verifies the JWT with Supabase Auth, re-prices every line from `menu_items`, and inserts the order and its order_items in one transaction (an RPC/SQL function). It then inserts the `loyalty_ledger` accrual (status `pending`) and writes `audit_log`.
4. It returns the order ID and total. Staff dashboards get new orders through Supabase Realtime. The status flow is `placed → preparing → ready → completed/cancelled`.

**B. Recommendations via Claude (streaming)**
1. The PWA calls `GET /api/recommend?context=...` with the JWT. A `config.rateLimit` rule and a per-user daily quota (Supabase) are checked first.
2. The function builds a prompt from the available menu, the user's past orders (fetched server-side), and the cached weather.
3. It checks `ai-cache` in Blobs, keyed by a hash of the menu version, weather bucket and preference profile. On a hit it returns JSON immediately.
4. On a miss it calls Claude with `stream: true` and a small `max_tokens`, and passes the SSE stream through as `text/event-stream`. The whole call stays well under 60 s.
5. When the stream finishes, the function logs token usage to `audit_log` (type `ai_call`) and stores the final answer in `ai-cache`.
6. Claude may only recommend item IDs that exist. The server validates this with structured output or a tool schema before showing items.

**C. Weather fetch and cache**
1. `GET /api/weather` (no coordinates; store location from config, DR-19): the function reads `weather/<store-id>` from Blobs (eventual consistency is fine).
2. If the entry is fresh (less than 30 min old, stored in metadata), it returns it. Otherwise it fetches Open-Meteo, writes `setJSON` with `fetchedAt`, and returns. If Open-Meteo fails, it serves the stale value with a flag.
3. Optional: a scheduled function `@hourly` warms the shop-location key. It can't fire on previews.

**D. Agent Console (admin → Claude → super admin → GitHub → redeploy)**
```mermaid
sequenceDiagram
  actor A as Admin
  actor S as Super admin
  participant P as PWA (Agent Console)
  participant BP as agent-propose (background)
  participant AP as agent-approve (sync)
  participant DB as Supabase
  participant C as Claude
  participant G as GitHub REST
  participant N as Netlify Build
  A->>P: Describe change request
  P->>DB: insert agent_proposals(status=requested) [RLS: role admin+]
  P->>BP: POST /api/agent/propose {proposal_id} (JWT)
  BP-->>P: 202 Accepted
  BP->>G: read allow-listed files (base commit SHA)
  BP->>C: request change; tool schema returns {summary, files[], unified_diff, risk}
  BP->>DB: update proposal (status=proposed, diff, base_sha, model, tokens) + audit_log
  DB-->>P: Realtime update → show diff
  BP->>G: create branch agent/<id>, commit, open PR
  N-->>S: Deploy Preview URL (0 credits)
  S->>P: Review diff + preview, click Approve (re-auth)
  P->>AP: POST /api/agent/approve {proposal_id}
  AP->>DB: verify role=super_admin, status=proposed, base_sha still current
  AP->>G: merge PR (or commit to main fallback)
  G->>N: push to production branch → build + deploy (15 credits)
  N-->>AP: deploySucceeded event (on-deploy fn)
  AP->>DB: status=merged → deployed; audit_log rows at each step
```
Guardrails (PROPOSED):
- A **path allow-list**: e.g. `src/content/**`, `src/styles/**` and menu copy. Never `netlify/functions/**`, `netlify.toml`, `supabase/migrations/**` or `.github/**`.
- Maximum diff size, and a diff validation pass that applies the patch to the base SHA.
- Reject the approval if `main` moved since the proposal was created.
- The GitHub token is fine-grained and scoped to this repo only (contents and pull requests).
- Any super admin can **Reject** or **Revert**; revert uses Netlify's instant rollback or a revert PR.

The exact GitHub endpoints (contents vs Git Data API, merge-PR) are **Not verified here**; see the GitHub research doc.

### 3.3 Data model sketch (PROPOSED; Postgres in Supabase, RLS on all tables)

| Table | Key columns | RLS intent |
|---|---|---|
| `profiles` | `id uuid PK = auth.users.id`, `display_name`, `phone`, `role text check in ('user','super_admin') default 'user'` (DR-03), `marketing_opt_in`, `created_at` | User reads/updates own row **except `role`**; staff+ read; only super_admin changes role (via function) |
| `menu_items` | `id uuid PK`, `slug unique`, `name`, `description`, `category`, `price_cents int`, `is_available bool`, `tags text[]` (veg, spicy…), `allergens text[]`, `image_path`, `updated_at` | Public `select` where available; admin+ write |
| `orders` | `id uuid PK`, `user_id → profiles`, `status`, `fulfilment ('pickup','delivery')`, `subtotal_cents`, `discount_cents`, `total_cents`, `notes`, `created_at`, `updated_at` | Owner reads own; staff+ read/update status; insert **only via function** |
| `order_items` | `id`, `order_id → orders`, `menu_item_id → menu_items`, `qty int check > 0`, `unit_price_cents` (snapshot), `modifiers jsonb` | Readable if parent order readable; insert via function |
| `loyalty_ledger` | `id`, `user_id`, `order_id null`, `points int` (+accrual / −redeem), `reason`, `status ('pending','posted','reversed')`, `created_at` | Owner reads own; **append-only**, written by function; balance = `sum(points) where posted` (view) |
| `agent_proposals` | `id`, `requested_by`, `request_text`, `status ('requested','proposed','rejected','approved','merged','deployed','failed')`, `base_sha`, `branch`, `pr_number`, `diff text`, `files jsonb`, `risk_notes`, `model`, `input_tokens`, `output_tokens`, `approved_by`, `approved_at`, `deploy_id`, timestamps | admin+ read & insert `requested`; only function updates; approval check done server-side for `super_admin` |
| `audit_log` | `id bigserial`, `at timestamptz default now()`, `actor_id null`, `actor_role`, `action` (e.g. `order.create`, `ai.call`, `agent.approve`, `github.commit`, `deploy.succeeded`), `entity`, `entity_id`, `details jsonb`, `ip_hash` | **Insert-only** via service role; super_admin `select`; no update/delete grants |

Helper (PROPOSED): a `security definer` SQL function `is_role(min_role)` for policies, and DB triggers to keep `updated_at` current. Exact RLS syntax is **Not verified here**; see the Supabase research doc.

### 3.4 Where secrets live (PROPOSED)

| Secret / config | Location | Exposed to browser? |
|---|---|---|
| `SUPABASE_URL`, `SUPABASE_ANON_KEY` | Netlify env (build) → `VITE_` vars in client bundle | Yes (public by design, protected by RLS) |
| ~~`SUPABASE_SERVICE_ROLE_KEY`~~ (not used, DR-03) | Netlify env, **Contains secret values**, scope Functions (Pro) | **Never** |
| `ANTHROPIC_API_KEY` | Netlify env, secret, Functions | **Never** |
| `GITHUB_TOKEN` (fine-grained, 1 repo) | Netlify env, secret, Functions; production context only | **Never** |
| `GITHUB_OWNER`, `GITHUB_REPO`, `GITHUB_BASE_BRANCH` | Netlify env (non-secret) | No |
| Open-Meteo | No key needed for non-commercial use (**Not verified here**; check terms for commercial use) | n/a |
| Local dev | `.env` (git-ignored) / `netlify env` dev context only | n/a |

### 3.5 Folder structure (PROPOSED)
```text
unify-slice-and-soul/
├─ netlify.toml               # build/publish/functions dirs, headers, SPA fallback
├─ package.json  vite.config.ts  tsconfig.json  .env.example (names only)
├─ public/                    # manifest.webmanifest, icons, robots.txt
├─ src/
│  ├─ main.tsx  app/          # routes, layout, auth guard
│  ├─ features/               # menu/, cart/, orders/, loyalty/, recommend/, weather/, admin/agent-console/
│  ├─ lib/                    # supabaseClient.ts (publishable key only), api.ts (fetch /api/*), sse.ts
│  ├─ content/                # agent-editable copy & config (allow-listed)
│  └─ styles/                 # agent-editable theme (allow-listed)
├─ netlify/
│  └─ functions/
│     ├─ orders.mts  recommend.mts  weather.mts
│     ├─ agent-propose.mts (config.background)  agent-approve.mts
│     ├─ on-deploy.mts (deploySucceeded)  weather-refresh.mts (schedule)
│     └─ _shared/             # auth.ts (verify JWT/role), supabaseAdmin.ts, claude.ts, github.ts, audit.ts, blobs.ts
├─ supabase/
│  ├─ migrations/             # SQL schema + RLS policies (never agent-editable)
│  └─ seed.sql
├─ tests/                     # unit (functions/_shared), e2e (Playwright)
└─ docs/                      # this research
```
`_shared/` files with a leading underscore are helpers. Whether Netlify treats `_shared` as a function is **Not verified**; you can alternatively keep shared code outside `netlify/functions/`, e.g. `netlify/lib/`, which is safer.

### 3.6 PWA specifics (PROPOSED)
- Generate the service worker with `vite-plugin-pwa` (Workbox). Precache the app shell and use stale-while-revalidate for menu images. **Never cache `/api/*` POSTs or auth responses.**
- Offline: show the cached menu with ordering disabled, plus a clear "offline" banner.

### 3.7 Framework choice

| Option | Pros | Cons | Netlify fit |
|---|---|---|---|
| **Vanilla JS + Vite** | Tiny bundle, no framework lock-in, easy for an AI agent to diff | Hand-rolled state/routing; grows messy with admin + cart + realtime | Pure static, cheapest |
| **Vite + React (or Preact) SPA** *(recommended)* | Huge ecosystem (Supabase examples, PWA plugin, testing), component model suits menu/cart/admin, Claude writes it fluently | Bigger bundle than Svelte; SPA SEO limited (acceptable for app) | Pure static + functions; `@netlify/vite-plugin` emulates functions/blobs/env locally (VERIFIED, [Get started](https://docs.netlify.com/build/functions/get-started/)) |
| **Vite + Svelte/SvelteKit (static adapter)** | Smallest runtime, simple reactivity | Smaller ecosystem; agent output less battle-tested | Pure static + functions |
| **Next.js** | SSR/ISR, SEO, API routes in one framework | SSR pages run as Netlify Functions, so compute credits are used on page views; more moving parts; agent diffs touch server code more often; local dev via Netlify CLI rather than the Vite plugin (VERIFIED, same source) | Supported, but heavier and costlier |

**Recommendation (PROPOSED):** **Vite + React + TypeScript SPA**, with Netlify Functions as the backend. It is static, cheap, and easy to keep inside the Agent Console's path allow-list. Reconsider Next.js only if SEO-critical public marketing pages become a requirement. Even then, a separate static marketing page is simpler.

## 4. Architecture recommendations (PROPOSED)
1. **Split read and write paths.** Reads go Browser → Supabase (RLS). Writes involving money, loyalty, AI or code go Browser → Function → Supabase (service role).
2. **Use one `_shared/auth` helper in every function.** It verifies the Supabase JWT, loads `profiles.role`, and enforces the minimum role. No function trusts a role claim from the client body.
3. **Make the agent pipeline idempotent.** Background functions retry (at +1 and +2 min). Key each step on `proposal_id + status`, use conditional updates (`where status = 'requested'`), and ensure a PR or branch is never created twice.
4. **Default to the PR + Deploy Preview flow.** Merging is the only production-deploying action. This is a credit- and safety-aware design.
5. **Budget the AI.** Use a per-user daily quota, `rateLimit` on AI paths, Blobs response caching, a small `max_tokens`, and a cheaper model for customers (see 04 doc).
6. **Observability.** Write structured `console.log` JSON in functions (retained 24 h on Free and 7 d on Personal/Pro). The durable trail is `audit_log`.
7. **Co-locate regions.** The Supabase project region, the functions `config.region` and the Blobs `region` should match.

## 5. Technical limitations
- The 60 s cap on synchronous and streaming functions limits Claude response length. Agent work must be asynchronous, with Realtime or polling for status.
- The background function payload (256 KB) can't carry large diffs, so pass `proposal_id` and read or write the diff in Postgres.
- Scheduled jobs don't run on previews, so preview testing of cron logic is manual (**Run now**).
- Env-var changes need a redeploy, and per-context secret values may need Pro (03 doc, D4).
- Agent-edited code is only as safe as the allow-list plus review. Netlify secret scanning catches leaked *flagged* secret values, not logic bugs.
- A static SPA gives limited SEO and link previews for menu items without prerendering.

## 6. Risks (with mitigation)

| Risk | Mitigation |
|---|---|
| Prompt injection via admin request or repo content makes Claude propose a malicious diff | Path allow-list, diff size cap, no functions/migrations/config edits, mandatory super-admin review of diff + Deploy Preview, CI checks (lint/test/build) on the PR |
| GitHub token misuse | Fine-grained single-repo token, contents + PR scopes only, production context only, rotate quarterly; GitHub branch protection on `main` |
| Client tampers with prices or loyalty | Server-side pricing, ledger written only by functions, RLS denies direct inserts |
| RLS misconfiguration leaks orders | Policy tests in CI, deny-by-default, review checklist, Supabase advisor (see Supabase doc) |
| Netlify credit exhaustion pauses the shop | Paid plan + auto-recharge ceiling, PR flow, caching, rate limits |
| Concurrent approvals / stale base | `base_sha` check at approval; only one `approved` proposal at a time (DB constraint) |
| Background function double execution | Idempotent status transitions, unique constraint on `branch` |
| Vendor outage (Claude / Open-Meteo) | Graceful fallback: static "popular picks", stale weather with flag |

## 7. Decisions requiring owner approval
1. **Framework:** Vite + React + TS SPA (recommended), or vanilla/Svelte/Next.js.
2. **Agent deploy policy:** PR + Deploy Preview + manual merge (recommended), or direct commit to `main`.
3. **Agent allow-list:** exactly which folders the Agent Console may modify.
4. **Roles:** who holds `super_admin`; whether two-person approval is required for code changes.
5. **Netlify plan** (Personal vs Pro) and **region** for Supabase, functions and Blobs (data residency).
6. **Loyalty rules:** points per currency unit, when `pending` becomes `posted` (on `completed`?), expiry.
7. **AI budget:** per-user daily recommendation quota and monthly Claude spend cap.
8. **Data retention:** how long to keep `audit_log` and AI prompts/outputs (privacy).

## 8. Sources

| Title | URL | Retrieved |
|---|---|---|
| Netlify Functions overview (platform events, immutability) | https://docs.netlify.com/build/functions/overview/ | 2026-12-13 |
| Netlify Functions configuration (limits, regions, routing) | https://docs.netlify.com/build/functions/configuration/ | 2026-12-13 |
| Netlify Functions API reference (streaming, config keys) | https://docs.netlify.com/build/functions/api/ | 2026-12-13 |
| Get started with functions (Vite plugin, Next.js via CLI) | https://docs.netlify.com/build/functions/get-started/ | 2026-12-13 |
| Background Functions | https://docs.netlify.com/build/functions/background-functions/ | 2026-12-13 |
| Scheduled Functions | https://docs.netlify.com/build/functions/scheduled-functions/ | 2026-12-13 |
| Environment variables overview | https://docs.netlify.com/build/environment-variables/overview/ | 2026-12-13 |
| Secrets Controller | https://docs.netlify.com/build/environment-variables/secrets-controller/ | 2026-12-13 |
| Netlify Blobs | https://docs.netlify.com/build/data-and-storage/netlify-blobs/ | 2026-12-13 |
| Rate limiting | https://docs.netlify.com/manage/security/secure-access-to-sites/rate-limiting/ | 2026-12-13 |
| Deploy Previews | https://docs.netlify.com/deploy/deploy-types/deploy-previews/ | 2026-12-13 |
| Create deploys (Git continuous deployment) | https://docs.netlify.com/deploy/create-deploys/ | 2026-12-13 |
| How credits work | https://docs.netlify.com/manage/billing/billing-for-credit-based-plans/how-credits-work/ | 2026-12-13 |
| Netlify pricing | https://www.netlify.com/pricing/ | 2026-12-13 |
| Companion doc: Netlify platform research | docs/03-netlify-platform.md | 2026-12-13 |
| Companion doc: Claude API research | docs/04-claude-api.md | 2026-12-13 |
