Source: https://web.dev/articles/vitals (retrieved 2026-12-13; page last updated 2024-10-31)

# Core Web Vitals: what QA gates on

| Metric | Measures | Good |
|---|---|---|
| LCP | Loading | within 2.5 s of page start |
| INP | Interactivity | 200 ms or less |
| CLS | Visual stability | 0.1 or less |

- Assess at the **75th percentile** of page loads, split mobile/desktop; a page passes only when all three pass at p75. All three are Stable.
- Lab tools: Chrome DevTools measures all three; **Lighthouse cannot measure INP — use TBT** as the lab proxy. "Lab measurement is ... not a substitute for field measurement."
- Field: CrUX/PageSpeed Insights/Search Console, plus Google "strongly recommend[s]" your own real-user monitoring, e.g. the `web-vitals` library (`onLCP`, `onINP`, `onCLS`) sending with `navigator.sendBeacon()`.

## Quinn's gate (PROPOSED budget from docs/10 §3.3)
- Lab, per release, on a mobile profile: LCP <= 2.5 s, TBT < 200 ms, CLS <= 0.1, initial JS <= 150 KB gzipped.
- Field p75 from Unify's own beacons once real users exist. Whether CI blocks on budgets is an owner decision (docs/10 §7).
- Lighthouse 12 removed the PWA category (docs/02 §2.7); installability is checked manually and with the manifest test.
