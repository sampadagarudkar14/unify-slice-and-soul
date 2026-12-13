# 05 — GitHub REST API: Committing AI-Proposed Diffs from a Netlify Function

> **Superseded notes (2026-12-13, orchestrator):** Superseded by **DR-05** (Approve commits straight to `main` with base-SHA check, audit log and a 2-per-day cap; the branch + PR flow below is the documented upgrade path) and **DR-06** (fine-grained PAT, Contents read/write only; no Pull requests permission, no GitHub App in v1).

> Research topic 5 · Retrieved **2026-12-13** · Status: research only (no application code)
> Labels: **VERIFIED FACT** = read in official docs on the retrieval date · **PROPOSED** = our design suggestion · **Not verified** = could not be confirmed in official docs during this session

## 1. Summary

In the Unify "Agent Console", the authenticated super admin approves a code diff that Claude proposed. A Netlify Function then writes that change to GitHub, and Netlify redeploys from the repository. GitHub offers two ways to write files:

1. **Repository Contents API** (`PUT/DELETE /repos/{owner}/{repo}/contents/{path}`). Each call creates **one commit for one file**. An update requires the current blob `sha`. These calls must be made **one after another**, never in parallel.
2. **Git Data API** (blobs → trees → commits → refs). This builds **one atomic commit that touches many files** and then moves a branch to it. It is the right tool for multi-file diffs.

The current REST API version is `2026-03-10`. Pin it with the `X-GitHub-Api-Version` header. Requests without the header fall back to `2022-11-28`, which is supported until 10 March 2028.

**Recommendation (PROPOSED):**
- Use a **GitHub App** installed on **only the Unify repository**, with **Contents: write**, **Pull requests: write** and **Metadata: read**.
- Each function call mints a **1-hour installation token** and further narrows it to that one repository and those permissions.
- The function commits to an `agent/*` branch and opens a **pull request**. It does not push straight to `main`.
- A **ruleset on `main`** requires a pull request and blocks force pushes. Approving in the Agent Console can trigger the merge. Netlify Deploy Previews let the owner check the branch before it goes live.

A **fine-grained PAT** scoped to that single repository is the simpler fallback. It is acceptable for an MVP, but it lives longer and is tied to the owner's personal account.

## 2. Verified facts

### 2.1 Repository Contents API (VERIFIED FACT — [Repository contents](https://docs.github.com/en/rest/repos/contents))
- The API "create[s], modif[ies], and delete[s] Base64 encoded content in a repository". The `content` body field of **Create or update file contents** is "The new file content, using Base64 encoding".
- `sha` is "**Required if you are updating a file**. The blob SHA of the file being replaced." Delete also requires `sha` ("The blob SHA of the file being deleted").
- Size limits for **Get repository content**:
  - ≤ 1 MB: all features supported.
  - 1–100 MB: only the `raw` or `object` media types work. With `object`, `content` is empty, so fetch the file with `raw` instead.
  - Over 100 MB: not supported.
- Concurrency: if you call **Create or update** and **Delete** in parallel, "the concurrent requests will conflict and you will receive errors. You must use these endpoints serially instead." A `409 Conflict` response is documented for both.
- GET responses include `"encoding": "base64"` and the file's `sha`.

### 2.2 Git Data API (VERIFIED FACT — [Git trees](https://docs.github.com/en/rest/git/trees), [Git refs](https://docs.github.com/en/rest/git/refs))
- **Create a tree** (`POST /repos/{owner}/{repo}/git/trees`) takes `tree[]` entries made of `path`, `mode`, `type`, and either `sha` or `content`, plus an optional `base_tree`.
  - `mode` must be one of `100644` (file), `100755` (executable), `040000` (subdirectory), `160000` (submodule) or `120000` (symlink).
  - If `sha` is `null`, **the file is deleted**. Sending both `sha` and `content` returns an error.
  - If you omit `base_tree`, every file of the parent commit that is not listed in `tree` "will be listed as deleted by the new commit". **Always pass `base_tree`.**
  - "If you use this endpoint to add, delete, or modify the file contents in a tree, you will need to commit the tree and then update a branch to point to the commit."
  - The endpoint errors if you try to delete a file that does not exist.
  - Fine-grained tokens need **Contents: write**.
