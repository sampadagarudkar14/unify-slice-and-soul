Source: https://owasp.org/Top10/2025/ (retrieved 2026-12-13; the page is now served from https://top10.owasp.org/2025/)
Also: https://genai.owasp.org/llm-top-10/ (retrieved 2026-12-13)

# OWASP Top 10:2025 and OWASP Top 10 for LLM Applications 2025, mapped to Unify

## Verified lists (official pages, read 2026-12-13)

**OWASP Top 10:2025** (web applications):
A01 Broken Access Control · A02 Security Misconfiguration · A03 Software Supply Chain Failures · A04 Cryptographic Failures · A05 Injection · A06 Insecure Design · A07 Authentication Failures · A08 Software or Data Integrity Failures · A09 Security Logging and Alerting Failures · A10 Mishandling of Exceptional Conditions.

**OWASP Top 10 for LLM Applications 2025** (from the GenAI Security Project):
LLM01 Prompt Injection · LLM02 Sensitive Information Disclosure · LLM03 Supply Chain · LLM04 Data and Model Poisoning · LLM05 Improper Output Handling · LLM06 Excessive Agency · LLM07 System Prompt Leakage · LLM08 Vector and Embedding Weaknesses · LLM09 Misinformation · LLM10 Unbounded Consumption.

Only the names above were read on the official pages. The per-item mitigation text in the table below is Unify's own design (PROPOSED, from `docs/09-security.md` §3.8), not a quote from OWASP.

## Mapping to Unify (PROPOSED controls)

| Item | Where Unify is exposed | Controls we expect |
|---|---|---|
| A01 Broken Access Control | Every Netlify Function; the Agents page | Verify the Supabase JWT and read the role from `public.profiles` on every call; RLS on every table; only `super_admin` reaches agent functions (CLAUDE.md rule 4) |
| A02 Security Misconfiguration | Headers, RLS left off, env vars in `netlify.toml` | CSP and security headers; RLS check in review; secrets only in the Netlify UI flagged "Contains secret values" |
| A03 Software Supply Chain Failures | Agent edits to `package.json` or lockfiles | Deny-list for dependency files; lockfile committed; pinned versions |
| A04 Cryptographic Failures | Token verification | Asymmetric (ES256) JWT signing keys; verify with a library or `getClaims()`, never hand-rolled crypto |
| A05 Injection | SQL, XSS from model output | Supabase client or parameterized SQL; escape all rendered text; CSP |
| A06 Insecure Design | Auto-applying model output | Human Approve step; state machine; path policy re-run at Approve |
| A07 Authentication Failures | The single super-admin account | Re-authentication before Approve; optional MFA (`aal2`) |
| A08 Software or Data Integrity Failures | Commits to `main` (DR-05), service worker | Path policy, no Workflows permission on the token, deny edits to service-worker files, audit log |
| A09 Security Logging and Alerting Failures | No trail of approvals or denials | Insert-only, hash-chained audit table; alert on 403 bursts and budget thresholds |
| A10 Mishandling of Exceptional Conditions | 409 from GitHub, 429 from Claude, cut-off streams | Fail closed; explicit error states; no retry loops |
| LLM01 Prompt Injection | Repo files and user text read by agents | Untrusted text only in `tool_result`, JSON-encoded; policy in system prompt; human review |
| LLM02 Sensitive Information Disclosure | Secrets in context or proposals | Never send secrets to the model; secret scan on proposals |
| LLM03 Supply Chain | Model and dependency changes | One model-ID map in config; deny dependency edits |
| LLM04 Data and Model Poisoning | Knowledge files edited by agents | `.claude/**` and `CLAUDE.md` deny-listed; knowledge edits reviewed |
| LLM05 Improper Output Handling | Diff and chat rendering, commit content | Escape output; server-side validation of every proposal; no `eval` |
| LLM06 Excessive Agency | Agents that can change code | Only a `propose_change` tool that records, never applies; Approve is human; token limited to one repo |
| LLM07 System Prompt Leakage | Agent bodies shown in the console | No secrets in prompts; the manifest shows metadata only |
| LLM08 Vector and Embedding Weaknesses | Not used in v1 | Re-assess if retrieval is added |
| LLM09 Misinformation | Wrong prices, allergens or code | Prices from the database; tests; human review |
| LLM10 Unbounded Consumption | Claude cost | `max_tokens`, per-user budgets in Postgres, Netlify `rateLimit`, Anthropic workspace spend limit |

## How to use this note
- In every threat review, name the OWASP items a finding belongs to. The worked example is `../examples/threat-model-approve-flow.md`.
- Do not quote OWASP descriptions from memory: open the item page linked from the lists above.
