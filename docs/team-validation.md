# Team validation: Unify agent team

Run on 2026-12-13 in the cloud session on branch `claude/optimistic-volta-nd89do`, with Node v22.23.5 and Python 3.13.18. This file records what was actually run and what it printed. Anything not run is listed as not run.

## 1. Structure validator (`scripts/validate-team.py`)

The validator checks every agent file and skill for:
- frontmatter that starts on line 1 and parses as YAML
- the `name` and `description` fields, and that `name` matches the file name
- only documented fields
- a model that matches `docs/agent-brains.md`
- preloaded skills that exist and parse
- a "Before you answer" section
- a knowledge folder with a non-empty `README.md`, `docs/` and `examples/`
- no empty files
- no secret-like strings (API keys, tokens, private keys)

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

## 2. Claude Code's own validator

`claude plugin validate .claude/agents` printed `√ Validation passed`.

## 3. Discovery

After the worker restarted, this session's Agent tool listed all 13 project agents as available types: agent-builder, orchestrator, software-architect, open-meteo-integrator, pwa-mobile-engineer, security-engineer, agent-console-engineer, ui-designer-apple-liquid-glass, ux-designer-apple-hig, qa-engineer, netlify-engineer, supabase-auth-engineer and personalization-analytics-engineer. The session's Skill tool also listed all 15 project skills. This is the evidence that Claude Code discovers the files.

The `@agent-<name>` interviews from the guide (step 10) have **not** been run. The owner runs them and takes the screenshots (see `docs/agent-interviews.md`).

## 4. Worked examples in the knowledge folders (`node --test`)

All 16 test files were run one at a time. **177 tests, 177 passed, 0 failed.**

| Test file | Tests | Pass |
|---|---|---|
| agent-console-engineer/examples/atomic-commit/atomic-commit.test.mjs | 10 | 10 |
| agent-console-engineer/examples/chat-handler/chat-handler.test.mjs | 10 | 10 |
| netlify-engineer/examples/function-config/function-config.test.mjs | 6 | 6 |
| netlify-engineer/examples/reference-config/reference-config.test.mjs | 5 | 5 |
| open-meteo-integrator/examples/delivery-rules.test.mjs | 12 | 12 |
| open-meteo-integrator/examples/forecast-url.test.mjs | 7 | 7 |
| orchestrator/examples/wave-scheduler/wave-scheduler.test.mjs | 7 | 7 |
| personalization-analytics-engineer/examples/kpi.test.mjs | 9 | 9 |
| personalization-analytics-engineer/examples/recommendations.test.mjs | 5 | 5 |
| pwa-mobile-engineer/examples/manifest/manifest.test.mjs | 10 | 10 |
| pwa-mobile-engineer/examples/sw-routing/sw-routing.test.mjs | 12 | 12 |
| qa-engineer/examples/approve-flow-mock/approve-commit.test.mjs | 9 | 9 |
| security-engineer/examples/path-policy/path-policy.test.mjs | 13 | 13 |
| software-architect/examples/function-plan-check/function-plan.test.mjs | 7 | 7 |
| supabase-auth-engineer/examples/02-jwt-verification/verify-supabase-jwt.test.mjs | 11 | 11 |
| ui-designer-apple-liquid-glass/examples/contrast.test.mjs | 44 | 44 |

The builder ran the Supabase profiles/RLS migration (`knowledge/supabase-auth-engineer/examples/`) on a throwaway local PostgreSQL 16 cluster, not on a Supabase project. Checks C1–C17 passed, and a deliberate negative control caught a bad grant. That example's README has the details.

These examples are reference material for the agents. They are **not** the Unify application, which has not been started (CLAUDE.md rule 7).

## 5. Limitations

1. **The meta agent could not be invoked by its own type while the team was being created.** A new agent file is picked up only after a restart, so `agent-builder` was not yet an Agent type in the creating session. General-purpose subagents were told to adopt `.claude/agents/agent-builder.md` ("Ada") and build the other agents, skills and knowledge from it. After the restart, all 13 agents were discoverable. `docs/00-methodology-agent-team.md` §6 records this.
2. **Not run:** the Playwright reference spec in `knowledge/qa-engineer/examples/`, because there is no app and Playwright is not part of the project. The UX flow specs and other Markdown are not executable.
3. **Not verified against a live service:** the Netlify, Supabase, GitHub and Claude API examples run against mocks or local copies. No accounts were created and no paid services were used.
4. **Unverified facts:** the knowledge files mark these as unverified, and the owner or the expert should check them before building:
   - whether Netlify treats a `_shared` folder as a function
   - the Pro plan's function time limit
   - whether GitHub rulesets are available on this repository
   - how Supabase `getClaims` works internally
5. **Personas and answers are not tested for quality yet.** That is the purpose of the interviews in step 10.

## How to re-run

```bash
python3 scripts/validate-team.py
```

```bash
for f in $(find knowledge -name "*.test.mjs" | sort); do node --test "$f"; done
```

```bash
claude plugin validate .claude/agents
```
