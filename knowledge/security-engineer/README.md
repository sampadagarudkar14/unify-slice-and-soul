# knowledge/security-engineer (Ingrid)

Read this folder before answering. Prefer it over memory, and cite the source line at the top of each note. Facts marked **Not verified** must be checked before you rely on them.

| Read | When |
|---|---|
| `docs/owasp-web-and-llm-top10-for-unify.md` | Any threat review or security sign-off: name the OWASP web and LLM items each finding belongs to. |
| `docs/github-tokens-rulesets-push-protection.md` | Anything about `GITHUB_TOKEN`, commits from the Agents page, branch rules, or secrets reaching the repo. |
| `docs/netlify-secrets-and-rate-limiting.md` | New environment variable or secret, a new Netlify Function that needs a rate limit, or a build that failed secret scanning. |
| `docs/anthropic-spend-limits-and-prompt-injection.md` | Any Claude call: budgets, 400/429 handling, and how untrusted text may reach the model. |
| `examples/path-policy/` | The method for checking agent proposals (teaching example). The **approved rule is DR-26, content only** (`src/content/**` `.md`/`.json`), implemented in `netlify/lib/pathPolicy.ts`; read `secure-by-design/path-policy.md`. Run the tests after any change. |
| `examples/threat-model-approve-flow.md` | Template for a new threat model; the reference model for the Approve flow. |
| `examples/README.md` | How to run the examples, and the last recorded result. |

Project sources to keep in mind: `docs/09-security.md` (main research), `docs/05-github-rest-api.md`, `docs/08-agent-console.md`, `docs/decisions.md` (DR-03, DR-05, DR-06, DR-07, DR-10).

## Known conflicts and gaps (flag, do not resolve silently)
- **DR-05 vs research:** the owner adopted "Approve commits straight to `main`"; `docs/05`, `docs/07`, `docs/09` and `docs/12` recommended branch + PR. Keep the residual risk visible (see the threat model §4).
- **Rulesets:** private repositories need GitHub Pro/Team for rulesets, and push rulesets need Team. The repository's plan and visibility are **Not verified**, so do not promise a ruleset-based path guard.
- **Push protection on REST API commits:** which secret types are blocked on that surface is **Not verified**.
- `docs/09-security.md` §3.6 lists `SUPABASE_SECRET_KEY` for functions, while DR-03 says the secret key is never used in the app. Raise it with the supabase-auth-engineer through the orchestrator.
