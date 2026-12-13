Source: https://web.dev/articles/vitals (retrieved 2026-12-13; page last updated 2024-10-31)

# Core Web Vitals for a phone-first PWA

## Thresholds ("good")
- **LCP** (loading) within **2.5 s** of page start.
- **INP** (interactivity) **200 ms** or less.
- **CLS** (visual stability) **0.1** or less.
- Measure at the **75th percentile** of page loads, segmented mobile vs desktop. A page passes when all three meet the target at p75. All three are "Stable" metrics.
- INP replaced FID (promoted to pending in 2023 "with the intent to eventually retire FID").

## Measuring
- Field: CrUX powers PageSpeed Insights, Search Console and DevTools comparisons; Google "strongly recommend[s] that sites set up their own real-user monitoring". The `web-vitals` library (`onCLS`, `onINP`, `onLCP`) with `navigator.sendBeacon()` is the easiest way.
- Lab: Lighthouse measures LCP and CLS but **not INP; use TBT** instead. Lab data is not a substitute for field data.
- A small local pizza shop may not have enough traffic to appear in CrUX (traffic threshold **Not verified**), so Unify needs its own beacon endpoint (owner/analytics decision; see `docs/10-accessibility-performance-testing-analytics.md` §4).

## What Juno does with it (PROPOSED budget from docs/10 §3.3)
| Metric | Target (p75, mobile) |
|---|---|
| LCP | <= 2.5 s (stretch 2.0 s) |
| INP | <= 200 ms (lab proxy TBT < 200 ms) |
| CLS | <= 0.1 |
| Initial JS | <= 150 KB gzipped |
Tactics: precached app shell, explicit image `width`/`height`, `fetchpriority="high"` on the hero pizza image, lazy-load below the fold, load the AI chat bundle on demand, keep Netlify Function calls off the critical render path.