- **Get a tree** with `recursive` returns at most 100,000 entries and 7 MB. Beyond that, `truncated: true` is returned.
- **Refs API** (from the page summary): you can list, get, create, update and delete references. Create cannot be used on an empty repository and needs a fully qualified ref. Update moves a ref to a new SHA "and can enforce fast-forward updates". Write operations need Contents: write. **Exact `force` parameter semantics: Not verified** in this session. The commonly documented default is `force: false`, meaning fast-forward only.
- Standard atomic multi-file sequence:
  1. `GET ref`
  2. `GET commit` (to read its tree)
  3. `POST blobs` (optional; inline `content` in the tree also works)
  4. `POST trees` with `base_tree`
  5. `POST commits` with `parents=[old]`
  6. `PATCH ref`

  Step 6 is the only step that changes what the branch points to, which is why the commit is atomic. *(Blob and commit endpoint pages were not opened individually: Not verified beyond the trees page's cross-references.)*

### 2.3 API versioning (VERIFIED FACT — [API Versions](https://docs.github.com/en/rest/about-the-rest-api/api-versions))
- Set the version with the `X-GitHub-Api-Version` header, for example `2026-03-10`. "Requests without the `X-GitHub-Api-Version` header will default to use the `2022-11-28` version."
- Supported versions: `2026-03-10` (end of support not yet scheduled) and `2022-11-28` (end of support **10 March 2028**).
- An old version stays supported for at least 24 months after a newer one is released. An unsupported version returns `410 Gone`. `Deprecation` and `Sunset` headers warn of upcoming removal.

### 2.4 Rate limits (VERIFIED FACT — [Rate limits for the REST API](https://docs.github.com/en/rest/using-the-rest-api/rate-limits-for-the-rest-api))
- **Primary limits:**
  - Unauthenticated: 60 requests/hour.
  - Authenticated user (PAT and OAuth): **5,000 requests/hour**.
  - GitHub App installation token: **5,000 requests/hour** at minimum. Outside Enterprise Cloud this scales up to 12,500; Enterprise Cloud allows 15,000.
  - `GITHUB_TOKEN` in Actions: 1,000 requests/hour per repository.
- **Secondary limits:**
  - At most 100 concurrent requests.
  - At most 900 points/minute per REST endpoint. GET costs 1 point; POST/PATCH/PUT/DELETE cost 5.
  - At most 90 s of CPU time per 60 s of real time.
  - **About 80 content-generating requests/minute and 500/hour.**
  - At most 2,000 OAuth token requests/hour.
  - These limits are "subject to change without notice".
- **When you exceed a limit**, GitHub returns `403` or `429`. Honour `retry-after`, or `x-ratelimit-reset` when `x-ratelimit-remaining` is `0`. Otherwise wait at least 1 minute, then back off exponentially. "Continuing to make requests while you are rate limited may result in the banning of your integration."
- Response headers: `x-ratelimit-limit`, `-remaining`, `-used`, `-reset` and `-resource`. You cannot check your secondary-limit status.

### 2.5 Fine-grained personal access tokens (VERIFIED FACT — [Managing your personal access tokens](https://docs.github.com/en/authentication/keeping-your-account-and-data-secure/managing-your-personal-access-tokens))
- **Scope:**
  - Each token is limited to **one resource owner** (a user or an organization).
  - It can be limited further to **only selected repositories**.
  - It carries fine-grained permissions such as `contents=write`.
  - "Tokens always include read-only access to all public repositories on GitHub."
- **Organization approval:** organization owners can require approval. Until approved, the token is `pending` and can read only public resources. Requests from an organization owner are approved automatically.
- **Expiration:**
  - The pre-fill URL parameter `expires_in` accepts 1–366 days or `none`, and defaults to 30 days.
  - "Infinite lifetimes are allowed but may be blocked by a maximum lifetime policy".
  - GitHub removes tokens that have not been used for a year.
- **Other limits:**
  - A user can have at most 50 fine-grained tokens.
  - A token stops working if its owner loses access.
  - It cannot be used on repositories where the user is only an outside collaborator.
  - GitHub recommends fine-grained tokens over classic tokens. "If you are … building automations, consider using a GitHub App."

### 2.6 GitHub Apps (VERIFIED FACT — [Generating an installation access token](https://docs.github.com/en/apps/creating-github-apps/authenticating-with-a-github-app/generating-an-installation-access-token-for-a-github-app))
- **Token flow:**
  1. Sign a JWT with the App's private key.
  2. `POST /app/installations/{id}/access_tokens`.
  3. Optionally narrow the token with `repositories` / `repository_ids` (up to 500) and `permissions`. A token can never exceed what the App was granted.
- "The installation access token will expire after **1 hour**."
- Since 27 April 2026, GitHub has been rolling out a new stateless token format (`ghs_APPID_JWT`). Do **not** assume tokens are 40 characters long.
- Octokit SDKs can generate and refresh installation tokens automatically.

### 2.7 Rulesets and branch protection (VERIFIED FACT, from the page summary only — [Available rules for rulesets](https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-rulesets/available-rules-for-rulesets))
- **Who can see and manage them:** anyone with read access can view rulesets; admins create and edit them.
- **Available rules include:**
  - Restrict creations, updates and deletions.
  - Require linear history.
  - Require deployments to succeed.
  - Require signed commits.
  - **Require a pull request before merging**, with review and status-check settings.
  - **Block force pushes**.
  - File path, length and extension restrictions (push rulesets).
- **Not verified:**
  - Exact bypass-list semantics for GitHub Apps.
  - Whether "required approvals" can be met when the only human is also the PR author. A sole owner normally cannot approve their own PR.
  - Plan availability of rulesets for **private** repositories on GitHub Free.

### 2.8 Secret scanning and push protection (VERIFIED FACT — [Push protection](https://docs.github.com/en/code-security/concepts/secret-security/push-protection))
- Push protection blocks pushes that contain detected secrets **before** they reach the repository.
- **Requests to the REST API** are listed as a supported push surface. The per-pattern checkmarks did not render in the scrape, so which secret types are blocked on the REST API surface is **Not verified**.
- **Repository push protection** requires **GitHub Secret Protection**, is off by default, and is enabled by a repository admin or organization owner. **User push protection** is on by default and only stops you from pushing secrets to **public** repositories.
- By default, anyone with write access can bypass a block by giving a reason. Each bypass creates an alert and an audit log entry. Delegated bypass is configurable.

### 2.9 Pull requests and Commits APIs (Not verified this session)
The Pulls endpoint pages were not fetched. From prior knowledge, to be re-checked before implementation:
- `POST /repos/{o}/{r}/pulls` takes `title`, `head`, `base` and `body`.
- `PUT /pulls/{n}/merge` takes `merge_method` (`merge`, `squash` or `rebase`) and an optional `sha` guard.
- The Commits API (`GET /repos/{o}/{r}/commits`, `GET …/commits/{ref}`) lists and inspects commits.
- Required fine-grained permission: "Pull requests: write".

## 3. Practical application to Unify (PROPOSED)

| Step | Actor | GitHub call |
|---|---|---|
| 1. Claude proposes a diff (list of `{path, newContent \| delete}`) | `agent-propose` function | `GET contents` / `GET git/trees?recursive` to read current files |
| 2. Store the proposal plus the **base commit SHA** in Supabase (`agent_proposals`) | function | none |
| 3. Super admin reviews the rendered diff and clicks Approve | browser → `agent-apply` function, with the Supabase JWT | none |
| 4. Function re-verifies the JWT and super-admin role, then checks the proposal is still `pending` | function + Supabase | none |
| 5. Create branch `agent/<proposalId>` at the base SHA | function | `POST git/refs` |
| 6. Build blobs → tree (`base_tree` = base commit tree) → commit (`parents=[base]`) | function | `POST git/blobs`, `POST git/trees`, `POST git/commits` |
| 7. Move the branch ref to the new commit | function | `PATCH git/refs/heads/agent/<id>` (no force) |
| 8. Open a PR to `main` with the proposal summary | function | `POST pulls` |
| 9. Netlify builds a Deploy Preview for the PR; the owner checks it on their phone | Netlify | none |
| 10. Owner clicks "Merge and deploy" | `agent-merge` function | `PUT pulls/{n}/merge` with `sha` guard |

Why use the Git Data API instead of the Contents API?
- **One commit per approval**, even when several files change.
- **No half-applied state:** the ref moves only at step 7.
- **Fewer content-creating requests**, which helps stay under the 80/minute and 500/hour secondary limits.

Illustrative only. All calls carry these headers:

```http
Accept: application/vnd.github+json
X-GitHub-Api-Version: 2026-03-10
Authorization: Bearer <installation token — from env, never logged>
```

## 4. Architecture recommendations (PROPOSED)

1. **Credential: a GitHub App over a PAT.**
   - Create a private GitHub App with only these repository permissions: Contents (RW), Pull requests (RW) and Metadata (R).
   - No webhooks are needed at first.
   - Install it on **only** the Unify repository.
   - Store the App ID, installation ID and private key (PEM) in Netlify environment variables, scoped to Functions.
   - Mint a 1-hour token on each call, narrowed with `repositories:[unify]`.
2. **Fallback for the MVP:** a fine-grained PAT, created as follows.
   - **Resource owner:** the owner's account or organization.
   - **Repository access:** "Only select repositories", selecting only the Unify repository.
   - **Permissions:** Contents (RW) and Pull requests (RW).
   - **Expiration:** 90 days or less, with a calendar reminder to rotate it.
3. **Branch and PR flow by default.** Direct commits to `main` should be an explicit, owner-approved exception, if allowed at all.
4. **Ruleset on `main`.** Require a PR, block force pushes and block deletion. Consider requiring the Netlify deploy status check. Decide whether the App is on the bypass list (see section 7).
5. **Path allow-list in the function.** Only apply paths under agreed folders, such as `public/`, `src/` and `netlify/functions/`. Reject changes to these:
   - `.github/workflows/**`
   - `netlify.toml`
   - `package.json` scripts, without extra confirmation
   - anything matching `*.env*`
6. **Optimistic concurrency.** Store the base SHA with each proposal. If `main` has moved, either rebase onto the new head and re-validate, or mark the proposal stale and ask Claude to regenerate.
7. **Idempotency.** Use the proposal ID as the branch name and as an idempotency key, so a double-tapped Approve cannot create two PRs.
8. **Secret scanning.** Run a server-side secret regex scan of every proposed diff before committing. Enable repository push protection if the plan allows it.
9. **Audit trail.** Write who approved, when, the base SHA, the commit SHA and the PR URL to Supabase. Never log tokens.
10. **Retry policy.** On `403`/`429`, obey `retry-after` / `x-ratelimit-reset`. Make at most 3 retries with exponential backoff, then surface the error to the console.

## 5. Technical limitations

- The Contents API writes one file per commit and must be called serially. Parallel calls produce `409` conflicts.
- Content is Base64. Reading files larger than 1 MB needs the `raw` media type; files over 100 MB cannot be read through this API at all.
- `Create a tree` without `base_tree` deletes every file you did not list. This is a well-known footgun.
- Secondary limit on content creation: about 80 requests/minute and 500/hour. Each multi-file commit uses roughly N blob requests plus 3–4 more, unless you inline `content` in the tree.
- Installation tokens expire after 1 hour. Fine-grained PATs expire on their set date, can be blocked by organization policy, and are capped at 50 per user.
- Netlify Function execution time limits apply to the whole sequence (see `03-netlify-platform.md`). Keep diffs small.
- A sole maintainer cannot satisfy a "required approving review" on their own PR, so an approval-count rule may block a one-person team. *(Not verified on this date.)*
- Netlify redeploy is asynchronous. A commit landing does not mean the site is live. Poll the Netlify deploy status or use its webhook (see doc 03).

## 6. Risks (with mitigation)

| Risk | Impact | Mitigation (PROPOSED) |
|---|---|---|
| A leaked GitHub token can write code to production | Critical | Use App tokens (1 h) narrowed to one repository; keep the PEM only in Netlify env vars; never expose it to the client; rotate keys; use a PR flow plus a ruleset so even a leaked token cannot push to `main` directly. |
| Prompt injection makes Claude propose malicious code (exfiltration, backdoor) | Critical | Human approval of the rendered diff; path allow-list; block workflow, config and build-script edits; static checks (secret regex, no new external domains); Deploy Preview review before merge. |
| A missing `base_tree` deletes the whole site | High | Unit-test the tree builder; refuse a commit whose changed-file count exceeds the proposal's count. |
| Race between two approvals or a manual push | Medium | Store the base SHA; fast-forward-only ref updates (no `force`); `sha` guard on merge; branch per proposal. |
| A secret is committed through an AI diff | High | Pre-commit secret scan in the function; push protection; Supabase secret keys never sit in the repository. |
| Hitting secondary rate limits | Low | One commit per approval; serialize calls; back off per the documentation. |
| Unversioned requests change behaviour when 2022-11-28 is retired (10 March 2028) | Medium | Always send `X-GitHub-Api-Version: 2026-03-10`; watch for `Deprecation` and `Sunset` headers. |
| PAT tied to the owner's personal account breaks if they lose access or the token expires | Medium | Prefer a GitHub App; otherwise set a rotation reminder and health-check the token at startup. |

## 7. Decisions requiring owner approval

1. **GitHub App vs fine-grained PAT** for the commit credential. Recommendation: GitHub App.
2. **PR flow vs direct-to-`main`** commits. Recommendation: PR plus Deploy Preview, with a separate "merge" tap.
3. **Ruleset settings on `main`**, and whether the App may bypass the "require PR" rule. A one-person team may need 0 required approvals, with the Agent Console approval acting as the human gate.
4. **Path allow-list and deny-list** for AI-editable files.
5. **Token expiry policy** (if using a PAT) and who holds the GitHub App private key.
6. **Is the repository public or private?** This affects push-protection defaults and ruleset availability (Not verified for the Free plan).
7. **Enabling GitHub Secret Protection** (it may be a paid add-on for private repositories; Not verified).

## 8. Sources

| Title | URL | Retrieved |
|---|---|---|
| REST API endpoints for repository contents | https://docs.github.com/en/rest/repos/contents | 2026-12-13 |
| REST API endpoints for Git trees | https://docs.github.com/en/rest/git/trees | 2026-12-13 |
| REST API endpoints for Git references | https://docs.github.com/en/rest/git/refs | 2026-12-13 |
| API Versions | https://docs.github.com/en/rest/about-the-rest-api/api-versions | 2026-12-13 |
| Rate limits for the REST API | https://docs.github.com/en/rest/using-the-rest-api/rate-limits-for-the-rest-api | 2026-12-13 |
| Managing your personal access tokens | https://docs.github.com/en/authentication/keeping-your-account-and-data-secure/managing-your-personal-access-tokens | 2026-12-13 |
| Generating an installation access token for a GitHub App | https://docs.github.com/en/apps/creating-github-apps/authenticating-with-a-github-app/generating-an-installation-access-token-for-a-github-app | 2026-12-13 |
| Available rules for rulesets | https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-rulesets/available-rules-for-rulesets | 2026-12-13 |
| Push protection | https://docs.github.com/en/code-security/concepts/secret-security/push-protection | 2026-12-13 |
| REST API endpoints for pull requests (not fetched; Not verified) | https://docs.github.com/en/rest/pulls/pulls | 2026-12-13 |
