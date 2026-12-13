Source: https://code.claude.com/docs/en/agent-teams (retrieved 2026-12-13)

# Claude Code agent teams (and why Unify uses subagents instead)

## Facts
- Agent teams are **experimental and disabled by default**; enable with `CLAUDE_CODE_EXPERIMENTAL_AGENT_TEAMS=1`.
- One session is the lead; teammates are separate Claude Code instances with their own context windows. Teammates message each other directly and share a task list; you can also talk to a teammate directly.
- Tasks have three states (pending, in progress, completed) and can depend on other tasks; a blocked task is not self-claimed. Claiming uses file locking.
- A project subagent definition can be reused as a teammate ("Spawn a teammate using the security-reviewer agent type…"). The definition's `tools` and `model` apply; its `skills` are **not** applied to a teammate.
- Best practices: start with 3–5 teammates; about 5–6 tasks per teammate; give each teammate enough context in the spawn prompt (they don't inherit the lead's history); avoid two teammates editing the same file; monitor and steer.
- Limitations: no session resumption for in-process teammates, task status can lag, one team per session, **no nested teams**, the lead is fixed, split panes need tmux or iTerm2.
- Token cost is higher than subagents: each teammate is a separate Claude instance.

## Comparison (from the page)
| | Subagents | Agent teams |
|---|---|---|
| Communication | Return a result to the caller | Teammates message each other |
| Coordination | Main agent manages all work | Shared task list + messages |
| Best for | Focused tasks where only the result matters | Work that needs discussion between workers |
| Token cost | Lower | Higher |

## Unify decision
The course guide and `CLAUDE.md` require that **agents hand work to each other through the orchestrator, never directly**. Agent teams are built around direct teammate messaging and self-claiming, and they drop the agent's `skills`. So Marco runs the team with **subagents**. Agent teams stay a documented option only if the owner asks for it (it would also need the experimental flag).
