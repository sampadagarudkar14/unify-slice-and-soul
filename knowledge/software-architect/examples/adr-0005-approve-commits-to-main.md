# ADR-0005: Approve on the Agents page commits straight to `main`

- **Status:** Accepted (ADOPTED from the professor's guide; the owner can overturn it). Recorded as DR-05 in `docs/decisions.md`.
- **Date:** 2026-12-13
- **Deciders:** the owner (Slice & Soul), on the orchestrator's recommendation; reviewed by software-architect and security-engineer.
- **Related:** DR-02 (Netlify Free), DR-06 (fine-grained token, Contents only), DR-10 (path allow/deny list); research in `docs/05-github-rest-api.md`, `docs/07-architecture.md`, `docs/08-agent-console.md`, `docs/09-security.md`, `docs/12-decisions-risks-and-next-steps.md`.

> This is a worked example of the ADR format Theo uses. It records a real decision, so keep it in sync with `docs/decisions.md`.

## Context
The Agents page lets the single `super_admin` chat with a project agent that may propose file changes (`propose_change` tool; nothing is applied automatically). When the super admin clicks **Approve**, a Netlify Function must put the change into the GitHub repository so Netlify's Git continuous deployment rebuilds production.

Forces:
- The professor's guide shows Approve → commit → redeploy, and step 13 turns Deploy Previews off.
- The research (`docs/05`, `07`, `09`, `12`) recommended branch + pull request + Deploy Preview as safer.
- Netlify Free has 300 credits per month (hard limit); each production deploy costs 15 credits; Deploy Previews cost 0 (`docs/03-netlify-platform.md`).
- The token in DR-06 has Contents read/write only (no Pull requests, no Workflows permission).
- A sync Netlify Function has 60 s; Git Data API calls for one atomic commit take a handful of requests.
- One person owns the repository; a "required approving review" cannot be satisfied by the PR author (`docs/05` §5, Not verified).

## Options considered

| Option | How it works | Pros | Cons |
|---|---|---|---|
| **A. Commit straight to `main`** (chosen) | Function builds one atomic commit with the Git Data API (blobs → tree with `base_tree` → commit → non-forced ref update) on `main` | Matches the guide; one click; minimal token permissions; simplest code; one production deploy per approval | No preview before production; a ruleset requiring PRs cannot be enabled; a bad change is live until rolled back |
| B. Branch + PR + Deploy Preview, merge on second click | Commit to `agent/<id>`, open PR, owner checks preview, function merges | Free preview (0 credits); review on a real URL; rulesets on `main` possible | Needs Pull requests permission; two steps; Deploy Previews must be on (contradicts guide step 13); more code |
| C. Contents API, one commit per file | `PUT /contents/{path}` per file, serially | Simplest API | Multi-file change is not atomic; partial state can deploy; more content-creating requests |
| D. Manual: the agent only produces a patch for the owner to apply | No write credential at all | Safest | Defeats the point of the Agents page and the guide's step 12/13 demo |

## Decision
Option **A**. Approve commits the proposal to `main` as **one atomic commit** through the Git Data API, then Netlify redeploys. Option B stays documented as the **upgrade path**.

## Required safeguards (part of the decision)
1. Server-side authorization: verify the Supabase JWT, read `profiles.role = 'super_admin'` from the database on every call.
2. Re-run the path policy (allow-list, deny-list, traversal, size, secret scan) at Approve time, not only at proposal time.
3. Store `base_sha` with the proposal; refuse with 409 if `main` moved; update the ref **without** `force`.
4. Idempotency: conditional status change `proposed → approved`, so a double click makes one commit.
5. Always pass `base_tree` when creating the tree (omitting it deletes every unlisted file).
6. Cap approvals per day (credits: 300 / 15 = 20 production deploys per month on Free, including the owner's own pushes).
7. Audit row for every approval and denial; documented rollback: Netlify instant rollback, then a revert commit.

## Consequences
- Positive: simplest flow that meets the guide; the token needs Contents only; every approval is one commit and one deploy.
- Negative: no preview; security residual risk for injected-but-plausible code inside allowed paths stays **Medium** (`knowledge/security-engineer/examples/threat-model-approve-flow.md`).
- Credit budget is now an architectural constraint: a runaway approval loop can pause the whole site.

## Revisit when
- More than one person can approve, or real customers use the site daily.
- The owner moves to a plan where previews and rulesets are worth enabling.
- A bad approved change reaches production.
