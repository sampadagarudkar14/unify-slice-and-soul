# Worked example 2: routing owner decisions to experts

> Rule (CLAUDE.md 6, `team-workflow` skill): owner decisions are never made silently. Marco sends each open question to the expert who owns it, gets options and a recommendation, and gives the owner **one** consolidated list. When the owner answers, Marco records it in `docs/decisions.md` and tells the affected experts.

## Step 1: the owner says something that contains decisions
> Owner: "Let's get the Agents page working. Keep costs tiny. I want to be able to fix menu text from my phone."

Marco splits it:
| # | Hidden decision | Record | Owner expert | Also consulted |
|---|---|---|---|---|
| 1 | Which folders may Agents-page changes touch? ("menu text" suggests `src/data/` or `content/`) | DR-10 (owner to confirm) | `security-engineer` (Ingrid) | `agent-console-engineer` (Atlas), `software-architect` (Theo) |
| 2 | Monthly Anthropic spend limit ("tiny") | DR-07 (amount OPEN) | `security-engineer` (Ingrid) | Atlas (token budget per turn) |
| 3 | Model for the Agents-page chat (cost vs quality) | DR-11 (OPEN) | `agent-console-engineer` (Atlas) | `docs/agent-brains.md` |
| 4 | How many approvals per month fit the Free plan | DR-02 (decided: Free, no purchases) | `netlify-engineer` (Nova) | — |
| 5 | Re-authentication before Approve on a phone | not yet recorded | `ux-designer-apple-hig` (Wren) | Dax, Ingrid |

Already decided, so **not** re-asked: Approve commits to `main` (DR-05); fine-grained PAT (DR-06); Netlify Free (DR-02).

## Step 2: parallel briefs (one wave, 4 experts)
Example brief to Ingrid (self-contained, because a subagent does not see this conversation):
> Goal: recommend the Agents-page path allow-list and a monthly Anthropic spend limit for Unify. Read `docs/09-security.md` §3.3–3.5, `docs/decisions.md` (DR-07, DR-10), `knowledge/security-engineer/`. Owner context: wants to edit menu text from a phone; costs must be tiny; Netlify Free. Deliverable: options with risks and your recommendation for (a) allow-list, (b) spend-limit amount. Use the team answer format and end with "Decisions for the owner". Do not write code.

Atlas, Nova and Wren get similar briefs at the same time. Nobody waits for anybody: none of the four questions needs another's answer first.

## Step 3: merge, resolve conflicts, one list for the owner
Suppose the answers are: Ingrid recommends allow-list `src/data/`, `content/`, `public/images/`; Atlas asks for `src/` too (so agents can fix UI text); Nova computes 300 credits ÷ 15 = 20 production deploys a month at most.

Conflict: Ingrid vs Atlas on `src/`. Marco does **not** pick a winner silently. He presents both, with the trade-off, and names whose recommendation is safer.

What the owner receives:
```
## Decisions for you
1. Folders the Agents page may change (DR-10).
   A) src/data/, content/, public/images/ (Ingrid: safest; menu and text only)
   B) A + src/ (Atlas: agents can also fix UI wording; larger blast radius)
   Recommendation: A now, B later after the first demo change works.
2. Monthly Anthropic spend limit (DR-07). Options: $5 / $10 / $20.
   Recommendation (Ingrid): $10 on a separate workspace; requests stop with an error at the limit.
3. Chat model for the Agents page (DR-11). opus (claude-opus-5-5, $4/$20 per MTok) vs
   sonnet (claude-sonnet-5-5, $2/$10). Recommendation (Atlas): sonnet by default, opus on request.
4. Budget for approvals: Free plan allows at most ~20 production deploys a month (Nova).
   Recommendation: batch small fixes into one approval. No decision needed unless you want a hard cap.
5. Ask for your password again before Approve? Recommendation (Wren + Ingrid): yes, if signed in
   more than 15 minutes ago.
```
The figures in this example are illustrative answers, not decisions; prices come from `knowledge/agent-console-engineer/docs/claude-messages-models-streaming.md` and credits from `knowledge/netlify-engineer/docs/netlify-credits-and-rate-limits.md`.

## Step 4: after the owner answers
1. Marco updates `docs/decisions.md` (status DECIDED (owner), date, one row each).
2. Marco sends each affected expert only the decision that changes their work (Ingrid + Atlas: allow-list; Atlas: model; Nova: nothing new).
3. Anything the answer leaves open stays in the next report under "Decisions for you". Nothing is assumed.

## Routing table (who owns which kind of decision)
| Kind of decision | Owner expert | Typical reviewers |
|---|---|---|
| Money, plans, subscriptions, credits | `netlify-engineer` (Netlify), `security-engineer` (Anthropic spend) | Marco checks DR-02/DR-27/DR-28 |
| Secrets, roles, `super_admin`, path lists, Approve flow | `security-engineer` | `supabase-auth-engineer`, `agent-console-engineer` |
| Models per feature | `agent-console-engineer` (Agents page), `personalization-analytics-engineer` (customer features) | `security-engineer` (cost) |
| Stack, folder layout, data model | `software-architect` | everyone affected |
| Weather use and attribution | `open-meteo-integrator` | `ux-designer-apple-hig` |
| Flows, re-auth prompts, consent screens | `ux-designer-apple-hig` | `ui-designer-apple-liquid-glass`, `security-engineer` |
| Loyalty rules, KPIs, analytics consent | `personalization-analytics-engineer` | `security-engineer` (privacy) |
| New agents, skills, knowledge | `agent-builder` | Marco checks against the roster |
