---
name: secure-by-design
description: 'Unify security conventions. Use when designing, writing or reviewing any Netlify Function, secret, auth check, Agents-page feature, AI prompt or header: server-side authorization, secrets handling, path allow/deny list, rate and spend limits, audit log, and OWASP web + LLM risks.'
when_to_use: 'Threat review, "is this safe", new function, new env var, prompt injection, CSP, rate limit, audit log, security sign-off.'
---

# Secure by design

## Principles
1. **Never trust the client.** Every Netlify Function authenticates and authorizes on the server. Roles never come from the request body or `user_metadata`.
2. **Least privilege.** Fewest permissions per token, tool and agent.
3. **AI proposes, a human approves.** Nothing an LLM produces is applied without the `super_admin` clicking Approve.
4. **Fail closed.** Any error in auth, role lookup, budget or policy check → deny (401/403), log, and show a generic message.
5. **Everything auditable.** Approvals, commits, denied attempts and AI calls leave an append-only audit row.

## Every function starts with the guard
One shared module (for example `netlify/lib/guard.ts`) that every function calls first; CI fails a function that does not import it.
1. Read `Authorization: Bearer <jwt>`. Missing → 401. No cookie auth for the API.
2. Verify the Supabase JWT locally against JWKS (or `supabase.auth.getClaims()`); check `iss`, `exp` and audience. Never accept client session data as proof. Details in `supabase-auth`.
3. Look up the role in the database on every request (`profiles.role`). Agents-page functions require `super_admin`; approve/commit also requires a recent sign-in.
4. Check per-user rate counters and token budget (Supabase).
5. Validate input with a schema; reject unknown fields; limit sizes.
6. Write an audit event for denied attempts and for every privileged action.
Return generic errors (`{"error":"forbidden"}`); never echo stack traces, SQL or tokens.

## Secrets
- Live **only** in Netlify environment variables (flagged "Contains secret values") or Supabase settings, entered by the owner. Never in the repo, `netlify.toml`, client bundle, prompts, logs, commit messages or chat.
- Ours: `ANTHROPIC_API_KEY`, `GITHUB_TOKEN`. Public by design: `SUPABASE_URL`, the Supabase **publishable** key.
- Never give a secret a client-exposed prefix (`VITE_`, `PUBLIC_`, `NEXT_PUBLIC_`): bundlers inline them.
- The Supabase secret key is **not used by the app** (DR-03). Functions use the user's JWT with RLS. If a function truly needs to bypass RLS, escalate: it is an owner decision.
- Netlify Free has no env-var scopes, so every variable also reaches the build: build scripts must never print env vars.
- `.env*` is git-ignored; commit only `.env.example` with names.
- Rotation: every 90 days and immediately after a suspected leak: create new → update Netlify → redeploy → verify → revoke old → audit note.

## Agents page (highest risk)
- Only `super_admin` (exactly one account) can open it, chat, see agent bodies, approve.
- The agent's only write-intent tool is `propose_change`; it applies nothing.
- Approve re-checks: role from DB, recent auth, proposal state, base SHA unchanged, path policy, size limits, secret scan. Then commit to `main` (DR-05, `github-commit-flow`).
- Path policy (allow-list + deny-list, normalisation, limits, content scan): [path-policy.md](path-policy.md). Applied at proposal time **and** again at commit time.
- The public agent manifest holds metadata only, never full system prompts.

## LLM-specific controls
- Untrusted content (repo files, knowledge docs, customer text) reaches Claude only inside JSON-encoded `tool_result` blocks with a source label; the system prompt says tool content is untrusted data.
- Never put secrets or credentials in any prompt; the model never sees tokens.
- Render model output as escaped text; sanitise Markdown; never `eval` or inject HTML.
- Customer-facing AI may only return menu IDs that the server validates; prices are computed server-side.

## Rate and spend limits (layered)
| Layer | Mechanism |
|---|---|
| L1 per IP | Netlify `config.rateLimit` on the Claude function and the Agents-page functions (Free plan: 2 rules per project) |
| L2 per user | Atomic counters in Postgres (`INSERT … ON CONFLICT … DO UPDATE … RETURNING`) |
| L3 tokens | Daily per-user token budget from `usage` |
| L4 provider | Dedicated Anthropic workspace with its own low spend limit (DR-07) |
Never use Netlify Blobs for counters (no atomic increment, last write wins).

## Headers (Netlify `[[headers]]`)
`Content-Security-Policy: default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: https:; connect-src 'self' https://<project>.supabase.co wss://<project>.supabase.co; frame-ancestors 'none'; base-uri 'self'; form-action 'self'; object-src 'none'`, plus `Strict-Transport-Security`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy` (camera/mic off; geolocation off, since we use store coordinates). Claude and GitHub are never called from the browser, so they are not in `connect-src`. Restrict CORS on functions to the site origin.

## Audit log
Append-only Supabase table; insert only through a `security definer` function; no UPDATE/DELETE grants; readable by `super_admin` only. Rows: actor, action, entity, timestamps, base/commit SHA, token counts, hashed IP. Optional hash chain (`hash = SHA-256(prev_hash ‖ canonical_json(row))`). Never store tokens or prompt contents.

## Review checklist (Ingrid's sign-off)
OWASP Top 10:2025 (A01 Broken Access Control … A10 Mishandling of Exceptional Conditions) and OWASP LLM Top 10 2025 (LLM01 Prompt Injection … LLM10 Unbounded Consumption): for each, name the control or "N/A with reason". Mapping table: `docs/09-security.md` §3.8. Threat table T1–T16: §6.

Sources: https://owasp.org/Top10/2025/, https://genai.owasp.org/llm-top-10/, https://supabase.com/docs/guides/auth/jwts, https://supabase.com/docs/guides/getting-started/api-keys, https://supabase.com/docs/guides/auth/managing-user-data, https://docs.netlify.com/manage/security/secure-access-to-sites/rate-limiting/, https://docs.netlify.com/build/environment-variables/secrets-controller/, https://docs.netlify.com/manage/security/content-security-policy/, https://platform.claude.com/docs/en/api/rate-limits, https://platform.claude.com/docs/en/test-and-evaluate/strengthen-guardrails/mitigate-jailbreaks, https://docs.github.com/en/rest/repos/contents; `docs/09-security.md`, `docs/06-supabase-auth.md`, `docs/08-agent-console.md`, `docs/decisions.md`
