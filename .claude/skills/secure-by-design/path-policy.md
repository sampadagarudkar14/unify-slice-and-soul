# Path policy for Agents-page proposals (DR-26, supersedes the DR-10 allow-list)

Source: `docs/decisions.md` DR-26 (DECIDED by the owner 2026-12-13), C-22; implemented in `netlify/lib/pathPolicy.ts` and `public.proposal_path_ok()` in `supabase/migrations/20261213000300_ai_budget_agents.sql`. The wider allow-list in `docs/09-security.md` §3.3 (`src/styles/`, `public/`, `docs/`) is **superseded**; the older knowledge examples are teaching material only.

**The rule: content only.** Agents may change only text content files under `src/content/` with a `.md` or `.json` extension. Everything else is denied.

## Where it is enforced (all three, every time)
1. **Function, at proposal time:** `checkProposal()` in `netlify/lib/pathPolicy.ts`.
2. **Database, at proposal time:** `create_proposal` rejects any path for which `public.proposal_path_ok(path)` is false (regex `^src/content/[a-z0-9][a-z0-9_-]*(/[a-z0-9][a-z0-9_-]*)*\.(md|json)$`, ≤ 200 chars, no `..`).
3. **Function, again at Approve:** `approveProposal()` re-runs `checkProposal()` on the stored proposal before any GitHub call; a failure moves it to `commit_failed` (422 `policy_violation`).

## 1. Reject malformed paths (before anything else)
- Not a non-empty string, longer than 200 chars, control characters, backslash, `%`, or starting with `/` or `~`.
- Any `.`, `..` or empty segment, or `path.posix.normalize(p) !== p` (no silent fixing).
- Any character outside lowercase `a-z`, `0-9`, `-`, `_`, `.`, `/`.

## 2. Allow (must match both)
- Prefix `src/content/`.
- Extension `.md` or `.json` (JSON must parse).

## 3. Deny-list (always wins, even inside `src/content/`)
Authentication, security, database migrations, service workers, build configuration, secrets, functions and agent configuration: `.github/`, `.claude/`, `knowledge/`, `CLAUDE.md`, `netlify/`, `netlify.toml`, `_headers`, `_redirects`, `supabase/`, `scripts/`, `tests/`, `src/sw/`, `sw.*`/`service-worker.*`, `.env*`, `*.pem|key|p12|pfx`, `secret(s)`, `package.json`, lockfiles, `vite.config.*`, `tsconfig*.json`, `index.html`, `public/manifest.webmanifest`, `src/generated/`, `docs/decisions.md`, `docs/09-security.md`, `docs/owner-setup-guide.md`, and any file named `auth*` or `security*`. The exact patterns live in `POLICY.denyPatterns`; read the code, not this list, when in doubt.

## 4. Size and type limits
- ≤ 10 files, ≤ 200 KB per file, ≤ 500 KB total, no duplicate paths.
- Text only: reject NUL bytes; operations are `create`, `update` or `delete`.

## 5. Content scan
- Reject key patterns: Anthropic, GitHub (classic and fine-grained), Supabase secret key, private-key blocks, JWT-looking strings, AWS access key IDs.
- Flag for the reviewer (shown on the Approve screen): URLs, `<script>`, `<iframe>`, `on*=` handlers, `javascript:`, raw HTML. Markdown is rendered **without raw HTML** (T-M3).

Any failure → proposal rejected with the reason shown to the super admin, plus an audit row. Widening the rule (for example to `src/styles/`) is an owner decision.
