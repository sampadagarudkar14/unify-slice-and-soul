# Worked example 1: wave plan for "build Unify" (guide step 12)

> This is the plan Marco would run **when the owner says "build"**. The owner has since authorized the build (DR-14, supersedes DR-13); `docs/agent-contributions.md` records how it actually ran. The task graph is machine-checked: `wave-scheduler/unify-build-tasks.json` + `wave-scheduler/wave-scheduler.test.mjs` compute exactly the waves below (see `README.md` for the run).

## 0. Before wave 1 (Marco alone, no experts)
1. Restate the goal: an installable Unify PWA on Netlify with Supabase sign-in, Open-Meteo weather, personalised recommendations and the super-admin Agents page.
2. Read `docs/decisions.md`. Binding: DR-01 (Open-Meteo, non-commercial, CC BY 4.0 credit), DR-02 (Netlify Free, no purchases), DR-03 (Supabase email/password + Google, one `super_admin`), DR-05 (Approve commits to `main`), DR-06/07 (secrets only in Netlify), DR-09 (13 agents).
3. Open decisions that will block a wave if not settled: DR-08 (frontend stack: Vite + React + TS vs plain `public/`) blocks wave 3; DR-10 (path allow-list) blocks `build-console`; DR-07 spend-limit amount blocks the deploy checklist; DR-11/DR-12 (models per feature, payments) shape `build-recs`. Marco sends these to the owner first, with the owning expert's recommendation (see `routing-owner-decisions.md`).
4. Write the plan with `TodoWrite`: one line per task with owner, inputs, deliverable path, reviewer.

## Wave 1 — 8 experts in parallel (nothing depends on anyone)
| Task | Expert | Deliverable |
|---|---|---|
| `arch-plan` | `software-architect` (Theo) | Folder layout, data model, Function inventory, build order (`docs/architecture-plan.md`) |
| `threat-model` | `security-engineer` (Ingrid) | Threat model, path allow/deny policy, header set, rate/spend limits |
| `ux-flows` | `ux-designer-apple-hig` (Wren) | Ordering, sign-in, loyalty and Agents-page flows |
| `design-tokens` | `ui-designer-apple-liquid-glass` (Sable) | Tokens, glass surfaces with solid fallbacks, contrast checks |
| `weather-rules` | `open-meteo-integrator` (Skye) | Endpoints, variables, caching, attribution, ETA buffer rules |
| `auth-design` | `supabase-auth-engineer` (Dax) | `profiles.role`, RLS policies, token check for Functions |
| `kpi-spec` | `personalization-analytics-engineer` (Remy) | KPI formulas, events, consent, recommendation inputs |
| `test-strategy` | `qa-engineer` (Quinn) | Test pyramid, mocks for Claude/GitHub/Supabase/Open-Meteo, release gate |

Launch: one message with 8 `Agent` calls (well under the 20-subagent default).

## Wave 2 — 6 in parallel (each needs only wave-1 outputs)
| Task | Expert | Needs | Notes |
|---|---|---|---|
| `netlify-config` | `netlify-engineer` (Nova) | arch-plan, threat-model | `netlify.toml`, `_headers`, Function configs, 2 rate-limit rules, env-var list for the owner |
| `console-plan` | `agent-console-engineer` (Atlas) | arch-plan, threat-model, auth-design | Manifest, chat Function, `propose_change`, commit flow |
| `pwa-shell-plan` | `pwa-mobile-engineer` (Juno) | arch-plan, design-tokens | Manifest, service worker cache list, offline page |
| `review-ux-ui` | `ui-designer-apple-liquid-glass` (Sable) | ux-flows, design-tokens | Sable ↔ Wren cross-review (evaluator-optimizer) |
| `review-auth` | `security-engineer` (Ingrid) | auth-design, threat-model | Reviews Dax's RLS and token check |
| `build-recs` | `personalization-analytics-engineer` (Remy) | kpi-spec, arch-plan, auth-design | Recommendation and loyalty logic in Remy's own files |

## Wave 3 — 4 in parallel
| Task | Expert | Needs |
|---|---|---|
| `build-auth` | `supabase-auth-engineer` (Dax) | review-auth (approved) |
| `build-pwa` | `pwa-mobile-engineer` (Juno) | pwa-shell-plan, review-ux-ui |
| `build-weather` | `open-meteo-integrator` (Skye) | weather-rules, netlify-config |
| `review-console` | `security-engineer` (Ingrid) | console-plan, netlify-config |

## Wave 4 — 2 in parallel
| Task | Expert | Needs |
|---|---|---|
| `build-console` | `agent-console-engineer` (Atlas) | review-console (approved), build-auth (the token check exists) |
| `review-structure` | `software-architect` (Theo) | build-pwa, build-weather, build-recs, build-auth |

## Wave 5
| Task | Expert | Needs |
|---|---|---|
| `review-console-code` | `security-engineer` (Ingrid) | build-console — second look at the riskiest code (voting pattern with Quinn's gate) |

## Wave 6 — release gate
| Task | Expert | Needs |
|---|---|---|
| `release-gate` | `qa-engineer` (Quinn) | test-strategy, review-structure, review-console-code. Real-browser checks on phone viewports, offline, axe, Approve flow against mocks |

Then: Marco gives the owner the deploy checklist (guide §13: enter `ANTHROPIC_API_KEY` and `GITHUB_TOKEN` as secret values, Deploy Previews off), and plans the guide §15 demo change with Atlas + Quinn.

## Peer-review pairs used (from the `team-workflow` skill)
| Author | Reviewer(s) | Where in the plan |
|---|---|---|
| Dax (auth) | Ingrid, then Quinn | `review-auth`, `release-gate` |
| Atlas (Agents page) | Ingrid twice (plan and code), then Quinn | `review-console`, `review-console-code`, `release-gate` |
| Wren ↔ Sable | each other | `review-ux-ui` |
| Juno, Skye, Remy | Theo for structure | `review-structure` |
| Nova (headers, secrets config) | Ingrid | inside `review-console` (Nova's config is one of its inputs) |
| Everyone | Quinn | `release-gate` |

A "Block" from any reviewer stops the dependent tasks; Marco sends the finding back to the author with the evidence, then re-runs the review.

## Hand-offs (what Marco passes, never the whole transcript)
| From → to | What is passed |
|---|---|
| Theo → Nova, Atlas, Juno, Remy | Folder layout, Function names and paths, data model |
| Ingrid → Nova | Required headers, CSP, which Functions get the 2 rate-limit rules |
| Ingrid → Atlas | Path allow/deny-list, size limits, audit requirements |
| Dax → Atlas, Remy | How a Function verifies the token and reads `role` |
| Sable → Juno | Tokens and the solid fallbacks for non-glass browsers |
| Skye → Nova | Weather Function cache rules (Blobs, eventual consistency is fine) |
| Every expert → Marco | "Decisions for the owner" lists, merged into one list for the owner |

## File ownership (avoids parallel edit conflicts)
Juno: PWA shell, manifest, service worker. Dax: `supabase/` migrations and the shared auth helper. Skye: weather Function. Remy: recommendation Function and analytics module. Atlas: Agents page and its Functions. Nova: `netlify.toml`, `_headers`. Nobody but Ada edits `.claude/` or `knowledge/`.
