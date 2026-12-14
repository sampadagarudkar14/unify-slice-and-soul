# Agent Interviews: script for the owner (guide step 10)

> The guide says: "Interview your experts. Ask the architect, the API expert, the security expert and the mobile expert hard questions now: they catch problems while they are still cheap to fix."
> **The owner conducts these interviews and captures genuine screenshots.** They are required for the hand-in (guide §16).
>
> **Record (2026-12-13):** the owner ran the four interviews in a Claude Code session, each invoking the real subagent: `software-architect` (Theo), `open-meteo-integrator` (Skye), `security-engineer` (Ingrid) and `pwa-mobile-engineer` (Juno). Ingrid and Juno also reviewed the earlier answers. Their answers fed decisions DR-14…DR-39 (`docs/decisions.md`) and the build (`docs/agent-contributions.md`). Skye's live call to Open-Meteo was blocked by the session's network, so Skye used the recorded Boca Raton fixture and said so. The screenshots are the owner's.

## Before you start
1. **Start a new Claude Code session.** Agents created during a session may not load until the next one. At claude.ai/code click **New**, pick `sampadagarudkar14/unify-slice-and-soul`, and make sure the session is on the branch that contains `.claude/agents/` (`main` after the pull request is merged).
2. Choose **Opus 5.5, Medium effort**, as the guide requires.
3. Type `@agent-` and the agent name (or pick it from the `@` typeahead). Paste one prompt at a time and wait for the answer.
4. Take a screenshot of each question and answer. Capture the "Running agent" indicator as well, because it proves the agent ran with its own model and knowledge.
5. Every expert ends with **Decisions for the owner**. Collect them, then answer them all in **one** message to `@agent-orchestrator`, which routes each answer to the right expert (guide tip).

## The four required interviews

### 1. Software architect (Theo): how does it all fit?
```
@agent-software-architect Read docs/ and docs/expert-roster.md. Draw the Unify architecture as a simple text diagram (browser, service worker, Netlify Functions, Open-Meteo, Supabase Auth and database, Claude API, GitHub, Netlify redeploy), list the folders and files you would create, and name the three biggest risks with how you would reduce each one.
```
Look for: the diagram matches `docs/07-architecture.md`, the folder list, Netlify credits or time limits named as risks, and decisions for you (for example the DR-08 frontend stack).

### 2. API integration expert (Skye): show me real data
```
@agent-open-meteo-integrator Call the Open-Meteo forecast API for Slice & Soul's location (Boca Raton, Florida) right now. Show me the exact URL, the fields we will use for weather-aware delivery planning and menu recommendations, a short sample of the real response, and how you would turn those fields into a delivery-time buffer and a "what to order today" suggestion.
```
Look for: a real call (not memory), Fahrenheit and mph units, the attribution line, and the non-commercial academic-use note. Gaps it finds in the rules become your decisions.

### 3. Security engineer (Ingrid): who can change my app?
```
@agent-security-engineer The deployed app will let agents change our code from a chat page. How do we stop strangers from doing that or spending our API credits? Give me your rules, in order of importance, and what each environment variable is for.
```
Look for: super_admin-only access checked server-side, the fine-grained token for one repository, the path allow-list, spend limits, kill switches, and the things only you can do by hand (spending limit, token, branch rules).

### 4. Mobile / PWA engineer (Juno): will it install on my phone?
```
@agent-pwa-mobile-engineer What exactly makes Unify installable on an iPhone and on an Android phone? Give me the checklist, and the one mistake people make most often.
```
Look for: there is no install prompt on iPhone (Share → Add to Home Screen), manifest icons, HTTPS, and never caching orders or auth.

## Optional interviews (useful for Unify, not required by the guide)
```
@agent-supabase-auth-engineer How will email/password and Continue with Google sign-in work for Unify, how is exactly one super_admin enforced, and what must I set up by hand in Supabase and Google Cloud?
```
```
@agent-ux-designer-apple-hig Walk me through a returning customer reordering their usual pizza on a slow phone. Where could they get stuck, and how will the design prevent it?
```
```
@agent-ui-designer-apple-liquid-glass Describe the Slice & Soul visual style for Unify and show how you keep text readable on glass surfaces.
```
```
@agent-orchestrator Summarize the decisions every expert has asked me for so far, grouped by expert, and propose the waves you would use to build Unify. Don't build anything yet.
```

## After the interviews
- Save the screenshots (for example `docs/screenshots/interviews/01-architect.png`), or keep them outside the repo if you prefer. Never capture a screen that shows a key or token.
- Send your decisions to `@agent-orchestrator` in one message. The next stage is guide step 11 (Supabase and Google setup) and then step 12 (build).
