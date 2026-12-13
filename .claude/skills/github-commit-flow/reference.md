# Atomic multi-file commit to `main` (Git Data API)

Source: https://docs.github.com/en/rest/git/trees and https://docs.github.com/en/rest/git/refs (retrieved 2026-12-13), via `docs/05-github-rest-api.md` §2.2. The blob and commit endpoint pages were not opened individually during research; confirm their request fields at docs.github.com before implementing.

All calls carry `Accept: application/vnd.github+json`, `X-GitHub-Api-Version: 2026-03-10` and the bearer token. Fine-grained tokens need **Contents: write** for every write below.

| # | Call | Purpose |
|---|---|---|
| 1 | `GET /repos/{o}/{r}/git/ref/heads/main` | Current head SHA. Must equal the proposal's `base_sha`, otherwise stop: proposal is stale. |
| 2 | `GET /repos/{o}/{r}/git/commits/{head_sha}` | Read the head commit's `tree.sha`. |
| 3 | `POST /repos/{o}/{r}/git/blobs` (optional) | One blob per file. Inline `content` in the tree (step 4) also works and saves content-creating requests. |
| 4 | `POST /repos/{o}/{r}/git/trees` with `base_tree: <tree.sha from step 2>` | Entries: `{ path, mode: "100644", type: "blob", content }` or `{ ..., sha }`. **Never omit `base_tree`.** |
| 5 | `POST /repos/{o}/{r}/git/commits` with `message`, `tree: <new tree sha>`, `parents: [head_sha]` | Creates the commit; nothing on `main` has changed yet. |
| 6 | `PATCH /repos/{o}/{r}/git/refs/heads/main` with `sha: <new commit sha>` (no `force`) | The only step that moves `main`. Fast-forward only; fails if `main` moved since step 1. |

## Tree entry rules (verified)
- `mode`: `100644` file, `100755` executable, `040000` subdirectory, `160000` submodule, `120000` symlink. We only ever write `100644`.
- Send `sha` **or** `content`, never both (error).
- `sha: null` deletes the file at `path`. Deleting a path that does not exist errors.
- Without `base_tree`, every file of the parent commit not listed in `tree` is recorded as deleted.

## Delete via the Contents API (single file)
`DELETE /repos/{o}/{r}/contents/{path}` with `message`, `sha` (blob SHA of the file being deleted) and `branch`. Serial calls only.

## Commit message (agent commits)
```
agent(<agent-name>): <proposal title>

Proposal: <proposal id>
Approved-by: super_admin (<user id, not email>)
Base: <base_sha>
```
Follow `git-commit-conventions` for the summary-line rules. Never put tokens, emails of customers or diff contents in the message.

## Checks after step 6
- Re-read the ref; it must equal the new commit SHA.
- Count changed files in the new commit (compare commits) and confirm it equals the proposal's file count.
- Store the commit SHA, then poll the Netlify deploy for that commit until `ready` or `error` (the exact Netlify `state` values were not verified; confirm in the Netlify API spec).
