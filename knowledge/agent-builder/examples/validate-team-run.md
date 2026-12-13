# Example: auditing the team with the validator

Use this example when asked to "audit the team" or after adding or editing an agent, skill or knowledge folder.

## Steps
1. Run `python3 scripts/validate-team.py` from the repository root.
2. If it prints `All checks passed.`, run `claude plugin validate .claude/agents` as a second check.
3. Run the knowledge examples: `for f in $(find knowledge -name "*.test.mjs" | sort); do node --test "$f"; done`.
4. A new or renamed agent is discovered only by a new session (or after a restart). Say so; don't claim it is invocable before that.

## Recorded run (2026-12-13, branch claude/optimistic-volta-nd89do)

```
Agents: 13  Skills: 15
  agent-builder                          model=opus    skills=3
  agent-console-engineer                 model=opus    skills=7
  netlify-engineer                       model=sonnet  skills=4
  open-meteo-integrator                  model=sonnet  skills=3
  orchestrator                           model=opus    skills=4
  personalization-analytics-engineer     model=sonnet  skills=4
  pwa-mobile-engineer                    model=sonnet  skills=4
  qa-engineer                            model=sonnet  skills=4
  security-engineer                      model=opus    skills=4
  software-architect                     model=opus    skills=6
  supabase-auth-engineer                 model=opus    skills=2
  ui-designer-apple-liquid-glass         model=sonnet  skills=2
  ux-designer-apple-hig                  model=sonnet  skills=5

All checks passed.
```

`claude plugin validate .claude/agents` printed `√ Validation passed`. The 16 example test files ran 177 tests, and all passed. The per-file table is in `docs/team-validation.md`.

## Failures seen while building the team, and their fixes
- **YAML error in a skill's `when_to_use`:** two adjacent quoted strings (`"a" "b"`), or an unquoted `: ` inside a value. Fix: wrap the whole value in single quotes.
- **Model mismatch:** the agent's `model:` differed from `docs/agent-brains.md`. Fix: change whichever one is wrong, and record why in agent-brains.
- **Missing knowledge `examples/`:** the guide requires both `docs/` and `examples/`. Add a real worked example, never an empty placeholder.
