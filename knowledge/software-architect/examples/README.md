# Software architect — worked examples

| Example | What it shows | Runnable |
|---|---|---|
| `adr-0005-approve-commits-to-main.md` | An Architecture Decision Record for DR-05 (Approve commits straight to `main`): context, four options, decision, safeguards, consequences, when to revisit | No (document) |
| `component-diagram-and-folder-tree.md` | Mermaid component diagram of Unify (browser, Netlify CDN and Functions, Supabase, Claude, GitHub, Open-Meteo) and a PROPOSED repository folder tree | No (document; Mermaid renders on GitHub) |
| `function-plan-check/` | `function-plan.mjs` checks a planned list of Netlify Functions against the verified limits (60 s sync, 30 s scheduled, 15 min background, 6 MB / 20 MB / 256 KB payloads, rate-limit rules per plan, JWT verification unless public); `function-plan.test.mjs` tests it, including the PROPOSED Unify function plan on the Free plan | Yes |

## Run record

Only Node.js 22 built-ins are used (`node:test`, `node:assert`); no network and no npm install.

```
node --test knowledge/software-architect/examples/function-plan-check/*.test.mjs
```

- Run from the repository root on **2026-12-13** with **Node v22.23.5**.
- Result: **7 tests, 7 pass, 0 fail.**
- Pass the `*.test.mjs` glob: on Node 22, `node --test <directory>` treats the directory as a module and fails.

## Notes
- The limit values in `function-plan.mjs` come from `../docs/netlify-functions-deploys-and-limits.md`. If Netlify changes a limit, update the note first, then the constant, then rerun the tests.
- The Unify function plan in the test is a PROPOSAL for the interviews, not a decided design.
