# Path policy for Agents-page proposals (DR-10)

Source: `docs/09-security.md` §3.3 (PROPOSED by research, ADOPTED in DR-10; the owner still confirms the final allow-list). Enforced by `assertWritablePath(path)` in the proposal function **and again** in the commit function.

## 1. Reject malformed paths (before anything else)
- Contains NUL, a backslash, `%` encoding, or starts with `/` or `~`.
- Not valid UTF-8.
- `path.posix.normalize(p)` starts with `..`, contains `/../`, or differs from the input (no silent fixing).
- The existing tree entry is a symlink (git mode `120000`).
- Case-fold before deny-list matching.

## 2. Allow-list (must match one; owner confirms)
- `src/content/**` (copy and menu text)
- `src/styles/**` (theme)
- `public/` non-script assets (images, icons)
- `docs/**`

## 3. Deny-list (always overrides the allow-list)
| Pattern | Why |
|---|---|
| `.github/**` | Workflows, CODEOWNERS (the token also lacks Workflows permission) |
| `.claude/**`, `CLAUDE.md` | Agents must not rewrite their own prompts, skills or permissions |
| `netlify.toml`, `_headers`, `_redirects` | Headers, redirects, build settings |
| `netlify/functions/**`, `netlify/lib/**` | All server code, including auth |
| `supabase/**` (migrations, `*.sql`) | RLS and schema |
| `.env*`, `**/*.pem`, `**/*.key`, `**/secrets*` | Secrets |
| `package.json`, lockfiles, `vite.config.*`, build scripts | Supply chain (OWASP A03 / LLM03) |
| `sw.js`, `service-worker.*`, `manifest.webmanifest` | A malicious service worker persists on customers' phones |
| `.git/**`, `node_modules/**`, `dist/**` | Never source |

## 4. Size and type limits
- ≤ 200 KB per file, ≤ 10 files, ≤ 500 KB total per proposal.
- Text only: reject NUL bytes and binary extensions.

## 5. Content scan
- Key patterns: `sk-ant-`, `ghp_`, `github_pat_`, `sb_secret_`, JWT-looking strings, generic high-entropy strings.
- `<script` inside Markdown or content files.
- New external domains in content or styles (flag for review).

Any failure → proposal rejected with a reason shown to the super admin, plus an audit row.
