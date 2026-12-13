# Worked examples: orchestrator

| Example | Kind | What it shows |
|---|---|---|
| `wave-plan-build-unify.md` | Markdown | The guide step-12 build as 6 waves: which experts run in parallel, dependencies, peer-review pairs, hand-offs and file ownership. |
| `routing-owner-decisions.md` | Markdown | Splitting an owner request into decisions, briefing the owning experts in parallel, resolving a conflict without deciding silently, and the single "Decisions for you" list. |
| `wave-scheduler/` | Runnable (Node 22 built-ins only) | `computeWaves()` turns a task graph into waves (a task joins the earliest wave in which all its inputs exist) and rejects cycles, unknown or duplicate tasks. `unify-build-tasks.json` is the graph behind example 1; a test asserts the computed waves equal the tables in `wave-plan-build-unify.md`. |

## How the runnable example was run
- Command (from the repository root): `node --test 'knowledge/orchestrator/examples/**/*.test.mjs'`
- Date: 2026-12-13, Node.js v22.23.5
- Result: **7 tests, 7 passed, 0 failed**.

The two Markdown examples are not executable. The task graph of example 1 is checked by the scheduler test; the figures in example 2 (spend amounts, the experts' answers) are illustrative, not owner decisions.
