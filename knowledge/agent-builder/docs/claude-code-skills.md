# Claude Code skills: reference notes

Source: https://code.claude.com/docs/en/skills (retrieved 2026-12-13)

## Layout
- A project skill lives in `.claude/skills/<skill-name>/SKILL.md`. Its command name comes from the frontmatter `name` or the directory name, for example `/open-meteo-api`.
- Supporting files can sit next to `SKILL.md` (for example `reference.md`, `examples.md`, `scripts/`). Link them from `SKILL.md` so Claude knows when to load each one.
- Keep `SKILL.md` **under 500 lines**. Once a skill loads, its content stays in context across turns, so every line is a recurring token cost. State what to do rather than narrating.

## Frontmatter (all optional; `description` recommended)
| Field | Notes |
|---|---|
| `name` | Lowercase words with hyphens. Defaults to the directory name. |
| `description` | What the skill does and when to use it. Put the key use case first. The combined `description` + `when_to_use` is truncated at 1,536 characters. |
| `when_to_use` | Extra trigger phrases. |
| `disable-model-invocation: true` | Only the user can run the skill. It also **cannot be preloaded into subagents**, so never set it on shared team skills. |
| `user-invocable: false` | Hidden from the `/` menu (background knowledge only). |
| `allowed-tools`, `disallowed-tools`, `model`, `effort`, `context: fork`, `agent`, `paths`, `hooks`, `shell`, `metadata`, `license`, `compatibility`, `argument-hint`, `arguments` | Optional. |

- Field names use hyphens (except `when_to_use`) and must match exactly; unknown fields are ignored.
- If the YAML doesn't parse, the skill still loads, but with no fields set.

## Content types
- **Reference content:** conventions, patterns and domain knowledge applied inline. This is what our shared team skills are.
- **Task content:** step-by-step actions such as deploying, often with `disable-model-invocation: true` and `context: fork`.

## Wiring skills to agents
An agent's `skills:` list preloads the **full** skill content when the agent starts. Without that list, agents can still discover and invoke skills through the Skill tool.
