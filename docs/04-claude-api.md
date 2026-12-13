# 04 — Claude API: Messages, Models, Tool Use, Streaming

> **Superseded notes (2026-12-13, orchestrator):** Headers: superseded by **DR-33** (use the official SDK; it sets the headers). Model per feature: **DR-39**. Paid AI is off by default with budgets in **DR-27**.

> Research topic 4 · Retrieved **2026-12-13** · Status: research only (no application code)
> Labels: **VERIFIED FACT** = read in official docs on the retrieval date · **PROPOSED** = our design suggestion · **ASSUMPTION** = unverified estimate

## 1. Summary

Unify will call Claude only from Netlify Functions (server side), never from the browser. Everything goes through one endpoint, `POST https://api.anthropic.com/v1/messages`. Tool use, structured outputs and streaming are features of that endpoint, not separate APIs. Per the official docs, Anthropic recommends **Claude Opus 5.5** (`claude-opus-5-5`) as the default model for most workloads. **Claude Haiku 5.5** (`claude-haiku-5-5`) is the cheap, fast option for high-volume, latency-sensitive tasks like classification. Streaming uses Server-Sent Events (SSE), which pairs with Netlify's response streaming (see `03-netlify-platform.md`). Cost control combines Console spend limits, per-request `max_tokens`, the `effort` setting and server-side budgets that Unify tracks itself.

## 2. Verified facts

### 2.1 Models (VERIFIED FACT — [Models overview](https://platform.claude.com/docs/en/models/overview))

| | Claude Fable 5.2 | Claude Opus 5.5 | Claude Sonnet 5.5 | Claude Haiku 5.5 |
|---|---|---|---|---|
| API ID | `claude-fable-5-2` | `claude-opus-5-5` | `claude-sonnet-5-5` | `claude-haiku-5-5` |
| Positioning | Demanding reasoning, long-horizon agentic work | Long-running agentic coding and knowledge work; "start with" this model | Best speed/intelligence balance | High-volume, latency-sensitive (classification, extraction, routing) |
| Latency | Moderate | Moderate | Fast | Fastest |
| Price input / output per MTok | $8 / $40 | $4 / $20 | $2 / $10 | from $0.10 / from $0.50 |
| Thinking | Adaptive (always on) | Adaptive (always on) | Adaptive | Adaptive |
| Default `effort` | `high` | `medium` | `high` | `medium` |
| Context / max output | 1M / 128K | 1M / 128K | 1M / 128K | 1M / 128K |

