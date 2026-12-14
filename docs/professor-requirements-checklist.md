# Professor's requirements checklist

## Submission status (2026-12-14)
- **Verified live by the owner:** deployment on Netlify, email sign-in, profiles, super_admin access, Agents page, ordering, order history, pickup status, loyalty points, Business dashboard.
- **Verified here by tests only (mocks, not production):** 140 Vitest, 9 Playwright phone tests (axe, offline), 57 SQL checks, function bundling.
- **Not yet done (owner):** make the site publicly visible (Netlify visitor protection), Google sign-in check, AI route for the Agents page (DR-40 approved: delete `ANTHROPIC_API_KEY`, run the budget SQL, redeploy), one live agent-approved change with screenshots (§15), real-phone install/offline check (§14), hand-in (§16).

> Maintained by the orchestrator. Last checked 2026-12-14 on branch `claude/friendly-wozniak-zivhtv`. Status: **Done** (verified in this repo), **Owner** (needs the owner's manual action), **Partial**.

## Team (guide §1, steps 6–11)
| Requirement | Status | Evidence |
|---|---|---|
| 13 agents in `.claude/agents/` | Done | 13 files; `python3 scripts/validate-team.py`: "All checks passed" |
| 15 shared skills | Done | 15 folders in `.claude/skills/` (unchanged this session) |
| 13 knowledge folders with docs, examples and README | Done | 13 folders; 177/177 example tests pass |
| `CLAUDE.md` explains the team, parallel experts, hand-offs through the orchestrator | Done | `CLAUDE.md` (rule 7 wording to update by the owner, DR-14) |
| Brains (`docs/agent-brains.md`), with model IDs in one map | Done | `netlify/lib/models.ts` mirrors the table; the build checks models against the brains doc |
| Step-10 interviews of architect, API, security and mobile experts | Done | Ran as real subagents on 2026-12-13 (Theo, Skye, Ingrid, Juno), recorded in `docs/agent-interviews.md`; screenshots are the owner's |
| Step 11: Supabase auth engineer + Supabase/Google setup | Partial | Agent exists; SQL and guide ready; dashboard steps: `docs/owner-setup-guide.md` Parts A–B |

## Build (step 12)
| Requirement | Status | Evidence |
|---|---|---|
| Waves with parallel experts and peer review | Partial | No `Agent` tool in the build session: one orchestrator applied the expert specs; reviews were executable tests. Honest record: `docs/agent-contributions.md` |
| Digital menu, cart, ordering, order history | Done | `/menu`, `/cart`, `/api/orders` → `place_order`, `/orders`; e2e test 5 |
| Pickup-only, no payments | Done | DR-17; "pay at pickup" text; no payment code |
| Profiles, personalized recommendations (with consent), loyalty | Done | `profiles.personalize`, `/api/recommend`, `loyalty_ledger`, `my_loyalty` |
| Business analytics and intelligent automation | Done | `/business`: `business_kpis`, pickup queue, rule-based suggestions |
| Weather-aware pickup estimates + future delivery planning (Open-Meteo, attribution) | Done | `/api/weather`, ETA buffer in orders, 48 h planning; credit on every weather view (e2e test 1) |
| Email + Google authentication | Email: verified live by owner · Google: Owner (config) | `SignInPage`; Google client set up in Part B |
| Installable PWA, offline menu, install instructions after the first order | Done | manifest, `sw.js`, `offline.html`; e2e tests 5 and 8 |
| No push notifications | Done | DR-21; no `push` handler (unit test) |
| Super-admin Agents page: chat, previews (diffs), human approval, GitHub commit, redeploy | Done (code, mocked e2e) · page and super_admin access verified live by owner · live chat blocked until AI route is set (DR-40) | `/agents`, `/api/agent-chat`, `/api/agent-approve`, `/api/agent-deploy-status`; e2e test 7 |
| Agents, How It Works and Resources pages; docs links; GitHub link | Done | e2e test 9 |
| `netlify.toml` and a README with env vars | Done | `netlify.toml`, `README.md` |
| Real-browser QA | Done | 9 Playwright tests on iPhone 13 / Pixel 7 viewports with axe and offline |

## Security (owner's list)
| Requirement | Status | Evidence |
|---|---|---|
| T-H1 recent verified sign-in before Approve | Done | `session_age_seconds()` from `auth.sessions` (not `iat`) + `amr` check; SQL C39–C41 |
| T-H2 RPC hardening | Done | SQL C09, C11, C12, C24, C29–C30, C43, C48, C51–C52 |
| Roles `user`/`super_admin`, RLS, users cannot change roles | Done | SQL C02–C06, C17, C49, C53 |
| No secret keys exposed | Done | No secret key used; `postbuild` scans `dist/`; `.env*` ignored |
| Max two approvals per day | Done | `approve_daily_cap ≤ 2`; SQL C46–C47 |
| Presentation content only; blocked areas | Done | `pathPolicy.ts` + `proposal_path_ok`; unit tests + SQL C36–C37 |
| Commits to `main` with validation, audit log, rollback protection | Done | base-SHA check (409), `force:false`, `audit_log`, Netlify rollback steps |
| AI spend limits and kill switches; paid AI off by default | Done | `app_settings` flags default false; budget caps enforced in SQL (C26, C32–C33); amounts approved, billing not yet approved (DR-27) |
| No purchases | Done | Free plans only (DR-02, DR-04, DR-28) |

## Deploy, test, demo, hand-in (steps 13–16)
| Requirement | Status | Evidence |
|---|---|---|
| Deploy on Netlify; secrets entered by the owner; Deploy Previews off | Done (live, owner-reported); site currently behind Netlify visitor protection | Guide Part C; functions bundle and fail closed (`npm run check:functions`) |
| Test on real iPhone/Android, offline, install | Owner | Guide Part H (emulated phones already pass) |
| One change made from the Agents page (screenshots) | Owner | Guide Part G |
| Hand in URL, folders, screenshots | Owner | After deploy |

## Known limitations
- **Tamper-evident audit log (DR-31):** `audit_log` is append-only and written only by SQL functions, but it is not hash-chained or HMAC-signed, so a database owner could alter past rows undetected. Optional upgrade; it does not block deployment.
- **Email:** Supabase built-in email (about 2 emails/hour) is used for academic testing (DR-04). Set up custom SMTP before real customers.
- **Paid AI:** off until the owner approves billing; recommendations fall back to rule-based suggestions.

## Proposed performance budgets (PROPOSED, part of C-11)
LCP ≤ 2.5 s, INP ≤ 200 ms, CLS ≤ 0.1 at p75 on mobile; initial JS ≤ 150 KB gzip (measured: 78.4 KB gzip entry, with Supabase lazy-loaded).
