# Expert Roster — Unify for Slice & Soul

> Guide step 6, "Decide the roles", from the professor's *Build any web or mobile app with your own AI agent team*. Prepared 2026-12-13.
> **Decision:** Unify is a PWA on Netlify. It has a static front end, Netlify Functions for the Claude, GitHub and Open-Meteo calls, Supabase Auth and Postgres, and no other servers (see `docs/07-architecture.md`, `docs/decisions.md`).

The guide requires these roles for every app: an orchestrator, a meta agent, a software architect, an API integration expert, a mobile/PWA expert, a security expert, an agent-console engineer, the Apple-style UI designer **Sable**, the Apple-style UX designer **Wren**, a QA engineer and a Netlify engineer. Step 11 then adds a **Supabase auth engineer**, which the meta agent (`agent-builder`) creates. The guide also says to add other roles "only if an app like this really needs them". Unify needs exactly one more: personalization, loyalty and retention analytics are core Unify features with no owner among the required roles.

## Roster (13 agents)

| # | Agent (file in `.claude/agents/`) | Persona | Required by guide? | One-line job |
|---|---|---|---|---|
| 1 | `orchestrator` | Marco | Yes | Runs the team: plans work in waves, launches every ready expert in parallel, passes results between them, arranges peer reviews and reports back to the owner. |
| 2 | `agent-builder` (meta agent) | Ada | Yes | Builds, audits and improves agents, skills and knowledge folders, following the official Claude Code docs. |
| 3 | `software-architect` | Theo | Yes | Owns the overall design (static PWA + Netlify Functions + Supabase), folder layout, data model, interfaces and build plan. |
| 4 | `open-meteo-integrator` (API integration expert) | Skye | Yes | Owns every Open-Meteo call: endpoints, fields, units, time zones, caching, attribution, and weather-aware delivery and recommendation rules. |
| 5 | `pwa-mobile-engineer` | Juno | Yes | Makes Unify installable and fast on iPhone and Android: manifest, service worker, offline fallback, mobile layout. |
| 6 | `security-engineer` | Ingrid | Yes | Treats every input as hostile. Owns authorization, secrets, rate and spend limits, the path allow-list and threat reviews. |
| 7 | `agent-console-engineer` | Atlas | Yes | Builds the Agents page: agent manifest, chat through a Netlify Function calling the Claude API, diff proposals, and Approve → GitHub commit → Netlify redeploy. |
| 8 | `ui-designer-apple-liquid-glass` | **Sable** | Yes (named persona) | Owns the look: an Apple "Liquid Glass"-inspired visual system adapted to the Slice & Soul brand, with readable contrast. |
| 9 | `ux-designer-apple-hig` | **Wren** | Yes (named persona) | Owns the flows: ordering, sign-in, loyalty and the Agents page, following Apple's Human Interface Guidelines and WCAG 2.2 AA. |
| 10 | `qa-engineer` | Quinn | Yes | Release gate: unit, integration, Playwright end-to-end, phone layouts, offline, accessibility scans, and the Approve flow against mocks. |
| 11 | `netlify-engineer` | Nova | Yes | Owns `netlify.toml`, Functions configuration, environment variables, headers, Blobs, time limits, credits and deploys. |
| 12 | `supabase-auth-engineer` | Dax | Yes (guide step 11, created by `agent-builder`) | Email/password and Google sign-in, `profiles` with a role column, row-level security, the single `super_admin`, and server-side token checks. |
| 13 | `personalization-analytics-engineer` | Remy | Added (Unify-specific) | Personalized recommendations, loyalty rules, order history insights and retention/revenue KPIs (AOV, repeat rate, cohorts, RFM, CLV), all from first-party data. |

**Not added (on purpose):** a haiku link-checker, a separate accessibility tester and a payments engineer. Accessibility is shared by Wren, Sable and Quinn. Payments are out of scope until the owner decides (see `docs/decisions.md`). The orchestrator can ask `agent-builder` to add any of these later.

## Shared skills (`.claude/skills/<skill>/SKILL.md`)

| Skill | What it standardizes | Agents that share it |
|---|---|---|
| `unify-product-context` | The Unify concept, features, business objectives, KPIs and decisions | orchestrator, software-architect, ux-designer-apple-hig, personalization-analytics-engineer, agent-builder |
| `team-workflow` | Waves, parallel launches, hand-offs through the orchestrator, peer review, escalating decisions to the owner | orchestrator, agent-builder, software-architect, qa-engineer |
| `agent-authoring` | How we write agents, skills and knowledge folders (official frontmatter, "Before you answer" rule) | agent-builder, orchestrator |
| `open-meteo-api` | How we call Open-Meteo: endpoints, parameters, units, caching, attribution, non-commercial academic use | open-meteo-integrator, software-architect, personalization-analytics-engineer |
| `pwa-offline-install` | Manifest, service worker cache allow-list, offline fallback, iOS/Android install | pwa-mobile-engineer, qa-engineer, ux-designer-apple-hig |
| `netlify-serverless-patterns` | Function syntax, 60 s / 15 min limits, environment variables, Blobs, headers, `netlify.toml` | netlify-engineer, software-architect, agent-console-engineer, open-meteo-integrator |
| `claude-api-integration` | Server-side Messages API, model mapping, streaming, strict tool use, token budgets | agent-console-engineer, personalization-analytics-engineer, security-engineer |
| `github-commit-flow` | Fine-grained token, read/update contents, atomic commits, Approve → commit → redeploy | agent-console-engineer, security-engineer, netlify-engineer |
| `secure-by-design` | Server-side authorization, secrets, path allow-list, rate and spend limits, OWASP web + LLM | security-engineer, software-architect, agent-console-engineer, supabase-auth-engineer, netlify-engineer |
| `supabase-auth` | Email/password, Google OAuth, `profiles.role`, RLS, verifying tokens in functions | supabase-auth-engineer, security-engineer, software-architect, agent-console-engineer |
| `accessibility-wcag` | WCAG 2.2 AA rules we enforce (contrast, target size, focus, labels) | ui-designer-apple-liquid-glass, ux-designer-apple-hig, qa-engineer, pwa-mobile-engineer |
| `slice-and-soul-design-system` | Design tokens, Liquid Glass surfaces with fallbacks, typography, components | ui-designer-apple-liquid-glass, ux-designer-apple-hig, pwa-mobile-engineer |
| `testing-standards` | Test pyramid, Vitest/Playwright/axe conventions, mocks for GitHub/Supabase/Claude/Open-Meteo, release gate | qa-engineer, pwa-mobile-engineer, open-meteo-integrator, agent-console-engineer |
| `retention-analytics` | KPI definitions and formulas, cohorts, RFM, privacy-friendly first-party analytics | personalization-analytics-engineer, ux-designer-apple-hig |
| `git-commit-conventions` | Commit messages, what never gets committed, branch rules | orchestrator, netlify-engineer, agent-console-engineer |

Every agent file lists its skills in the `skills:` frontmatter field, and its knowledge lives in `knowledge/<agent-name>/` (`docs/` + `examples/`). Models and personalities are listed in `docs/agent-brains.md`.
