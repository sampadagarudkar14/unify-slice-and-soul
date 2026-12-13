---
name: unify-product-context
description: 'Unify product context for Slice & Soul. Use when planning, designing, prioritising or judging any feature, so the work matches the concept, users, feature list, business objectives, KPIs, recorded decisions and scope limits.'
when_to_use: 'Questions like "what is Unify", "who is this for", "is this in scope", "which objective does this serve", "what did the owner decide".'
---

# Unify product context

## The product
- **Unify** is an AI-powered, installable Progressive Web App (PWA) for the pizza business **Slice & Soul**.
- Tagline: *Connecting customers, businesses and AI.*
- Stack (DR-01–DR-03, DR-08): static PWA on **Netlify (Free plan)**, Netlify Functions for every privileged call, **Supabase** Auth + Postgres with RLS, **Claude API** server-side only, **Open-Meteo** for weather.
- It is an **FAU final project**: a non-commercial academic prototype. No subscriptions are bought (DR-02, DR-13).
- Core business case: move orders from marketplaces (published US commissions 15–30%) to a direct, owner-controlled channel and own the customer relationship. Differentiate on intelligence and experience, not only "commission-free" (doc 11).

## Who uses it
| Role | What they do | Where the rule lives |
|---|---|---|
| Customer (`profiles.role = 'user'`, the default) | Browse, order, see order history, earn loyalty, get recommendations | `supabase-auth` skill |
| Owner of Slice & Soul | Decides policy, prices, loyalty rules, budgets; approves agent changes | `docs/decisions.md` |
| Super admin (exactly one account, `super_admin`) | The only role that can open the **Agents page** and approve code changes | `secure-by-design`, `supabase-auth` |

Customer segments (students, families, local workers, accessibility-dependent customers) are **ASSUMPTIONS** until the owner validates them.

## Features
1. **Ordering**: menu, customise, cart, checkout (pickup or delivery). Prices are always computed server-side.
2. **Profiles**: Supabase account (email/password or Google), saved details.
3. **Recommendations**: Claude suggests real menu item IDs from order history, preferences and weather. Never recommend against stated dietary flags.
4. **Order history**: the customer's own orders only (RLS).
5. **Loyalty**: simple points with an early first reward (rules are OPEN, DR-11).
6. **Engagement**: re-engagement offers, install prompt, optional push (phase 2), all opt-in.
7. **Analytics**: first-party KPIs from order data (`retention-analytics` skill).
8. **Weather-aware delivery**: ETA buffers and "menu mood" from Open-Meteo, cached; weather never blocks ordering (`open-meteo-api` skill).
9. **Automation**: owner-approved helpers such as promo drafts and staffing notes; human-in-the-loop by default.
10. **Agents page**: super-admin-only console that lists the `.claude/agents` team, chats with an agent through a Netlify Function, shows proposed diffs, and on **Approve** commits to `main` so Netlify redeploys (DR-05, `github-commit-flow` skill).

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

## Decision records (summary of `docs/decisions.md`)
| ID | Decision | Status |
|---|---|---|
| DR-01 | Open-Meteo free API, non-commercial academic use; CC BY 4.0 credit "Weather data by Open-Meteo.com" | DECIDED |
| DR-02 | Netlify Free plan; no purchases; 15 credits per production deploy | DECIDED |
| DR-03 | Supabase Auth: email/password + Google; `profiles.role` default `user`; one `super_admin`; publishable key only in browser | DECIDED |
| DR-04 | Supabase Free; custom SMTP before real users | ADOPTED, SMTP choice OPEN |
| DR-05 | Approve on the Agents page commits straight to `main`; Netlify redeploys; Deploy Previews off; branch + PR is the upgrade path | ADOPTED (guide) |
| DR-06 | Fine-grained PAT for one repo, Contents read/write, 90 days, no Workflows; Netlify secret `GITHUB_TOKEN` | ADOPTED |
| DR-07 | Claude key in a separate Anthropic workspace with a low spend limit; Netlify secret `ANTHROPIC_API_KEY` | ADOPTED, amount OPEN |
| DR-08 | Frontend stack: Vite + React + TypeScript recommended vs plain `public/` | OPEN |
| DR-09 | 13 agents; models in `docs/agent-brains.md` | ADOPTED |
| DR-10 | Agents-page path allow-list + deny-list | ADOPTED, owner to confirm |
| DR-11 | Model per customer feature, free-form chat, loyalty rules, consent, delivery buffers, weather→promo mapping | OPEN |
| DR-12 | Payments out of scope; orders recorded without card payment | OPEN (assumption) |
| DR-13 | This stage: no application code, no subscriptions | DECIDED |

Always re-read `docs/decisions.md`; it wins over this summary.

## Out of scope (until the owner decides otherwise)
- Card payments (DR-12) and any paid subscription (Open-Meteo, Netlify, Supabase Pro).
- Commercial launch on the free Open-Meteo API.
- Selling Unify to other restaurants.
- Application code during the current stage (CLAUDE.md rule 7).
- Third-party ad pixels or cross-site tracking.

## Rules
- Label claims **VERIFIED FACT**, **PROPOSED** or **ASSUMPTION**, as the research docs do.
- Never decide an OPEN item silently. List it under **Decisions for the owner**.

Sources: `CLAUDE.md`, `docs/decisions.md`, `docs/expert-roster.md`, `docs/11-business-model.md`, `docs/12-decisions-risks-and-next-steps.md`, `docs/10-accessibility-performance-testing-analytics.md`; https://open-meteo.com/en/terms, https://www.netlify.com/pricing/
