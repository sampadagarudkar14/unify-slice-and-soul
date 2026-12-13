---
name: testing-standards
description: 'How Unify tests and gates releases. Use when writing or reviewing tests or CI: test pyramid, Vitest unit tests, Playwright end-to-end on phone viewports, offline checks, axe accessibility scans, mocks for GitHub, Supabase, Claude and Open-Meteo, performance budgets, and the release gate.'
when_to_use: 'Write a test, mock an API, Playwright, Vitest, axe, offline test, CI pipeline, flaky test, is it ready to ship.'
---

# Testing standards

Owner: Quinn (`qa-engineer`). A change is done only when its tests pass and Quinn's release gate is green.

## Pyramid
| Level | Tool | What |
|---|---|---|
| Unit (most) | **Vitest** | Pricing and cart totals, loyalty rules, ETA buffer mapping, WMO code mapping, KPI/RFM formulas, input validation, path policy (`assertWritablePath`), tree builder (`base_tree` always set), model alias map, prompt-building helpers |
| Integration | Vitest + local/staging Supabase | Netlify Functions with the auth guard; RLS: user A cannot read user B's orders, a user cannot change `profiles.role`, `anon` sees only public menu |
| End-to-end | **Playwright** | Browse → customise → checkout → order history; sign-in; offline; Agents page Approve flow (mocked) |
| Accessibility | **@axe-core/playwright** + manual | Every E2E page state; manual VoiceOver/TalkBack each release |
| Performance | Lighthouse CI + field `web-vitals` | Budgets below |

Write the failing test first for bug fixes.

## Never hit real paid or live APIs in CI
All external services are mocked. No real keys exist in CI.

| Service | How we mock |
|---|---|
| Claude | Mock `@anthropic-ai/sdk` client: canned messages, `stop_reason` variants (`end_turn`, `tool_use`, `max_tokens`, `refusal`), SSE stream fixtures, 429/529 errors, a `propose_change` tool call |
| GitHub | HTTP mock (for example MSW or `nock`) with fixtures: 200/201, `409` stale sha, `422`, `403`/`429` with `retry-after`; assert `X-GitHub-Api-Version` header, `base_tree` present, no `force` |
| Supabase | Local Supabase for RLS tests; for unit tests, mock the client and sign test JWTs with a test key pair against a local JWKS |
| Open-Meteo | Recorded JSON fixtures (clear, rain, thunderstorm, 400 error, timeout); assert units `fahrenheit`/`mph`/`inch` and that only store coordinates are sent |
| Netlify Blobs | In-memory fake store |

Fixtures contain no real personal data and no credential-looking strings (the validator and secret scanners will flag them).

## Playwright conventions
- Projects: at least one Android phone (Pixel descriptor) and one iPhone descriptor (WebKit), plus a 320 px wide check. Playwright's WebKit approximates Safari; real-iPhone checks stay manual.
- Use role- and label-based locators (`getByRole`, `getByLabel`), which also checks accessibility names.
- Offline: `context.setOffline(true)` → navigation shows `/offline.html`; the Order button is disabled with a text reason.
- Cache safety: after a signed-in session, assert Cache Storage contains no `/.netlify/functions/`, `/api/` or Supabase auth URLs.
- Focus: tab through checkout with the sticky cart bar visible; the focused element is never fully hidden.
- Agents page: as a `user`, the page and its functions return 403; as `super_admin` (mocked), Approve calls the commit function exactly once even on double-tap.
- Stable test data seeding; retries limited to 1; quarantine flaky tests with an issue, never silently skip.

## axe scans
```ts
const results = await new AxeBuilder({ page })
  .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
  .analyze();
expect(results.violations).toEqual([]);
```
Scan after the UI reaches the state under test. Check at implementation time whether axe-core offers WCAG 2.2 tags (for example target size) and add them. Automated scans catch only part of WCAG; manual checks are still required.

## Performance budgets (mobile, p75)
LCP ≤ 2.5 s, INP ≤ 200 ms (lab proxy TBT < 200 ms), CLS ≤ 0.1, initial JS ≤ 150 KB gzipped. Lighthouse has no INP and no PWA category; check installability in DevTools.

## Release gate (Quinn signs off)
1. Lint, type-check, Vitest, build: green.
2. Playwright E2E on phone projects: green; offline and cache-safety checks pass.
3. axe: no new violations; manual keyboard + screen-reader spot check done for changed screens.
4. Performance budgets met or the owner accepted the exception.
5. Security review signed off for anything touching auth, functions, the Agents page or secrets (`secure-by-design`).
6. Validator passes when agents/skills changed: `python3 scripts/validate-team.py`.
7. Remember: each production deploy costs 15 Netlify credits; batch releases.
Report results with the answer format from `team-workflow`.

Sources: https://playwright.dev/docs/accessibility-testing, https://web.dev/articles/vitals, https://developer.chrome.com/docs/lighthouse/overview, https://github.com/GoogleChrome/lighthouse/issues/15535, https://vitest.dev (Vitest specifics not verified in research); `docs/10-accessibility-performance-testing-analytics.md` §3.4, `docs/02-pwa-mdn.md` §4, `docs/05-github-rest-api.md`, `docs/09-security.md`
