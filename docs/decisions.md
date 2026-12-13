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
