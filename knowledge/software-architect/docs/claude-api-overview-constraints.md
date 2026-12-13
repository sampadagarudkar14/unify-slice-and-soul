Source: https://platform.claude.com/docs/en/api/overview (retrieved 2026-12-13)
Also: https://platform.claude.com/docs/en/api/rate-limits (retrieved 2026-12-13); models, streaming and tool-use facts as verified in `docs/04-claude-api.md`

# Claude API overview — the constraints an architect needs

## Verified on the API overview page
- The Claude API is a RESTful API at `https://api.anthropic.com`. Generally available APIs include **Messages** (`POST /v1/messages`), Message Batches (50 % cheaper, asynchronous), Token Counting, Models, Files and Skills. Agents, Sessions and Environments (Claude Managed Agents) are in beta.
- **Headers for direct HTTP calls:** `Authorization: Bearer <token>` (an access token or a Developer API key) — required unless `x-api-key` is set; `x-api-key` is now described as a **legacy fallback**; `anthropic-version` is required (example value `2026-10-21`); `content-type: application/json`; `anthropic-workspace-id` is needed with an organization-scoped key. The official SDKs set these for you.
- **Request size limit:** 128 MB for Messages and Token Counting (413 `request_too_large` above it).
- Responses carry `request-id`, `anthropic-organization-id` and `anthropic-workspace-id` headers; log `request-id` for support.
- Cloud platforms (Bedrock, Google Cloud, Microsoft Foundry, Claude Platform on AWS) exist; Unify uses the first-party API.

## Verified on the rate-limits page
- Monthly spend caps by tier (Start $500, Build $1,000, Scale $200,000); you can set a lower organization or **per-workspace** spend and rate limit. Hitting your own limit returns HTTP 400 `invalid_request_error`.

## Conflict to flag
`docs/04-claude-api.md` §2.2 lists the header as `x-api-key` and does not mention `Authorization: Bearer` or the `anthropic-workspace-id` header. The overview page now calls `x-api-key` a legacy fallback. Using the official SDK avoids the question; raise it with the agent-console-engineer through the orchestrator.

## Architectural consequences for Unify (PROPOSED)
1. **Server-side only.** Claude is called from Netlify Functions; the key is a Netlify secret (DR-07) and never reaches the browser or the model's context.
2. **Fit the 60 s function limit:** stream customer and Agents-page chat turns with a `max_tokens` cap; anything longer needs a background function writing to Postgres.
3. **One model map:** agent `model:` aliases map to API IDs in one config file (`docs/agent-brains.md`: `opus` → `claude-opus-5-5`, `sonnet` → `claude-sonnet-5-5`, `haiku` → `claude-haiku-5-5`).
4. **Cost is architecture:** per-user daily token budgets in Postgres, a dedicated Anthropic workspace with its own spend limit, prompt caching for stable system prompts.
5. Untrusted text reaches the model only as JSON-encoded `tool_result` content (see the security-engineer's notes).
