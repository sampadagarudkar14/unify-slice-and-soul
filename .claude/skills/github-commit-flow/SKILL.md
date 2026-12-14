---
name: github-commit-flow
description: 'How the Agents page writes approved changes to GitHub. Use when building or reviewing the Approve → commit to main → Netlify redeploy flow, the fine-grained token, Contents API or Git Data API calls, base-SHA checks, or the path allow/deny list.'
when_to_use: '"Approve button", "commit from a function", "GitHub API", "sha conflict", "atomic multi-file commit", "GITHUB_TOKEN".'
---

# GitHub commit flow

## The policy (DR-05, DR-06, DR-25, DR-26)
- The super admin clicks **Approve** on the Agents page → a Netlify Function commits **straight to `main`** → Netlify sees the push and redeploys production. Deploy Previews are off.
- Branch + PR + preview is the documented **upgrade path**, not the default. Do not switch to it without an owner decision.
- Each Approve costs a production deploy (15 credits of the Free plan's 300). One approval = one commit = one deploy. **Max two approvals a day** and one commit in flight (DR-25, enforced in the database). Never auto-approve, never commit in a loop.

## The credential
- **Fine-grained personal access token**: resource owner = the owner's account; repository access = **only** `sampadagarudkar14/unify-slice-and-soul`; permissions **Contents: Read and write** (Metadata read is implied); **no Workflows** permission (so `.github/workflows` cannot be changed); expiry **90 days** with a rotation reminder.
- Stored only as the Netlify secret `GITHUB_TOKEN`. Never in the repo, the browser, a prompt or a log line. Rotate: new token → update Netlify → redeploy → verify → revoke old.
- Owner/repo/branch come from non-secret env vars `GITHUB_OWNER`, `GITHUB_REPO`, `GITHUB_BRANCH` (`main`).

## Every request
```http
Accept: application/vnd.github+json
X-GitHub-Api-Version: 2026-03-10
Authorization: Bearer <token from process.env, never logged>
```
Without the version header GitHub falls back to `2022-11-28` (supported until 10 March 2028). Watch `Deprecation`/`Sunset` headers.

## Approve sequence (in the commit function)
1. Verify the Supabase JWT and that the caller is the `super_admin` (database check).
2. Claim the proposal in the database (`claim_proposal_for_commit`): `approve_enabled` on, real sign-in within 10 min from `auth.sessions` (DR-23, never JWT `iat`), daily cap, one in flight, state `proposed` (a double tap must not commit twice). See `supabase-auth`, `secure-by-design`.
3. **Re-run the path policy and secret scan** on every file (the policy may have changed since the proposal).
4. Check `main` still points at the proposal's stored **base SHA**. If it moved, mark the proposal `stale` and ask the agent to regenerate. Never force.
5. Write the commit:
   - **One file:** Contents API `PUT /repos/{owner}/{repo}/contents/{path}` with Base64 `content`, `message`, `branch: "main"` and the file's current blob `sha` (required for updates; a stale `sha` returns `409`).
   - **Several files:** Git Data API, one atomic commit. Steps in [reference.md](reference.md).
6. Store commit SHA, approver, time, paths and base SHA in the audit log. Set state `committed`.
7. Track the deploy until `ready` or `error`; a commit landing does not mean the site is live.

## Rules that prevent disasters
- **Always pass `base_tree`** when creating a tree. Without it, every file not listed is deleted from the new commit (the whole site). Unit-test the tree builder and refuse a commit whose changed-file count differs from the proposal's.
- Update the ref **without `force`** (fast-forward only).
- Contents API calls for create/update/delete must be **serial**; parallel calls conflict (`409`).
- Contents API reads: full features ≤ 1 MB; 1–100 MB needs the `raw` media type. Our proposals are capped far lower (200 KB/file).
- Limits per proposal: ≤ 10 files, ≤ 200 KB per file, ≤ 500 KB total, UTF-8 text only, no NUL bytes.

## Path policy (summary; full list in `secure-by-design/path-policy.md`)
- **Allow only** (DECIDED, DR-26): text content files under `src/content/` with `.md` or `.json`. Everything else is denied.
- **Deny** (always wins): auth, security, migrations, service workers, build config, secrets, functions, `.github/`, `.claude/`, `knowledge/`, `CLAUDE.md`, `_headers`, `_redirects`, lockfiles and more (`POLICY.denyPatterns` in `netlify/lib/pathPolicy.ts`).
- Reject malformed paths first: `..`/`.`/empty segments, absolute paths, backslashes, `%`-encoding, non-normalised or non-lowercase paths.
- Checked in the function and the database (`proposal_path_ok`) at proposal time, and again in the function at Approve.

## Rate limits and retries
- Authenticated: 5,000 requests/hour. Secondary: ~80 content-creating requests/minute and 500/hour; POST/PATCH/PUT/DELETE cost 5 points.
- On `403`/`429`: honour `retry-after` or `x-ratelimit-reset`; otherwise wait ≥ 1 minute; at most 3 retries with backoff, then surface the error. Never hammer: GitHub may ban the integration.

## Testing
Mock GitHub in tests (fixtures for 200/201/409/422/403/429). Never call the real API in CI. See `testing-standards`.

Sources: https://docs.github.com/en/rest/repos/contents, https://docs.github.com/en/rest/git/trees, https://docs.github.com/en/rest/git/refs, https://docs.github.com/en/rest/about-the-rest-api/api-versions, https://docs.github.com/en/rest/using-the-rest-api/rate-limits-for-the-rest-api, https://docs.github.com/en/authentication/keeping-your-account-and-data-secure/managing-your-personal-access-tokens; `docs/05-github-rest-api.md`, `docs/08-agent-console.md`, `docs/09-security.md` §3.3, `docs/decisions.md` (DR-05, DR-06, DR-23, DR-25, DR-26), `netlify/lib/agentApprove.ts`, `netlify/lib/pathPolicy.ts`
