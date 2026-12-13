# qa-engineer examples (Quinn)

| File | What it is | Ran here? |
|---|---|---|
| `playwright-reference/unify-phone-smoke.spec.js` | Reference Playwright test: iPhone 13 device emulation, mocked weather function with `page.route`, axe scan with WCAG A/AA tags, attribution-link check, 24 px target-size check, offline check with `context.setOffline(true)` and a Cache Storage audit. | **No.** Playwright and `@axe-core/playwright` are not installed (no installs at this stage) and the Unify app does not exist yet. The file is not picked up by `node --test` (`.spec.js` is outside Node's default test patterns). Treat it as a pattern, not as proof. |
| `approve-flow-mock/approve-commit.mjs` + `approve-commit.test.mjs` | Approve flow (DR-05: commit to `main`) against a **mock GitHub**: injected `fetch`, GET current `sha` then PUT "create or update file contents" with base64 content, serial calls, 409/422 handling, super_admin check, path allow/deny list. The global `fetch` is replaced with a function that throws, so any real network call fails the test. | **Yes**, with `node --test` (see run log). |
| `release-gate-checklist.md` | The checklist Quinn applies before any release. | Not code. |

GitHub facts used by the mock (https://docs.github.com/en/rest/repos/contents, retrieved 2026-12-13): `PUT /repos/{owner}/{repo}/contents/{path}`; body `message` and `content` (Base64) required, `sha` "Required if you are updating a file", optional `branch`; status codes 200 OK, 201 Created, 404, 409 Conflict, 422 Validation failed; parallel create/update and delete calls conflict, so use them serially; fine-grained tokens need Contents (write). The page showed API version `2026-03-10`, which the mock sends as `X-GitHub-Api-Version`.

The path allow/deny list in the helper is a simplified copy of `docs/09-security.md` §3.3; security-engineer owns the real one. No real token is used: tests use the dummy string `dummy-token-for-tests`.

## Run log
| Date | Command (from this folder) | Result |
|---|---|---|
| 2026-12-13 | `node --test` (Node v22.23.5) | 9 tests, 9 pass, 0 fail (all in `approve-flow-mock/approve-commit.test.mjs`) |
| — | Playwright reference spec | Not run (not installed; no app yet) |
