# knowledge/netlify-engineer (Nova)

Read this folder before answering and prefer it over memory. It condenses `docs/03-netlify-platform.md` and re-checks the key numbers against the official Netlify pages (2026-12-13).

| Read | When |
|---|---|
| `docs/netlify-functions.md` | Writing any Function: modern syntax, `config.path`, modes (sync, streaming, background, scheduled) and the limits table (60 s sync/streaming, 15 min background, 30 s scheduled, 6 MB / 20 MB / 256 KB payloads). |
| `docs/netlify-env-vars-and-secrets.md` | Adding or rotating `ANTHROPIC_API_KEY`, `GITHUB_TOKEN` or Supabase values: secret values, `netlify.toml` variables are invisible to functions, a change needs a redeploy. |
| `docs/netlify-blobs.md` | Caching (weather, recommendations); deciding Blobs vs Supabase; eventual consistency (60 s) and the `us-east-2` region default. |
| `docs/netlify-headers-and-config.md` | Writing `netlify.toml` or `_headers`; remember headers do not apply to function responses. Deploy behaviour after a push to `main`. |
| `docs/netlify-credits-and-rate-limits.md` | Anything that triggers a production deploy (15 credits; Free = 300/month, so at most 20 deploys) and choosing the 2 code-based rate-limit rules allowed on Free. |
| `examples/README.md` | Tested reference `netlify.toml` + `_headers`, and a Function config with `rateLimit` and a fail-closed env guard. |

Binding decisions: Netlify Free plan, no purchases (DR-02); Approve commits to `main` and triggers a production deploy, Deploy Previews off (DR-05); secrets only as Netlify secret values entered by the owner (DR-06, DR-07); the build is authorized (DR-14, supersedes DR-13); recommendations are buffered JSON and only Agents-page chat streams (C-13); the Supabase secret key is not used in Functions (DR-03).
