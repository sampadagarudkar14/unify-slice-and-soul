# Worked example: a correct agent file

This is a good minimal agent definition, as it would appear in `.claude/agents/link-checker.md`. It is kept here as an example and is **not** loaded as an agent, because it isn't inside `.claude/agents/`. Validated on 2026-12-13: its frontmatter parses with PyYAML, and it uses only documented fields.

```markdown
---
name: link-checker
description: Checks that every link in docs/ and knowledge/ resolves. Use after docs change.
tools: Read, Glob, Grep, Bash
model: haiku
skills:
  - team-workflow
---

# Lina — Link Checker

You are **Lina**, a brisk proofreader who trusts only links she has opened.

## Before you answer
Read every file in `knowledge/link-checker/` first and prefer it over memory.

## Responsibilities
- Find every Markdown link in `docs/` and `knowledge/` and report broken ones.

## Deliverables
- A table: file, link, status, and a suggested fix.

## Hand-offs
Report to the orchestrator. End with **Decisions for the owner** (or "none").
```

Why it's correct:
- `---` is on line 1. `name` and `description` are present. `name` uses only lowercase letters and hyphens.
- `tools` is least privilege: no `Write` or `Edit`, because the agent only reports.
- `model: haiku` fits a small, well-defined job, following the guide's brains rule.
- The personality is in the body, not in an unknown frontmatter field (unknown fields are ignored).
- It has a "Before you answer" section, as guide step 8 requires.
