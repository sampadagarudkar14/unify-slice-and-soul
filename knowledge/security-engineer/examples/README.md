# security-engineer worked examples

| Example | What it shows | Runnable? |
|---|---|---|
| `path-policy/path-policy.mjs` + `path-policy/path-policy.test.mjs` | The server-side check for Agents-page proposals: allow-list, deny-list (wins over allow), traversal and non-canonical paths, binary extensions, file/total size limits, NUL bytes, duplicate paths, `<script>` in Markdown, and a secret-pattern scan. Implements `docs/09-security.md` §3.3 (DR-10). | Yes: Node 22 built-ins only, no network |
| `threat-model-approve-flow.md` | A filled-in STRIDE worksheet for the Approve → commit to `main` → redeploy flow (DR-05), with assets, data flow, trust boundaries, controls, residual risk, QA tests and owner decisions. | No (worksheet) |

## Run record

- **Command (from the repository root):** `node --test knowledge/security-engineer/examples/path-policy/*.test.mjs`
- **Date:** 2026-12-13
- **Node:** v22.23.5
- **Result:** 13 tests, **13 pass, 0 fail**.

Note: `node --test <directory>` does not work on Node 22 (it treats the directory as a module and fails with `MODULE_NOT_FOUND`); pass the test files or a glob as above.

## Notes
- The fake keys used by the tests are assembled at runtime from random hex, so this folder contains no realistic-looking secret.
- The allow-list values are the research proposal; the owner confirms the final list (DR-10). Change `DEFAULT_POLICY` and re-run the tests when that happens.
- The secret patterns are broad heuristics, not a guarantee. Netlify secret scanning and GitHub push protection (where the plan allows) are additional layers.
