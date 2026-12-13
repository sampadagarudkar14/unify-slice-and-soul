# Remy's worked examples

| File | What it shows |
|---|---|
| `synthetic-orders.mjs` | **SYNTHETIC** dataset: 12 invented orders for 6 invented customers (one cancelled-only customer), as-of date 2026-12-01, plus a 6-item invented menu. Not Slice & Soul data. |
| `kpi.mjs` | KPI calculator: AOV, order frequency, repeat purchase rate, 30/60/90-day retention (with an eligibility rule so new customers are not counted as lost), RFM scores and segments, simple CLV. Formulas from docs/11 §3.4 and docs/10 §3.5, labelled PROPOSED. |
| `kpi.test.mjs` | 9 tests whose expected values were computed by hand (below). |
| `recommendations.mjs` | Server-side post-processor for a Claude structured-output reply: JSON schema builder that respects the documented limits, then drops unknown/unavailable/duplicate/diet-conflicting IDs, normalises enum casing, caps count, trims reasons, always takes name and price from the menu, and falls back to popular items on `refusal`, `max_tokens`, bad JSON or an empty result. |
| `recommendations.test.mjs` | 5 tests, including a model reply that invents an item and a price. |

## Hand calculation (synthetic data, as of 2026-12-01)
- Completed orders: 10 (o7, o12 cancelled). Revenue 3000+2500+3500+2000+2200+4000+1800+2000+2400+2600 = 26,000 cents → **AOV 2,600 cents ($26.00)**.
- Customers with a completed order: c1–c5 = 5 (c6 only cancelled). **Frequency 10/5 = 2.0**. Repeaters c1 (3), c2 (2), c4 (3) → **RPR 3/5 = 0.6**.
- First orders and days observed to 2026-12-01: c1 06-01 (183), c2 07-01 (153), c3 08-10 (113), c4 09-01 (91), c5 11-10 (21). Gaps to the 2nd completed order: c1 19 d, c2 76 d, c4 29 d; c3's repeat was cancelled.
  - **30-day:** eligible c1–c4 (c5 only 21 days observed); retained c1, c4 → **2/4 = 0.5**.
  - **60-day:** eligible c1–c4; retained c1, c4 → **0.5**.
  - **90-day:** eligible c1–c4; retained c1, c2, c4 → **3/4 = 0.75**.
- RFM (score = ceil(5 × share no better), n = 5):

| Customer | R days | F | M cents | R | F | M | Segment |
|---|---|---|---|---|---|---|---|
| c1 | 11 | 3 | 9000 | 5 | 5 | 5 | Champions |
| c2 | 77 | 2 | 4200 | 2 | 3 | 3 | At risk |
| c3 | 113 | 1 | 4000 | 1 | 2 | 2 | Lapsed |
| c4 | 32 | 3 | 6200 | 3 | 5 | 4 | Regular |
| c5 | 21 | 1 | 2600 | 4 | 2 | 1 | New |

  Example: c2 recency 77; customers with recency ≥ 77 are c2, c3 → 2/5 → ceil(2) = 2.
- **CLV:** 2600 × 6 orders/yr × 0.30 margin × 2 years = **9,360 cents ($93.60)** (inputs are illustrative).

## Run record (real runs)
- Command (from the repository root): `node --test knowledge/personalization-analytics-engineer/examples/*.test.mjs`
- Date: 2026-12-13 (22:37 UTC), Node v22.23.5, built-ins only, no network, no Claude call (the reply objects are hand-written fixtures).
- Result: **14 tests, 14 pass, 0 fail** (9 KPI + 5 recommendation; 0 cancelled, 0 skipped).
- Note: pass the `*.test.mjs` glob; giving only the folder path fails on Node 22 with "Cannot find module".
