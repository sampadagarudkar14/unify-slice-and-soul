# Knowledge: software-architect (Theo)

Read this folder before answering. Prefer it over memory and cite the note you used. Team research lives in `docs/` at the repository root; these notes summarise the official sources that matter for architecture and point back to that research.

## What to read when

| When you are… | Read |
|---|---|
| Deciding function modes, timeouts, payload sizes, rate limits, secrets, deploy cost | `docs/netlify-functions-deploys-and-limits.md` |
| Deciding where data and authorization live, which Supabase key goes where | `docs/supabase-architecture-basics.md` |
| Drawing the front-end boundary: static build, service worker, install, offline | `docs/pwa-overview-mdn.md` |
| Placing Claude calls, budgeting time and cost, choosing model IDs | `docs/claude-api-overview-constraints.md` |
| Checking what the owner decided, what is still open, and where research disagrees | `docs/unify-architecture-decisions.md` |
| Writing an ADR | `examples/adr-0005-approve-commits-to-main.md` |
| Drawing the system or proposing the folder layout | `examples/component-diagram-and-folder-tree.md` |
| Checking a new function plan against platform limits | `examples/function-plan-check/` (run instructions in `examples/README.md`) |

## Conflicts to flag, not resolve silently
1. **DR-05 vs research:** the research recommends branch + PR + Deploy Preview for agent changes; DR-05 adopts direct commit to `main`. See the ADR.
2. **Roles:** `docs/07-architecture.md` §3.3 sketches `customer/staff/admin/super_admin`; DR-03 decides `user` (default) and one `super_admin`.
3. **Secret key in functions:** `docs/07` and `docs/09` use it; DR-03 says the secret key is never used in the app.
4. **Claude API header:** `docs/04-claude-api.md` uses `x-api-key`; the current API overview calls it a legacy fallback and lists `Authorization: Bearer`.
5. **Netlify plan:** `docs/03` recommends Personal; DR-02 is Free.

## Not verified
- Whether a helper folder such as `netlify/functions/_shared/` is treated as a function; the proposed tree uses `netlify/lib/` to avoid the question.
- Whether a Netlify paid plan raises the 60 s synchronous limit (`docs/03` D1).
