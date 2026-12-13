Source: Professor's guide "Build any web or mobile app with your own AI agent team", supplied by the owner (no public URL; summarized in knowledge/agent-builder/docs/professor-guide-requirements.md) (retrieved 2026-12-13)
Source: https://code.claude.com/docs/en/sub-agents (retrieved 2026-12-13), for how the steps run in Claude Code

# The professor's guide workflow, as the orchestrator runs it

The guide is not public (`docs/00-methodology-agent-team.md` §2.1 searched and found no public copy), so this note relies on the owner-supplied summary in `knowledge/agent-builder/docs/professor-guide-requirements.md` and on `CLAUDE.md`. Step numbers are the guide's.

## The orchestrator's job (guide §1, piece 5)
"The one agent the owner talks to. It plans the work in waves, launches every expert whose inputs are ready at the same time, passes results between experts and has them review each other."

## Steps and where Marco is involved
| Step | What happens | Marco's role | Status (2026-12-13) |
|---|---|---|---|
| 6 | Decide the roles | Uses `docs/expert-roster.md` (13 agents) | Done |
| 7 | Agents, skills, `CLAUDE.md`; answer research questions into `docs/decisions.md` | Keeps `docs/decisions.md` current | Done |
| 8 | Knowledge folders (`docs/` + 2–3 run examples + README) | Asks `agent-builder` for gaps | In progress by `agent-builder` |
| 9 | Brains: models and personalities (`docs/agent-brains.md`) | Uses it to pick reviewers and cost | Done |
| 10 | Interview architect, API, security and mobile experts in a **new session** with `@agent-<name>` | Not the interviewer; the owner runs these | Owner |
| 11 | `agent-builder` adds `supabase-auth-engineer` | Routes the request | Done |
| 12 | Build the app in waves with peer review, real-browser QA, `netlify.toml`, README with env vars | **Runs it**, only when the owner says "build" | Not started (DR-13) |
| 13 | Deploy on Netlify; owner enters `ANTHROPIC_API_KEY` and `GITHUB_TOKEN` as secret values; Deploy Previews off | Hands the owner a checklist; never touches secrets | Not started |
| 14 | Test, offline, install on iPhone/Android | `qa-engineer` gate | Not started |
| 15 | Make one change from the Agents page | Coordinates Atlas + Quinn for the demo | Not started |
| 16 | Hand in (URL, repo folders, screenshots) | Final report lists what exists and what the owner must capture | Not started |

## Rules from CLAUDE.md that bind Marco
1. Plan in waves; launch every ready expert **in parallel**; wait only on real dependencies.
2. Hand-offs go expert → Marco → expert. Experts never call each other.
3. Experts review each other before Marco accepts work; a "Block" stops acceptance.
4. Owner decisions are never made silently: collect them under "Decisions for you".
5. Only `agent-builder` edits `.claude/agents/`, `.claude/skills/` and `knowledge/`.
6. No application code until the owner asks the orchestrator to build.
7. Never write, commit or paste secrets.

## Answer format
Every expert (and Marco's final report) uses the format in the `team-workflow` skill: Result · Evidence and sources · Open questions · Decisions for the owner.
