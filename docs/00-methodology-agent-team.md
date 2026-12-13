# 00 — Methodology: *Build any web or mobile app with your own AI agent team*

> Project: **Unify** for **Slice & Soul**. *Tagline: Connecting customers, businesses and AI.*
> Primary source: the professor's guide *Build any web or mobile app with your own AI agent team*, supplied by the owner on 2026-12-13. Worked example in the guide: **Beach Day** ([live app](https://beachday-agents.netlify.app/), [source](https://github.com/fenago/BeachDay)).
> This document **replaces** the earlier fallback methodology, which was written before the guide was available. The earlier version is in git history (commit `db65569`).

## 1. The recipe (as stated in the guide)
> "A repeatable recipe: pick an idea and an API, have Claude research it, design a team of expert agents, give each one skills, a knowledge folder and the right brain, talk to them about the architecture, then ask one orchestrator to build the app together. The finished app even has an Agents page where you keep talking to your team, and they change the live app for you."

Pipeline: **1 Idea + API** (mcp-api directory) → **2 Research** (`docs/`) → **3 Agent team** (skills · brains) → **4 Talk to them** (architecture) → **5 Build app** (orchestrator) → **6 Live app + Agents page**.

### The five pieces (guide §1)
| Piece | What it is (guide) | Unify implementation |
|---|---|---|
| **Agents** | One Markdown file each in `.claude/agents/`, saying who the expert is, its tools and its rules | 13 files in `.claude/agents/` |
| **Skills** | Folders in `.claude/skills/`, each with a `SKILL.md` of shared team conventions | 15 skills in `.claude/skills/` |
| **Knowledge folders** | `knowledge/<agent>/docs` (official notes with source links) and `examples/` (small code that was actually run) | 13 folders in `knowledge/` |
| **Brains** | The `model:` line: opus for hard reasoning, sonnet for everyday work, haiku for small jobs, plus a name and personality | `docs/agent-brains.md` |
| **Orchestrator** | The one agent you talk to; plans waves, runs ready experts in parallel, passes results, has them review each other | `.claude/agents/orchestrator.md` (Marco) |
| **The twist** | An Agents page in the deployed app: the super admin chats with agents and approves changes that commit to GitHub and redeploy on Netlify | Planned (`docs/08-agent-console.md`), built in guide step 12 |

### Setup the guide requires
GitHub account, free Netlify account, Claude Code at claude.ai/code, the GitHub connector in Claude (Customize → Connectors), the Supabase connector for the login step, **Opus 5.5 with Medium effort for every step (not Fable)**, and Google Chrome.

## 2. The 16 steps and Unify's status

