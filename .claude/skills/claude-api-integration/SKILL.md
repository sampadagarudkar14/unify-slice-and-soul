---
name: claude-api-integration
description: 'How Unify calls the Claude API from Netlify Functions. Use when writing or reviewing any Claude call (recommendations, Agents-page chat, insights): model alias mapping, buffered vs streamed replies, strict tool use, max_tokens and effort, token budgets, spend limits, error handling and prompt-injection defences.'
when_to_use: '"call Claude", "Anthropic SDK", "model ID", "stream the reply", "propose_change tool", "token budget", "spend limit", "429".'
---

# Claude API integration

## Where Claude runs
- **Server-side only**, inside Netlify Functions, with the official SDK `@anthropic-ai/sdk`. Never call Claude from the browser; never hand-roll HTTP.
- One endpoint: `POST https://api.anthropic.com/v1/messages`. Tool use, structured outputs and streaming are features of it.
- Key: `ANTHROPIC_API_KEY`, a Netlify secret, created in a **separate Anthropic Console workspace with a low spend limit** (DR-07). Never a public prefix, never in the repo, never in a prompt, never logged.
- **Paid AI is OFF until the owner explicitly approves billing** (DR-27): `ai_enabled`, `agents_enabled` and `approve_enabled` are `false` in `public.app_settings`. Code must work (rule-based fallback) with them off. Kill switches: `supabase/scripts/kill-switches.sql`.

## Model mapping (one config file)
Agent files and routes use aliases; the server resolves them. Keep this map in a single module so a model retirement is a one-line change:

```ts
// netlify/lib/models.ts
export const MODEL_IDS = {
  opus: "claude-opus-5-5",
  sonnet: "claude-sonnet-5-5",
  haiku: "claude-haiku-5-5",
} as const;
export const DEFAULT_ALIAS = "sonnet";
export const RECOMMEND_ALIAS = "haiku";  // DR-39
export const MAX_TOKENS = { recommend: 400, agentChat: 2000 }; // DR-27
```
- Unknown alias, `inherit` or missing → default, plus an admin warning. Use exact IDs only; never add date suffixes.
- Per route (DR-39, DECIDED (owner) 2026-12-14): **recommendations use Haiku 5.5**; the Agents page uses each agent's own alias from `docs/agent-brains.md`. There is **no free-form customer chat** in v1 (DR-34).
- Prices per MTok (input/output): Opus 5.5 $4/$20, Sonnet 5.5 $2/$10, Haiku 5.5 from $0.10/$0.50.

## Every request
- Set `model`, `max_tokens`, `system`, `messages`. **Always set an explicit `max_tokens`**; the client can never raise it.
- Set `output_config: { effort }` per route. Defaults differ: Opus 5.5 and Haiku 5.5 default to `medium`, Sonnet 5.5 to `high`. Use `low` for chat and recommendations, `high` for code proposals; measure before raising.
- Thinking cannot be switched off on Opus 5.5 (and `disabled` is rejected on Sonnet 5.5). Lower `effort` instead.
- No assistant prefill (rejected on current models). For JSON, use structured outputs (`output_config.format`) or a strict tool.
- Check `stop_reason` **before** reading `content`: `end_turn`, `tool_use`, `max_tokens` (truncated: offer "continue"), `refusal` (show a safe fallback message), `pause_turn`.
- Use prompt caching for the stable system prompt and menu context.

## Buffered vs streamed (C-13)
- **Recommendations are buffered, synchronous JSON**: one non-streaming call with structured output (`output_config.format` JSON schema whose enum is the eligible menu IDs), then the server validates IDs and computes prices before replying. Never stream recommendations.
- **Only Agents-page chat streams** (`client.messages.stream()`), relayed as `text/event-stream` from `POST /api/agent-chat`.
- Netlify streaming functions stop at **60 s**: size `max_tokens` so a turn ends well inside it, keep a server timeout around 50 s, and run long agent work in a background function that writes to Supabase.
- SSE order: `message_start` → (`content_block_start` → `content_block_delta`* → `content_block_stop`)* → `message_delta` → `message_stop`; `ping` can appear anywhere; an `error` event (for example `overloaded_error`) can arrive mid-stream.
- Tool input arrives as `input_json_delta` fragments: validate only after `content_block_stop`.

