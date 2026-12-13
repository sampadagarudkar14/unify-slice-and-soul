Source: https://docs.netlify.com/manage/routing/headers/ (retrieved 2026-12-13)
Source: https://docs.netlify.com/build/configure-builds/file-based-configuration/ (retrieved 2026-12-13, via docs/03-netlify-platform.md)
Source: https://docs.netlify.com/deploy/create-deploys/ (retrieved 2026-12-13, via docs/03-netlify-platform.md)

# Custom headers, netlify.toml and deploys

## 1. Custom headers (re-read 2026-12-13)
Two ways:
- A plain text `_headers` file in the **publish directory** (for a Vite build, put it in `public/` so it is copied to `dist/`). A path line, then indented `Name: value` lines. Lines starting with `#` are comments. Header names are case-insensitive.
- `[[headers]]` tables in `netlify.toml` with `for = "/*"` and a `[headers.values]` map.

Limits that matter to Unify:
- **Custom headers do not apply to responses from functions or edge functions** (or proxied content). "The function should return any required headers instead." So every Netlify Function sets its own security headers on its `Response`.
- Headers in `_headers` or `netlify.toml` are global for all builds and **cannot be scoped by branch or deploy context** (a documented workaround copies a different file into the publish directory per context).
- Headers Netlify ignores or overrides include `Content-Length`, `Content-Encoding`, `Date`, `Location` (use redirects), `Server`, `Set-Cookie` (may be overridden), `Transfer-Encoding`.
- Multi-value headers: repeat the name in `_headers`, or use a multiline string in `netlify.toml`; Netlify joins them with commas.
- Paths support `*` wildcards and `:placeholders` (not in the same segment).
- Basic-auth headers are Pro and Enterprise only.

## 2. netlify.toml (from docs/03 §2.1)
- Normally at the repo root. `[build]` supports `base`, `command`, `publish`. Values in `netlify.toml` **override** the same settings in the UI.
- Context overrides: `[context.production]`, `[context.deploy-preview]`, `[context.branch-deploy]`, `[context.<branch>]`. `[[redirects]]` and `[[headers]]` are not context-aware.
- `[functions] directory = "netlify/functions"`.
- No secrets in `netlify.toml`: it is committed, and its variables are invisible to functions anyway.
- Rate limits for **functions** cannot be set in `netlify.toml`; use `config.rateLimit` in the function file (see `netlify-credits-and-rate-limits.md`).

## 3. Deploys (from docs/03 §2.1)
- Linking the GitHub repo (Netlify GitHub App or OAuth) gives continuous deployment: "Netlify will run your build command and deploy the result whenever you push to your Git repo."
- Unify's Approve flow commits to `main` (DR-05), so each approved change is one production deploy.
- Deploy Previews are built for pull requests; Unify turns them off (guide step 13, DR-05).
- Functions are immutable per deploy, and instant rollbacks are supported (a rollback costs 0 credits).
- Build hooks: a `POST` to a unique URL triggers a build.
