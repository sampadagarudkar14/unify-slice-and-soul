---
name: git-commit-conventions
description: 'How the Unify team writes commits and what must never be committed. Use when staging, writing a commit message, reviewing a diff before commit, or creating commits from the Agents page, so history stays small, readable and free of secrets.'
when_to_use: 'Commit message, git add, what to commit, .env, secrets in diff, branch rules, attribution lines.'
---

# Git commit conventions

## When to commit
- Only when the owner (through the orchestrator) asks, or through the Agents-page Approve flow. Experts do not commit on their own initiative.
- Commit only what the current task covers. Agents-page commits are content-only (`src/content/` `.md`/`.json`) and land on `main` only after super_admin approval (CLAUDE.md rule 7, DR-05, DR-26).

## Message format
```
<type>(<optional scope>): <imperative summary, ≤ 72 chars, no period>

<optional body: what and why, wrapped at ~72 chars; bullet list is fine>

<attribution lines, if required>
```
- Types: `feat`, `fix`, `docs`, `test`, `refactor`, `style`, `chore`, `build`, `ci`, `perf`, `security`; agent commits from the Agents page use `agent(<agent-name>)`.
- Examples from this repo: `docs: add Open-Meteo weather API research (topic 1)`, `docs: add research index, consolidated decisions/risks and security research`.
- Say *why* in the body when it is not obvious. Reference decision IDs (`DR-05`) or docs where relevant.
- **Attribution:** when the session or tool provides required attribution lines (for example `Co-Authored-By:` and a session link), end the message with them exactly as given. Do not invent attribution.

## Small, focused commits
- One logical change per commit; tests in the same commit as the code they test.
- Don't mix formatting-only changes with behaviour changes.
- Review `git diff --staged` before every commit. Stage files by name; avoid `git add -A` when untracked files may hold secrets.

## Never commit
- Secrets of any kind: API keys, tokens, passwords, private keys (`*.pem`, `*.key`), Supabase secret keys, GitHub tokens, Anthropic keys, `.env` and `.env.*` (only `.env.example` with **names**, no values).
- Build output (`dist/`), `node_modules/`, caches, local tool settings with personal data (for example `.claude/settings.local.json`).
- Real customer data, exports, logs containing personal data.
- Large binaries without the owner's approval.
If a secret is committed, treat it as leaked: tell the owner, **rotate it immediately**, then clean history. Removing it in a later commit is not enough.

## Branches and pushes
- `main` is production: every push to `main` deploys on Netlify and costs 15 credits (DR-02). Batch work; don't push trivial commits one by one.
- Agents-page approvals commit straight to `main` (DR-05). Developer sessions may work on a branch when the session tells them to, and push only when asked.
- Never force-push `main`, never rewrite published history, never skip hooks (`--no-verify`) unless the owner asks.
- No interactive rebases in automation.

## Before committing (checklist)
1. Diff reviewed; no secrets, no `.env`, no personal data.
2. Tests and `python3 scripts/validate-team.py` (if agents/skills/knowledge changed) pass.
3. Message follows the format; attribution lines added if required.

Sources: https://docs.github.com/en/code-security/concepts/secret-security/push-protection, https://docs.netlify.com/build/environment-variables/secrets-controller/, https://docs.netlify.com/manage/billing/billing-for-credit-based-plans/how-credits-work/; `docs/09-security.md` §3.6, `docs/05-github-rest-api.md`, `docs/decisions.md` (DR-02, DR-05), `CLAUDE.md`, repository git history
