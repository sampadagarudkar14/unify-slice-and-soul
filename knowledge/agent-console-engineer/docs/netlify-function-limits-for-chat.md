Source: https://docs.netlify.com/build/functions/configuration/ (retrieved 2026-12-13)
Source: https://docs.netlify.com/build/functions/api/ (retrieved 2026-12-13, via docs/03-netlify-platform.md)
Source: https://docs.netlify.com/build/functions/environment-variables/ (retrieved 2026-12-13)

# Netlify Function limits that shape the Agents page chat

## Limits (re-checked in the configuration page's "Default values" table, 2026-12-13)
| Limit | Value | Configurable |
|---|---|---|
| Synchronous execution | 60 seconds | No |
| Scheduled execution | 30 seconds | No |
| Background execution | 15 minutes | No |
| Buffered request/response payload | 6 MB | No |
| Streamed response payload | 20 MB | No |
| Background request/response payload | 256 KB | No |

From the Functions API reference (via `docs/03-netlify-platform.md` §2.3): "Streaming functions have a 60-second execution limit and a 20 MB response size limit." Background and scheduled functions cannot stream.

## Function shape
- Modern syntax: `export default async (req, context) => new Response(...)` plus `export const config = { path: "/api/agent-chat" }`. With `path`, the function is served only at that path.
- To stream, return a `Response` whose body is a `ReadableStream` with `content-type: text/event-stream`.
- Secrets: `process.env.ANTHROPIC_API_KEY` and `process.env.GITHUB_TOKEN`, set in the Netlify UI as secret values. Variables in `netlify.toml` are **not** visible to functions, and a changed value needs a new deploy.

## Consequences for the chat and Approve Functions
1. Each chat turn must finish within 60 s. Cap `max_tokens`, choose `effort` per route, and abort the upstream request at about 50 s so the Function can still send a clean "turn cut off, continue?" event.
2. Long multi-file proposal generation goes to a background Function (15 min, return value discarded, retried after 1 and 2 minutes on error), which writes the proposal to Supabase. It must be idempotent.
3. The Approve/commit Function is synchronous. A small proposal (≤10 files, ≤500 KB total, per `docs/09-security.md`) is about N + 4 GitHub calls and fits well inside 60 s and the 6 MB payload limit.
4. Every Function checks the Supabase bearer token and `role === 'super_admin'` on the server before doing anything (CLAUDE.md rule 4). See `examples/chat-handler/`.
