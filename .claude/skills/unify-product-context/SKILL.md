---
name: unify-product-context
description: 'Unify product context for Slice & Soul. Use when planning, designing, prioritising or judging any feature, so the work matches the concept, users, feature list, business objectives, KPIs, recorded decisions and scope limits.'
when_to_use: 'Questions like "what is Unify", "who is this for", "is this in scope", "which objective does this serve", "what did the owner decide".'
---

# Unify product context

## The product
- **Unify** is an AI-powered, installable Progressive Web App (PWA) for the pizza business **Slice & Soul**.
- Tagline: *Connecting customers, businesses and AI.*
- Stack (DR-01–DR-03, DR-08): Vite + React + TypeScript static PWA on **Netlify (Free plan)**, Netlify Functions for every privileged call, **Supabase** Auth + Postgres with RLS, **Claude API** server-side only, **Open-Meteo** for weather.
- It is an **FAU final project**: a non-commercial academic prototype. No purchases or subscriptions without explicit owner approval (DR-02, DR-28). The build is authorized (DR-14).
- Core business case: move orders from marketplaces (published US commissions 15–30%) to a direct, owner-controlled channel and own the customer relationship. Differentiate on intelligence and experience, not only "commission-free" (doc 11).

## Who uses it
| Role | What they do | Where the rule lives |
|---|---|---|
| Customer (`profiles.role = 'user'`, the default) | Browse, order, see order history, earn loyalty, get recommendations | `supabase-auth` skill |
| Owner of Slice & Soul | Decides policy, prices, loyalty rules, budgets; approves agent changes | `docs/decisions.md` |
| Super admin (exactly one account, `super_admin`) | The only role that can open the **Agents page** and approve content changes | `secure-by-design`, `supabase-auth` |

Customer segments (students, families, local workers, accessibility-dependent customers) are **ASSUMPTIONS** until the owner validates them.

## Features
1. **Ordering**: menu, customise, cart, checkout. **Pickup only, no payment processing in v1** (DR-17). Prices are always computed server-side.
2. **Profiles**: Supabase account (email/password or Google), saved details.
3. **Recommendations**: Claude (Haiku 5.5, DR-39) suggests real menu item IDs as buffered JSON; order history is used only after the customer opts in (DR-37). Never recommend against stated dietary flags. No free-form customer chat (DR-34). Paid AI is off until the owner approves billing (DR-27).
4. **Order history**: the customer's own orders only (RLS).
5. **Loyalty**: 1 point per whole dollar after pickup; 50 points = $5 off the next order (DR-35).
6. **Engagement**: re-engagement offers (opt-in), install instructions after the first order (DR-22); no push notifications in v1 (DR-21).
7. **Analytics**: first-party KPIs from order data (`retention-analytics` skill).
8. **Weather-aware pickup times**: ETA buffers (DR-20) and "menu mood" (DR-36) from Open-Meteo for the Boca Raton prototype location (DR-16), cached; weather never blocks ordering (`open-meteo-api` skill).
9. **Automation**: owner-approved helpers such as promo drafts and staffing notes; human-in-the-loop by default.
10. **Agents page**: super-admin-only console that lists the `.claude/agents` team, chats with an agent through a Netlify Function, shows proposed diffs (content files only, DR-26), and on **Approve** commits to `main` so Netlify redeploys (DR-05, `github-commit-flow` skill).

## Business objectives
The primary objectives are the features above. Treat these as **additional objectives** every design is checked against; name the one(s) a change serves:

| Objective | What it means for Unify |
|---|---|
| Accessibility | WCAG 2.2 AA, 44 px targets, works with VoiceOver/TalkBack |
| Performance | LCP ≤ 2.5 s, INP ≤ 200 ms, CLS ≤ 0.1 at p75 on mobile |
| Engagement | Install, return visits, recommendation attach rate |
| Connectivity | Offline shell and fallback page; ordering needs network |
| Personalization | Own-history recommendations, with consent |
| Automation | Agents and functions do routine work; humans approve |
| Efficiency | Cache weather and AI answers; cheap models on customer paths |
| Productivity | Owner sees KPIs and approves changes from a phone |
| Scalability | Static CDN + serverless; stays inside Free-plan limits |
| Retention | Repeat purchase rate, 30/60/90-day retention, RFM segments |
| Revenue growth | AOV, direct-order share, commission avoided |

