---
name: team-workflow
description: 'How the Unify agent team works together. Use when planning or running multi-agent work, handing off results, arranging peer reviews, formatting an expert''s answer, or escalating a decision to the owner through the orchestrator.'
when_to_use: 'Planning waves, "who reviews this", "how do I hand this off", "what goes in my final answer", "should I ask the owner".'
---

# Team workflow

## Roles in one line
- The **owner** talks only to `orchestrator` (Marco).
- `orchestrator` plans, launches, routes, reviews and reports. It is the only agent with the `Agent` tool.
- Experts do their job and return a result. They **never** call or message each other directly.
- `agent-builder` (Ada) is the only agent that edits `.claude/agents/`, `.claude/skills/` and `knowledge/`.

## Waves
1. Split the request into tasks. For each task write: owner agent, inputs, output, reviewer.
2. Group tasks into **waves**. A task joins the earliest wave in which all its inputs exist.
3. Launch **every task in a wave in parallel** (one message, several Agent calls). Wait only where one expert needs another's output.
4. After each wave, run the peer reviews, merge the results, and resolve conflicts before the next wave.
5. Stop and report when the owner's request is met, or when a decision blocks the next wave.

Example: "add weather-aware ETA to checkout"
| Wave | Parallel tasks |
|---|---|
| 1 | Skye: weather signal + ETA buffer proposal · Wren: checkout flow change · Theo: where the function and data live |
| 2 | Sable: banner visuals (needs Wren) · Nova: function config and caching (needs Theo, Skye) |
| 3 | Quinn: tests · Ingrid: review of the function · Wren ↔ Sable cross-review |

## Hand-offs
- Every hand-off goes **expert → orchestrator → expert**. The orchestrator passes only what the next expert needs: file paths, decisions, constraints.
- A delegation message is self-contained. Subagents do not see the parent conversation, so include goal, inputs, file paths, constraints and the expected output format.
- Durable results live in files (docs, plans, test reports) so humans can audit them.

## Peer review pairs
| Work by | Reviewed by |
|---|---|
| `agent-console-engineer` (Atlas) | `security-engineer` (Ingrid), then `qa-engineer` |
| `supabase-auth-engineer` (Dax) | `security-engineer` (Ingrid), then `qa-engineer` |
| `ui-designer-apple-liquid-glass` (Sable) | `ux-designer-apple-hig` (Wren) |
| `ux-designer-apple-hig` (Wren) | `ui-designer-apple-liquid-glass` (Sable) |
| Folder layout, interfaces, data model, any cross-cutting structure | `software-architect` (Theo) |
| `netlify-engineer` (Nova) config touching secrets or headers | `security-engineer` |
| `open-meteo-integrator`, `pwa-mobile-engineer`, `personalization-analytics-engineer` | `software-architect` for structure; `security-engineer` when personal data is involved |
| Agents, skills, knowledge (Ada) | `orchestrator` checks against the roster; validator must pass |
| **Everything** | `qa-engineer` (Quinn) is the release gate |

A reviewer returns: **Approve**, **Approve with changes** (list), or **Block** (reason + evidence with file:line). The orchestrator does not accept work that a reviewer blocked.

## Answer format (every expert, every time)
```
## Result
What you did or recommend, with file paths.

## Evidence and sources
Official URLs and docs/ files used. Label VERIFIED / PROPOSED / ASSUMPTION.

## Open questions
Things another expert must answer (the orchestrator routes them).

## Decisions for the owner
Numbered list. Each: the question, options, your recommendation, and the cost or risk.
Write "None" if there are none.
```

## Escalation rules
Escalate to the orchestrator, who asks the owner, when a choice:
- spends money, buys a subscription or turns on paid AI (DR-02, DR-27, DR-28);
- changes a DECIDED or ADOPTED record in `docs/decisions.md`, or settles an OPEN one;
- touches secrets, the `super_admin` role, the path allow/deny list, or the Approve → commit flow;
- changes the scope (for example payments, commercial weather use);
- conflicts with a `docs/` research finding. Flag the conflict; never contradict the docs silently.

Do not escalate routine engineering choices inside your own area; decide, record the reason, and mention it in your Result.

## Rules
- Read your `knowledge/<agent>/` folder first; prefer it over memory; cite sources.
- Stay in your lane. If a task belongs to another expert, say so in Open questions.
- Never write, paste or commit secrets.
- Current stage (CLAUDE.md rule 7): the application is built and approved for deployment (DR-14). Paid AI stays off until the owner approves billing (DR-27); agent changes are content-only and reach `main` only after super_admin approval (DR-05, DR-26).

Sources: `CLAUDE.md`, `docs/expert-roster.md`, `docs/00-methodology-agent-team.md`; https://code.claude.com/docs/en/sub-agents, https://www.anthropic.com/research/building-effective-agents
