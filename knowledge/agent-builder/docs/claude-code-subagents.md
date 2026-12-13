# Claude Code subagents: reference notes

Source: https://code.claude.com/docs/en/sub-agents (retrieved 2026-12-13)

## File format
- A project subagent lives in `.claude/agents/<file>.md`. The file has YAML frontmatter between `---` markers, then a Markdown body that **becomes the system prompt**.
- Subagents receive their own system prompt plus basic environment details. They do **not** receive the Claude Code system prompt. They also get the CLAUDE.md hierarchy, a git status snapshot and any preloaded skills.
- Each subagent starts with a fresh, isolated context window. It does not see the parent conversation; it works only from the delegation message.
- Claude Code watches `.claude/agents/` and picks up edits within seconds. Exceptions are folders added with `--add-dir` and sessions started with `--disable-slash-commands`. The professor's guide still advises starting a **new session** before interviewing newly created agents.

## Frontmatter fields (only `name` and `description` are required)
| Field | Notes |
|---|---|
| `name` | Unique, at most 256 characters, no `:`, can't start with `-`. The filename doesn't have to match. |
| `description` | When Claude should delegate to this agent. |
| `tools` / `disallowedTools` | Comma-separated string or YAML list. If `tools` is omitted, the agent inherits all tools. |
| `model` | `sonnet`, `opus`, `haiku`, `fable`, a full model ID (for example `claude-opus-5-5`), or `inherit`. |
| `permissionMode` | `default`, `acceptEdits`, `auto`, `dontAsk`, `bypassPermissions`, `plan`. |
| `maxTurns`, `autoCompactWindow`, `effort`, `isolation: worktree`, `color`, `background`, `memory`, `hooks`, `mcpServers`, `initialPrompt`, `omitClaudeMd`, `experimental` | Optional. |
| `skills` | Skills to **preload**: their full content is injected at startup, up to 32 names. A skill with `disable-model-invocation: true` cannot be preloaded. |

- Field names are camelCase and must match exactly. **Unknown fields are silently ignored**, so put personality in the body, not in a custom field.
- Files are **skipped** if they have no `name`, the opening `---` is not on line 1, the `name` is invalid, there is a `name` but no `description`, or the YAML doesn't parse.
- Check an agents folder with `claude plugin validate .claude/agents`. List the loaded agents with `claude agents`.

## Model selection order
1. The per-invocation `model` parameter (an alias).
2. The `model` field in the agent file.
3. The `CLAUDE_CODE_SUBAGENT_MODEL` environment variable.
4. The parent conversation's model.

## Invoking agents
- In natural language ("use the security-engineer subagent to…"), with `@agent-<name>` or the `@` picker, or for a whole session with `claude --agent <name>`.
- Subagents can spawn their own subagents, up to 3 layers below the main conversation by default. Leave `Agent` out of `tools` to stop an agent from delegating.
- At least 20 subagents can run at once by default (`CLAUDE_CODE_MAX_CONCURRENT_SUBAGENTS`).
- Background subagents keep Read, Grep, Glob, Bash, Edit, Write, WebFetch, WebSearch, Skill and SendMessage, among others. `AskUserQuestion` is never available to subagents.
