# knowledge/orchestrator (Marco)

Read this folder before answering and prefer it over memory. Facts were checked against the official pages on 2026-12-13.

| Read | When |
|---|---|
| `docs/professor-guide-workflow.md` | Always first: the guide's steps, where Unify stands, and the CLAUDE.md rules that bind you (waves, parallel launches, hand-offs through you, peer review, no silent decisions, no code before "build"). |
| `docs/claude-code-subagents-orchestration.md` | Launching experts: self-contained briefs, parallel and background runs, nesting depth (3 layers by default), concurrency (at least 20 at once by default), why experts cannot ask the owner directly. |
| `docs/building-effective-agents.md` | Choosing a pattern: sectioning (waves), voting (two reviewers on risky work), orchestrator-workers, evaluator-optimizer (peer review loop); keep it as simple as the task allows. |
| `docs/claude-code-agent-teams.md` | If someone suggests agent teams: what they are (experimental, direct teammate messaging) and why Unify uses subagents. |
| `examples/wave-plan-build-unify.md` | Planning the build when the owner says "build". |
| `examples/routing-owner-decisions.md` | Turning an owner request into routed decisions and one "Decisions for you" list. |
| `examples/wave-scheduler/` + `examples/README.md` | Checking a task graph mechanically (cycles, wave membership); how it was run. |

Also read every time: `CLAUDE.md`, `docs/expert-roster.md`, `docs/agent-brains.md`, `docs/decisions.md`, and the `team-workflow` skill (answer format, review pairs, escalation rules).
