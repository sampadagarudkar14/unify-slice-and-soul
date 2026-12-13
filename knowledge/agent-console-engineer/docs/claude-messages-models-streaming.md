Source: https://platform.claude.com/docs/en/api/messages/create (retrieved 2026-12-13)
Source: https://platform.claude.com/docs/en/models/overview (retrieved 2026-12-13)
Source: https://platform.claude.com/docs/en/models/opus-5-5/overview (retrieved 2026-12-13)
Source: https://platform.claude.com/docs/en/build-with-claude/streaming (retrieved 2026-12-13)

# Claude Messages API, models and streaming (for the Agents page chat Function)

Atlas re-read these pages on 2026-12-13. They confirm `docs/04-claude-api.md`; the one addition is the `anthropic-version` value shown in today's examples.

## 1. One endpoint
- `POST https://api.anthropic.com/v1/messages`. Tools, structured output and streaming are all options on this one endpoint.
- Required body fields: `model`, `max_tokens`, `messages[]`. Useful optional fields: `system` (string or text blocks), `tools`, `tool_choice`, `stream`, `output_config` (holds `effort` and `format`), `thinking`, `metadata`, `stop_sequences`.
- `max_tokens` "may stop before" the maximum. A request that uses server tools can call the model several times, so `usage.output_tokens` can be larger than `max_tokens`.
- Headers: `x-api-key`, `content-type: application/json` and `anthropic-version`. The API reference lists `anthropic-version` as an optional header, and the current cURL examples send `anthropic-version: 2026-10-21`. The official SDK (`@anthropic-ai/sdk`) sets these headers for you, so Unify uses the SDK on the server.
- `stop_reason` values: `end_turn`, `max_tokens`, `stop_sequence`, `tool_use`, `pause_turn` (pass the response back as-is to continue), `refusal`. Check `stop_reason` before you read `content`.

## 2. Model alias → API model ID (the map the chat Function must use)
The agent files in `.claude/agents/` say `model: opus` or `model: sonnet`. Those are Claude Code aliases. The Messages API needs a full model ID, so the Function maps them with one config object:

| Agent file `model:` | API model ID | Default effort | Price in / out per MTok | Retirement "not sooner than" |
|---|---|---|---|---|
| `opus` | `claude-opus-5-5` | `medium` | $4 / $20 | 22 Sep 2027 |
| `sonnet` | `claude-sonnet-5-5` | `high` | $2 / $10 | 28 Sep 2027 |
| `haiku` | `claude-haiku-5-5` | `medium` | from $0.10 / from $0.50 | 7 Oct 2027 |

- Every model ID is a pinned snapshot, including the dateless IDs. From the 4.6 generation on, the "alias" row on the models page just repeats the ID.
- All four current models (Fable 5.2, Opus 5.5, Sonnet 5.5, Haiku 5.5) have a 1M-token context window and 128K max output.
- The overview says: "If you're unsure which model to use, start with Claude Opus 5.5."
- Opus 5.5: adaptive thinking is always on and can't be turned off. Use `effort` to control depth, latency and cost.
- Unify rule (`docs/agent-brains.md`): keep the map in one file so a model retirement is a one-line change. `inherit` or a missing `model` falls back to a Unify default chosen by the owner (`docs/08-agent-console.md` §3.1). Reject any value that is not in the map; never pass client-supplied model strings through.

## 3. Streaming (Server-Sent Events)
Set `"stream": true`. Event flow:
1. `message_start`: a `Message` with empty `content`.
2. For each content block: `content_block_start`, any number of `content_block_delta`, then `content_block_stop`. Each block has an `index` matching its place in the final `content` array. Some blocks arrive whole, with no deltas (for example `redacted_thinking`).
3. One or more `message_delta` events. Their `usage` token counts are **cumulative**.
4. `message_stop`.

- `ping` events can appear anywhere.
- An `error` event can arrive mid-stream, for example `overloaded_error` (HTTP 529 in non-streaming calls).
- Delta types include `text_delta`, `input_json_delta` (partial tool input as `partial_json`) and `thinking_delta`.
- "New event types may be added, and your code should handle unknown event types gracefully." The relay must ignore unknown events, not crash.

## 4. What this means for the chat Function
- Relay `text_delta` text to the browser. Buffer `input_json_delta` until `content_block_stop`, then parse the `propose_change` input once.
- Record `usage` from the last `message_delta` into the per-user token budget.
- The Netlify streaming limit is 60 s (see `netlify-function-limits-for-chat.md`), so cap `max_tokens` per turn and choose `effort` per route.
