# knowledge/qa-engineer (Quinn)

Read this folder before planning or judging any test, and prefer it over memory. Project research: `docs/10-accessibility-performance-testing-analytics.md` (testing pyramid, budgets), `docs/02-pwa-mdn.md` (offline), `docs/09-security.md` (allow/deny list). Shared skill: `.claude/skills/testing-standards/`.

## What to read, and when
| Read | When |
|---|---|
| `docs/playwright-emulation-network-offline.md` | Writing end-to-end tests: phone devices, viewports, mocking with `route`, offline tests, service workers hiding requests. |
| `docs/playwright-accessibility-axe.md` | Adding axe scans, handling known violations, explaining what automation cannot catch. |
| `docs/wcag-22-aa.md` | Deciding which accessibility checks gate a release, especially the new WCAG 2.2 criteria. |
| `docs/vitest-mocking.md` | Writing unit tests and mocks (`vi.fn`, `vi.mock`, `vi.stubGlobal('fetch', ...)`), and cleaning up between tests. |
| `docs/core-web-vitals.md` | Setting or checking performance budgets (LCP, INP/TBT, CLS). |
| `examples/README.md` | Before writing tests: what each example shows and what actually ran. |
| `examples/approve-flow-mock/` | Testing the Agents-page Approve flow without touching real GitHub. |
| `examples/playwright-reference/` | Pattern for a phone + axe + offline Playwright test (reference only, not run). |
| `examples/release-gate-checklist.md` | Every release decision. |

## Rules to remember
- Trust only what a test has proven; never report a test as passing unless it ran.
- No test touches real GitHub, Claude, Supabase production or Open-Meteo. Mock them.
- Automated accessibility scans are necessary but not sufficient; manual screen-reader passes are part of the gate.

## Not verified
- Whether axe-core has a `wcag22aa` tag covering the new 2.2 rules.
- Vitest installation/configuration for Unify (stack decision DR-08 is open; nothing installed).
- That Playwright's WebKit differs from real iOS Safari (general knowledge, not an official Playwright quote).
- 1.4.11 Non-text Contrast wording (not re-read).
