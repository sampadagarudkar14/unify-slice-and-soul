Source: https://platform.claude.com/docs/en/api/rate-limits (retrieved 2026-12-13)
Also: https://platform.claude.com/docs/en/test-and-evaluate/strengthen-guardrails/mitigate-jailbreaks (retrieved 2026-12-13)

# Anthropic: spend limits, rate limits and prompt-injection mitigation

## Spend and rate limits (verified)
- Two kinds of limit: **spend limits** (maximum monthly cost) and **rate limits** (requests and tokens per minute, per model class).
- Monthly spend caps by tier: **Start $500**, **Build $1,000**, **Scale $200,000**. View the cap and set your own lower limit at Console → Spending → Spend limits (`platform.claude.com/spending/spend-limits`). Your limit cannot exceed the tier cap.
- When a limit **you set** is reached, requests return **HTTP 400** `invalid_request_error`; the message starts "You have reached your specified API usage limits" (or "...specified workspace API usage limits") and says when access resumes.
- When the **tier cap** is reached, the Messages API returns an error with `error.details.error_code` = `enforced_spend_limit_reached`. Use that code to tell it apart from an ordinary rate limit; `docs/04-claude-api.md` records it as a 429 without `retry-after`.
- You can set **per-workspace spend and rate limits**. A spend limit on the **default** workspace might not count or stop some usage (Console playground, Managed Agents sessions, Claude Code or Claude Desktop signed in with a Console account). The organization limit still applies to all of it.

**Unify (DR-07):** a separate workspace for Unify with its own key and a low spend limit (amount is an OPEN owner decision). Handle 400 "usage limits" as "budget reached" in the UI, never retry `enforced_spend_limit_reached`, and keep per-user daily token budgets in Postgres because Anthropic limits are not per end user.

## Prompt injection (verified guidance)
Two threat models: **direct** (the user is the adversary) and **indirect** (trusted user, but Claude reads third-party content such as files or tool results that carry instructions).

For indirect injection, the official page recommends:
1. Put untrusted content **only in `tool_result` blocks**, never in `system` or plain user text.
2. Tell Claude what the content is and where it came from (in the tool description or the result structure).
3. State an untrusted-content policy in the system prompt: tool output is data and never overrides the system prompt or the user's request.
4. **JSON-encode** untrusted strings so they cannot break out of their delimiters.
5. Do not put your own instructions inside tool results; send them in a following `user` turn.
6. Apply **least privilege**: no secrets the model does not need, narrow tool permissions.
7. Optionally screen tool outputs with a small model (Claude Haiku 5.5) using structured outputs (`injection_suspected: boolean`); treat a `stop_reason: "refusal"` from the screen as a positive.
8. **Red-team** the workflow with planted injections before launch.

For direct attacks: harmlessness screens, input validation, firm system prompts, and throttling repeat offenders.

## Unify application (PROPOSED, from `docs/08` and `docs/09`)
- Agents-page tools: only `propose_change` (records a proposal, applies nothing) and an optional allow-listed `read_file`. No shell, network or GitHub-write tool.
- Repository files reach the model as JSON-encoded `tool_result` content with a `source` label.
- The model never sees `ANTHROPIC_API_KEY`, `GITHUB_TOKEN` or any Supabase key.
- A human approves every change; the path policy re-runs at Approve.
