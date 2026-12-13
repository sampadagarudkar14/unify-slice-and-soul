Source: https://docs.netlify.com/build/functions/environment-variables/ (retrieved 2026-12-13)
Source: https://docs.netlify.com/build/environment-variables/overview/ (retrieved 2026-12-13, via docs/03-netlify-platform.md)
Source: https://docs.netlify.com/build/environment-variables/secrets-controller/ (retrieved 2026-12-13, via docs/03-netlify-platform.md)

# Environment variables and secret values

## Re-checked on the functions page (2026-12-13)
- Set variables in the Netlify UI, CLI or API. Functions read them as `process.env.NAME`.
- "Environment variables declared in a Netlify configuration file (`netlify.toml`) are not available to serverless functions." So `ANTHROPIC_API_KEY` and `GITHUB_TOKEN` can never come from `netlify.toml`, and must never be written there.
- "Environment variables are applied based on the values set at the time of deployment … To apply updated environment variable values, create a new deploy." Rotating a key = update the value, then redeploy (on the Free plan that production deploy costs 15 credits).
- Scopes (Builds, Functions, Runtime, Post processing) are available on **Pro and above**. On Free every variable applies to every scope. A variable needs the Functions scope to be read at runtime.
- Read-only variables at function runtime: `URL`, `SITE_NAME`, `SITE_ID`.
- Lambda compatibility mode caps all variables together at 4 KB; the modern runtime removes this cap.
- On credit-based plans, Netlify sets AI Gateway variables for common AI providers automatically, "unless you want to provide your own API keys". Unify provides its own `ANTHROPIC_API_KEY` in a separate Anthropic workspace (DR-07). How the AI Gateway variables interact with a user-set `ANTHROPIC_API_KEY` is **Not verified**; check in the dashboard before deploying.

## From docs/03 §2.6 (VERIFIED there on 2026-12-13)
- Keys: up to 255 characters, start with a letter, only `[A-Za-z0-9_]`. Values: up to 5,000 characters.
- **Secrets Controller** ("Contains secret values", or CLI `env:set --secret`): the value becomes write-only and the flag cannot be removed; secrets need explicit contexts and scopes; only code running on Netlify sees the unmasked value.
- **Secret scanning** checks the repo and build output for plain, base64 and URI-encoded copies of secret values longer than 4 characters and **fails the build** when it finds one. Tune with `SECRETS_SCAN_OMIT_KEYS` / `SECRETS_SCAN_OMIT_PATHS` (avoid in Unify).
- **Smart detection** of unflagged secrets is on Personal, Pro and Enterprise, so not on Unify's Free plan.
- Discrepancy D4: per-context values may need Pro.

## Unify variables
| Variable | Secret? | Who sets it | Read by |
|---|---|---|---|
| `ANTHROPIC_API_KEY` | Yes ("Contains secret values") | Owner, in the Netlify UI | Chat and recommendation Functions |
| `GITHUB_TOKEN` (fine-grained, DR-06) | Yes | Owner, in the Netlify UI | Approve/commit Function |
| Supabase URL and publishable key | No (public by design) | Owner | Build (browser) and Functions |
| Supabase secret key, if ever needed | Yes | Owner | Functions only, never the browser |

Never prefix a secret with a client-exposed prefix such as `VITE_` (`docs/09-security.md` §3.6). Every Function that needs a secret must fail closed when it is missing (see `examples/function-config/`).
