# security-engineer worked examples

| Example | What it shows | Runnable? |
|---|---|---|
| `path-policy/path-policy.mjs` + `path-policy/path-policy.test.mjs` | The server-side check for Agents-page proposals: allow-list, deny-list (wins over allow), traversal and non-canonical paths, binary extensions, file/total size limits, NUL bytes, duplicate paths, `<script>` in Markdown, and a secret-pattern scan. Implements `docs/09-security.md` §3.3 (DR-10). **Teaching example: its wider allow-list is superseded by DR-26** (content only: `src/content/**` `.md`/`.json`; production code `netlify/lib/pathPolicy.ts` + `public.proposal_path_ok`). | Yes: Node 22 built-ins only, no network |
| `threat-model-approve-flow.md` | A filled-in STRIDE worksheet for the Approve → commit to `main` → redeploy flow (DR-05), with assets, data flow, trust boundaries, controls, residual risk, QA tests and owner decisions. | No (worksheet) |

## Run record

- **Command (from the repository root):** `node --test knowledge/security-engineer/examples/path-policy/*.test.mjs`
- **Date:** 2026-12-13
- **Node:** v22.23.5
- **Result:** 13 tests, **13 pass, 0 fail**.

Note: `node --test <directory>` does not work on Node 22 (it treats the directory as a module and fails with `MODULE_NOT_FOUND`); pass the test files or a glob as above.

## Notes
- The fake keys used by the tests are assembled at runtime from random hex, so this folder contains no realistic-looking secret.
- The allow-list values are the research proposal. The owner has since decided **content only** (DR-26): the app allows only `.md`/`.json` under `src/content/`, checked in the function and the database and again at Approve. See `.claude/skills/secure-by-design/path-policy.md`.
- The secret patterns are broad heuristics, not a guarantee. Netlify secret scanning and GitHub push protection (where the plan allows) are additional layers.
