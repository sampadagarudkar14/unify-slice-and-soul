---
name: agent-authoring
description: 'How Unify writes Claude Code subagents, skills and knowledge folders. Use when creating, editing or auditing anything in .claude/agents/, .claude/skills/ or knowledge/, so frontmatter, required body sections and folder layout follow the official docs and pass the validator.'
when_to_use: '"Add a new expert", "write a skill", "fix this agent file", "audit the team", "why isn''t my agent loading".'
---

# Agent authoring

Only `agent-builder` (Ada) creates or edits these files. Others propose changes through the orchestrator.

## Subagent files: `.claude/agents/<name>.md`
- The opening `---` is **line 1**. YAML between the markers must parse.
- The Markdown body **becomes the system prompt**. The agent does not get the Claude Code system prompt or the parent conversation; it gets its body, CLAUDE.md, a git status snapshot and its preloaded skills.
- Required: `name`, `description`. Files with no `name`, a `name` but no `description`, an invalid name, or bad YAML are **skipped**.
- Allowed fields (case-sensitive camelCase; unknown fields are silently ignored, so never invent one):
  `name`, `description`, `tools`, `disallowedTools`, `model`, `permissionMode`, `maxTurns`, `autoCompactWindow`, `skills`, `mcpServers`, `hooks`, `memory`, `background`, `omitClaudeMd`, `effort`, `isolation`, `color`, `initialPrompt`, `experimental`.
- `name`: lowercase letters and hyphens, unique, no `:`, does not start with `-`, ≤ 256 chars. Use the same string as the file name.
- `description`: one or two sentences saying **when to delegate** ("Use when …"). Detail belongs in the body.
- `model`: the alias from `docs/agent-brains.md` (`opus`, `sonnet`, `haiku`). The validator checks they match.
- `tools`: the fewest tools the job needs. Reviewers that must not change code get no `Write`/`Edit`. Only `orchestrator` gets `Agent`.
- `skills`: YAML list of skill directory names to **preload** (full content injected at start, up to 32). Every name must exist in `.claude/skills/`.
- `color`: one of `red`, `blue`, `green`, `yellow`, `purple`, `orange`, `pink`, `cyan`.
- Personality goes in the **body**, never in a custom frontmatter field.

### Required body sections (in this order)
1. Title + identity line: persona name and personality (from `docs/agent-brains.md`).
2. `## Before you answer` — "Read every file in `knowledge/<agent>/` first (start with its README.md) and prefer it over memory. If it disagrees with the official docs, the docs win; flag it."
3. `## Responsibilities`
4. `## Expertise`
5. `## How you work`
6. `## Deliverables`
7. `## Hand-offs` — "Report to the orchestrator; never hand off directly. End every answer with **Decisions for the owner**."

A template is in `knowledge/agent-builder/examples/example-agent-file.md`.

## Skill files: `.claude/skills/<skill-name>/SKILL.md`
- Frontmatter: `name` (= directory name, lowercase-hyphens) and `description`. Put the key use case first, then "Use when …". Keep `description` + `when_to_use` short; the listing truncates them at 1,536 characters combined. We aim for ≤ ~300.
- Optional fields we use: `when_to_use` (trigger phrases). Other documented fields: `argument-hint`, `arguments`, `user-invocable`, `allowed-tools`, `disallowed-tools`, `model`, `effort`, `context`, `agent`, `background`, `hooks`, `paths`, `shell`, `metadata`, `license`, `compatibility`, `disable-model-invocation`.
- **Never** set `disable-model-invocation: true` on a team skill: it stops the skill being preloaded into subagents.
- Body: imperative team conventions ("how we do X at Unify"), 40–150 lines typical, hard limit 500. It stays in context for the whole session, so every line costs tokens.
- End with a `Sources:` line: official URLs and the `docs/` files used.
- Long reference material goes in a supporting file in the same folder (for example `reference.md`), linked from SKILL.md with a note on when to read it. No empty or placeholder files.

## Knowledge folders: `knowledge/<agent-name>/`
```
knowledge/<agent-name>/
├─ README.md        # what to read, and when (a small table)
├─ docs/            # notes from official docs; each starts with
│                   #   "Source: <URL> (retrieved YYYY-MM-DD)"
└─ examples/        # 2–3 small, correct worked examples, run where possible
```
- Notes restate verified facts and link the source; they do not invent numbers.
- Examples say whether they were run, and how.

## Wiring and validation
1. Add the agent to `docs/expert-roster.md` and `docs/agent-brains.md` (model must match).
2. List its skills in `skills:`; check each skill exists.
3. Run from the repo root:
   ```bash
   python3 scripts/validate-team.py
   ```
   It checks: line-1 `---`, YAML parses, required fields, only documented fields, model vs brains table, skills exist with descriptions, no `disable-model-invocation`, skill body ≤ 500 lines, knowledge README/docs/examples non-empty, "Before you answer" present, no empty files, no credential patterns.
4. Fix every reported problem before handing back. Exit code 0 means pass.
5. Tell the owner that new or renamed agents may need a **new session** before `@agent-<name>` works.

## Never
- Write secrets, tokens or real keys (even as examples). Use `<placeholder>` text.
- Leave `TODO` stubs or empty files.
- Add frontmatter fields that are not in the official tables.

Sources: https://code.claude.com/docs/en/sub-agents, https://code.claude.com/docs/en/skills; `knowledge/agent-builder/docs/`, `docs/expert-roster.md`, `docs/agent-brains.md`, `scripts/validate-team.py`
