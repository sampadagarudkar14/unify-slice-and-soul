# 09 — Security (research)

> **Superseded notes (2026-12-13, orchestrator):** Superseded by **DR-03** (no `SUPABASE_SECRET_KEY`; role in `profiles.role`, not `user_roles`), **DR-05** (commit to `main` with safeguards, not branch + PR), **DR-06** (no Pull requests permission), **DR-32** (no `NETLIFY_API_TOKEN`), **DR-31** (`audit_log` without HMAC chain in v1) and **DR-26** (allow-list narrowed to `src/content/**/*.md|json`).

> Stage: RESEARCH ONLY. No application code. Snippets are illustrative.
> Retrieval date for all sources: 2026-12-13.
> Labels: **VERIFIED FACT** = confirmed in official docs (linked inline). **PROPOSED** = recommendation for Unify. **Not verified** = could not be confirmed.
> Scope: whole Unify PWA, with extra depth on the Agent Console (see `08-agent-console.md`), because it can change production code.

---

## 1. Summary

Unify combines a static PWA, Netlify Functions, Supabase Auth/Postgres, the Claude API, the GitHub REST API and Netlify Blobs. The highest-risk capability is the **Agent Console**: an LLM proposes code changes that, once approved, are committed to GitHub and deployed. The security model rests on these principles:

1. **Never trust the client.** Every Netlify Function verifies the Supabase JWT and checks the super-admin role on the server. The role comes from `app_metadata` or a DB table, never from `user_metadata`.
2. **Least privilege everywhere.** The GitHub fine-grained token is scoped to one repo with Contents read/write and *no* Workflows permission. Secrets live in Netlify env vars with the Functions scope only. The Supabase secret key is used only in functions.
3. **Code changes are human-gated.** A server-enforced path allow-list and deny-list applies. Changes go to a branch + PR by default, the GitHub ruleset protects `main`, and a hash-chained audit log records every step.
4. **Bounded consumption.** Netlify code-based rate limits act per IP. Per-user counters and daily token budgets live in Supabase. `max_tokens` caps apply to every call. An Anthropic workspace spend limit is the final backstop.
5. **LLM-specific defenses.** Untrusted content goes only in `tool_result` blocks and is JSON-encoded. Tools are least-privilege. Output is rendered as escaped text. Proposals are validated server-side. A human reviews every proposal.

---

## 2. Verified facts

