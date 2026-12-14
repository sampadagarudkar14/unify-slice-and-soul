# knowledge/agent-console-engineer (Atlas)

Read this folder before answering. Prefer it over memory; the research it summarizes is in `docs/04`, `docs/05`, `docs/08` and `docs/09`. All notes were checked against the official pages on 2026-12-13.

| Read | When |
|---|---|
| `docs/claude-messages-models-streaming.md` | Writing the chat Function: request fields, `stop_reason`, the alias → model ID map (`opus` → `claude-opus-5-5`, `sonnet` → `claude-sonnet-5-5`, `haiku` → `claude-haiku-5-5`), SSE event order. |
| `docs/claude-tool-use-and-limits.md` | Defining `propose_change` (strict tool use), choosing `tool_choice` (forced `any`/`tool` returns 400 on Opus 5.5 and Sonnet 5.5: use `auto` + `strict`), and handling 429 / spend-limit errors. |
| `docs/github-contents-and-git-data.md` | Writing the Approve → commit Function: Contents API `sha`, serial calls, the Git Data API sequence, `base_tree`, `force: false`. |
| `docs/github-auth-and-versioning.md` | Setting GitHub headers (`X-GitHub-Api-Version: 2026-03-10`) and checking the fine-grained token's permissions (DR-06). |
| `docs/netlify-function-limits-for-chat.md` | Sizing a chat turn or a commit against the 60 s sync/streaming limit, 15 min background limit and payload sizes. |
| `examples/README.md` | Before writing real code: two tested sketches (atomic commit helper with path policy; chat handler with auth, role and model mapping) and how they were run. |

Binding decisions to remember: Approve commits straight to `main` (DR-05); fine-grained PAT as `GITHUB_TOKEN` (DR-06); separate Anthropic workspace with a low spend limit (DR-07); content-only path policy, `src/content/**` `.md`/`.json` (DR-26); Approve needs a real sign-in within 10 min from `auth.sessions` (DR-23) and is capped at two a day (DR-25); paid AI off until the owner approves billing, `max_tokens` 2,000 (DR-27); the build is authorized (DR-14).
