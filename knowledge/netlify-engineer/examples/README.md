# Worked examples: netlify-engineer

Node 22 built-ins only (`node:test`, `node:assert`, `node:fs`), no network, no npm packages. Fake values only (`test-key`, `test-token`). These are reference files for the build stage, not the live configuration.

| Example | What it shows | Files |
|---|---|---|
| 1. Reference config | A minimal `netlify.toml` (build, publish `dist`, functions directory, SPA fallback, no secrets) and a `_headers` file with CSP, HSTS, `nosniff`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy`, and `no-cache` for the service worker. A small parser reads `_headers` the way the docs describe, and the tests assert the required headers and CSP directives exist and that `netlify.toml` holds no secrets or function rate limits. | `reference-config/netlify.toml`, `reference-config/_headers`, `reference-config/headers-parser.mjs`, `reference-config/reference-config.test.mjs` |
| 2. Function config + env guard | A modern-syntax Function file with `config.path`, `config.method` and `config.rateLimit` (5 per 60 s per IP), plus `requireEnv`, which fails closed (503, names only in the log) when `ANTHROPIC_API_KEY` or `GITHUB_TOKEN` is missing, empty or whitespace, before any auth or GitHub work. | `function-config/env-guard.mjs`, `function-config/agent-approve.mjs`, `function-config/function-config.test.mjs` |

## How they were run
- Command (from the repository root): `node --test 'knowledge/netlify-engineer/examples/**/*.test.mjs'`
- Date: 2026-12-13, Node.js v22.23.5
- Result: **11 tests, 11 passed, 0 failed** (function-config: 6 passed; reference-config: 5 passed).

## Limits of these examples
- The tests check the files' structure, not Netlify's behaviour. Netlify was not deployed to; a real deploy log must confirm the rate-limit rule was accepted (an invalid rule can be silently ignored).
- `netlify.toml` is checked with line patterns, not a TOML parser, because no npm packages are installed.
- `_headers` covers static files only. Functions must set their own headers (the approve example sets `cache-control: no-store` and `nosniff`).
- Choices for the owner and security review: narrowing `connect-src` from `https://*.supabase.co` to the real project host, and whether `geolocation=(self)` is wanted (weather by location) or should be `()`.