## KPIs (formulas in `retention-analytics`)
AOV, order frequency, repeat purchase rate, 30/60/90-day retention, CLV, loyalty redemption rate, direct-order share, delivery on-time rate, conversion rate, AI recommendation attach rate. Capture baselines before launch.

## Decision records (summary of `docs/decisions.md`, 2026-12-13)
| ID | Decision | Status |
|---|---|---|
| DR-01 | Open-Meteo free API, non-commercial academic use; CC BY 4.0 credit "Weather data by Open-Meteo.com" | DECIDED |
| DR-02, DR-28 | Netlify Free plan; no purchases without explicit owner approval; 15 credits per production deploy | DECIDED |
| DR-03, DR-24 | Supabase Auth (email/password + Google); roles `user` / `super_admin` only; publishable key only, **no secret key anywhere**; privileged writes via `security definer` RPCs | DECIDED |
| DR-04 | Supabase Free; built-in email (~2/hour) for academic testing; custom SMTP only before real customers (no provider decision needed now) | DECIDED (owner) 2026-12-14 |
| DR-05, DR-25 | Approve commits straight to `main` after human approval; max two a day; base-SHA check; branch + PR is only an upgrade path | DECIDED |
| DR-06, DR-07 | Fine-grained PAT (`GITHUB_TOKEN`); Claude key in a separate low-limit workspace | ADOPTED / DECIDED |
| DR-08 | Vite + React + TypeScript | DECIDED |
| DR-14 | **Build authorized** (supersedes DR-13 "no code") | DECIDED |
| DR-15 | Palette forest green, cream and gold; "U" monogram icon | DECIDED (palette 2026-12-13, icon 2026-12-14) |
| DR-23 | Approve needs a real sign-in within 10 min, from `auth.sessions` (never JWT `iat`) | DECIDED (owner) 2026-12-14 |
| DR-26 | Agents may change only `.md` / `.json` text files under `src/content/` | DECIDED |
| DR-27 | Budget approved and enforced: $5/month workspace, $0.60/day global, $0.02/day per customer, $0.50/day Agents page; paid AI stays off until the owner approves billing | DECIDED (owner) 2026-12-14 |
| DR-31 | `audit_log` append-only; tamper-evident hash chain not built (known limitation) | DECIDED (owner) 2026-12-14 |
| DR-29, DR-35, DR-36, DR-37, DR-39 | `/agents` route for the super admin; loyalty; menu mood; opt-in personalization; Haiku for recommendations | DECIDED (owner) 2026-12-14 |
| DR-34, DR-38 | No customer chat; CSP `connect-src` from the exact Supabase host | PROPOSED |

Always re-read `docs/decisions.md`; it wins over this summary.

## Out of scope (until the owner decides otherwise)
- Card payments and delivery (DR-12, DR-17), push notifications (DR-21), and any paid subscription (Open-Meteo, Netlify, Supabase Pro).
- Commercial launch on the free Open-Meteo API.
- Selling Unify to other restaurants.
- Third-party ad pixels or cross-site tracking.

## Rules
- Label claims **VERIFIED FACT**, **PROPOSED** or **ASSUMPTION**, as the research docs do.
- Never decide an OPEN item silently. List it under **Decisions for the owner**.

Sources: `CLAUDE.md`, `docs/decisions.md`, `docs/expert-roster.md`, `docs/11-business-model.md`, `docs/12-decisions-risks-and-next-steps.md`, `docs/10-accessibility-performance-testing-analytics.md`; https://open-meteo.com/en/terms, https://www.netlify.com/pricing/
