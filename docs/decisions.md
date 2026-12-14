# Decision Records — Unify

> Guide step 7 says to answer the open questions from the research and record them in the docs. This file is the single list of decisions; `docs/12-decisions-risks-and-next-steps.md` explains the options behind the early ones.
> Status key: **DECIDED (owner)** means the owner stated it · **ADOPTED (guide)** means it follows the professor's guide default and the owner can still overturn it · **PROPOSED** means an expert's recommendation, implemented as a default, waiting for the owner · **OPEN** means the owner must decide · **SUPERSEDED** means a later row replaces it.
> **This file wins over the research in `docs/00`–`docs/12`.** Where a research doc says otherwise, it carries a "Superseded by" note at the top.
> Last updated 2026-12-13 (owner approval of the project direction after the four step-10 interviews).

## Core records

| ID | Decision | Status | Record |
|---|---|---|---|
| DR-01 | **API:** Open-Meteo free API, **non-commercial academic prototyping only** (FAU final project). No paid plan is bought. A commercial launch would need the API Standard plan first (doc 01). Every place that shows weather data carries the CC BY 4.0 credit "Weather data by Open-Meteo.com" linked to https://open-meteo.com/. | DECIDED (owner), reconfirmed 2026-12-13 | Supersedes D1 in doc 12 |
| DR-02 | **Deployment:** Netlify **Free plan**. No subscriptions. Each production deploy costs 15 credits of 300/month. | DECIDED (owner), reconfirmed 2026-12-13 | Closes C-06 (no Personal plan) |
| DR-03 | **Authentication:** Supabase Auth, email/password plus Continue with Google. `profiles.role` is `user` (default) or `super_admin`, nothing else. Exactly one `super_admin`, promoted by the owner in the SQL editor. Users can never change their own role. Only the publishable key is used (browser and Functions); **the Supabase secret key is not used anywhere**. Privileged writes go through `security definer` SQL functions called with the user's JWT. | DECIDED (owner) 2026-12-13 | Closes C-01, C-02 |
| DR-04 | **Supabase plan:** Free. Custom SMTP before real users sign up (built-in email: 2 emails/hour). | DECIDED (owner) 2026-12-14: Supabase **built-in email** for academic testing (about 2 emails/hour); custom SMTP only before real customers | — |
| DR-05 | **Agent change policy:** Approve on the Agents page **commits straight to `main`** (professor's guide); Netlify redeploys. Added safeguards: server-side validation, path policy, audit log, base-SHA check (409 if `main` moved, never force), max two per day, instant Netlify rollback. Branch + PR stays a documented upgrade path. Deploy Previews off. | DECIDED (owner) 2026-12-13 | Closes C-05 |
| DR-06 | **GitHub credential:** fine-grained PAT for `sampadagarudkar14/unify-slice-and-soul` only, **Contents: Read and write** (Metadata read is automatic), no Workflows, no Pull requests, 90-day expiry. Netlify secret `GITHUB_TOKEN`. | ADOPTED (guide), confirmed by owner's security list | — |
| DR-07 | **Claude API key:** separate Anthropic Console workspace with a low spend limit; Netlify secret `ANTHROPIC_API_KEY`. Paid AI is **off by default** (DR-27). | DECIDED (owner) · budget amounts approved as safeguards, billing **not** approved (DR-27) | — |
| DR-08 | **Frontend stack:** Vite + React + TypeScript static PWA. | DECIDED (owner) 2026-12-13 | Closes D4 |
| DR-09 | **Agent team:** 13 agents, 15 skills, 13 knowledge folders, all preserved; models in `docs/agent-brains.md`. | DECIDED (owner: "preserve all") | — |
| DR-10 | **Paths agents may change:** see DR-26 (presentation content only) and the deny-list in `netlify/lib/pathPolicy.ts`. | DECIDED (owner) 2026-12-13 | Closes D7 |
| DR-11 | Split into rows below: model per feature (DR-27), customer chat (DR-34), loyalty (DR-35), delivery buffers (DR-20), weather→menu mood (DR-36), analytics/consent (DR-37). | Split 2026-12-13 | — |
| DR-12 | **Payments:** none in v1. See DR-17. | DECIDED (owner) 2026-12-13 | — |
| DR-13 | ~~This stage: no application code.~~ | **SUPERSEDED by DR-14** | — |

## Decisions recorded 2026-12-13 (owner approval of the project direction)

| ID | Decision | Status | Owner expert |
|---|---|---|---|
| DR-14 | **Build authorized.** The owner asked the orchestrator to proceed, including implementation. This lifts CLAUDE.md rule 7 ("do not build yet"). CLAUDE.md rule 7 updated 2026-12-14 (owner approved). | DECIDED (owner) | Marco |
| DR-15 | **Branding:** application **Unify**; restaurant brand **Slice & Soul**; tagline **"Connecting Customers, Businesses and AI."** Palette **forest green, cream and gold**, accessible Liquid-Glass-inspired design. Replaces the brick-red palette in the `slice-and-soul-design-system` skill (the skill update is assigned to `agent-builder`; until then `src/styles/tokens.css` and its contrast test are the source of truth). Logo/app icon: a simple generated "U" monogram, PROPOSED. | DECIDED (owner) 2026-12-14 (incl. "U" icon) | Sable, Ada |
| DR-16 | **Demo location:** Boca Raton, FL, coordinates 26.3587, −80.0831, shown in the UI as **"prototype location"**. | DECIDED (owner) | Skye; closes C-08 |
| DR-17 | **Pickup-only ordering in v1, no payment processing.** Orders are recorded and priced server-side; payment happens at the counter (out of app). | DECIDED (owner) | Theo |
| DR-18 | **Offline menu:** a public, same-origin `/menu.json` (stale-while-revalidate in the service worker), not a direct Supabase read. `supabase/seed.sql` is generated from the same file so prices match. | DECIDED (owner) | Juno, Theo |
| DR-19 | **Weather endpoint:** `GET /api/weather`, anonymous, read-only, **no coordinates accepted** (store location only), cached (Netlify Blobs + CDN headers), explicit public policy in code. | DECIDED (owner) | Skye, Ingrid |
| DR-20 | **Delivery/pickup buffers:** next-2-hour worst case: wet +5, severe +15, hazard +20 min; **wind-only delays capped at +5 min**; **no scooter-specific warnings** (`pauseScooters` removed). Weather never blocks ordering. | DECIDED (owner) for wind cap; other thresholds ADOPTED from Skye | Skye; closes C-07 |
| DR-21 | **No push notifications** in this version. | DECIDED (owner) | Juno |
| DR-22 | **Install instructions are shown after the first order** (iOS Share → Add to Home Screen; Android install button). | DECIDED (owner) | Juno, Wren |
| DR-23 | **T-H1 resolved:** Approve requires a **recent verified sign-in**: the server checks the sign-in time of the caller's session in `auth.sessions` (≤ 10 min), never the JWT `iat` (a silent refresh resets it). The UI asks the super admin to sign in again before Approve. | DECIDED (owner) 2026-12-14: 10-minute window approved; verify on the live project | Ingrid, Dax |
| DR-24 | **T-H2 resolved:** every `security definer` RPC derives the actor from `auth.uid()`, rejects anonymous sessions, pins `search_path = ''`, is revoked from `public`/`anon` and granted to `authenticated` only. `place_order` ignores client prices; usage counters are positive-only and never reset; `append_audit` accepts only fixed actions; `transition_proposal` checks `super_admin` and an allow-list of transitions (committed needs a commit SHA). Proven by `tests/sql/` (54 checks). | DECIDED (owner requirement) · implemented | Ingrid, Dax |
| DR-25 | **Max two approved changes per day** (enforced in the database, `approve_daily_cap ≤ 2`), one commit in flight at a time, stuck claims expire after 10 min (T-M1). | DECIDED (owner) | Atlas, Ingrid |
| DR-26 | **Agent changes are presentation content only:** paths under `src/content/` with `.md` or `.json` extensions, ≤ 10 files, 200 KB/file, 500 KB total, text only, secret scan, deny-list wins. **Blocked:** authentication, security, database migrations, service workers, build configuration, secrets, functions, `.github/`, `.claude/`, `knowledge/`, `CLAUDE.md`, `_headers`, `_redirects`, lockfiles, `vite.config.*`, `tsconfig*.json`, `index.html`, `public/manifest.webmanifest`, the manifest script and the security/decision docs (T-M2). Markdown is rendered without raw HTML (T-M3). | DECIDED (owner) | Ingrid, Atlas |
| DR-27 | **AI spend:** paid AI is **OFF by default** (`ai_enabled`, `agents_enabled`, `approve_enabled` are `false` in `public.app_settings`). Approved budget safeguards (owner, 2026-12-14): Anthropic workspace spend limit **$5/month**; app-level global cap **$0.60/day**; per customer **$0.02/day** (max 20 recommendation requests); super admin **$0.50/day** (max 40 chat turns, each reserved at $0.10). The $5 workspace limit is the hard monthly ceiling even if the daily caps would allow more; `max_tokens` 400 (recommendations, Haiku 5.5) and 2,000 (Agents page). Kill switches in `supabase/scripts/kill-switches.sql`. | DECIDED (owner) 2026-12-14: safeguards and amounts approved and enforced; **paid AI stays OFF until the owner explicitly approves billing** (no Anthropic key needed until then) | Ingrid, Remy |
| DR-28 | **No purchases or paid subscriptions** without explicit owner approval. | DECIDED (owner) | Nova |
| DR-29 | **Agents page placement:** its own route `/agents`, shown in navigation only to the `super_admin` (server enforces it on every call). The public **How It Works** page lists the 13 agents (metadata only). Passwordless sign-in: not in v1 (owner chose email/password + Google). | DECIDED (owner) 2026-12-14 | Wren; resolves C-10 for v1 |
| DR-30 | **Required pages:** Agents, How It Works, Resources (official documentation links and the GitHub repository https://github.com/sampadagarudkar14/unify-slice-and-soul). | DECIDED (owner) | Wren |
| DR-31 | **Audit table name:** `audit_log` (append-only, written only by SQL functions). The hash chain + HMAC in doc 09 is not built (it would need a server secret); listed as an upgrade. | DECIDED (owner) 2026-12-14: **known limitation**: tamper-evident hash-chained audit log not built; optional upgrade, does not block deployment | Theo |
| DR-32 | **Deploy status without a Netlify token:** the build writes `/version.json` with Netlify's `COMMIT_REF`; `/api/agent-deploy-status` compares it to the commit SHA. No `NETLIFY_API_TOKEN`. | PROPOSED (Theo, Atlas) | Atlas, Nova |
| DR-33 | **Claude API headers:** use the official `@anthropic-ai/sdk`, which sets authentication and version headers. | ADOPTED | Atlas; closes C-04 |
| DR-34 | **No free-form customer AI chat in v1** (not in the owner's feature list). Customers get structured recommendations only. | PROPOSED | Remy |
| DR-35 | **Loyalty rules:** 1 point per whole dollar; points count after pickup; 50 points = $5 off the next order; redeem at checkout. | DECIDED (owner) 2026-12-14 | Remy |
| DR-36 | **Weather → menu mood:** rain/hazard → "cozy"; feels-like ≥ 88 °F → "hot"; ≤ 60 °F → "cool"; else "mild". Only suggestions, never price changes. | DECIDED (owner) 2026-12-14 | Skye |
| DR-37 | **Analytics and consent:** first-party KPIs from order data only (no third-party trackers). Personalized recommendations use order history **only after the customer opts in** (`profiles.personalize`, default off). | DECIDED (owner) 2026-12-14 | Remy |
| DR-38 | **CSP `connect-src`:** generated at build time from `VITE_SUPABASE_URL` (exact project host), so no `*.supabase.co` wildcard. The browser never calls Open-Meteo, Anthropic or GitHub directly. Geolocation is not used (`Permissions-Policy: geolocation=()`). | PROPOSED (Ingrid, Nova) | Ingrid; resolves part of C-11 |
| DR-39 | **Claude model per feature:** recommendations use Haiku 5.5; the Agents page uses each agent's own model alias from `docs/agent-brains.md` (opus/sonnet), mapped in `netlify/lib/models.ts`. | DECIDED (owner) 2026-12-14 | Atlas, Remy |
| DR-40 | **AI provider route for the Agents page: Netlify AI Gateway** (Free plan). Same Claude models (`claude-opus-5-5`, `claude-sonnet-5-5`, `claude-haiku-5-5`), same SDK, streaming and tool use; billed in Netlify credits ($1 = 180 credits) from the free 300/month, no Anthropic credit purchase. The owner deletes their own `ANTHROPIC_API_KEY` so Netlify injects the Gateway key. Customer AI budget set to 0 (rule-based recommendations) to protect credits. Deviation: guide §13 expects an owner-entered `ANTHROPIC_API_KEY`; here Netlify supplies it. | PROPOSED 2026-12-14 (owner approval needed) | Nova, Ingrid, Atlas |

## Conflicts found while building the team — resolution status (2026-12-13)

| ID | Conflict | Resolution | Status |
|---|---|---|---|
| C-01 | docs/07 roles customer/staff/admin vs DR-03 `user`/`super_admin`. | DR-03: only `user` and `super_admin`. docs/07 carries a superseded note and the table row was corrected. | RESOLVED |
| C-02 | docs/07 and docs/09 put the Supabase secret key in Functions. | DR-03/DR-24: no secret key; publishable key + user JWT + RLS + `security definer` RPCs. | RESOLVED |
| C-03 | docs/07 uses legacy `anon`/`service_role` names. | Renamed to publishable/secret in docs/07; superseded notes elsewhere. | RESOLVED |
| C-04 | `x-api-key` header in docs/04. | DR-33: the SDK sets headers. | RESOLVED |
| C-05 | Direct commit to `main` vs PR flow. | DR-05: commit to `main` with safeguards. | RESOLVED |
| C-06 | Netlify Free vs Personal. | DR-02: Free. | RESOLVED |
| C-07 | Wind rule fires all evening on gusty days. | DR-20: wind-only capped at +5 min, no scooter warnings. | RESOLVED |
| C-08 | Store coordinates are a placeholder. | DR-16: Boca Raton prototype location, labelled in the UI. | RESOLVED |
| C-09 | Brand colours, logo/icon. | DR-15: forest green, cream, gold; "U" icon approved. | RESOLVED |
| C-10 | Agents page as tab vs inside Account; passwordless. | DR-29 (PROPOSED). | RESOLVED (owner approved 2026-12-14) |
| C-11 | SMTP, spend limit, allow-list, stack, CSP/geolocation, loyalty, churn window, consent, CI budgets. | DR-04 (built-in email for testing), DR-27 (amounts approved, billing off), DR-26, DR-08, DR-38, DR-35, DR-37; churn window PROPOSED 60 days (Remy); performance budgets PROPOSED in `docs/professor-requirements-checklist.md`. | RESOLVED 2026-12-14 |

### Conflicts raised in the interviews (Theo, Skye, Ingrid, Juno)
| ID | Conflict | Resolution | Status |
|---|---|---|---|
| C-12 | docs/07 `GET /api/weather?lat&lon` vs store-only endpoint. | DR-19; docs/07 corrected. | RESOLVED |
| C-13 | docs/07 streaming recommendations vs sync JSON with server-validated IDs. | Recommendations are synchronous JSON; only Agents chat streams. | RESOLVED |
| C-14 | docs/03 counters in Netlify Blobs. | Counters and budgets live in Postgres (`usage_counters`); Blobs only cache weather. | RESOLVED |
| C-15 | docs/08 §3.8 Netlify PAT for deploy status. | DR-32: `version.json`, no Netlify token. | RESOLVED |
| C-16 | docs/12 recommends paid plans. | DR-02, DR-04, DR-28: Free plans, no purchases. | RESOLVED |
| C-17 | docs/06 §4.8 deploy-preview redirect URLs. | Deploy Previews are off (DR-05): only the production URL and `http://localhost:5173/**` are redirect URLs. | RESOLVED |
| C-18 | `audit_events` (docs/08, 09) vs `audit_log`. | DR-31: `audit_log`. | RESOLVED |
| C-19 | Juno: offline cache from a direct Supabase read vs public file. | DR-18: `/menu.json`. | RESOLVED |
| C-20 | Skye: `pauseScooters` flag in the delivery rules example. | DR-20: removed in the app (`netlify/lib/weather.ts`). The knowledge example still has it; `agent-builder` is asked to update it. | RESOLVED in app; knowledge update pending |
| C-21 | The `supabase-auth` skill says "recent sign-in (`iat` age)". | DR-23 supersedes it (`auth.sessions` sign-in time). `agent-builder` is asked to update the skill. | RESOLVED in app; skill update pending |
| C-22 | Path allow-list in docs/09 §3.3 and the knowledge examples (`src/`, `public/`, `docs/`, …) vs DR-26 (presentation content only). | DR-26 wins; examples are teaching material. `agent-builder` is asked to update `secure-by-design/path-policy.md`. | RESOLVED in app; skill update pending |
