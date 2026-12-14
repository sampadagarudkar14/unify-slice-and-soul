# Agent contributions: who actually did what (honest record)

> Required by the professor's guide: "document actual agent contributions". Written 2026-12-13/14 by the orchestrator (Marco). Where an agent did **not** run, this file says so.

## How the build session really ran
- The owner ran the four required step-10 interviews (Theo, Skye, Ingrid, Juno) in their own session. Their answers were passed to the orchestrator as a summary. Those interviews are the real expert input to the design below. The owner holds the screenshots.
- The build session (branch `claude/friendly-wozniak-zivhtv`) ran **the orchestrator only**. **The session had no `Agent` tool, so no expert subagent was launched in parallel during the build.** The orchestrator therefore did the implementation itself. It applied each expert's interview findings, knowledge folder (`knowledge/<agent>/`), worked examples and preloaded skills, and credited the source in the code comments ("Skye", "Ingrid", and so on).
- **Peer review between experts did not happen as separate agent runs.** The substitute was executable review: the tests encode each reviewer's rules (Ingrid's T-H1/T-H2/T-M1/T-M2 as SQL checks and unit tests, Quinn's release gate as Vitest + Playwright + axe, Sable's contrast rules as a token test). Two real defects were caught this way and fixed (see below). The owner can still run true peer reviews by asking `@agent-security-engineer` and `@agent-qa-engineer` to review the commits listed at the end.
- `agent-builder` (Ada) did not run, so the agent, skill and knowledge files were **not** changed (`git diff` against the start shows no changes in `.claude/` or `knowledge/`). The skill updates the owner asked for are queued for Ada (see "Pending for agent-builder").

