# Worked example: Unify component diagram and proposed folder tree

Status: PROPOSED (design stage; no application code exists). Based on `docs/07-architecture.md` §3.1 and §3.5, updated for the owner decisions in `docs/decisions.md`: DR-02 Netlify Free, DR-03 publishable key only, DR-05 Approve commits to `main` (no PR, previews off), DR-08 frontend stack still OPEN.

## Component diagram (Mermaid)

```mermaid
flowchart LR
  subgraph Device["Phone or laptop"]
    PWA["Unify PWA (static build)\nmanifest + service worker"]
  end
  subgraph Netlify["Netlify (Free plan)"]
    CDN["CDN: static files"]
    subgraph FN["Functions /api/*"]
      ORD["orders (sync)"]
      REC["recommend (streaming)"]
      WX["weather (sync, cached)"]
      CHAT["agent-chat (streaming, rateLimit)"]
      APR["agent-approve (sync, rateLimit)"]
      CRON["weather-refresh (scheduled)"]
    end
    BLOBS[("Blobs: weather and AI cache only")]
    BUILD["Git continuous deployment"]
  end
  subgraph Supabase
    AUTH["Auth (ES256 JWT, JWKS)"]
    DB[("Postgres + RLS\nprofiles, menu, orders, loyalty,\nagent_proposals, audit_events")]
  end
  CLAUDE["Claude API"]
  GH["GitHub repo (main)"]
  OM["Open-Meteo (attribution shown)"]

  PWA -->|HTML, JS, CSS| CDN
  PWA -->|sign-in, publishable key| AUTH
  PWA -->|publishable key + user JWT, RLS reads| DB
  PWA -->|Bearer JWT| FN
  FN -->|verify JWT via JWKS| AUTH
  ORD & CHAT & APR -->|user JWT, RLS| DB
  REC & CHAT --> CLAUDE
  WX & CRON --> OM
  WX & REC --> BLOBS
  APR -->|one atomic commit, GITHUB_TOKEN| GH
  GH -->|push to main| BUILD -->|production deploy, 15 credits| CDN
```

Reading the diagram:
- **Trust boundary 1** is the browser: everything it sends is untrusted; prices and roles are recomputed on the server.
- **Trust boundary 2** is every function entry: JWT verified, role read from `public.profiles`.
- Secrets (`ANTHROPIC_API_KEY`, `GITHUB_TOKEN`) exist only inside functions as Netlify secret variables. The Supabase secret key is not used (DR-03), so functions talk to Postgres with the caller's own JWT; any cross-user write (order totals, audit rows) goes through a reviewed `security definer` SQL function. That replaces the "service role" arrows in `docs/07` §3.1 and is a change to flag.
- No Deploy Preview arrow: previews are off and Approve commits to `main` (DR-05, see `adr-0005-approve-commits-to-main.md`).

## Proposed folder tree

```text
unify-slice-and-soul/
├─ CLAUDE.md                     # team rules (deny-listed for agents)
├─ .claude/agents/  .claude/skills/   # the agent team (deny-listed)
├─ docs/                         # research and decisions
├─ knowledge/                    # per-agent knowledge folders
├─ netlify.toml                  # build, functions dir, headers, SPA fallback (deny-listed)
├─ package.json  package-lock.json   # (deny-listed)
├─ public/                       # manifest, icons, robots.txt (non-script assets only)
├─ src/
│  ├─ app/                       # routes, layout, auth guard (UI only; server re-checks)
│  ├─ features/                  # menu, cart, orders, loyalty, recommend, weather, agents
│  ├─ lib/                       # supabase client (publishable key), api fetch, sse reader
│  ├─ content/                   # agent-editable copy and config (allow-listed)
│  └─ styles/                    # agent-editable tokens and theme (allow-listed)
├─ netlify/
│  ├─ functions/                 # one file per function (deny-listed)
│  └─ lib/                       # shared server code: auth, claude, github, audit, path-policy
├─ supabase/migrations/          # schema + RLS, run by the owner (deny-listed)
└─ tests/                        # unit, RLS, end-to-end
```

Choices to note:
- Shared server code lives in `netlify/lib/`, outside `netlify/functions/`, because whether Netlify treats `_shared/` inside the functions directory as a function is **Not verified** (`docs/07` §3.5).
- The allow-list (`src/`, `public/` non-script, `content/`, `docs/`, `styles/`) and deny-list come from `docs/09-security.md` §3.3; the owner confirms them (DR-10).
- The file names inside `src/` depend on DR-08 (Vite + React + TypeScript recommended vs the guide's plain `public/` folder).

## Decisions for the owner
1. DR-08: frontend stack.
2. Whether cross-user writes use `security definer` SQL functions (keeps DR-03) or the Supabase secret key in functions (changes DR-03).
3. DR-10: final allow-list.
