Source: https://docs.netlify.com/manage/billing/billing-for-credit-based-plans/how-credits-work/ (retrieved 2026-12-13)
Source: https://docs.netlify.com/manage/security/secure-access-to-sites/rate-limiting/ (retrieved 2026-12-13)

# Credits (Free plan) and rate limiting

## 1. Credits (re-read 2026-12-13)
| Plan | Credits per month |
|---|---|
| Free | 300 |
| Personal | 1,000 |
| Pro | from 3,000 |

| Meter | Cost |
|---|---|
| Production deploy | **15 credits each** (failed deploys and rollbacks are free) |
| Deploy Preview / branch deploy | 0 credits |
| Compute (functions, scheduled, background) | 10 credits per GB-hour (runtime × configured memory) |
| Bandwidth, web requests | see `docs/03` §2.9 (20 per GB; 2 per 10,000 requests) |

- "Once your credit balance is completely used up, all of your web projects (sites/apps) are paused" and show "Site not available".
- Budget math for Unify on Free (DR-02, no purchases): 300 credits ÷ 15 = **at most 20 production deploys a month** if nothing else used credits. Every Agents-page Approve is one production deploy, so the orchestrator batches approvals and the owner watches the credit meter.
- Compute example: a 1024 MB function running 50 s uses about 0.0139 GB-hours ≈ 0.14 credits. 100 such chat turns ≈ 14 credits.

## 2. Code-based rate limiting (re-read 2026-12-13)
```js
export const config = {
  path: '/api/agent-chat',          // rateLimit requires path
  rateLimit: {
    windowLimit: 20,                // requests per window
    windowSize: 60,                 // seconds, maximum 180
    aggregateBy: ['ip', 'domain'],  // per client IP on this domain
  },
};
```
- Optional `action: 'rewrite'` with `to: '/some-page.html'` instead of the default 429.
- "Rate limits for functions cannot be defined in the `netlify.toml` configuration file."
- Enforcement can lag up to **10 seconds** after a client crosses the threshold.
- A rule with a syntax error may be silently ignored ("neither an error nor a success message appears"); check the deploy log.
- Code-based rules: **2 per project** on Free/Personal, 5 on Pro/Enterprise, 100 on Enterprise with HP Edge. Aggregating by `domain` only (a shared limit for all clients) is marked as an Enterprise feature in the page's example.

## 3. Unify plan for the 2 Free rules
1. `/api/agent-chat` (Claude cost) — for example 20 requests / 60 s per IP.
2. The Approve/commit Function (deploy credits) — for example 5 requests / 60 s per IP.
Per-user quotas and daily token budgets live in Supabase (`docs/09-security.md` §3.4), not in Blobs.
