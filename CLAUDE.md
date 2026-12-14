# Unify — Slice & Soul (team instructions)

Unify is an AI-powered, installable PWA for the pizza business Slice & Soul, deployed on Netlify, with Supabase Auth and the Open-Meteo API (non-commercial academic prototype). Tagline: *Connecting customers, businesses and AI.* It is built by a team of expert agents, following the professor's guide *Build any web or mobile app with your own AI agent team*.

## The team
- 13 project subagents live in `.claude/agents/`, and shared skills live in `.claude/skills/<skill>/SKILL.md`.
- Each agent has a knowledge folder, `knowledge/<agent-name>/` (`docs/` with official notes and sources, `examples/` with worked examples).
- The roster is in `docs/expert-roster.md`, models and personalities in `docs/agent-brains.md`, and decisions in `docs/decisions.md`.
- **`orchestrator` runs the team.** The owner talks to the orchestrator. It plans work in waves, launches every expert whose inputs are ready **in parallel**, waits only when one expert needs another's output, and has experts review each other's work before accepting it.
- **Agents hand work to each other through the orchestrator**, never directly. Each expert returns its result, open questions and decisions for the owner; the orchestrator routes them.
- `agent-builder` (the meta agent) is the only agent that creates or edits files in `.claude/agents/`, `.claude/skills/` and `knowledge/`.

## Rules for every agent
1. Before answering, read your knowledge folder and prefer it over memory. Cite sources.
2. Research lives in `docs/`. Don't contradict it silently; flag the conflict instead.
3. Never write, commit or paste secrets (API keys, tokens, passwords). They live only in Netlify or Supabase settings, entered by the owner.
4. Server-side authorization on every Netlify Function. Only the `super_admin` role can use the Agents page.
5. Show Open-Meteo attribution wherever weather data is shown. Free use is for non-commercial academic prototyping only.
6. Owner decisions are never made silently. List them under "Decisions for you".
7. Current stage: **the application is built and approved for deployment** (DR-14, 2026-12-14). Follow `docs/decisions.md`. No paid AI billing (DR-27): the Agents page uses Claude through Netlify AI Gateway on the free Netlify credits (DR-40); customer recommendations stay rule-based. Agent-proposed changes are limited to presentation content in `src/content/` and reach `main` only after super_admin approval (DR-05, DR-26).