## Contribution by agent
| Agent | Real input used (source) | What it became in the build | Who did the work in this session |
|---|---|---|---|
| Marco, `orchestrator` | Owner's approved direction | Decision record DR-14…DR-39, conflicts C-01…C-22, wave plan, owner setup guide, this record, all commits | Marco |
| Theo, `software-architect` | Interview: guard-first Functions, RPCs without a secret key, tables, endpoints, folder layout, conflict list | `netlify/lib/guard.ts`, `supabase/migrations/*`, `/api/*` endpoints, folder layout, the C-12…C-18 fixes | Marco, implementing Theo's design |
| Skye, `open-meteo-integrator` | Interview: URL, fields, units, rules, cache/timeout/fallback, attribution; recorded Boca Raton fixture | `netlify/lib/weather.ts`, `/api/weather`, `tests/unit/weather.test.ts` (uses Skye's fixture) | Marco, implementing Skye's spec |
| Ingrid, `security-engineer` | Interview: T-H1, T-H2, T-M1…T-M4, four-layer AI caps, kill switches, env var list, path limits; `path-policy` example | `ai_reserve`/`ai_record_cost`, `session_age_seconds`, `claim_proposal_for_commit`, `netlify/lib/pathPolicy.ts`, CSP in `scripts/postbuild.mjs`, 54 SQL checks | Marco, implementing Ingrid's findings |
| Juno, `pwa-mobile-engineer` | Interview: manifest fields, SW allow-list, update banner, kill switch, install UX, budgets; `sw-routing` example | `src/sw/*`, `public/manifest.webmanifest`, `public/offline.html`, `InstallSheet`, e2e offline test | Marco, implementing Juno's spec |
| Dax, `supabase-auth-engineer` | Knowledge examples: profiles migration, promote script, JWT verification | Migration 100, `promote-super-admin.sql`, `netlify/lib/auth.ts` (`jose`), sign-in pages | Marco, from Dax's examples (Dax not interviewed) |
| Atlas, `agent-console-engineer` | Knowledge examples: chat handler, atomic commit, model map | `netlify/lib/agentChat.ts`, `agentApprove.ts`, `github.ts`, Agents page | Marco, from Atlas's examples |
| Sable, `ui-designer-apple-liquid-glass` | Knowledge: tokens structure, glass fallbacks, contrast test method | `src/styles/tokens.css` (forest green / cream / gold, DR-15), contrast test | Marco, using Sable's method (new palette not reviewed by Sable) |
| Wren, `ux-designer-apple-hig` | Knowledge: reorder-in-3-taps, sign-in and Agents access flows | Order again, signed-out checkout blocker, re-auth dialog, 44 px targets | Marco, from Wren's flows |
| Remy, `personalization-analytics-engineer` | Knowledge: recommendations post-processor, KPI formulas | `recommendRules.ts`, `/api/recommend`, `business_kpis`, automation suggestions | Marco, from Remy's examples |
| Nova, `netlify-engineer` | Knowledge: reference `netlify.toml`/`_headers`, rate-limit rules, credits | `netlify.toml`, generated `_headers`, rate limits on the two AI routes, `check:functions` | Marco, from Nova's examples |
| Quinn, `qa-engineer` | Knowledge: release-gate checklist, Playwright reference, approve-flow mock | 125 Vitest, 9 Playwright (phones + axe + offline), 54 SQL checks | Marco, following Quinn's gate |
| Ada, `agent-builder` | Owner approvals of 2026-12-14 | Skills and knowledge aligned with the build (palette, recent sign-in, content-only path policy, wind cap, AI budget), commits `532fa34`, `aa966c8` | **Ran as a real subagent** (2 runs, 2026-12-14) |

## Defects found by the executable reviews
1. **Contrast (Sable's rule):** the light input border measured 2.74:1, below the 3:1 non-text minimum. It is now darkened to `#7A8B7F` (commit `09c7864`).
2. **Target size (Quinn's axe gate, WCAG 2.5.8):** stacked links on the Resources page were 20 px tall. They now have 44 px targets (commit `30fe7ab`).
3. **Test-harness ordering bug:** two SQL checks depended on the order Postgres evaluates `AND`. They were split so each check is deterministic (commit `dcf67bb`).

## Pending for agent-builder (Ada), to keep the team consistent with the decisions
- `slice-and-soul-design-system` skill + `tokens.md`: replace the brick-red palette with DR-15 forest green / cream / gold (source of truth now `src/styles/tokens.css`).
- `supabase-auth` skill: replace "recent sign-in (`iat` age)" with the DR-23 `auth.sessions` check (C-21).
- `secure-by-design/path-policy.md`: narrow the allow-list to `src/content/**/*.md|json` (DR-26, C-22).
- `knowledge/open-meteo-integrator/examples/delivery-rules.mjs`: remove `pauseScooters`, add the wind cap (DR-20, C-20).
- `ui-designer-apple-liquid-glass` persona line mentions "brick-oven warmth": update to the new palette.
- Re-run `python3 scripts/validate-team.py` afterwards.

## Commits on this branch
`c8b7a65` decisions · `dcf67bb` database + SQL checks · `bcf7f05` app + functions · `19a40a6` PWA · `8b975ca` owner guide · `09c7864` unit tests · `30fe7ab` e2e tests · `4110bea` function check + README · plus the commit that adds this file.

## Real subagent runs across the project (2026-12-13 to 2026-12-14)
| When | Agent | What it did |
|---|---|---|
| 2026-12-13 | Theo, Skye, Ingrid, Juno | Step-10 interviews, run as real subagents; Ingrid and Juno reviewed the earlier answers (peer review) |
| 2026-12-13/14 | Marco (`orchestrator`) | Consolidated decisions and built the app; it had no tool to launch other experts, so it applied their specs itself (see above) |
| 2026-12-14 | Ada (`agent-builder`) | Two runs updating skills and knowledge; validator passed |
| 2026-12-14 | Main session | Bug fixes after deployment: OAuth error display, server Supabase settings, role lookup key fallback, Agents-page AI error messages |

Live Agents-page runs (guide §15) happen only on the deployed site and are recorded by the owner's screenshots.