### 2.1 Supabase Auth / JWT
- **VERIFIED FACT** — Supabase recommends verifying JWTs with `supabase.auth.getClaims()` or a quality JWT library rather than implementing the algorithms yourself. The JWKS is at `https://<project>.supabase.co/auth/v1/.well-known/jwks.json` (asymmetric keys only) and is cached at the Supabase edge for 10 minutes. With a shared-secret (HS256) key, Supabase recommends verifying via `GET /auth/v1/user` and "strongly" recommends against verifying with the shared secret. ([JWTs](https://supabase.com/docs/guides/auth/jwts))
- **VERIFIED FACT** — The docs warn that secrets leak easily through env vars prefixed `NEXT_PUBLIC_`, `VITE_`, `PUBLIC_`. ([JWTs](https://supabase.com/docs/guides/auth/jwts))
- **VERIFIED FACT** — "Users can edit their own user metadata, so a role or tenant ID stored there lets a user grant themselves access." ([Managing user data](https://supabase.com/docs/guides/auth/managing-user-data)). `raw_user_meta_data` "is not a good place to store authorization data." ([RLS](https://supabase.com/docs/guides/database/postgres/row-level-security))
- **VERIFIED FACT** — A Custom Access Token Auth Hook can add role claims to the JWT for RBAC. ([Custom Claims & RBAC](https://supabase.com/docs/guides/database/postgres/custom-claims-and-role-based-access-control-rbac))
- **VERIFIED FACT** — Secret keys (`sb_secret_…`) bypass RLS and must be used only in backend components. Legacy `anon`/`service_role` keys are being deprecated in early 2027. ([API keys](https://supabase.com/docs/guides/getting-started/api-keys))

### 2.2 Netlify
- **VERIFIED FACT** — Rate limiting: code-based rules are available on **all plans**, defined in a function's exported `config.rateLimit` (`windowLimit`, `windowSize`, `aggregateBy: ["ip","domain"]`, optional `action: "rewrite"`), and the function must declare a `path`. Function rate limits **cannot** be defined in `netlify.toml`, though redirect rate limits can. Rule counts per project: Free/Starter/Personal = 2, Pro/Enterprise = 5, Enterprise HP Edge = 100. Per-domain aggregation (a shared limit across all clients), UI rules, and IP/geo/header targeting are Enterprise-HP-Edge only. `windowSize` is at most 180 s. Over-limit requests get `429`. Enforcement can lag **up to 10 seconds**. Invalid rules do **not** fail the deploy, so check the deploy log. ([Rate limiting](https://docs.netlify.com/manage/security/secure-access-to-sites/rate-limiting/))
- **VERIFIED FACT** — Env vars can be scoped to Builds / Functions / Runtime / Post processing (scopes require Pro or Enterprise), can hold different values per deploy context, and can be marked "Contains secret values" (Secrets Controller). Changes are captured in the team audit log. Values set in `netlify.toml` override UI values, and Netlify recommends the UI/CLI/API over the config file for sensitive values. ([Env vars overview](https://docs.netlify.com/build/environment-variables/overview/))
- **VERIFIED FACT** — A CSP is set through custom headers (`netlify.toml` `[[headers]]` or `_headers`). ([Content Security Policy](https://docs.netlify.com/manage/security/content-security-policy/), [Custom headers](https://docs.netlify.com/manage/routing/headers/))
- **VERIFIED FACT** — Synchronous and streaming functions have a 60 s limit; streaming responses are capped at 20 MB. ([Functions configuration](https://docs.netlify.com/build/functions/configuration/), [Functions API](https://docs.netlify.com/build/functions/api/))
- **VERIFIED FACT** — Netlify Blobs is eventually consistent by default (strong consistency is opt-in), and concurrent writes are last-write-wins. ([Netlify Blobs](https://docs.netlify.com/build/data-and-storage/netlify-blobs/))

### 2.3 Anthropic (Claude API)
- **VERIFIED FACT** — There are two limit types: **spend limits** (maximum monthly cost) and **rate limits** (RPM, ITPM, OTPM per model class, token-bucket). Usage tiers carry monthly spend caps: Start $500, Build $1,000, Scale $200,000, Custom none. An organization can set its own spend limit below the cap, and **per-workspace spend and rate limits** can be set in the Console or via the Rate Limits API. Hitting a self-set limit returns HTTP 400 `invalid_request_error` ("You have reached your specified … usage limits"). Hitting the tier cap returns 429 with `error_code: enforced_spend_limit_reached` and no `retry-after`. Rate-limit 429s may include `retry-after`, and responses carry `anthropic-ratelimit-*` headers. ([Rate limits](https://platform.claude.com/docs/en/api/rate-limits))
- **VERIFIED FACT** — Cached input tokens (`cache_read_input_tokens`) do not count toward ITPM. `max_tokens` does not count toward OTPM. ([Rate limits](https://platform.claude.com/docs/en/api/rate-limits))
- **VERIFIED FACT** — A spend limit on the **default** workspace might not count or stop some usage (Console playground, Claude Code, Managed Agents). ([Rate limits](https://platform.claude.com/docs/en/api/rate-limits)) → So use a **dedicated workspace** for Unify.
- **VERIFIED FACT** — Prompt-injection guidance: put untrusted content only in `tool_result` blocks, tell Claude the content's source, state an untrusted-content policy in the system prompt, JSON-encode untrusted strings, don't put your own instructions in tool results, apply least privilege, optionally screen tool outputs with a small model (Haiku) using structured outputs, and red-team. ([Mitigate jailbreaks and prompt injections](https://platform.claude.com/docs/en/test-and-evaluate/strengthen-guardrails/mitigate-jailbreaks))

### 2.4 GitHub
- **VERIFIED FACT** — Fine-grained PATs are recommended over classic tokens. Each is limited to one resource owner, supports expiration (infinite is allowed unless org policy blocks it), and unused tokens are removed after a year. There is a limit of 50 fine-grained PATs, and GitHub suggests a GitHub App for automations. ([Managing PATs](https://docs.github.com/en/authentication/keeping-your-account-and-data-secure/managing-your-personal-access-tokens))
- **VERIFIED FACT** — Creating or updating file contents needs "Contents: write". Modifying `.github/workflows` additionally needs "Workflows: write" (classic: `workflow` scope). ([Repository contents](https://docs.github.com/en/rest/repos/contents)) → A token **without** Workflows permission cannot alter CI workflows. This is a useful hard guard.
- **VERIFIED FACT** — Rulesets can restrict updates/deletions, require pull requests and approvals, require status checks, require signed commits, require linear history, and restrict file paths, extensions and sizes (push rules). ([Available rules for rulesets](https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-rulesets/available-rules-for-rulesets)). *Not verified*: which push rules are available on the owner's specific GitHub plan or repo visibility.

### 2.5 OWASP
- **VERIFIED FACT** — OWASP Top 10:2025: A01 Broken Access Control, A02 Security Misconfiguration, A03 Software Supply Chain Failures, A04 Cryptographic Failures, A05 Injection, A06 Insecure Design, A07 Authentication Failures, A08 Software or Data Integrity Failures, A09 Security Logging and Alerting Failures, A10 Mishandling of Exceptional Conditions. ([OWASP Top 10:2025](https://owasp.org/Top10/2025/))
- **VERIFIED FACT** — OWASP Top 10 for LLM Applications 2025: LLM01 Prompt Injection, LLM02 Sensitive Information Disclosure, LLM03 Supply Chain, LLM04 Data and Model Poisoning, LLM05 Improper Output Handling, LLM06 Excessive Agency, LLM07 System Prompt Leakage, LLM08 Vector and Embedding Weaknesses, LLM09 Misinformation, LLM10 Unbounded Consumption. ([genai.owasp.org](https://genai.owasp.org/llm-top-10/))

---

## 3. Proposed design for Unify

### 3.1 Server-side authorization on every function (PROPOSED)

A shared wrapper `withAuth(handler, { role: "super_admin" })` runs before any logic:

1. Read `Authorization: Bearer <jwt>`. If it is missing, return 401. Cookies are not used for API auth (see §3.7 CSRF).
2. Verify the token with `supabase.auth.getClaims(jwt)` (asymmetric signing keys, JWKS) and check `iss`, `aud = authenticated`, `exp`. Never use `getSession()` data from the client as proof. If the project uses HS256, call `/auth/v1/user` instead (VERIFIED guidance).
3. Authorize from a **server-controlled** source. Preferred: a `public.user_roles` table, readable only through RLS or a secret key in functions, checked on **every** request. That way a revoked role takes effect immediately and does not wait for token expiry. Optional fast path: a role claim injected by the Custom Access Token Hook from that table. Never `user_metadata`.
4. For high-impact actions (approve, commit), also require a recent sign-in (`iat`/`auth_time` age ≤ N minutes) or a re-auth OTP.
5. Return 403 with a generic message, and write an audit event for every denied attempt.

Illustrative only:
```ts
const { data, error } = await supabase.auth.getClaims(token);
if (error || !data) return json(401, { error: "unauthorized" });
const isAdmin = await db.rpc("is_super_admin", { uid: data.claims.sub });
if (!isAdmin) return json(403, { error: "forbidden" });
```

Defense in depth: Supabase tables for proposals, conversations and the audit log carry RLS policies that also require `is_super_admin(auth.uid())`. Even if a function bug passes the user's JWT through, the DB still refuses.

### 3.2 Super-admin bootstrap (PROPOSED)
- Exactly one super admin, inserted by SQL migration or the Supabase dashboard. There is no UI to grant the role.
- MFA (TOTP) is mandatory for the super-admin account. The function checks the `aal` claim for `aal2` before agent actions. *Not verified in this pass*: exact `aal` claim semantics; confirm in the Supabase MFA docs.

### 3.3 Restricted file paths for agent proposals (PROPOSED)

Server-side `assertWritablePath(p)`:
1. Reject if `p` contains NUL, a backslash, `%` encoding, or a leading `/` or `~`, or if it is not valid UTF-8.
2. Normalize with POSIX `path.posix.normalize`. Reject if the result starts with `..`, contains `/../`, or differs from the input (no silent fixing). Reject symlinks: check the git tree mode `120000` of the existing entry via the API.
3. Case-fold before deny-list matching (protects against case-insensitive filesystems).
4. **Allow-list** (must match one): for example `src/`, `public/` (non-script assets), `content/`, `docs/`, `styles/`. Owner decides the final list.
5. **Deny-list** (overrides the allow-list):
   - `.github/` (workflows, CODEOWNERS, actions)
   - `netlify.toml`, `_headers`, `_redirects`, `netlify/functions/**` (all server code, at least `_shared/auth*`, `**/auth*`, `**/admin*`)
   - `.env*`, `**/*.pem`, `**/*.key`, `**/secrets*`
   - `.claude/**` (agents could otherwise rewrite their own prompts or permissions), `CLAUDE.md`
   - `supabase/migrations/**`, `supabase/**/*.sql` (RLS changes)
   - `package.json`, lockfiles, `vite.config.*`, build scripts (supply-chain risk, OWASP A03 / LLM03)
   - `.git/**`, `node_modules/**`, `dist/**`
   - service worker files (`sw.js`, `service-worker.*`): a malicious SW persists in clients
6. **Limits:** ≤200 KB per file, ≤10 files and ≤500 KB total per proposal, text only (reject NUL bytes and known binary extensions; base64 data URIs only in allow-listed asset types).
7. **Content scanning:** regexes for key formats (`sk-ant-`, `ghp_`, `github_pat_`, `sb_secret_`, generic high-entropy strings), plus checks for `<script` in Markdown or content files.

The same policy runs **again** at commit time, because policy or config may have changed since the proposal was created. The deny-list is also mirrored in the GitHub ruleset (file-path restriction) where the plan allows it, so the agent's token cannot push those paths even if the function is buggy.

### 3.4 Rate limits (PROPOSED)

Layered:

| Layer | Mechanism | Example limits |
|---|---|---|
| L1 edge | Netlify code-based `rateLimit` in each agent function's `config` (per IP+domain) | `agent-chat`: 20 req / 60 s; `proposal-*`: 30 / 60 s. Note: max 2 rules (Free) or 5 (Pro) **per project** (VERIFIED), so apply them to the costly functions only |
| L2 per user | Postgres table `rate_counters(user_id, bucket, window_start, count)` updated atomically (`INSERT … ON CONFLICT … DO UPDATE … RETURNING count`) inside the function | 60 chat turns/hour, 10 proposals/hour, 5 commits/day |
| L3 tokens | `token_usage(user_id, day, input, output, cache_read)` updated from each response's `usage` | daily cap, for example 1.5 M input / 200 k output tokens; refuse new turns when exceeded |
| L4 provider | Anthropic dedicated workspace with its own spend limit + rate limits (VERIFIED feature) | monthly cap, for example $50 |

- Do not use Netlify Blobs for counters: it has no atomic increment, last-write-wins, and is eventually consistent by default (VERIFIED). Blobs are fine for caching immutable artifacts.
- Login and public endpoints, such as the customer side of the PWA, get their own L1 rules and Supabase Auth's built-in rate limits. *Not verified in this pass*: current Supabase Auth rate-limit defaults.

### 3.5 Spending limits (PROPOSED)
- Create an Anthropic **workspace "unify-prod"** with its own API key, workspace spend limit and rate limits. Do not use the default workspace (VERIFIED caveat). Use a separate "unify-dev" workspace or key for previews.
- `max_tokens` hard caps on the server: chat 4,096–8,192, screening classifier 256. The client can never raise them.
- Prefer Sonnet/Haiku-class models by default and gate Opus behind an owner setting.
- Use prompt caching for agent system prompts, which lowers cost and ITPM pressure (cached reads don't count toward ITPM, VERIFIED).
- Handle the errors: 400 `invalid_request_error` "specified … usage limits" → show "budget reached". 429 with `enforced_spend_limit_reached` → no retry. 429 with `retry-after` → back off. Never auto-retry in a loop.
- A daily cost report (scheduled function) reads `token_usage` and emails or alerts the owner at 50/80/100 % of budget.

### 3.6 Secret management (PROPOSED)

| Secret | Where | Scope | Notes |
|---|---|---|---|
| `ANTHROPIC_API_KEY` | Netlify env, "Contains secret values" | Functions only | Workspace-scoped key; separate key per deploy context |
| `SUPABASE_SECRET_KEY` (`sb_secret_…`) | Netlify env, secret | Functions only | Bypasses RLS (VERIFIED). Use the user's JWT client where possible; use the secret key only for audit inserts and role lookups |
| `SUPABASE_URL`, publishable key | may be public (`VITE_` ok) | Builds | Publishable key is designed to be public |
| `GITHUB_TOKEN` (fine-grained) | Netlify env, secret | Functions only | Single repo; Contents R/W, Pull requests R/W, Metadata R; **no Workflows, no Administration**; 90-day expiry |
| `NETLIFY_API_TOKEN` | Netlify env, secret | Functions only | Only for deploy-status reads. *Not verified*: whether Netlify offers read-only scoped tokens |
| `AUDIT_HMAC_KEY` | Netlify env, secret | Functions only | Signs audit chain heads |

- **Never** prefix a secret with `VITE_`, `PUBLIC_`, `NEXT_PUBLIC_`: bundlers inline these into client JS (VERIFIED warning in Supabase docs).
- No secrets in `netlify.toml` (it lives in the repo and overrides UI values, VERIFIED).
- CI check: build fails if the `dist/` bundle matches secret regexes. Enable GitHub secret scanning and push protection on the repo.
- Rotation runbook: every 90 days and immediately after any suspected leak. Create new key → update Netlify env → redeploy → verify → revoke old key. Record the rotation in the audit log.
- Consider a **GitHub App** instead of a PAT later: installation tokens are short-lived and not tied to a person (GitHub suggests Apps for automation, VERIFIED).

### 3.7 Protection against unauthorized changes (PROPOSED)
- **GitHub ruleset on `main`:** require a PR, require 1 approval (the owner), block force-push and deletion, require status checks (build + tests + path-policy check), and optionally require signed commits. The agent token's identity is **not** a bypass actor.
- **Branch + PR by default:** the function commits to `unify/agent/<id>` and opens a PR. The owner merges (in Unify or on GitHub). The Netlify Deploy Preview gives a test URL first.
- **CI path guard:** a required GitHub Action fails a PR from `unify/agent/*` branches if it touches deny-listed paths. The token lacks Workflows permission, so the agent cannot edit this guard (VERIFIED permission model).
- **Signed, hash-chained audit log:** an `audit_events` row stores `prev_hash` and `hash = SHA-256(prev_hash ‖ canonical_json)`. It is insert-only via a `SECURITY DEFINER` function, with no UPDATE/DELETE grants. Every day the chain head is HMAC-signed with `AUDIT_HMAC_KEY` and optionally exported to Netlify Blobs or an email, so a DB-only attacker cannot rewrite history undetected.
- **Security headers** (Netlify `[[headers]]`, VERIFIED mechanism):
  `Content-Security-Policy: default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: https:; connect-src 'self' https://<project>.supabase.co wss://<project>.supabase.co; frame-ancestors 'none'; base-uri 'self'; form-action 'self'; object-src 'none'`
  plus `Strict-Transport-Security`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy` (camera/mic/geolocation off unless needed). The Anthropic API is **never** called from the browser, so it does not appear in `connect-src`.
- **CSRF:** send Supabase access tokens as `Authorization: Bearer` (from JS memory or storage), not as cookies. Browsers do not attach bearer headers automatically, so classic CSRF does not apply. If cookies are ever adopted (SSR), use `SameSite=Lax/Strict`, `HttpOnly`, `Secure`, plus an Origin/`Sec-Fetch-Site` check and a CSRF token on state-changing calls. Also restrict CORS to the site origin on all functions. The trade-off: bearer tokens kept in JS can be stolen by XSS, which makes CSP and output escaping critical.
- **Prompt-injection controls for the Agent Console:**
  - Repo files, knowledge docs and any user-supplied text go to Claude only as JSON-encoded `tool_result` content with a source label (VERIFIED guidance).
  - The guard preamble states the untrusted-content policy.
  - Least privilege: the only write-intent tool is `propose_change`, which applies nothing. There is no network or shell tool.
  - An optional Haiku-class injection screen runs on file contents before they are returned to the agent.
  - The human reviews every diff. The UI highlights any file outside the agent's declared `knowledge` paths.
  - Agents cannot edit `.claude/**` (self-modification guard).
- **Customer-facing AI features** (if any): customers' text is untrusted for the admin's agents as well. Never feed customer reviews or orders into agents that can propose code without screening.

### 3.8 OWASP mapping (PROPOSED)

| OWASP item | Unify exposure | Controls |
|---|---|---|
| A01 Broken Access Control | Agent functions, proposals | §3.1 server auth + RLS + deny-list |
| A02 Security Misconfiguration | Netlify headers, env scopes, Supabase RLS off | CSP/headers; RLS enabled on all tables; config review checklist |
| A03 Software Supply Chain Failures | Agent edits `package.json`; npm deps | Deny-list deps files; lockfile; Dependabot; pinned versions |
| A04 Cryptographic Failures | Token handling | HTTPS/HSTS; asymmetric JWT keys; no custom crypto |
| A05 Injection | SQL, XSS via model output | Parameterized queries / Supabase client; escape all output; CSP |
| A06 Insecure Design | Auto-apply of LLM code | Human approval state machine; branch+PR |
| A07 Authentication Failures | Super-admin account | MFA; re-auth for approve; short sessions |
| A08 Software or Data Integrity Failures | Unreviewed commits, SW tampering | Rulesets, CI path guard, signed commits, deny SW edits |
| A09 Security Logging and Alerting Failures | Missing trail | Hash-chained audit log; alerts on denied attempts & budget |
| A10 Mishandling of Exceptional Conditions | Partial streams, 409s, 429s | Explicit error states; fail closed; no retry loops |
| LLM01 Prompt Injection | Repo/user content in context | tool_result + JSON encoding; screen; human review |
| LLM02 Sensitive Info Disclosure | Secrets in repo/context | Deny `.env*`; secret scan; never send secrets to the model |
| LLM03 Supply Chain | Model/dep changes | Pinned model IDs map; deny deps edits |
| LLM04 Data and Model Poisoning | Knowledge docs edited maliciously | Knowledge paths reviewed via PR; provenance shown |
| LLM05 Improper Output Handling | Diff/chat rendering, commit content | Escape; server validation; no eval |
| LLM06 Excessive Agency | Agent commits code | Only `propose_change`; approval required; scoped token |
| LLM07 System Prompt Leakage | Agent bodies | Not shipped in public manifest; no secrets in prompts |
| LLM08 Vector and Embedding Weaknesses | Not used in v1 | N/A (re-evaluate if RAG is added) |
| LLM09 Misinformation | Wrong code / menu facts | Human review; CI tests; Deploy Preview |
| LLM10 Unbounded Consumption | Cost blow-up | §3.4–3.5 layered limits |

---

## 4. Architecture recommendations

1. One shared `_shared/guard.ts` module (auth, role, rate limit, budget, audit) that every function must call first. A CI lint fails the build if a function file does not import it.
2. Fail closed: any error in auth, role lookup, budget lookup or policy evaluation → deny.
3. Two Supabase clients per request: a *user-scoped* client (the user's JWT, RLS applies) for reads, and a *secret-key* client only for audit inserts and counters.
4. Keep the Anthropic, GitHub and Netlify tokens out of the Agent Console's model context entirely. The model never sees credentials.
5. Separate deploy contexts: Deploy Previews use the dev Anthropic workspace key and a GitHub token without write access, or have agent commit features disabled via env flag.
6. Monitoring: Netlify function logs plus Supabase logs. Send alerts (email) for 403 bursts, budget thresholds, proposals touching near-deny paths, and failed deploys.

---

## 5. Technical limitations

- Netlify code-based rate limiting allows only 2 rules per project (Free) or 5 (Pro), path-only targeting, and per-IP+domain aggregation, with up to 10 s enforcement lag (VERIFIED). It cannot rate-limit per user, so L2 in Postgres is required.
- Function env-var **scopes** need Pro or Enterprise (VERIFIED). On Free, every env var is available to builds too, so be careful that build scripts never print secrets.
- Anthropic spend limits are monthly and organization- or workspace-wide, not per user (VERIFIED). Per-user and per-day budgets must be implemented by Unify.
- JWTs remain valid until `exp` after a role is revoked. Mitigated by the per-request DB role check.
- The JWKS edge cache (10 min) delays key-rotation effects (VERIFIED).
- GitHub push-rule (file path) availability depends on plan and visibility (Not verified for this repo).
- Prompt injection cannot be fully prevented. Human review is the final control.

---

## 6. Risks and threat table

| # | Threat (STRIDE) | Vector | Likelihood | Impact | Mitigation | Residual |
|---|---|---|---|---|---|---|
| T1 | Elevation | Non-admin calls agent functions with own JWT | Med | Critical | Server role check + RLS + audit of 403s | Low |
| T2 | Elevation | User writes `role: super_admin` to `user_metadata` | Med | Critical | Never read `user_metadata` for authz (VERIFIED risk) | Low |
| T3 | Spoofing | Stolen super-admin session (XSS, device theft) | Low | Critical | CSP, escaping, MFA, re-auth on approve, short sessions | Med |
| T4 | Tampering | Agent proposes edit to auth/function/workflow code | Med | Critical | Deny-list ×3 (function, CI guard, ruleset); token lacks Workflows | Low |
| T5 | Tampering | Path traversal `src/../netlify/functions/x` | Med | High | Normalize + reject-if-changed + deny-list after normalize | Low |
| T6 | Tampering | Indirect prompt injection in repo file / knowledge doc | Med | High | tool_result + JSON; screen; human diff review | Med |
| T7 | Info disclosure | Secrets bundled in client JS (`VITE_` prefix) | Med | Critical | Naming rule; bundle secret scan in CI | Low |
| T8 | Info disclosure | Agent reads `.env` / prints secrets | Low | High | `read_file` deny-list; secrets never in repo; secret scanning | Low |
| T9 | DoS / cost | Chat flooding, giant contexts | Med | High | L1–L4 limits, `max_tokens`, file caps | Low |
| T10 | Repudiation | Admin denies approving a harmful change | Low | Med | Hash-chained, HMAC-anchored audit log | Low |
| T11 | Tampering | Leaked GitHub PAT used directly | Low | High | Fine-grained single-repo, expiry, ruleset requires PR, rotation, push protection | Med |
| T12 | Tampering | Malicious dependency added via proposal | Low | High | Deny deps files; Dependabot; review | Low |
| T13 | Info disclosure | System prompts leaked via public manifest | Med | Low | Metadata-only manifest; no secrets in prompts | Low |
| T14 | DoS | Anthropic spend cap reached → feature outage | Med | Med | Budget alerts; graceful 400/429 handling; separate workspaces | Low |
| T15 | Tampering | Race: double approve / concurrent commits | Low | Med | Row lock state machine; GitHub sha → 409 | Low |
| T16 | Spoofing | CSRF if cookie auth added later | Low | High | Bearer header; if cookies: SameSite + Origin check + token | Low |

---

## 7. Decisions requiring owner approval

1. Final **allow-list** of writable directories, and confirmation of the deny-list in §3.3.
2. **Branch + PR (recommended)** vs direct commit to `main`; whether the owner merges in GitHub or in Unify.
3. Role source: `user_roles` table checked per request (recommended) vs JWT claim via Auth Hook only.
4. MFA mandatory for the super admin, and the re-auth window for Approve (for example 10 min).
5. Budget numbers: Anthropic workspace monthly limit, daily token caps, per-hour chat/proposal limits.
6. Allowed models (exclude Opus by default?).
7. Netlify plan (Free: 2 rate-limit rules, no env scopes; Pro: 5 rules + scopes). Pro is recommended if the Agent Console ships.
8. GitHub PAT now vs GitHub App later; token expiry (recommended 90 days) and the rotation owner.
9. Whether to enable the Haiku injection screen, which adds cost and latency.
10. Audit-log retention and an off-site anchor (email vs Blobs).

---

## 8. Sources

| Title | URL | Retrieved |
|---|---|---|
| Supabase — JSON Web Token (JWT) | https://supabase.com/docs/guides/auth/jwts | 2026-12-13 |
| Supabase — JWT Signing Keys | https://supabase.com/docs/guides/auth/signing-keys | 2026-12-13 |
| Supabase — API keys | https://supabase.com/docs/guides/getting-started/api-keys | 2026-12-13 |
| Supabase — User Management (user metadata) | https://supabase.com/docs/guides/auth/managing-user-data | 2026-12-13 |
| Supabase — Row Level Security | https://supabase.com/docs/guides/database/postgres/row-level-security | 2026-12-13 |
| Supabase — Custom Claims & RBAC | https://supabase.com/docs/guides/database/postgres/custom-claims-and-role-based-access-control-rbac | 2026-12-13 |
| Netlify — Rate limiting | https://docs.netlify.com/manage/security/secure-access-to-sites/rate-limiting/ | 2026-12-13 |
| Netlify — Environment variables overview | https://docs.netlify.com/build/environment-variables/overview/ | 2026-12-13 |
| Netlify — Content Security Policy | https://docs.netlify.com/manage/security/content-security-policy/ | 2026-12-13 |
| Netlify — Custom headers | https://docs.netlify.com/manage/routing/headers/ | 2026-12-13 |
| Netlify — Configuration for functions | https://docs.netlify.com/build/functions/configuration/ | 2026-12-13 |
| Netlify — Functions API reference | https://docs.netlify.com/build/functions/api/ | 2026-12-13 |
| Netlify Blobs | https://docs.netlify.com/build/data-and-storage/netlify-blobs/ | 2026-12-13 |
| Claude — Rate limits (incl. spend limits) | https://platform.claude.com/docs/en/api/rate-limits | 2026-12-13 |
| Claude — Mitigate jailbreaks and prompt injections | https://platform.claude.com/docs/en/test-and-evaluate/strengthen-guardrails/mitigate-jailbreaks | 2026-12-13 |
| Claude — Create a Message (max_tokens) | https://platform.claude.com/docs/en/api/messages/create | 2026-12-13 |
| GitHub — Managing personal access tokens | https://docs.github.com/en/authentication/keeping-your-account-and-data-secure/managing-your-personal-access-tokens | 2026-12-13 |
| GitHub — REST repository contents | https://docs.github.com/en/rest/repos/contents | 2026-12-13 |
| GitHub — Available rules for rulesets | https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-rulesets/available-rules-for-rulesets | 2026-12-13 |
| OWASP Top 10:2025 | https://owasp.org/Top10/2025/ | 2026-12-13 |
| OWASP Top 10 for LLM Applications 2025 | https://genai.owasp.org/llm-top-10/ | 2026-12-13 |
