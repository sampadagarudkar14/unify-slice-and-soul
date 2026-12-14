# 12 — Consolidated Architecture Recommendations, Risks, Decisions and Next Steps

> **Superseded notes (2026-12-13, orchestrator):** **Historical synthesis.** Its recommendations D1 (buy Open-Meteo), D2 (Personal/Pro), D3 (Supabase Pro), D5 (branch + PR), D6 (Pull requests permission), D8 (`user_roles`) and D15 (5–6 agents) were **not adopted**. The binding answers are in `docs/decisions.md` (DR-01…DR-39), which wins wherever this file differs.

> Synthesis of docs 00–11 · Compiled **2026-12-13** · Research stage only. No application code and no agent team have been created yet.
> Labels: **VERIFIED FACT** (cited in the topic doc) · **PROPOSED** · **ASSUMPTION**

## 1. Recommended architecture (PROPOSED)

```mermaid
flowchart LR
  subgraph Browser["Customer / Admin phone (PWA)"]
    UI["Vite + React + TS static app<br/>manifest + service worker"]
  end
  subgraph Netlify
    CDN["Static CDN"]
    FN["Functions (60 s, streaming)"]
    BG["Background functions (15 min)"]
    BL["Blobs (weather / AI cache)"]
  end
  SB["Supabase<br/>Auth + Postgres + RLS"]
  CL["Claude API"]
  OM["Open-Meteo<br/>(commercial plan)"]
  GH["GitHub repo<br/>agent/* branch + PR"]

  UI --> CDN
  UI -- "publishable key, RLS-guarded reads" --> SB
  UI -- "Bearer JWT" --> FN
  FN --> SB
  FN --> CL
  FN --> OM
  FN --> BL
  BG --> CL
  FN -- "approve → merge" --> GH
  GH -- "push to main triggers build" --> CDN
```

Core principles. The detail is in `07-architecture.md`, `08-agent-console.md` and `09-security.md`.
1. **Static frontend, thin serverless backend.** Anything involving money, AI, secrets or code changes runs in a Netlify Function. Public reads go directly to Supabase, guarded by RLS.
2. **Never trust the client.** Every function verifies the Supabase JWT (asymmetric JWKS) and checks roles in the database. Roles never come from `user_metadata`.
3. **AI proposes, a human approves.** The Agent Console never commits on its own. A proposal goes to an `agent/<id>` branch and PR, Netlify builds a free Deploy Preview, and the super admin approves it. Only then does the merge trigger a production deploy.
4. **Weather never blocks ordering.** Weather data is cached for 15–30 min. If Open-Meteo fails, the app uses the last value or rule-based defaults.
5. **Fail closed, log everything.** Unify keeps an append-only, hash-chained audit log in Supabase. Budgets and rate limits are enforced server-side.

## 2. Key verified constraints (from the topic docs)

| Area | Constraint | Doc |
|---|---|---|
| Open-Meteo | Free API is **non-commercial only**. Commercial use needs a paid plan (API Standard: $29/month, 1M calls, API key, `customer-api.open-meteo.com`). Attribution under CC BY 4.0 is required. The terms say Netlify/Vercel users may be rate-limited earlier | 01 |
| Netlify Functions | Sync and streaming functions: 60 s. Background: 15 min. Scheduled: 30 s. Payload 6 MB buffered, 20 MB streamed. Env vars declared in `netlify.toml` are not visible to functions. Each production deploy costs 15 credits on credit-based plans; if credits run out, projects pause | 03 |
| Netlify Blobs | Eventually consistent by default (up to 60 s), last write wins. Not suitable for counters or audit logs | 03, 09 |
| Claude API | Server-side only. Recommended default model is `claude-opus-5-5`; `claude-haiku-5-5` costs from $0.10/$0.50 per MTok. Tier spend caps are $500 / $1,000 / $200,000 per month, and an organization or workspace can set its own lower limit | 04 |
| GitHub | `X-GitHub-Api-Version` should be sent. The Contents API makes one commit per file and needs the file's `sha`. The Git Data API gives atomic multi-file commits, but leaving out `base_tree` deletes every file not listed. Editing workflows needs a separate permission | 05 |
| Supabase | `user_metadata` is user-editable. Secret keys bypass RLS. The built-in email provider sends **2 emails/hour**, so custom SMTP is needed. Free projects pause after about 7 days of inactivity | 06 |
| PWA | Installation needs HTTPS. `beforeinstallprompt` doesn't work in Safari or Firefox. iOS push works only for apps added to the Home Screen (iOS 16.4+). Lighthouse 12 has no PWA category | 02 |
| Accessibility | WCAG 2.2 AA, including target size ≥ 24×24 CSS px and Focus Not Obscured. Core Web Vitals "good" thresholds: LCP ≤ 2.5 s, INP ≤ 200 ms, CLS ≤ 0.1 (p75) | 10 |
| Agents | `.claude/agents/*.md` files need only `name` and `description`. Claude Code ignores unknown frontmatter fields | 00, 08 |

## 3. Cross-document tensions resolved (PROPOSED resolutions)