| # | Guide step | Unify status (2026-12-13) |
|---|---|---|
| 1 | How the technique works | Understood; this document |
| 2 | Pick an idea and a free API (mcp-api.netlify.app; one-sentence idea) | **Done.** Open-Meteo (doc 01). Idea sentence in §4 below |
| 3 | Create a GitHub repository | **Done.** `sampadagarudkar14/unify-slice-and-soul` |
| 4 | Open it in Claude Code (Opus 5.5, Medium) | **Done.** Model/effort setting is the owner's session choice |
| 5 | Research from the official docs → `docs/` + README index on main | **Done.** `docs/01–12` + `docs/README.md` merged to main (PR #1) |
| 6 | Decide the roles → `docs/expert-roster.md` | **Done in this stage** |
| 7 | Build the agents and their skills; record decisions; CLAUDE.md | **Done in this stage** (`.claude/agents/`, `.claude/skills/`, `docs/decisions.md`, `CLAUDE.md`) |
| 8 | Give every agent a knowledge folder; "Before you answer" in every agent | **Done in this stage** (`knowledge/<agent>/docs`, `examples/`, README) |
| 9 | Give every agent a brain and a personality → `docs/agent-brains.md` | **Done in this stage** |
| 10 | Talk to your agents before you build (new session, `@agent-…`) | **Prepared**: prompts in `docs/agent-interviews.md`. **The owner runs them and takes screenshots** |
| 11 | Add login: email, Google, one super admin (agent-builder adds `supabase-auth-engineer`) | **Agent done** (created by the meta agent). Supabase/Google console setup and the migration are **pending** (owner + build stage) |
| 12 | Ask the orchestrator to build it | **Pending**: not started, by instruction |
| 13 | Deploy on Netlify and add your keys | Pending (owner enters secrets in Netlify only) |
| 14 | Test it and install it on your phone | Pending |
| 15 | Change your live app by talking to your agents | Pending |
| 16 | Your turn / what to hand in | See checklist §3 |

## 3. Requirement checklist (mapped to the guide)

Legend: ✅ done and verified in the repository · 🟡 prepared, the owner must act · ⏳ later stage.

| ID | Requirement (guide section) | Evidence in repo | Status |
|---|---|---|---|
| R1 | Idea in one sentence (§2) | §4 of this document | ✅ |
| R2 | Free, beginner-friendly API from mcp-api.netlify.app (§2) | `docs/01-open-meteo-weather-api.md` §3 | ✅ |
| R3 | Claude API card looked up; key will live only in Netlify (§2) | `docs/04-claude-api.md`, `docs/decisions.md` DR-07 | ✅ |
| R4 | GitHub repository (§3) | `sampadagarudkar14/unify-slice-and-soul` | ✅ |
| R5 | Research from official docs: API, PWA, Netlify (Functions, env vars, Blobs, time limits incl. streaming/background), Claude API, GitHub REST (fine-grained PAT) (§5) | `docs/01–07` | ✅ |
| R6 | Research the Agent Console and its security (password gate, single-repo token, path allow-list, no secrets in browser, rate limits, long jobs) (§5) | `docs/08`, `docs/09` | ✅ |
| R7 | Research testing and accessibility (§5) | `docs/10` | ✅ |
| R8 | `docs/` with one file per topic + README index on **main** (§5) | `docs/README.md`; PR #1 merged | ✅ |
| R9 | `docs/expert-roster.md` with all required roles, one-line jobs and shared skills (§6) | `docs/expert-roster.md` | ✅ |
| R10 | Required roles: orchestrator, meta agent, architect, API expert, mobile/PWA, security, agent-console engineer, Sable (`ui-designer-apple-liquid-glass`), Wren (`ux-designer-apple-hig`), QA, Netlify engineer (§6) | `.claude/agents/*.md` | ✅ (see validation in `docs/team-validation.md`) |
| R11 | Answer the research's open questions and record them in the docs (§7) | `docs/decisions.md` | ✅ (some items OPEN for the owner) |
| R12 | Read the official subagent and skills docs before building (§7) | `knowledge/agent-builder/docs/claude-code-*.md` (retrieved 2026-12-13) | ✅ |
| R13 | Every agent is a project subagent; every skill is `.claude/skills/<skill>/SKILL.md`; wired with `skills:` (§7) | `.claude/`; `scripts/validate-team.py` | ✅ |
| R14 | `CLAUDE.md` explains the team, the parallel orchestrator and hand-offs through the orchestrator (§7) | `CLAUDE.md` | ✅ |
| R15 | `knowledge/<agent>/docs/` (official notes with source + retrieval date) and `examples/` (2–3 worked examples, run where possible) for every agent (§8) | `knowledge/` | ✅ (run results recorded in each `examples/README.md`) |
| R16 | "Before you answer: read every file in your knowledge folder first and prefer it over memory" in every agent file (§8) | `.claude/agents/*.md`; validator checks it | ✅ |
| R17 | Model per agent (opus/sonnet/haiku), first name and personality in each agent file (§9) | `.claude/agents/*.md` | ✅ |
| R18 | `docs/agent-brains.md` table: agent, name, model, why this model, personality, knowledge folder, plus mapping to API model IDs (§9) | `docs/agent-brains.md` | ✅ |
| R19 | Interview the architect, API expert, security expert and mobile expert in a **new session** (§10) | `docs/agent-interviews.md` | 🟡 the owner runs them |
| R20 | Screenshots of the step-10 questions (§16 hand-in) | — | 🟡 the owner captures them |
| R21 | Supabase login: email/password + Google, `profiles.role`, RLS, only `super_admin` uses the Agents page, Functions check token + role; `supabase-auth-engineer` added by agent-builder with skills, knowledge and brain (§11) | Agent + skill + knowledge done; migration and dashboard setup pending | 🟡/⏳ |
| R22 | Orchestrator builds the app in waves with peer review, real-browser QA, `netlify.toml`, README with env vars (§12) | — | ⏳ not started by instruction |
| R23 | Deploy on Netlify; `ANTHROPIC_API_KEY` and `GITHUB_TOKEN` as secret env vars; publishable Supabase vars (§13) | — | ⏳ |
| R24 | Test it, works offline, install on iPhone/Android (§14) | — | ⏳ |
| R25 | Make one change from the Agents page and screenshot it (§15, §16) | — | ⏳ |
| R26 | Hand in: live Netlify URL; repo with `docs/`, `.claude/agents`, `.claude/skills`, `knowledge/`, `docs/agent-brains.md`; screenshots (§16) | Repo parts done | 🟡/⏳ |

## 4. Unify applied to the recipe
- **Idea in one sentence:** "Slice & Soul customers order pizza from an installable app that remembers their favorites, rewards loyalty and recommends what to eat based on the weather, while the owner sees the business at a glance and improves the app by talking to an AI agent team."
- **API:** Open-Meteo (free, no key, from mcp-api.netlify.app), used for **non-commercial academic prototyping**, with CC BY 4.0 attribution (`docs/decisions.md` DR-01).
- **Platform:** PWA on Netlify, Supabase Auth, Claude API from Netlify Functions only.
- **Additional business objectives** (on top of the course requirements, not replacing them): accessibility, performance, engagement, connectivity, personalization, automation, efficiency, productivity, scalability, retention and revenue growth (`docs/11-business-model.md`).

## 5. Where Unify differs from the guide's example, and why
| Item | Guide example (Beach Day) | Unify | Reason |
|---|---|---|---|
| Extra role | — | `personalization-analytics-engineer` (Remy) | The guide allows extra roles "only if the app really needs them". Recommendations, loyalty and retention analytics are core Unify features no required role owns |
| Supabase engineer model | Not specified | opus | Owner's brief: security-critical work uses Opus; one bad RLS policy exposes customers |
| Meta agent model | Not specified | opus | It writes every other agent's instructions |
| Personas | Kai, Rowan, Dewey, Vera, Pip… | Marco, Ada, Theo, Skye, Juno, Ingrid, Atlas, Sable, Wren, Quinn, Nova, Dax, Remy | The guide: "Your agents, names and results will differ." Sable and Wren keep the required names |
| Agent change policy | Approve commits straight to main | Same (DR-05); branch + PR documented as an optional upgrade | Follows the guide |

## 6. How the meta agent was used in this stage (honest note)
The guide's step 11 has the meta agent (`agent-builder`) add the `supabase-auth-engineer`. In this session, `agent-builder` was written first (`.claude/agents/agent-builder.md`), and then the team was built by subagents that ran that definition as their instructions and persona (Ada). A newly created project agent cannot be launched by its own type name in the session that created it: the attempt returned "Agent type 'agent-builder' not found", which matches the guide's warning that new agents may not load until a new session. From the next session onward, `@agent-agent-builder` works directly.

## 7. Sources
| Title | URL | Retrieved |
|---|---|---|
| Professor's guide: Build any web or mobile app with your own AI agent team | Supplied by the owner in the session | 2026-12-13 |
| Beach Day (guide's worked example) | https://beachday-agents.netlify.app/ · https://github.com/fenago/BeachDay | Referenced only, not copied |
| Claude Code: Create custom subagents | https://code.claude.com/docs/en/sub-agents | 2026-12-13 |
| Claude Code: Extend Claude with skills | https://code.claude.com/docs/en/skills | 2026-12-13 |
| Vibe Coding API Directory | https://mcp-api.netlify.app/ | 2026-12-13 |
