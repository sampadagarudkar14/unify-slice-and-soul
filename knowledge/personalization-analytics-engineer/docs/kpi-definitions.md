Source: docs/11-business-model.md §3.4 and docs/10-accessibility-performance-testing-analytics.md §2.6, §3.5 (project research notes, retrieved 2026-12-13)

# KPI definitions Remy computes

**Status:** these are **standard industry definitions labelled PROPOSED**. docs/10 §2.6: "No single official standards body defines these; definitions below are standard industry formulas (PROPOSED for Unify, not cited to an official source)." The official facts that motivate them (commission rates, loyalty mechanics) are in `loyalty-and-commission-facts.md`.

All KPIs use **completed** orders only, over a stated period, from Supabase order data (first-party). Money in integer cents.

| KPI | Formula (from docs/11 §3.4 unless noted) | Notes (PROPOSED) |
|---|---|---|
| Average order value (AOV) | total net revenue / number of completed orders | Cancelled and refunded orders excluded. |
| Order frequency | completed orders / unique ordering customers | docs/10 calls this purchase frequency. |
| Repeat purchase rate (RPR) | customers with ≥ 2 orders / customers with ≥ 1 order (in period) | A person with only cancelled orders is not a customer. |
| 30/60/90-day retention | cohort customers with another order within N days of their first order / cohort size | Our added rule: only customers whose first order is at least N days before the as-of date enter the N-day cohort (otherwise new customers count as lost). docs/10 also defines monthly cohort retention. |
| CLV (simple) | AOV × orders per year × gross margin % × expected lifetime (years) | docs/10 gives the revenue form (without margin); docs/11 the margin form. We report the margin form. |
| RFM | R = days since last order, F = orders in 12 months, M = spend in 12 months; each scored 1–5 by quintile (docs/10) | Our scoring: score = ceil(5 × share of customers whose value is no better); ties share a score; smaller recency is better. |
| Churn | no order in X days, X ≈ 3 × median inter-order gap (e.g. 60) (docs/10) | Owner decision (docs/10 §7 item 4). |
| Loyalty redemption rate | points redeemed / points issued | Same period or cohort-based. |
| Direct-order share | Unify orders / all orders (all channels) | Needs POS/marketplace counts from the owner. |
| AI recommendation attach rate | orders with ≥ 1 accepted recommendation / orders where a recommendation was shown | Needs consented events `recommendation_shown`, `recommendation_added`. |
| Delivery on-time rate | deliveries at or before promised ETA / total deliveries | "On-time" tolerance is an owner decision. |
| Conversion rate | sessions with completed order / total sessions | Needs consented analytics. |

RFM segments (docs/10 examples "Champions", "At risk", "New"; exact rules PROPOSED in `../examples/kpi.mjs`): Champions (R, F, M ≥ 4), New (R ≥ 4, one order), At risk (R ≤ 2 and F or M ≥ 3), Lapsed (R ≤ 2), Regular (everything else).

## Cautions
- Small samples are noisy: show sample size next to every rate; use quarterly cohorts early (docs/10 §5–6).
- Capture baselines before launch (docs/11 §3.4 measurement notes).
- App orders only; phone and walk-in orders are invisible unless the POS is integrated (docs/10 §5).
