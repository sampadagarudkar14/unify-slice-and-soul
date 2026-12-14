# Unify by Slice & Soul

**Connecting Customers, Businesses and AI.** Unify is an AI-powered, installable web app (PWA) for the pizza business Slice & Soul. It is an FAU final project: a **non-commercial academic prototype**, and Boca Raton, FL is a **prototype location**. It was built by a team of 13 specialized AI agents coordinated by an orchestrator, following the professor's guide *Build any web or mobile app with your own AI agent team*.

## What it does
- **Customers:** a digital menu that works offline, a cart, **pickup-only** ordering (pay at the counter, no card payments in v1), order history with one-tap reorder, loyalty points, and recommendations (rule-based by default, Claude when the owner enables it). Customers sign in with email/password or Google.
- **Weather-aware pickup times** from Open-Meteo: rain +5 min, heavy rain +15, storms/fog +20, wind alone at most +5. Weather never blocks an order. Credit: "Weather data by Open-Meteo.com".
- **Owner (super admin):** a Business dashboard with KPIs, the pickup queue, 48-hour delivery planning and rule-based suggestions. An **Agents page** lets the owner chat with the agent team, review full diffs of proposed changes to presentation content, re-confirm the sign-in, and **Approve → commit to `main` → Netlify redeploys** (at most 2 per day).
- **Pages:** Home, Menu, Cart, Orders, Account, Agents, Business, How It Works, Resources (official documentation and the repository link).

## Stack
Vite + React + TypeScript static PWA on **Netlify Free** · Netlify Functions (`/api/*`) · **Supabase Free** (Auth + Postgres with RLS) · Claude API (server-side only, **off by default**) · Open-Meteo (free, non-commercial). Decisions: [`docs/decisions.md`](docs/decisions.md).

## Run locally
```bash
npm install
cp .env.example .env.local   # optional: add your Supabase URL + publishable key (public values only)
npm run dev                  # http://localhost:5173 (without Supabase: menu and cart work, sign-in shows "not connected")
```
Functions run on Netlify (or with the Netlify CLI, `netlify dev`, if you install it).

## Tests
| Command | What it runs |
|---|---|
| `npm test` | Vitest unit and integration tests (mocks for Supabase, GitHub, Claude, Open-Meteo) |
| `npm run test:e2e` | Playwright on iPhone/Pixel viewports + axe + offline, against the production build with network mocks |
| `npm run test:sql` | Migrations + 54 RLS/RPC security checks on a throwaway local PostgreSQL 16 (stubbed `auth` schema) |
| `npm run check:functions` | Bundles every function with esbuild and checks it fails closed without credentials |
| `npm run build` | Typecheck (app + functions), Vite build, service worker, `version.json`, `_headers` with CSP, secret scan of `dist/` |
| `python3 scripts/validate-team.py` | Agent team structure (13 agents, 15 skills, 13 knowledge folders) |

## Environment variables (set by the owner in Netlify; never committed)
| Name | Where it is used | Secret? |
|---|---|---|
| `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY` | Browser build | No (public by design) |
| `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY` | Functions (with the caller's JWT) | No |
| `GITHUB_OWNER`, `GITHUB_REPO`, `GITHUB_BRANCH` | Agents page commits | No |
| `OPEN_METEO_BASE_URL` | Weather function (`https://api.open-meteo.com` only) | No |
| `ANTHROPIC_API_KEY` | Recommendations, Agents chat | **Yes** |
| `GITHUB_TOKEN` | Fine-grained PAT, this repo only, Contents read/write | **Yes** |

Not used, by design: the Supabase secret/service-role key and a Netlify API token. Setup steps: **[docs/owner-setup-guide.md](docs/owner-setup-guide.md)**.

## Project map
- `src/`: the app (`features/`, `lib/`, `shared/`, `sw/` service worker, `styles/` tokens, `content/`, which is the only folder agents may change).
- `netlify/functions/`: `weather`, `orders`, `recommend`, `agent-chat`, `agent-approve`, `agent-deploy-status`. `netlify/lib/` holds the shared guard, auth, path policy, GitHub, weather and models modules.
- `supabase/migrations/`, `supabase/seed.sql` (generated from `public/menu.json`), `supabase/scripts/` (promote super admin, kill switches).
- `docs/`: research, decisions, roster, brains, interviews, owner setup guide, [requirements checklist](docs/professor-requirements-checklist.md), [agent contributions](docs/agent-contributions.md).
- `.claude/agents/` (13), `.claude/skills/` (15), `knowledge/<agent>/` (13): the agent team.
