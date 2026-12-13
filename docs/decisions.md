# Decision Records — Unify

> Guide step 7 says to answer the open questions from the research and record them in the docs. This file is the single list of decisions; `docs/12-decisions-risks-and-next-steps.md` explains the options behind each one.
> Status key: **DECIDED (owner)** means the owner stated it · **ADOPTED (guide)** means it follows the professor's guide default and the owner can still overturn it · **OPEN** means the owner must decide.
> Last updated 2026-12-13.

| ID | Decision | Status | Record |
|---|---|---|---|
| DR-01 | **API:** Open-Meteo, used for **non-commercial academic prototyping** (FAU final project). No paid plan is bought. A commercial launch would need the Open-Meteo API Standard plan first (see doc 01). Every screen that shows weather data carries the CC BY 4.0 credit "Weather data by Open-Meteo.com". | DECIDED (owner) | Supersedes D1 in doc 12 for this project stage |
| DR-02 | **Deployment:** Netlify, **Free plan**. No subscriptions are purchased. Watch credits: each production deploy costs 15 credits. | DECIDED (owner: "do not purchase subscriptions") | D2 |
| DR-03 | **Authentication:** Supabase Auth with email/password plus Continue with Google. A `profiles` table has a `role` column (default `user`). Exactly one `super_admin`. Only the publishable key is used in the browser; the secret key is never used in the app. | DECIDED (owner) + guide step 11 | D3, D8 |
| DR-04 | **Supabase plan:** Free for the prototype, with a custom SMTP provider before real users sign up (the built-in email sends only 2 emails per hour). | ADOPTED (no purchase) — SMTP choice OPEN | D3 |
| DR-05 | **Agent change policy:** clicking Approve on the Agents page **commits straight to `main`**, and Netlify redeploys. This is the guide's default. The research recommended branch + PR as optional hardening (doc 05/07); it stays documented as an upgrade path. Deploy Previews are turned off (guide step 13). | ADOPTED (guide) | D5 |
| DR-06 | **GitHub credential:** fine-grained personal access token limited to `sampadagarudkar14/unify-slice-and-soul`, Contents: Read and write, 90-day expiry, no Workflows permission. Stored only as the Netlify secret `GITHUB_TOKEN`. | ADOPTED (guide) | D6 |
| DR-07 | **Claude API key:** created in a separate Anthropic Console workspace with a low spend limit. Stored only as the Netlify secret `ANTHROPIC_API_KEY`. | ADOPTED (guide) — limit amount OPEN | D9 |
| DR-08 | **Frontend stack:** static PWA. The architecture research recommends Vite + React + TypeScript; the guide's example uses a plain `public/` folder. The software architect confirms the final choice during the interviews. | OPEN (recommendation in doc 07) | D4 |
| DR-09 | **Agent team:** 13 agents (the 12 guide roles plus `personalization-analytics-engineer`); models in `docs/agent-brains.md`. | ADOPTED (guide + Unify need) | D15 |
| DR-10 | **Paths agents may change from the Agents page:** an allow-list plus a deny-list (see `docs/09-security.md` §3). | ADOPTED (research) — owner to confirm | D7 |
| DR-11 | Claude model per customer feature, free-form customer chat in v1, loyalty rules, analytics/consent, delivery buffers and weather-to-promotion mapping | OPEN | D9–D13 |
| DR-12 | **Payments:** out of scope for the prototype; orders are recorded without card payment. | OPEN (assumption until owner confirms) | — |
| DR-13 | **Scope of this stage:** no application code, no subscriptions; agent interviews are run by the owner in a new session. | DECIDED (owner) | — |

## Conflicts found while building the team (2026-12-13), for the orchestrator to route

The experts raised these while writing their knowledge folders. Each needs either an owner decision or a fix to the research before building starts. Until then nothing is changed silently.

| ID | Conflict | Proposed resolution | Who |
|---|---|---|---|
| C-01 | `docs/07-architecture.md` names roles customer/staff/admin; DR-03 uses `profiles.role` = `user` / `super_admin`. A separate `user_roles` table is also an option. | Keep DR-03 for v1; update docs/07. | Owner, then Theo + Dax |
| C-02 | docs/07 and docs/09 show the Supabase **secret** key inside Functions; DR-03 says publishable key only. | Use publishable key + the user's JWT + RLS; where privileged writes are unavoidable, use `security definer` SQL functions. | Owner, then Ingrid + Dax |
| C-03 | docs/07 uses the deprecated `anon` / `service_role` key names. | Rename to publishable / secret in docs/07. | Dax (doc fix) |
| C-04 | docs/04 shows the `x-api-key` header; current Claude docs used by the team also list `Authorization: Bearer` and a newer `anthropic-version`. | Re-check the official docs when building; follow the SDK. | Atlas |
| C-05 | DR-05 (Approve commits straight to main, as in the guide) vs the research recommendation of a pull request. | Keep DR-05 (guide); PR flow remains an optional upgrade. | Owner |
| C-06 | DR-02 Netlify Free vs the Personal plan suggested in docs/03 (about 20 Approve redeploys/month on Free). | Stay on Free; watch credits. | Owner |
| C-07 | Weather rule "wind over 30 mph" would fire all evening on gusty days (gusts of 34–37 mph seen in the fixture). | Use sustained wind, not gusts, or raise the threshold; owner to choose. | Owner, then Skye |
| C-08 | Store coordinates (26.3587, -80.0831) are a placeholder. | Owner to give the real store location. | Owner |
| C-09 | Brand colours, logo/icon and final palette. Sable's tested tokens are a proposal. | Owner to approve. | Owner, then Sable |
| C-10 | Agents page as its own tab vs inside Account; passwordless sign-in option. | Owner to choose. | Owner, then Wren |
| C-11 | SMTP provider, Anthropic spend-limit amount, path allow-list (DR-10), frontend stack (DR-08), CSP `connect-src` and geolocation permission, loyalty rules, churn window, analytics consent, CI performance budgets. | See DR-04, DR-07, DR-08, DR-10, DR-11. | Owner |
