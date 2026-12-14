Source: `docs/07-architecture.md`, `docs/decisions.md` and `docs/12-decisions-risks-and-next-steps.md` in this repository (read 2026-12-13). These are the team's own research and decision records, not vendor documentation; their external facts are cited inside them.

# Unify architecture: what is decided, what is proposed, what is open

## Decided or adopted (from `docs/decisions.md`)
| ID | Decision | Status |
|---|---|---|
| DR-01 | Open-Meteo for non-commercial academic prototyping; CC BY 4.0 credit on every weather screen | DECIDED |
| DR-02 | Netlify **Free** plan; no subscriptions; watch credits (15 per production deploy) | DECIDED |
| DR-03 | Supabase Auth: email/password + Google; `profiles.role` default `user`; exactly one `super_admin`; publishable key in the browser; secret key never used in the app | DECIDED + guide step 11 |
| DR-04 | Supabase Free; built-in email (~2/hour) for academic testing; custom SMTP only before real customers (no open provider decision) | DECIDED (owner) 2026-12-14 |
| DR-05 | Approve on the Agents page **commits straight to `main`**; Netlify redeploys; Deploy Previews off; branch + PR is the documented upgrade path | ADOPTED (guide) |
| DR-06 | Fine-grained token: one repo, Contents R/W, 90 days, no Workflows; Netlify secret `GITHUB_TOKEN` | ADOPTED |
| DR-07, DR-27 | Claude key in a separate Anthropic workspace; $5/month limit and daily caps approved; paid AI off until billing is approved | DECIDED (owner) 2026-12-14 |
| DR-09 | 13 agents; models in `docs/agent-brains.md` | ADOPTED |
| DR-10, DR-26 | Agents may change only `.md`/`.json` under `src/content/`; deny-list wins | DECIDED (owner) 2026-12-13 |
| DR-13 | ~~No application code~~: superseded by DR-14 (build authorized) | SUPERSEDED |

## Proposed architecture (from `docs/07-architecture.md`)
- **Shape:** static installable PWA on the Netlify CDN; privileged logic in Netlify Functions under `/api/*`; Supabase Auth + Postgres with RLS as the authorization boundary; Open-Meteo cached in Netlify Blobs; Claude only from functions.
- **Principles (§2.1):** secrets never reach the browser; RLS first; the server is the source of truth for money; human in the loop for code; cheap by default; everything auditable.
- **Read/write split (§4.1):** reads browser → Supabase (RLS); writes involving money, loyalty, AI or code browser → function → Supabase.
- **Data model sketch (§3.3):** `profiles`, `menu_items`, `orders`, `order_items`, `loyalty_ledger` (append-only), `agent_proposals` (state machine), `audit_log` (insert-only).
- **Agent pipeline:** idempotent status transitions keyed on `proposal_id`; reject Approve if `main` moved since the proposal (`base_sha`).

## Open (owner decides)
- **DR-08 frontend stack:** research recommends Vite + React + TypeScript; the guide's example uses a plain `public/` folder. The architect confirms in the interviews.
- **DR-11:** model per customer feature, free-form customer chat, loyalty rules, analytics consent, delivery buffers, weather-to-promotion mapping.
- **DR-12:** payments out of scope (assumption).

## Where the research and the decisions disagree (flag, do not resolve silently)
1. **Agent deploy policy.** `docs/07` §4.4, `docs/05`, `docs/09` and `docs/12` §3 recommend branch + PR + Deploy Preview; DR-05 adopts direct commit to `main`. Recorded in `../examples/adr-0005-approve-commits-to-main.md`.
2. **Roles.** `docs/07` §3.3 sketches `customer/staff/admin/super_admin` (default `customer`); DR-03 says `user`/`super_admin` (default `user`). Follow DR-03; staff roles would need a new owner decision.
3. **Secret key in functions.** `docs/07` §3.1/§3.4 and `docs/09` §3.6 use the service-role/secret key in functions; DR-03 says it is never used. Options: `security definer` SQL functions for cross-user writes, or change DR-03.
4. **Key names.** `docs/07` uses `SUPABASE_ANON_KEY`/`SUPABASE_SERVICE_ROLE_KEY` (legacy, deprecated early 2027); new names are publishable/secret keys.
5. **Netlify plan.** `docs/03` recommends Personal minimum; DR-02 is Free (2 rate-limit rules, no scopes, no smart secret detection, 300 credits hard limit).
6. **Open-Meteo.** `docs/12` §2 lists a commercial plan; DR-01 is non-commercial prototyping, no purchase.
7. **Agent proposal generation.** `docs/07` runs it in a background function; `docs/08` streams chat turns within 60 s. `docs/12` §3 resolves: chat streams, long multi-file generation would be background.
