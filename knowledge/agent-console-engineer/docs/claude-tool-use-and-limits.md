Source: https://platform.claude.com/docs/en/agents-and-tools/tool-use/overview (retrieved 2026-12-13)
Source: https://platform.claude.com/docs/en/agents-and-tools/tool-use/define-tools (retrieved 2026-12-13)
Source: https://platform.claude.com/docs/en/agents-and-tools/tool-use/strict-tool-use (retrieved 2026-12-13)
Source: https://platform.claude.com/docs/en/api/rate-limits (retrieved 2026-12-13)

# Tool use (strict) and rate and spend limits

## 1. Client tools
- A tool definition has `name`, `description` and `input_schema` (JSON Schema). Claude replies with `stop_reason: "tool_use"` and one or more `tool_use` blocks. Your code runs the tool and sends back `tool_result` blocks, all in one user message. Report a failed tool with `is_error: true`.
- `tool_choice: {"type":"auto"}` is the default; `disable_parallel_tool_use: true` limits Claude to one tool call per turn.

## 2. Strict tool use
- `strict: true` on a tool "guarantees Claude's tool inputs match your JSON Schema" through grammar-constrained sampling.
- Supported models include `claude-opus-5-5`, `claude-sonnet-5-5` and `claude-haiku-5-5`.
- The docs' examples set `"additionalProperties": false` on object schemas. Only a subset of JSON Schema is supported (see the structured-outputs "JSON Schema limitations" section linked from the strict tool use page).
- Unify's `propose_change` tool (schema in `docs/08-agent-console.md` §3.4) uses `strict: true`. Strict mode guarantees the **shape**, not the **safety**: the server still checks every path and size (see `examples/atomic-commit/`).

## 3. Forced tool choice: not on Opus 5.5 or Sonnet 5.5
From "Define tools → Forcing tool use":
- On Claude Fable 5.2, Claude Opus 5.5, Claude Sonnet 5.5 (and Fable 5.1 and the Mythos models), `tool_choice: {"type":"any"}` and `{"type":"tool","name":...}` **return a 400 error**.
- What to use instead: `auto` with strict tool use, or structured outputs when you need a fixed JSON reply. `none` is also supported. Prompting still influences which tool `auto` picks.
- Manual extended thinking (`thinking: {type:"enabled"}`) also blocks `any`/`tool` on older models.
- **Unify rule:** the chat Function always sends `tool_choice` `auto` (or leaves it out) with `strict: true` on `propose_change`. A test should assert this, because the Agents page defaults to Opus 5.5.

## 4. Rate limits
- Measured per model class as RPM, ITPM and OTPM, enforced with a token bucket. Exceeding one returns HTTP 429; when the response has `retry-after`, wait that many seconds.
- `cache_read_input_tokens` do **not** count toward ITPM, so prompt caching of the agent system prompt helps.
- **Ramp limits**: a sharp jump in usage can return 429 even under your ITPM/OTPM limits.

## 5. Spend limits
| Usage tier | Monthly spend cap |
|---|---|
| Start | $500 |
| Build | $1,000 |
| Scale | $200,000 |
| Custom | no cap; arranged with the account team |

- At the tier cap: HTTP 429, `rate_limit_error`, `error.details.error_code: "enforced_spend_limit_reached"`, **no** `retry-after`. Retrying fails until 00:00 UTC on the 1st of next month. Never auto-retry this.
- You can set your own lower limit in Console → Spending → Spend limits. When it is reached: HTTP 400 `invalid_request_error`, message starting "You have reached your specified API usage limits" (or "...workspace API usage limits").
- Workspaces can have their own spend and rate limits. A limit on the **default** workspace might not count some usage (Console playground, Claude Code sign-ins), so DR-07's separate workspace for Unify is the right choice.

## 6. Error mapping for the chat Function
| Response | Meaning | Function behaviour |
|---|---|---|
| 429 with `retry-after` | Rate or ramp limit | Tell the admin to retry after N s; at most one delayed retry |
| 429 `enforced_spend_limit_reached` | Tier cap reached | Do not retry; show "monthly cap reached" |
| 400 "specified API usage limits" | Unify's own spend limit | Do not retry; show "budget reached" admin alert |
| 400 on `tool_choice` any/tool | Forced tool use on Opus/Sonnet 5.5 | Bug: fix the request (use `auto` + `strict`) |
| Mid-stream `overloaded_error` | Overloaded (529) | Show a friendly retry message |
| `stop_reason: "refusal"` | Model declined | Show a safe fallback message |
