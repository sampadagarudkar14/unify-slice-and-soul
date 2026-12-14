# Unify Research Library — Slice & Soul

**Unify** is a planned AI-powered, mobile-friendly Progressive Web App for the pizza business **Slice & Soul**, deployed on Netlify.
*Tagline: Connecting customers, businesses and AI.*

This folder holds the research (Stage 1) and the agent-team documentation (Stage 2). Each topic was researched against official documentation, with research tasks run in parallel. Retrieval date for all sources: **2026-12-13**. The agent team itself lives in `.claude/agents/`, `.claude/skills/` and `knowledge/`. No application code has been written yet.

## How to read these documents
Every topic file uses the same sections: Summary → Verified facts → Practical application (proposed) → Architecture recommendations → Technical limitations → Risks → Decisions requiring owner approval → Sources (with retrieval dates).

| Label | Meaning |
|---|---|
| **VERIFIED FACT** | Read in official documentation on the retrieval date; source linked inline |
| **PROPOSED** / **PROPOSED FEATURE** | Our design recommendation, not yet approved |
| **ASSUMPTION** / **FINANCIAL ASSUMPTION** | Illustrative estimate, not data |
| **Not verified** | Could not be confirmed from an official source during this research |

## Index

| # | Topic | File | Key finding |
|---|---|---|---|
| 00 | Methodology (professor's guide) + requirement checklist | [00-methodology-agent-team.md](00-methodology-agent-team.md) | Aligned to the professor's guide *Build any web or mobile app with your own AI agent team*; 26-item checklist |
| 01 | Open-Meteo weather API | [01-open-meteo-weather-api.md](01-open-meteo-weather-api.md) | Live test OK. Free tier is **non-commercial only**, so production needs API Standard ($29/month). CC BY 4.0 attribution required |
| 02 | PWA (MDN): manifest, service worker, offline, install | [02-pwa-mdn.md](02-pwa-mdn.md) | Allow-list caching; never cache auth, orders or AI. iOS push only for apps added to the Home Screen |
| 03 | Netlify platform | [03-netlify-platform.md](03-netlify-platform.md) | Functions 60 s, background 15 min; Blobs eventually consistent; credit-based pricing (15 credits per production deploy) |
| 04 | Claude API | [04-claude-api.md](04-claude-api.md) | Messages API + strict tool use + SSE streaming, server-side only; per-route model choice; spend limits |
| 05 | GitHub REST API | [05-github-rest-api.md](05-github-rest-api.md) | Git Data API for atomic multi-file commits; branch + PR flow; least-privilege token or GitHub App |
| 06 | Supabase Auth | [06-supabase-auth.md](06-supabase-auth.md) | Never authorize from `user_metadata`; `user_roles` + RLS + JWKS verification; custom SMTP required |
| 07 | Architecture | [07-architecture.md](07-architecture.md) | Vite + React + TS static PWA + Netlify Functions + Supabase; diagrams, data model, folder layout |
| 08 | Live Agent Console | [08-agent-console.md](08-agent-console.md) | Build-time agent manifest; `propose_change` tool; approval state machine; super admin only |
| 09 | Security | [09-security.md](09-security.md) | Server-side auth, path allow/deny lists, rate and spend limits, secrets, OWASP (web + LLM) threat table |
| 10 | Accessibility, performance, testing, retention analytics | [10-accessibility-performance-testing-analytics.md](10-accessibility-performance-testing-analytics.md) | WCAG 2.2 AA; Core Web Vitals thresholds; Vitest + Playwright + axe; cohort/RFM/CLV metrics |
| 11 | Business model & impact | [11-business-model.md](11-business-model.md) | Marketplace commissions 15–30% (verified); KPI formulas; illustrative direct-ordering savings (assumption) |
| — | Expert roster (guide step 6) | [expert-roster.md](expert-roster.md) | 13 agents and 15 shared skills |
| — | Decision records (guide step 7) | [decisions.md](decisions.md) | DR-01…DR-13: decided, adopted from the guide, or open |
| — | Agent brains (guide step 9) | [agent-brains.md](agent-brains.md) | Model, name, personality and reason for every agent |
| — | Agent interviews (guide step 10) | [agent-interviews.md](agent-interviews.md) | Script for the owner; to be run in a new session |
| — | Team validation | [team-validation.md](team-validation.md) | Structure checks, agent-discovery test, limitations |
| 12 | **Consolidated recommendations, risks, decisions & next steps** | [12-decisions-risks-and-next-steps.md](12-decisions-risks-and-next-steps.md) | Start here for the decisions that need owner approval (D1–D15) |

## API verification results (summary)
- **Open-Meteo forecast and geocoding:** live calls returned HTTP 200 on 2026-12-13 (Boca Raton, FL test point). Direct `curl` from the research sandbox was blocked by the sandbox's network policy, not by Open-Meteo, so the calls were made through a fetch service.
- **API directory (https://mcp-api.netlify.app/):** Open-Meteo appears in the site's data file (`/data/apis.json`) under "Weather & Science", tier "Free", auth "No key", with the note "Free for non-commercial use". It is not among the landing-page cards. See doc 01 §3.
- **Claude, Netlify, GitHub, Supabase:** documentation verified; no live calls were made, because no credentials were used during research.

## Security note
No credentials were used or committed during research. All keys, tokens and secrets must be entered by the owner directly in the Netlify, Supabase, Anthropic, Open-Meteo and GitHub dashboards, never in this repository.

## Build stage (2026-12-13/14)
- [owner-setup-guide.md](owner-setup-guide.md): what the owner does in Supabase, Google Cloud, Netlify, Anthropic and GitHub.
- [professor-requirements-checklist.md](professor-requirements-checklist.md): requirement-by-requirement status.
- [agent-contributions.md](agent-contributions.md): honest record of which agent did what.
