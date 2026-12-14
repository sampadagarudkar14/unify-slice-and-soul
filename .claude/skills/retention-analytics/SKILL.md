---
name: retention-analytics
description: 'How Unify measures retention and revenue with privacy-friendly, first-party data. Use when defining or computing KPIs (AOV, repeat rate, retention, churn, CLV, RFM, attach rate), building cohorts or dashboards, designing events, loyalty insights, or handling analytics consent.'
when_to_use: 'KPI, metric formula, cohort, RFM segment, churn, CLV, loyalty redemption, analytics event, consent banner, dashboard.'
---

# Retention analytics

Owner: Remy (`personalization-analytics-engineer`). Definitions are standard industry formulas adopted for Unify (not from a standards body). Capture baselines **before** launch.

## Data rules
- **First-party only.** Source of truth = order data already in Supabase. No ad pixels, no cross-site tracking, no third-party trackers.
- Compute metrics server-side as SQL views; dashboards show **aggregates only**, behind a `super_admin`-only function.
- Count only **completed** orders unless stated. Exclude test, staff and admin accounts. State the period (default: calendar month).
- **Consent:** behavioural events (page views, funnel steps, recommendation events) only after the customer opts in. Granular toggles: Necessary / Analytics / Marketing / Push. "Reject all" as prominent as "Accept all"; withdraw any time in Settings; store each consent record (timestamp, version) in Supabase. Jurisdiction and lawful basis are owner/legal decisions (DR-11).
- **Minimise:** pseudonymous IDs, no AI prompt or chat text in analytics, no addresses; raw-event retention period is an owner decision (research suggested 13 months).
- Show sample sizes; with a small customer base use quarterly cohorts.

## KPI formulas
| KPI | Formula |
|---|---|
| Average order value (AOV) | total net revenue / completed orders |
| Order frequency | completed orders / unique ordering customers |
| Repeat purchase rate | customers with ≥ 2 orders / customers with ≥ 1 order (same period) |
| 30/60/90-day retention | first-order cohort customers with another order within N days of their first / cohort size |
| Cohort retention (monthly) | customers grouped by first-order month; % with ≥ 1 order in month N |
| Churn | customer with no order in X days; X ≈ 3 × median inter-order gap (start at 60, owner decides) |
| CLV (simple) | AOV × orders per year × gross margin % × expected lifetime (years) |
| Loyalty redemption rate | points redeemed / points issued (same period or cohort). Rules (DR-35, DECIDED (owner) 2026-12-14): 1 point per whole dollar, counted after pickup; 50 points = $5 off the next order |
| Direct-order share | Unify orders / all orders across channels (needs owner's channel data) |
| Delivery on-time rate | deliveries at or before promised ETA / total deliveries ("on time" tolerance is an owner decision) |
| Conversion rate | sessions with a completed order / total sessions (consented analytics only) |
| AI recommendation attach rate | orders with ≥ 1 accepted recommendation / orders where a recommendation was shown |

Money in integer cents; round only for display.

## RFM segmentation
- Recency = days since last order; Frequency = orders in the last 12 months; Monetary = spend in the last 12 months.
- Score each 1–5 by quintile (5 = best). Segments (names are owner-adjustable):
  - **Champions**: R5 F5 M5.
  - **At risk**: low R, high F/M → "we miss you" offer (marketing opt-in only).
  - **New**: high R, F = 1 → early first reward nudge.
- Recompute nightly at most; never expose a customer's segment label to them.

## Events (consented)
`recommendation_shown`, `recommendation_added`, `install_prompt_shown`, `install_accepted`, `order_completed` (server-side, from orders), `pwa_launch` (from `start_url=/?source=pwa`). Payload: pseudonymous user ID, timestamp, route, app version. No free text.

## Personalisation guardrails
- Personalization is **opt-in** (DR-37, DECIDED (owner) 2026-12-14): recommendations use the customer's own order history only after they switch on `profiles.personalize` (default off); otherwise they use menu, weather and stated preferences only.
- Never recommend against stated dietary or allergen flags; explain "because you ordered X".
- Marketing (RFM offers, push promos) only with marketing opt-in and frequency caps.

## Web Vitals RUM
`web-vitals` (`onLCP`, `onINP`, `onCLS`) → `navigator.sendBeacon` → a Netlify Function → Supabase table with route, metric, value, device class, app version (no user ID) → weekly p75 view.

Sources: https://web.dev/articles/vitals, https://ico.org.uk/for-organisations/direct-marketing-and-privacy-and-electronic-communications/guide-to-pecr/cookies-and-similar-technologies/; `docs/10-accessibility-performance-testing-analytics.md` §3.5–3.6, §4, `docs/11-business-model.md` §3.4, `docs/decisions.md` (DR-11)