| Tension | Resolution |
|---|---|
| 05 recommends a **GitHub App**; 09 describes a **single-repo fine-grained token** | MVP: a fine-grained token scoped to one repo (Contents and Pull requests read/write, no Workflows permission, 90-day expiry). Later: move to a GitHub App (1-hour tokens) once the console is stable |
| Rate-limit counters in Blobs (original brief) vs eventual consistency (03, 09) | Per-IP limits use Netlify's `config.rateLimit`. Per-user counters, token budgets and the audit log live in **Supabase**. Blobs is used only for caching |
| Agent chat in a streaming function (08) vs long work in a background function (07) | Interactive chat turns stream within 60 s, each with a `max_tokens` cap. Multi-file proposal generation runs as a background function that writes to `agent_proposals` |
| Commit directly to `main` (original brief) vs branch + PR (05, 07, 08, 09) | **Branch + PR + Deploy Preview** by default. Super-admin approval merges the PR, and the merge redeploys production. This still meets "approve → commit → redeploy" and adds a preview and a way to roll back |

## 4. Top risks (consolidated)

| # | Risk | Likelihood / Impact | Mitigation |
|---|---|---|---|
| R1 | Commercial use of the free Open-Meteo API breaches its terms | High / Med | Buy API Standard before launch; the free tier is only for prototyping |
| R2 | An unauthorized or AI-injected code change reaches production | Med / High | Server-side role check, path allow-list and deny-list, human diff review, PR plus ruleset on `main`, audit log, no Workflows permission |
| R3 | Secret leaks (Anthropic, GitHub, Supabase secret key) | Med / High | Netlify secret env vars, no public prefixes, secret scanning and push protection, 90-day rotation, `.env*` git-ignored |
| R4 | Runaway AI spend | Med / Med | Console spend limit plus a dedicated workspace, per-user daily token budgets, `max_tokens`, rate limits, low-cost models for customer routes |
| R5 | Privilege escalation through `user_metadata` or a missing RLS policy | Med / High | `user_roles` table with RLS, a Custom Access Token Hook, role re-checks in the DB, RLS tests in CI |
| R6 | Netlify credits run out and projects pause | Med / High | Agent changes deploy as previews; batch the merges; credit alerts; Personal/Pro plan |
| R7 | Supabase Free pauses after inactivity, or email limits break sign-up | High / Med | Upgrade to Pro before launch; set up custom SMTP |
| R8 | AI recommendation is unsafe (allergens) or wrong (prices) | Med / High | Only menu IDs from the DB are accepted, prices computed server-side, allergen disclaimer, no medical claims |
| R9 | iOS PWA limits (push, storage, install UX) | High / Low | In-app install instructions; email/SMS fallback; test on real devices |
| R10 | The professor's methodology source wasn't found, so the process may not match it | Med / Med | Ask the instructor for the source before Stage 2; the fallback process follows official Claude Code subagent docs |
| R11 | Financial projections are assumptions, not data | High / Med | Labelled FINANCIAL ASSUMPTION; validate with real POS and marketplace data |
| R12 | Privacy and consent obligations for analytics and loyalty | Med / Med | First-party analytics, a consent banner where required, data-retention policy, legal review |

## 5. Decisions requiring owner approval

| # | Decision | Recommended option | Doc |
|---|---|---|---|
| D1 | Buy Open-Meteo API Standard ($29/month) for production, and accept the free tier for prototyping | Yes / Yes | 01 |
| D2 | Netlify plan | Personal minimum; Pro if function-scoped secrets and more memory are needed | 03 |
| D3 | Supabase plan and custom SMTP provider | Pro + SMTP before public launch | 06 |
| D4 | Frontend stack | Vite + React + TypeScript static PWA | 07 |
| D5 | Agent deploy policy | Branch + PR + Deploy Preview, merged on approval (not direct to `main`) | 05, 07, 08 |
| D6 | GitHub credential | Fine-grained single-repo token for MVP → GitHub App later | 05, 09 |
| D7 | Paths agents may edit (allow-list) and the deny-list | As listed in `09-security.md` §3 | 09 |
| D8 | Who the super admin is; whether code changes need two approvers; MFA required | One named owner account, MFA required | 06, 09 |
| D9 | Claude model per route and the monthly spend limit | Haiku 5.5 (recommendations), Sonnet 5.5 (chat), Opus 5.5 (Agent Console and insights); limit to be set by owner | 04 |
| D10 | Whether customers get free-form AI chat in v1 | Structured recommendations only in v1 | 04, 09 |
| D11 | Loyalty rules (earn and redeem rates, first-reward threshold) | Simple points with an early first reward | 11 |
| D12 | Analytics tool, consent approach and data-retention periods | First-party Supabase analytics | 10 |
| D13 | Delivery-time buffer table and the weather-to-promotion mapping | Start with rules from doc 01, tune with data | 01 |
| D14 | Custom agent frontmatter fields (`x-unify-personality`, `x-unify-knowledge`) | Use prefixed custom fields | 08 |
| D15 | Initial agent team size | Start with 5–6 agents | 00 |

## 6. Next steps (Stage 2 — not started)
1. The owner reviews this document and answers D1–D15.
2. Ask the professor for the exact "Build Any App With Your Own AI Agent Team" source, and align `00-methodology-agent-team.md` with it.
3. Create the specialized agent team in `.claude/agents/`, with each agent's knowledge mapped to docs 01–11.
4. Write a build plan: MVP slice = menu → cart → order (pickup) → profile/order history → recommendations → loyalty → admin analytics → Agent Console last.
5. Provision accounts (Netlify, Supabase, Anthropic workspace, Open-Meteo, GitHub ruleset). The owner enters secrets directly in each provider's UI; they are never committed.
6. Run the security review (`09-security.md` threat table) before the Agent Console can commit anything.
