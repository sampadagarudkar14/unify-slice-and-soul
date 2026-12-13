# Worked examples: agent-console-engineer

Two small, self-contained sketches. They use only Node 22 built-ins (`node:test`, `node:assert`, `node:path`, `node:buffer`, global `fetch`/`Request`/`Response`), make **no network calls**, and use fake values only (`test-token`, `test-key`, `example-owner`). They are teaching examples for the design in `docs/08-agent-console.md`, not application code.

| Example | What it shows | Files |
|---|---|---|
| 1. Atomic multi-file commit | Git Data API sequence (get ref → get commit → blobs → tree with `base_tree` → commit → update ref with `force: false`), stale-base check, path allow-list and deny-list (`.github/`, `netlify.toml`, `.env*`, `.claude/`, `netlify/functions/`, traversal), size limits, fail-closed token check. GitHub is a mocked `fetch`. | `atomic-commit/atomic-commit.mjs`, `atomic-commit/atomic-commit.test.mjs` |
| 2. Chat Function handler | Netlify modern syntax `export default async (req) => Response`. Fails closed without `ANTHROPIC_API_KEY`, verifies the bearer token through an injected verifier, requires `role === 'super_admin'`, maps `opus`/`sonnet`/`haiku` to `claude-opus-5-5`/`claude-sonnet-5-5`/`claude-haiku-5-5`, ignores any client-sent model, sends `tool_choice: auto` with strict `propose_change`. Claude, Supabase and the agent loader are mocks. | `chat-handler/chat-handler.mjs`, `chat-handler/chat-handler.test.mjs` |

## How they were run
- Command (from the repository root): `node --test 'knowledge/agent-console-engineer/examples/**/*.test.mjs'`
- Date: 2026-12-13, Node.js v22.23.5
- Result: **20 tests, 20 passed, 0 failed** (atomic-commit: 10 passed; chat-handler: 10 passed).
- Note: Node 22's `node --test` does not accept a directory argument (it tries to load it as a module and fails). Pass a glob or the test file paths instead.

## What the examples do not prove
- They do not call the real GitHub, Claude or Supabase APIs. Response shapes in the mocks follow the official docs; the GitHub blob and commit endpoint pages were not opened in this pass (see `docs/github-contents-and-git-data.md`).
- The real chat Function streams SSE (see `docs/claude-messages-models-streaming.md`); the sketch returns JSON to keep the checks readable.
- The allow-list (`src/`, `public/`, `content/`, `docs/`, `styles/`) is the research example from `docs/09-security.md` §3.3. The owner confirms the final list (DR-10).
- The default for `model: inherit` (`sonnet` here) is an owner decision (`docs/08-agent-console.md` §3.1).