- Every model ID is a pinned snapshot, including the dateless IDs ([Models overview](https://platform.claude.com/docs/en/models/overview)).
- Batch API requests cost 50% less. Prompt-cache reads on Opus 5.5 and Sonnet 5.5 cost 0.05× the base input price ([Pricing](https://platform.claude.com/docs/en/about-claude/pricing)).
- Haiku 5.5 costs $0.10 / $0.50 per MTok for prompts up to 100K tokens and $0.50 / $2.50 above that ([Pricing](https://platform.claude.com/docs/en/about-claude/pricing)).
- On Opus 5.5, thinking cannot be disabled. `effort` (`low`…`max`, set in `output_config`) is the depth/cost control. Forced `tool_choice` (`any` / `tool`) returns HTTP 400, so use `auto` together with `strict: true` ([Models overview](https://platform.claude.com/docs/en/models/overview), [Tool use](https://platform.claude.com/docs/en/agents-and-tools/tool-use/overview)).
- Assistant-message prefill is not supported on current models. Use structured outputs (`output_config.format`) instead.

### 2.2 Messages API (VERIFIED FACT — [Create a Message](https://platform.claude.com/docs/en/api/messages/create))
- Required body fields: `model`, `max_tokens`, `messages[]` (`user`/`assistant` turns). The system prompt goes in the top-level `system` field. Optional: `tools`, `tool_choice`, `stream`, `output_config` (`effort`, `format`), `thinking`, `metadata`.
- Headers: `x-api-key`, `anthropic-version`, `content-type: application/json`. The official TypeScript SDK `@anthropic-ai/sdk` sets these headers automatically.
- The response has `content[]` blocks (`text`, `tool_use`, `thinking`), `stop_reason` (`end_turn`, `max_tokens`, `tool_use`, `refusal`, `pause_turn`, …) and `usage` (input, output and cache token counts). Always check `stop_reason` before reading `content`.

### 2.3 Tool use (VERIFIED FACT — [Tool use overview](https://platform.claude.com/docs/en/agents-and-tools/tool-use/overview))
- **Client tools** run in your application. Claude replies with `stop_reason: "tool_use"` and one or more `tool_use` blocks. Your code runs each call and returns a `tool_result` block. **Server tools** (`web_search`, `web_fetch`, `code_execution`, `tool_search`) run on Anthropic's infrastructure.
- Each tool definition has `name`, `description` and `input_schema` (JSON Schema). Adding `strict: true` guarantees that `tool_use.input` matches the schema exactly.
- With the default `tool_choice: {type:"auto"}`, Claude decides on each turn whether to call a tool. `disable_parallel_tool_use: true` limits it to at most one call per turn.
- Claude may make several parallel tool calls. Return all of their `tool_result` blocks in one user message. Report a failed tool with `is_error: true`; don't drop it.

### 2.4 Streaming (VERIFIED FACT — [Streaming](https://platform.claude.com/docs/en/build-with-claude/streaming))
- Set `"stream": true` to receive SSE. The event sequence is `message_start` → for each block (`content_block_start` → `content_block_delta`* → `content_block_stop`) → `message_delta` → `message_stop`. `ping` events can appear anywhere in the stream.
- Delta types: `text_delta`, `input_json_delta` (partial tool input), `thinking_delta`, `signature_delta`.
- An `error` event can arrive mid-stream (e.g. `overloaded_error`, which corresponds to HTTP 529).
- The SDKs provide `.finalMessage()` / `.get_final_message()` when you need only the complete message.

### 2.5 Rate limits and spend limits (VERIFIED FACT — [Rate limits](https://platform.claude.com/docs/en/api/rate-limits))
- Limits are measured in RPM, ITPM and OTPM per model class and enforced with a token-bucket algorithm. When exceeded, the API returns HTTP 429, often with a `retry-after` header. Cached input tokens (`cache_read_input_tokens`) do **not** count toward ITPM.
- Monthly spend caps by tier: **Start $500**, **Build $1,000**, **Scale $200,000**. Custom-tier caps are arranged with Anthropic.
- An organization can set its own **lower** spend limit in Console → Spending → Spend limits. Once usage reaches it, requests return HTTP 400 `invalid_request_error` ("You have reached your specified API usage limits"). Workspace-level limits also exist.
- When the tier cap itself is reached, the API returns HTTP 429 `rate_limit_error` with `error.details.error_code: "enforced_spend_limit_reached"` and **no** `retry-after` header. Retries fail until access resumes on the 1st of the next month (00:00 UTC).

## 3. Practical application to Unify (PROPOSED)

| Use case | Model (proposed) | Pattern |
|---|---|---|
| Menu recommendations ("what should I order tonight?") using order history + weather | `claude-haiku-5-5` (cost) or `claude-sonnet-5-5` (quality) | Single call with structured output (JSON list of menu item IDs and reasons). Validate the IDs against the menu table |
| Customer chat / order help | `claude-sonnet-5-5` | Streamed. Tools: `search_menu`, `get_order_status` (read-only, scoped to the caller's own orders) |
| Business insights for the owner (sales summaries) | `claude-opus-5-5` | Single streamed call over aggregated, anonymised metrics; no raw PII |
| Agent Console chat and code proposals (super admin only) | `claude-opus-5-5` (Anthropic's documented default) | Streamed. Client tool `propose_change` with `strict: true` (path + new content + rationale). The tool only **records** a proposal and never commits |

**Proposed guardrails**
- The API key exists only as a Netlify environment variable (`ANTHROPIC_API_KEY`), readable only by functions. It must never use a `VITE_`/public prefix.
- Every call sets an explicit `max_tokens`. The `effort` level is chosen per route (`low` for chat and recommendations, `high` for code proposals).
- Each user and each day has a server-side token budget, counted from `response.usage` and stored in Supabase/Blobs. Calls are refused once the budget is reached.
- Set an organization or workspace spend limit in the Console below the tier cap (for example $50/month at launch; ASSUMPTION, owner to confirm).
- Use prompt caching for the stable system prompt and menu context to cut cost.
- Treat any user text and repository content the model reads as untrusted, because it can carry prompt injection. Validate tool outputs server-side (see `09-security.md`).

## 4. Architecture recommendations
1. All Claude calls go through `netlify/functions/ai-*.ts` using `@anthropic-ai/sdk`, the official SDK. Do not hand-roll HTTP.
2. Stream SSE from Claude through to the browser with a Netlify streaming function. Use plain (non-streaming) JSON for short recommendation calls.
3. Make the model ID configurable per route through an env var (e.g. `CLAUDE_MODEL_CHAT`), so the owner can change it without a code edit.
4. Log the token usage of every call (user ID, route, model, input/output tokens) to support cost analytics.
5. Handle errors by type: 429 (honour `retry-after`; never retry `enforced_spend_limit_reached`), 529 or a mid-stream `overloaded_error` (show a friendly retry message), 400 caused by a spend limit (show an admin alert), and `refusal` (show a safe fallback message).

## 5. Technical limitations
- Opus-class responses can take tens of seconds or longer. A synchronous or streaming Netlify Function stops at 60 s (see `03-netlify-platform.md`), so each chat turn needs a `max_tokens` cap and long agent work needs a background function (15 min, no streaming).
- Model IDs eventually retire. The docs list Opus 5.5 retirement as "not sooner than September 22, 2027".
- On Opus 5.5 and Sonnet 5.5, thinking can't be turned off; you can only lower `effort`. Forced tool choice is not supported.
- Rate limits depend on the organization's usage tier. A new account starts with low limits.

## 6. Risks and mitigations
| Risk | Mitigation |
|---|---|
| API key leaked into the frontend bundle or the repository | Server-only env var, secret scanning and push protection, `.gitignore` for `.env*`, key rotation |
| Runaway spend (abuse or loops) | Console spend limit, per-user daily token budget, rate limiting, `max_tokens` cap, a cap on agent-loop iterations |
| Prompt injection makes an agent propose malicious code | The tool only proposes changes, a human approves each one, path allow-list and deny-list, diff review, branch protection |
| Hallucinated menu items or prices | Only menu IDs from the database are accepted, prices are always computed server-side, never taken from model text |
| Provider outage | Fall back to non-AI recommendations (popular items, weather rules) |

## 7. Decisions requiring owner approval
1. Model per route, which is a cost vs quality trade-off. Recommended: Haiku 5.5 for recommendations, Sonnet 5.5 for customer chat, Opus 5.5 for Agent Console and business insights.
2. Monthly Anthropic spend limit and per-user daily token budget.
3. Whether customers get free-form AI chat at launch, or only structured recommendations (lower risk and cost).
4. Who owns the Anthropic Console organization and API keys, and the key rotation schedule.

## 8. Sources
| Title | URL | Retrieved |
|---|---|---|
| Models overview | https://platform.claude.com/docs/en/models/overview | 2026-12-13 |
| Pricing | https://platform.claude.com/docs/en/about-claude/pricing | 2026-12-13 |
| Create a Message (API reference) | https://platform.claude.com/docs/en/api/messages/create | 2026-12-13 |
| Tool use overview | https://platform.claude.com/docs/en/agents-and-tools/tool-use/overview | 2026-12-13 |
| Streaming messages | https://platform.claude.com/docs/en/build-with-claude/streaming | 2026-12-13 |
| Rate limits and spend limits | https://platform.claude.com/docs/en/api/rate-limits | 2026-12-13 |
| Effort parameter | https://platform.claude.com/docs/en/build-with-claude/effort | 2026-12-13 (linked from Models overview) |
| TypeScript SDK | https://github.com/anthropics/anthropic-sdk-typescript | 2026-12-13 (reference) |
