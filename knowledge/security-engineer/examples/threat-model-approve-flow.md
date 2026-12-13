# Worked example: threat model for the Agents page "Approve" flow

A filled-in STRIDE worksheet for one feature. Reuse the layout for any new feature before it is built.

- **Feature:** a super admin approves a change that an agent proposed on the Agents page. A Netlify Function commits it **straight to `main`** and Netlify redeploys (DR-05, `docs/decisions.md`).
- **Inputs used:** `docs/08-agent-console.md` §3.4–3.6, `docs/09-security.md` §3 and §6, `docs/05-github-rest-api.md`, and the notes in `../docs/`.
- **Status:** design-stage worksheet (no application code exists yet). Every control below is PROPOSED until the owner and the orchestrator accept it.

## 1. What we are protecting (assets)

| Asset | Why it matters |
|---|---|
| `main` branch of the Unify repo | Every commit to it is deployed to production by Netlify. |
| `GITHUB_TOKEN` (fine-grained PAT, Contents R/W on one repo, DR-06) | Anyone holding it can write code that goes live. |
| `ANTHROPIC_API_KEY` | Spend; the key is billed per token. |
| Super-admin session (Supabase access token) | It is the only identity that may approve. |
| Audit trail | Needed to show who approved what (repudiation). |

## 2. Data flow and trust boundaries

```text
[Browser: Agents page]  --(1) POST /api/agent/approve {proposal_id}, Authorization: Bearer <Supabase JWT>-->
   ==== trust boundary A: internet -> Netlify Function ====
[agent-approve function]
   (2) verify JWT signature, iss, aud, exp (JWKS)          -> Supabase Auth JWKS
   (3) read role from public.profiles (never user_metadata) -> Supabase Postgres (RLS)
   (4) load proposal; status must be 'proposed'; re-run path policy on stored files
   (5) check base_sha == current head of main
   ==== trust boundary B: Netlify -> GitHub ====
   (6) commit with GITHUB_TOKEN (Git Data API, one atomic commit)  -> GitHub
   (7) write audit row; status 'approved' -> 'committed'
[GitHub main] --push--> [Netlify build] --> production deploy (15 credits)
```

The proposal content itself came from a model (untrusted, OWASP LLM05) and may have been shaped by text the model read (LLM01). Treat it as attacker-controlled at every step.

## 3. Threats (STRIDE) and controls

| # | STRIDE | Threat in this flow | Control (where enforced) | Residual |
|---|---|---|---|---|
| A1 | Spoofing | Non-admin calls `/api/agent/approve` directly with their own valid JWT | Step 3: role from `public.profiles` on every request; 403 + audit row on deny (A01) | Low |
| A2 | Elevation | User sets `role: super_admin` in `user_metadata` | Never read `user_metadata` for authorization (Supabase docs, see `../docs/`) | Low |
| A3 | Spoofing | Stolen super-admin token (XSS, shared device) | CSP and escaped rendering; short access-token life; re-authentication younger than N minutes before Approve; optional MFA `aal2` check | Medium |
| A4 | Tampering | Proposal touches `netlify/functions/**`, `.github/**`, `supabase/**`, `.claude/**`, `package.json` | Path policy (example `path-policy/`) at proposal time **and** at Approve time; token has no Workflows permission | Low |
| A5 | Tampering | Traversal such as `src/../netlify/functions/x.mts` | Reject non-normalized paths, never "fix" them (tested in `path-policy.test.mjs`) | Low |
| A6 | Tampering | Indirect prompt injection makes the agent propose a backdoor inside an allowed path (e.g. `src/`) | Human reads the rendered diff; untrusted content sent only as JSON in `tool_result`; optional Haiku screen; Approve shows a warning for new external URLs | **Medium** (DR-05 removes the Deploy Preview step) |
| A7 | Tampering | Race: two approvals, or `main` moved since the proposal | Conditional update `where status = 'proposed'`; `base_sha` must equal current head; non-forced ref update fails if `main` moved | Low |
| A8 | Info disclosure | A secret is committed inside proposed content | Secret-pattern scan in the path policy; Netlify secret scanning fails the build if a flagged secret value appears; GitHub push protection where available | Low |
| A9 | Info disclosure | Function logs print the token or the diff with a secret | Never log headers or tokens; log proposal IDs and hashes only | Low |
| A10 | Repudiation | Owner later disputes an approval | Insert-only, hash-chained `audit_events` row with user ID, proposal ID, base SHA, commit SHA | Low |
| A11 | DoS / cost | Approve spam burns Netlify credits (15 per production deploy; Free plan is 300/month, hard limit) | Max approvals per day (Postgres counter); Netlify `config.rateLimit` on the function (2 rules per project on Free) | Low |
| A12 | Elevation | Leaked `GITHUB_TOKEN` used outside Unify | Single repository, Contents only, 90-day expiry, stored as a Netlify secret (write-only), rotation runbook | Medium (no ruleset can force PRs while DR-05 holds) |

## 4. What DR-05 changes

Committing straight to `main` is the guide's default and is ADOPTED. It removes two layers that `docs/05`, `docs/07` and `docs/09` recommended: the Deploy Preview check and a ruleset that requires pull requests. Compensating controls, all inside the function: re-authentication before Approve, path policy re-run at Approve time, `base_sha` check, daily approval cap, audit row, and a documented rollback (Netlify instant rollback to the previous deploy, then a revert commit). Residual risk for A6 and A12 stays **Medium**; this is the owner's accepted trade-off and must stay visible.

## 5. Tests the QA engineer should own

1. A `user`-role JWT calling Approve gets 403 and an audit row.
2. A JWT with `user_metadata.role = "super_admin"` but `profiles.role = 'user'` gets 403.
3. Each deny-listed path in a stored proposal is refused at Approve time even if it passed earlier (policy changed).
4. Two concurrent Approve calls: exactly one commit.
5. Approve after `main` moved: 409, no commit.
6. A proposal containing a generated fake key is refused before any GitHub call.

## 6. Decisions for the owner

1. Re-authentication window before Approve (for example 10 minutes) and whether MFA is mandatory for the super admin.
2. Maximum approvals per day.
3. Whether to keep DR-05 (direct to `main`) or adopt the documented upgrade path (branch + PR + Deploy Preview).
4. Final allow-list (DR-10).
