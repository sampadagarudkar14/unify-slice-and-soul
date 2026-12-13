# 00 — Methodology: "Build Any App With Your Own AI Agent Team"

> Project: **Unify** — AI-powered mobile PWA for **Slice & Soul** (FAU final project)
> Stage: **RESEARCH ONLY** — this document proposes an agent team; it does **not** create any files in `.claude/agents/`.
> Retrieval date for all sources: **2026-12-13**

Labels used:

| Label | Meaning |
|---|---|
| **VERIFIED FACT** | Stated on an official or credible page retrieved on 2026-12-13; link inline. |
| **PROPOSED** | Our interpretation or design proposal; not from the professor's source. |
| **ASSUMPTION** | Unverified premise that the instructor or owner should confirm. |

---

## 1. Summary

- **Source NOT found.** Web searches on 2026-12-13 for the exact phrase *"Build Any App With Your Own AI Agent Team"* and close variants ("build any app" + "AI agent team"; "your own AI agent team" + Claude Code; "build your own AI agent team") returned **no matching course page, article, video or GitHub repository** attributable to the professor. Results were only unrelated social-media posts, generic YouTube videos and vendor blogs with similar wording.
- Therefore this document gives a **PROPOSED interpretation** of the methodology, grounded in **official Claude Code subagent documentation** and **Anthropic's "Building effective agents"** guidance.
- **VERIFIED FACT:** Claude Code subagents are Markdown files with YAML frontmatter stored in `.claude/agents/` (project) or `~/.claude/agents/` (user); each runs in its own context window with its own system prompt, tool access and model ([Claude Code docs — subagents](https://code.claude.com/docs/en/sub-agents)).
- Proposed lifecycle: **Research → Define agent team → Plan → Build incrementally → Test → Review → Deploy → Iterate.** The current deliverable (docs/00–11) completes the Research stage.
- Eleven candidate agent roles are proposed for the **next** stage, each with model tier, personality, tool scope and knowledge sources mapped to `docs/01–11`.
- The instructor should confirm or supply the actual methodology so this interpretation can be corrected.

---

## 2. Verified facts (inline source links)

### 2.1 Search for the professor's source

| Query tried (2026-12-13) | Result |
|---|---|
| `"Build Any App With Your Own AI Agent Team"` (exact) | No web results |
| `"Build Any App" "AI Agent Team" Claude Code subagents course` | One unrelated podcast index page |
| `build any app with your own AI agent team` | Generic results (MindStudio, Zapier, YouTube "How to Build Your Own AI Agent Team From Scratch"); none matching the title or an FAU course |
| `"your own AI agent team" Claude Code .claude/agents build app professor` | Social posts and vendor blogs using similar phrasing; none matching |

- **VERIFIED FACT (negative):** No public source for the exact title was found with the tools available. It may be a private course module (e.g., Canvas), a lecture, or a recently published video not yet indexed.

### 2.2 Official Claude Code subagent guidance

From [Create custom subagents — Claude Code Docs](https://code.claude.com/docs/en/sub-agents):

- **VERIFIED FACT:** "Subagents are specialized AI assistants that handle specific types of tasks… Each subagent runs in its own context window with a custom system prompt, specific tool access, and your permission rules."
- **VERIFIED FACT:** Stated benefits: preserve context, enforce constraints by limiting tools, reuse configurations, specialize behavior, and control costs "by routing tasks to faster, lower-cost models like Haiku."
- **VERIFIED FACT:** "Claude uses each subagent's description to decide when to delegate tasks" — keep descriptions short; put detail in the system prompt. Combined descriptions over 15,000 tokens trigger a startup warning.
- **VERIFIED FACT:** Project subagents live in `.claude/agents/` and should be checked into version control "so your team can use and improve them collaboratively." User subagents live in `~/.claude/agents/`.
- **VERIFIED FACT:** Only `name` and `description` frontmatter fields are required; optional fields include `tools`, `disallowedTools`, `model`, `permissionMode`, `mcpServers`, `hooks`, `maxTurns`, `skills`, `memory`, `effort`, `background`, `isolation`.
- **VERIFIED FACT:** `model` accepts aliases (`sonnet`, `opus`, `haiku`, `fable`), a full model ID, or `inherit`.
- **VERIFIED FACT:** A `memory` scope of `project` stores agent knowledge in `.claude/agent-memory/<agent>/` and is "the recommended default scope."
- **VERIFIED FACT:** Claude Code also offers **agent teams** (coordinated sessions Claude spawns and supervises) and subagent definitions can be reused as teammates ([agent teams](https://code.claude.com/docs/en/agent-teams), linked from the subagents page).
- **VERIFIED FACT:** A read-only reviewer can be enforced by omitting write tools (e.g., `tools: Read, Glob, Grep`), as in the docs' `code-reviewer` example.

### 2.3 Anthropic agent design guidance

From [Building effective agents — Anthropic](https://www.anthropic.com/research/building-effective-agents):

- **VERIFIED FACT:** *Orchestrator-workers*: "a central LLM dynamically breaks down tasks, delegates them to worker LLMs, and synthesizes their results"; well-suited to coding tasks that change multiple files.
- **VERIFIED FACT:** *Evaluator-optimizer*: "one LLM call generates a response while another provides evaluation and feedback in a loop"; effective when there are clear evaluation criteria.
- **VERIFIED FACT:** Anthropic frames the guiding idea as finding the simplest solution possible and only increasing complexity when needed (as summarised in [Harness design for long-running apps](https://www.anthropic.com/research/harness-design-long-running-apps)).

---

## 3. Proposed approach

### 3.1 Proposed lifecycle (interpretation, PROPOSED)

| # | Stage | Goal | Output | Main agents (Section 3.2) | Gate |
|---|---|---|---|---|---|
| 1 | Research | Gather verified facts on APIs, platforms, business | `docs/00–11` (this set) | Main session + research subagents | Owner/instructor review |
| 2 | Define agent team | Write `.claude/agents/*.md` with narrow roles | Agent files + `CLAUDE.md` | Main session | Owner approves roster |
| 3 | Plan | Architecture, data model, backlog, acceptance criteria | Plan doc, issues | product-analyst, architect roles | Owner approves plan |
| 4 | Build incrementally | Small vertical slices (menu → cart → auth → orders → loyalty → AI → weather → console) | PRs per slice | frontend, api, data, ai engineers | Each slice tested |
| 5 | Test | Unit, integration, accessibility, performance | Test reports | qa-test-engineer, ux-accessibility | Thresholds met |
| 6 | Review | Security and code review (read-only agents) | Review findings | security-reviewer, code review | No high-severity issues |
| 7 | Deploy | Netlify preview → production | Deployed PWA | devops-netlify | Owner approves release |
| 8 | Iterate | Measure KPIs, refine | KPI report, backlog | growth-retention, weather-ops | Monthly review |

Pattern mapping (PROPOSED): the main Claude Code session acts as the **orchestrator**; builder agents are **workers**; reviewer/QA agents form an **evaluator-optimizer** loop with builders. A human (student team / owner) has final approval at every gate.

### 3.2 Candidate agent roles for the NEXT stage (PROPOSED — do not create yet)

Model tier guidance (PROPOSED): **opus** for reasoning-heavy design/review; **sonnet** for most implementation; **haiku** for narrow, high-volume or lookup tasks. Exact choices are an owner/instructor decision (cost vs quality).

| # | Proposed `name` | Model tier | Personality | Tool scope (proposed) | Knowledge sources |
|---|---|---|---|---|---|
| 1 | `product-business-analyst` | opus | Skeptical, metrics-first; insists on labelling facts vs assumptions | Read, Grep, Glob, WebSearch | `11-business-model.md`, `07-architecture.md`, `10-…analytics.md` |
| 2 | `ux-accessibility-designer` | sonnet | Empathetic, standards-driven (WCAG); mobile-first | Read, Edit, Write | `10-accessibility-performance-testing-analytics.md`, `02-pwa-mdn.md` |
| 3 | `frontend-pwa-engineer` | sonnet | Pragmatic, performance-conscious, small commits | Read, Edit, Write, Bash | `02-pwa-mdn.md`, `07-architecture.md`, `10-…md` |
| 4 | `serverless-api-engineer` | sonnet | Defensive coder; validates every input | Read, Edit, Write, Bash | `03-netlify-platform.md`, `07-architecture.md`, `09-security.md` |
| 5 | `data-supabase-engineer` | sonnet | Careful with schemas, migrations and RLS | Read, Edit, Write, Bash | `06-supabase-auth.md`, `09-security.md`, `07-architecture.md` |
| 6 | `ai-claude-integration-engineer` | opus | Precise about prompts, cost and safety guardrails | Read, Edit, Write, Bash | `04-claude-api.md`, `08-agent-console.md`, `11-business-model.md` |
| 7 | `security-reviewer` | opus | Adversarial, read-only, evidence-based | Read, Grep, Glob (no write) | `09-security.md`, `06-supabase-auth.md`, `03-netlify-platform.md`, `05-github-rest-api.md` |
| 8 | `qa-test-engineer` | sonnet | Methodical; writes failing test first | Read, Edit, Write, Bash | `10-…testing…md`, `07-architecture.md` |
| 9 | `devops-netlify-deployer` | haiku (escalate to sonnet if complex) | Cautious, checklist-driven; never deploys to prod without approval | Read, Bash | `03-netlify-platform.md`, `05-github-rest-api.md`, `09-security.md` |
| 10 | `weather-delivery-ops-analyst` | haiku | Operational, concise; flags uncertainty | Read, Grep, WebFetch | `01-open-meteo-weather-api.md`, `11-business-model.md` |
| 11 | `growth-retention-analyst` | sonnet | Experiment-minded; reports KPI deltas with caveats | Read, Grep, Glob | `11-business-model.md`, `10-…analytics.md`, `08-agent-console.md` |

Coordination roles: the main session plans and delegates; `00-methodology-agent-team.md` (this file) is a shared knowledge source for all agents.

### 3.3 Proposed agent file template (illustrative only — not created)

```markdown
---
name: security-reviewer
description: Read-only security review of PRs touching auth, Supabase RLS, Netlify functions or secrets. Use after code changes.
tools: Read, Grep, Glob
model: opus
memory: project
---
You are the Unify security reviewer. Read docs/09-security.md and docs/06-supabase-auth.md first.
Report findings with file:line evidence and severity. Never edit files.
```

### 3.4 Working conventions (PROPOSED)

- One agent = one job; short `description`, detailed system prompt (per docs guidance).
- Reviewers are read-only; builders cannot deploy; only `devops-netlify-deployer` runs deploy commands, and only after human approval.
- Agents hand off via files in the repo (docs, plans, test reports) so humans can audit them.
- Every agent must label outputs VERIFIED / PROPOSED / ASSUMPTION, consistent with the research docs.
- Agent files are committed to git so the team (and instructor) can review changes.

---

## 4. Recommendations

1. **Ask the professor for the original source** (slides, Canvas page, video link) and reconcile this interpretation before Stage 2.
2. Start with **5–6 agents**, not 11: product-analyst, frontend-pwa, serverless-api, data-supabase, security-reviewer, qa-test. Add the others when their work begins (simplest-first principle from Anthropic guidance).
3. Keep reviewers **read-only** and on a stronger model; keep narrow lookup roles on Haiku to control cost.
4. Use `memory: project` so agents accumulate project knowledge in version control.
5. Define acceptance criteria per stage (accessibility score, test pass rate, no high-severity security findings) so the evaluator loop has clear criteria.
6. Record each agent run's outcome briefly in a changelog to demonstrate the methodology in the final presentation.

---

## 5. Limitations

- The professor's actual methodology was **not found**; stages and roles here are an interpretation and may diverge from course expectations.
- Claude Code features (agent teams, memory, model aliases) evolve quickly; frontmatter fields listed were accurate on 2026-12-13 only.
- Model tier recommendations are heuristics, not benchmarked for this project.
- Costs of running multiple agents were not estimated here (see `04-claude-api.md` for API pricing).

---

## 6. Risks (with mitigation)

| Risk | Impact | Mitigation |
|---|---|---|
| Interpretation differs from professor's method | Grade/expectation mismatch | Confirm with instructor before creating agents |
| Too many agents → overlapping responsibilities | Confusing delegation, wasted tokens | Start small; unique, non-overlapping descriptions |
| Correlated mistakes across agents | Same wrong assumption propagates | Human approval gates; reviewers check against sources |
| Agents with broad tools cause damage (e.g., deleting files, deploying) | Data loss, unintended release | Least-privilege `tools`, `disallowedTools`, permission rules, deploy only with approval |
| Secret leakage via agent prompts or logs | Security breach | Secrets only in Netlify/Supabase env vars; security-reviewer checks (see `09-security.md`) |
| Usage cost overrun | Budget exceeded | Haiku for narrow tasks; cap `maxTurns`; monitor usage |
| Outdated docs used as agent knowledge | Wrong implementation | Re-verify sources at each stage; keep retrieval dates |

---

## 7. Decisions requiring owner / instructor approval

1. Confirm or provide the official "Build Any App With Your Own AI Agent Team" methodology.
2. Approve the lifecycle stages and approval gates in Section 3.1.
3. Approve the initial agent roster (recommended 5–6) and model tiers.
4. Approve tool permissions per agent, especially Bash and deploy rights.
5. Approve whether agent memory is committed to the repository.
6. Approve budget limits for Claude usage during build.

---

## 8. Sources

| Title | URL | Retrieved |
|---|---|---|
| Create custom subagents — Claude Code Docs | https://code.claude.com/docs/en/sub-agents | 2026-12-13 |
| Agent teams — Claude Code Docs (linked from subagents page) | https://code.claude.com/docs/en/agent-teams | 2026-12-13 |
| Building effective agents — Anthropic | https://www.anthropic.com/research/building-effective-agents | 2026-12-13 |
| Harness design for long-running apps — Anthropic | https://www.anthropic.com/research/harness-design-long-running-apps | 2026-12-13 |
| Search result (unrelated, similar wording): How to Build Your Own AI Agent Team From Scratch (YouTube) | https://www.youtube.com/watch?v=0nU4lQnnSz0 | 2026-12-13 |
| Search result (unrelated, similar wording): How to build a team of AI agents in Claude Code — GritAI Studio | https://www.gritai.studio/blog/graph-engineering-with-claude-code | 2026-12-13 |
