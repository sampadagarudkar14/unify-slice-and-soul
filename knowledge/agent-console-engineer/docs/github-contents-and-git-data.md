Source: https://docs.github.com/en/rest/repos/contents (retrieved 2026-12-13)
Source: https://docs.github.com/en/rest/git/trees (retrieved 2026-12-13)
Source: https://docs.github.com/en/rest/git/refs (retrieved 2026-12-13)

# GitHub: repository contents vs Git Data API (atomic commits)

## 1. Repository contents API (one file per commit)
- `GET /repos/{owner}/{repo}/contents/{path}` returns Base64 `content` and the file's blob `sha`. Size rules: up to 1 MB everything works; 1–100 MB only the `raw` or `object` media types (with `object`, `content` is empty); over 100 MB not supported.
- `PUT /repos/{owner}/{repo}/contents/{path}` ("Create or update file contents"): `content` is Base64. `sha` is "**Required if you are updating a file**. The blob SHA of the file being replaced." A wrong or stale `sha` gives `409 Conflict`.
- Create/update and Delete must run **serially**: "If you use this endpoint and the Delete a file endpoint in parallel, the concurrent requests will conflict and you will receive errors."
- Permissions: a fine-grained token needs Contents (write). Changing `.github/workflows` also needs Workflows (write). Unify's token has **no** Workflows permission (DR-06), which is a second wall behind the deny-list.

## 2. Git Data API (many files, one commit)
Sequence for an atomic multi-file commit:
1. `GET /repos/{o}/{r}/git/ref/heads/main` → the current commit SHA. Compare it with the proposal's `base_sha`; if `main` moved, stop and mark the proposal stale.
2. `GET /repos/{o}/{r}/git/commits/{sha}` → that commit's `tree.sha`.
3. `POST /repos/{o}/{r}/git/blobs` per file (or put `content` inline in the tree entry).
4. `POST /repos/{o}/{r}/git/trees` with `base_tree` = the tree from step 2 and `tree[]` entries `{path, mode: "100644", type: "blob", sha}`.
5. `POST /repos/{o}/{r}/git/commits` with `message`, `tree` (new tree SHA) and `parents: [base commit SHA]`.
6. `PATCH /repos/{o}/{r}/git/refs/heads/main` with `{sha: newCommit, force: false}`.

Only step 6 changes what the branch points to, which is why the commit is atomic.

Verified details from the trees and refs pages:
- `base_tree`: "If not provided, GitHub will create a new Git tree object from only the entries defined in the `tree` parameter. If you create a new commit pointing to such a tree, then all files which were a part of the parent commit's tree and were not defined in the `tree` parameter will be listed as deleted by the new commit." **Always send `base_tree`.**
- In a tree entry, `sha: null` deletes the file; sending both `sha` and `content` is an error; deleting a file that does not exist is an error.
- Modes: `100644` file, `100755` executable, `040000` subdirectory, `160000` submodule, `120000` symlink. Unify only writes `100644` blobs.
- Create a tree needs Contents (write) on a fine-grained token. Get a tree with `recursive` is capped at 100,000 entries and 7 MB (`truncated: true` beyond that).
- Update a reference: `force` "Indicates whether to force the update or to make sure the update is a fast-forward update. Leaving this out or setting it to `false` will make sure you're not overwriting work." Default `false`. Unify always sends `force: false`.
- The blob and commit endpoint pages were **not** opened in this pass (Not verified beyond cross-references on the trees page); `docs/05-github-rest-api.md` §2.2 has the same note.

## 3. Unify policy (DR-05, DR-10)
- Approve commits straight to `main` (guide default, DR-05). The helper takes `branch` as a parameter so the documented branch + PR upgrade stays a small change.
- Before any GitHub call, every path passes the allow-list and deny-list (`docs/09-security.md` §3.3). The same check runs again at commit time.
- Secondary rate limit: about 80 content-generating requests per minute and 500 per hour (`docs/05-github-rest-api.md` §2.4). One proposal of N files costs about N + 3 writes.