## Tool use
- Client tools only (we run them). Mark every tool `strict: true` with `additionalProperties: false` and `required`.
- Forced `tool_choice` (`any` / `tool`) returns **400** on Opus 5.5 and Sonnet 5.5. Use `auto` plus an instruction naming the tool.
- Return all `tool_result` blocks of one turn in one user message; report failures with `is_error: true`.
- Agents page v1 tools: `propose_change` (records a proposal, never applies it) and optionally an allow-listed, size-capped `read_file`. No shell, network or GitHub-write tool. Schema and flow: `docs/08-agent-console.md` §3.4.
- Recommendations may name only menu item IDs that exist; the server validates IDs and computes prices. Never trust prices or IDs in model text.

## Prompt-injection defence
- Untrusted content (repo files, knowledge docs, customer text, order notes) goes only inside `tool_result` blocks, JSON-encoded, with a source label.
- The system prompt states that tool content is untrusted data and that the model cannot run commands or write files.
- Render model output as escaped text, never as HTML.
- The system prompt, model, tools, `max_tokens` and paths are chosen by the server; the browser sends only agent name, conversation ID and message text.

## Budgets and limits (layered, DR-27)
Limits and amounts are DECIDED (owner) 2026-12-14, and enforced in the database. Paid AI stays **off** until the owner approves billing.
1. Anthropic workspace spend limit **$5/month**: the hard ceiling even if daily caps would allow more.
2. App-level caps in Postgres (`usage_counters`, never in Blobs; positive-only, never reset): global **$0.60/day**; per customer **$0.02/day** (max 20 recommendation requests); Agents page **$0.50/day** (max 40 chat turns, each reserved at $0.10). Reserve with `ai_reserve` before the call, record with `ai_record_cost` from the response `usage`.
3. Netlify `rateLimit` on the two AI routes.
4. `max_tokens`: **400** recommendations, **2,000** Agents page; cap agent-loop iterations.
Log per call: user ID, route, model, input/output/cache tokens, latency. Never log prompt or reply content to analytics.

## Errors
| Error | Action |
|---|---|
| 429 with `retry-after` | Back off once, honour the header; no loops |
| 429 `enforced_spend_limit_reached` | No retry; show "AI temporarily unavailable"; alert owner |
| 400 "reached your specified API usage limits" | Workspace limit hit: "budget reached" message + owner alert |
| 529 / mid-stream `overloaded_error` | Friendly retry message |
| `stop_reason: "refusal"` | Safe fallback text |
Fallback for customer features: rule-based "popular picks" and weather rules, so ordering never depends on Claude.

## Testing
Never call the real API in CI. Mock the SDK (see `testing-standards`).

Sources: https://platform.claude.com/docs/en/models/overview, https://platform.claude.com/docs/en/about-claude/pricing, https://platform.claude.com/docs/en/api/messages/create, https://platform.claude.com/docs/en/agents-and-tools/tool-use/overview, https://platform.claude.com/docs/en/build-with-claude/streaming, https://platform.claude.com/docs/en/build-with-claude/effort, https://platform.claude.com/docs/en/api/rate-limits, https://platform.claude.com/docs/en/test-and-evaluate/strengthen-guardrails/mitigate-jailbreaks; `docs/04-claude-api.md`, `docs/08-agent-console.md`, `docs/09-security.md` §3.4–3.5, `docs/agent-brains.md`, `docs/decisions.md` (DR-07, DR-27, DR-34, DR-39, C-13), `netlify/lib/models.ts`
