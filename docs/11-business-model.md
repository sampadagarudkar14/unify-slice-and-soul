# 11 — Business Model, Target Customers, Differentiation and Measurable Impact

> Project: **Unify** — AI-powered mobile PWA for **Slice & Soul** (pizza business)
> Stage: **RESEARCH ONLY** — nothing here is built, priced, or approved.
> Retrieval date for all sources: **2026-12-13**
> Location: **ASSUMPTION** — Boca Raton, FL area (near FAU). Not confirmed by the owner.

Every statement in this document is tagged with exactly one of three labels:

| Label | Meaning |
|---|---|
| **VERIFIED FACT** | Stated on an official or credible page that was actually retrieved on 2026-12-13; link given inline. |
| **PROPOSED FEATURE** | Something Unify *could* do. A design idea, not a commitment. |
| **FINANCIAL ASSUMPTION** | Illustrative number chosen for modelling. Not data about Slice & Soul or any market. |

Labels such as **ASSUMPTION** (non-financial, e.g. customer segments, location) are also used where a claim is neither sourced nor a feature.

---

## 1. Summary

- The core business case for Unify is **shifting orders from third-party marketplaces to a direct, owner-controlled channel**, where the business keeps the commission it would otherwise pay and owns the customer relationship (data, loyalty, re-engagement).
- **VERIFIED FACT:** DoorDash Marketplace delivery commissions are 15% (Basic), 25% (Plus) and 30% (Premier) ([DoorDash pricing](https://merchants.doordash.com/en-us/pricing)). Uber Eats Marketplace fees are 20% (Lite), 25% (Plus; 30% on Uber One member orders) and 30% (Premium) ([Uber Eats pricing](https://merchants.ubereats.com/us/en/pricing/); [Uber help: new marketplace fees](https://help.uber.com/en/merchants-and-restaurants/article/uber-eats-marketplace-fee-changes--?nodeId=2cec9c6f-a7b8-47b5-8cc8-07c8a2c24569)).
- **VERIFIED FACT:** The large pizza chains all run points-based loyalty programs (Domino's Rewards, Pizza Hut "Hut Rewards", Papa Johns "Papa Rewards"), so loyalty is table stakes, not a differentiator by itself.
- **VERIFIED FACT:** Commission-free direct ordering tools already exist for independents (ChowNow, Square Online). Unify must therefore differentiate on **intelligence and experience**, not just "commission-free."
- **PROPOSED FEATURE** differentiators: weather-aware recommendations and delivery planning, AI personalization from order history, installable accessible PWA (no app-store install), and an owner-controlled AI agent team for automation and analytics.
- Ten KPIs are defined with formulas (Section 3.4) so the project can show **measurable business impact** rather than claims.
- An illustrative scenario (Section 3.5, all **FINANCIAL ASSUMPTION**) shows how moving a share of marketplace orders to direct ordering changes contribution per order. It is a model, not a forecast.

---

## 2. Verified facts (inline source links)

### 2.1 Third-party marketplace commissions (the cost Unify is trying to reduce)

| Platform | Plan | Delivery commission | Notes | Source |
|---|---|---|---|---|
| DoorDash (US) | Basic | 15% | "lowest commission but is designed for local exposure" | [DoorDash pricing](https://merchants.doordash.com/en-us/pricing) |
| DoorDash (US) | Plus | 25% | Wider reach, lower customer delivery fees | [DoorDash pricing](https://merchants.doordash.com/en-us/pricing) |
| DoorDash (US) | Premier | 30% | Adds Premier Sponsored Listing | [DoorDash pricing](https://merchants.doordash.com/en-us/pricing) |
| Uber Eats (US) | Lite | 20% | Marketplace fee | [Uber Eats pricing](https://merchants.ubereats.com/us/en/pricing/) |
| Uber Eats (US) | Plus | 25% (30% for Uber One member orders) | Pickup fee 7% with validated in-store pricing | [Uber Eats pricing](https://merchants.ubereats.com/us/en/pricing/), [Uber help](https://help.uber.com/en/merchants-and-restaurants/article/uber-eats-marketplace-fee-changes--?nodeId=2cec9c6f-a7b8-47b5-8cc8-07c8a2c24569) |
| Uber Eats (US) | Premium | 30% | Pickup fee 7%; fee reimbursement in first 6 months if < 20 orders/month | [Uber Eats pricing](https://merchants.ubereats.com/us/en/pricing/) |

- **VERIFIED FACT:** DoorDash states merchants "only pay a commission when an order comes in" ([DoorDash pricing FAQ](https://merchants.doordash.com/en-us/pricing)).
- **VERIFIED FACT:** Combined, the published US delivery commission range across the two largest marketplaces is **15%–30% of the order subtotal**, before payment processing or optional advertising.
- Note: plan rates may be negotiated, regionally different, or changed; the owner's actual contract (if any) overrides these published figures.

### 2.2 Direct-ordering platforms (generic competitors / alternatives)

- **VERIFIED FACT:** ChowNow advertises "unlimited commission-free orders directly from their website, branded mobile app, our marketplace app…" ([ChowNow](https://get.chownow.com/); [ChowNow Direct Online Ordering](https://get.chownow.com/products/direct-online-ordering/)). A 2019 trade article reported a monthly subscription model of $99–$149 per location ([Restaurant Dive](https://www.restaurantdive.com/news/chownow-instagram-launch-commission-free-online-food-ordering/576146/)) — dated; current pricing not verified.
- **VERIFIED FACT:** Square states its restaurant online ordering has "no monthly fee for your website and no commission on your orders"; orders go straight to the Square POS ([Square Online Ordering](https://squareup.com/us/en/online-ordering)). Card processing fees still apply (exact current rate not verified from an official Square page in this research).
- Toast Online Ordering is a well-known alternative, but its official pricing page was **not retrieved** in this research, so no claims about it are made here.

### 2.3 Pizza chain loyalty programs (direct competitors for the same customer)

| Program | Earning mechanic (as published) | Redemption highlights | Source |
|---|---|---|---|
| Domino's Rewards | 10 points per qualifying order ($5+ before tax/fees, per third-party summary); free items after two orders | 20 pts: dipping cup / Bread Bites / 20 oz drink; 40 pts: Bread Twists / Stuffed Cheesy Bread; 60 pts: medium 2-topping pizza, pasta, sandwich, Lava Crunch Cakes | [Domino's Rewards](https://www.dominos.com/my-deals-and-rewards); [Domino's IR press release](https://ir.dominos.com/news-releases/news-release-details/dominosr-loyalty-program-just-became-more-rewarding); [The Points Guy summary](https://thepointsguy.com/loyalty-programs/dominos-rewards) |
| Pizza Hut — Hut Rewards | "Earn 10 points for every $1 spent on eligible menu items"; earn on dine-in, carryout and delivery | Points redeemable for pizza, sides, desserts | [Pizza Hut FAQ](https://www.pizzahut.com/faq-help); [Hut Rewards terms](https://www.pizzahut.com/terms-hutrewards) |
| Papa Johns — Papa Rewards | "1 point for every $1 spent"; every 10 points = $1 Papa Dough | Papa Dough usable toward any menu item | [Papa Rewards](https://www.papajohns.com/papa-rewards/); [Papa Johns free pizza](https://www.papajohns.com/free-pizza/); [Papa Rewards FAQ](https://www.papajohns.com/contact-us/frequently-asked-papa-rewards-questions.html) |

- **VERIFIED FACT:** Points-per-order (Domino's) vs points-per-dollar (Pizza Hut, Papa Johns) are the two dominant loyalty mechanics in the category.
- **VERIFIED FACT:** None of the retrieved loyalty pages describe weather-aware recommendations; this is an observation about the pages retrieved, not proof the chains lack such features internally.

### 2.4 Industry statistics

- No National Restaurant Association, US Census, or Bain loyalty statistics were successfully retrieved in this research session. Per project rules, **none are cited**. A later research pass may add them if the source pages can be retrieved directly.

---

## 3. Proposed features / approach

### 3.1 Revenue model (PROPOSED)

| Stream | Description | Label |
|---|---|---|
| Direct order revenue | Customer orders via Unify PWA (pickup or in-house delivery); business keeps full menu price minus payment processing. | PROPOSED FEATURE |
| Delivery fee (in-house) | Optional fee on direct delivery orders, possibly weather-adjusted surcharge or waived for loyalty tiers. | PROPOSED FEATURE |
| Loyalty-driven repeat revenue | Points/rewards encourage return visits; cost of rewards is a marketing expense. | PROPOSED FEATURE |
| AI upsell / attach revenue | Recommendations add sides, drinks, desserts. | PROPOSED FEATURE |
| Marketplaces kept as discovery channel | Keep DoorDash/Uber Eats listings for new-customer acquisition; use in-bag inserts/QR codes to convert to direct. | PROPOSED FEATURE |

Unify itself is **not** proposed as a SaaS product sold to other restaurants in this stage (out of scope for the FAU project).

### 3.2 Target customer segments (ASSUMPTIONS — not sourced)

| Segment | Why it may fit (assumption) | Product implications |
|---|---|---|
| FAU students | Mobile-first, price-sensitive, late-night ordering, group orders | Fast PWA, student deals, split/group order, low data use |
| Local families | Larger, scheduled orders; value predictability | Saved favourites, reorder in one tap, scheduled delivery |
| Local workers / offices | Lunch and catering windows; reliability matters | Pre-order, on-time ETA, bulk orders, invoices |
| Accessibility-dependent customers | Screen reader / keyboard users underserved by some apps | WCAG-aligned UI (see `10-accessibility-performance-testing-analytics.md`) |

All segment sizes and behaviours are **ASSUMPTIONS** until validated by owner data or a customer survey.

### 3.3 Competitive differentiation (PROPOSED FEATURES)

1. **Weather-aware recommendations** — use Open-Meteo forecasts (see `01-open-meteo-weather-api.md`) to promote comfort items in rain/cold, cold drinks in heat, and adjust delivery ETAs and staffing alerts for storms. *South Florida has frequent afternoon thunderstorms in summer and a hurricane season — local context ASSUMPTION; verify via weather data.*
2. **AI personalization** — Claude-based recommendations from order history and stated preferences (dietary, favourite toppings), with explanations ("because you ordered X"). See `04-claude-api.md`.
3. **Installable, accessible PWA** — no app-store download, works on low-end phones, offline menu caching (see `02-pwa-mdn.md`).
4. **Owner-controlled AI agent team** — an agent console (see `08-agent-console.md`) where the owner approves automations (promo drafts, low-stock alerts, weather staffing notes). Human-in-the-loop by default.
5. **Commission avoidance** — direct channel removes the 15–30% marketplace fee on converted orders (VERIFIED range, Section 2.1).
6. **Simple, transparent loyalty** — combine the clarity of points-per-dollar (Pizza Hut/Papa Johns style) with an early first reward (Domino's style "free after two orders").

### 3.4 KPIs — definitions and formulas

All KPIs are computed over a defined period (e.g., calendar month) from Supabase order data (see `06-supabase-auth.md`, `07-architecture.md`).

| # | KPI | Definition | Formula |
|---|---|---|---|
| 1 | Average Order Value (AOV) | Mean subtotal per completed order | `AOV = total net revenue / number of completed orders` |
| 2 | Order frequency | Orders per active customer in period | `Frequency = completed orders / unique ordering customers` |
| 3 | Repeat purchase rate | Share of customers with ≥2 orders in period | `RPR = customers with ≥2 orders / customers with ≥1 order` |
| 4 | 30/60/90-day retention | Share of a first-order cohort that orders again within N days | `Retention_N = cohort customers with another order within N days of first order / cohort size` |
| 5 | Customer Lifetime Value (CLV, simple) | Expected gross margin from a customer over lifetime | `CLV = AOV × frequency per year × gross margin % × expected lifetime (years)` |
| 6 | Loyalty redemption rate | Share of issued points actually redeemed | `Redemption = points redeemed / points issued` (same period, or cohort-based) |
| 7 | Direct-order share | Share of all orders placed via Unify vs marketplaces/phone | `Direct share = Unify orders / all orders (all channels)` |
| 8 | Delivery on-time rate | Share of delivery orders delivered by promised time | `On-time = deliveries at or before promised ETA / total deliveries` |
| 9 | Conversion rate | Share of sessions that end in a completed order | `Conversion = sessions with completed order / total sessions` |
| 10 | AI recommendation attach rate | Share of orders containing at least one AI-recommended item added from a recommendation | `Attach = orders with ≥1 accepted recommendation / orders where a recommendation was shown` |

Measurement notes:
- Define "on-time" precisely (e.g., within +5 minutes of quoted ETA) — owner decision.
- Attach rate needs event tracking (`recommendation_shown`, `recommendation_added`) with privacy-respecting analytics (see `10-…md`, `09-security.md`).
- Baseline values must be captured **before** launch to show impact.

### 3.5 Illustrative financial scenario (ALL VALUES ARE FINANCIAL ASSUMPTIONS)

Purpose: show the mechanics of commission savings and retention, not to predict Slice & Soul results.

| Input | Value | Label |
|---|---|---|
| Monthly delivery orders today via marketplaces | 1,000 | FINANCIAL ASSUMPTION |
| Average order subtotal | $30.00 | FINANCIAL ASSUMPTION |
| Blended marketplace commission | 25% (within VERIFIED 15–30% range) | FINANCIAL ASSUMPTION (rate choice) |
| Share converted to Unify direct ordering after 6 months | 30% (300 orders) | FINANCIAL ASSUMPTION |
| Payment processing on direct orders | 3.0% | FINANCIAL ASSUMPTION |
| In-house delivery cost per direct delivery order (driver, fuel) | $4.00 | FINANCIAL ASSUMPTION |
| Direct delivery fee charged to customer | $3.00 | FINANCIAL ASSUMPTION |
| Loyalty reward cost | 5% of direct subtotal | FINANCIAL ASSUMPTION |
| AI attach uplift on direct AOV | +$1.50 per order | FINANCIAL ASSUMPTION |

Per converted order (illustrative):

```
Marketplace: commission paid = 25% × $30.00 = $7.50
Direct:      processing = 3% × ($31.50 + $3.00) ≈ $1.04
             delivery cost net of fee = $4.00 − $3.00 = $1.00
             loyalty cost = 5% × $31.50 ≈ $1.58
             channel cost ≈ $3.62, and AOV is $1.50 higher
Net improvement per converted order ≈ ($7.50 − $3.62) + $1.50 ≈ $5.38
Monthly ≈ 300 × $5.38 ≈ $1,614;  Annualised ≈ $19,400
```

Sensitivity (FINANCIAL ASSUMPTION): at 15% commission (DoorDash Basic) the per-order improvement falls to roughly $2.38 ($4.50 − $3.62 + $1.50); at 30% it rises to roughly $6.88. Costs of building/running Unify (hosting, Claude API, Supabase) must be subtracted — see `03-netlify-platform.md`, `04-claude-api.md`, `06-supabase-auth.md` for pricing tiers. If in-house delivery is not available, model pickup-only conversion instead.

---

## 4. Recommendations

1. **Lead with direct-order share and retention** as the headline impact metrics; they tie directly to commission savings (verified 15–30%) and customer ownership.
2. **Capture baselines now**: current monthly orders by channel, AOV, marketplace plan(s) and actual commission rates from the owner's statements.
3. **Keep marketplaces** as acquisition channels initially; convert with QR inserts offering a first-order loyalty bonus.
4. **Design loyalty to be simple and fast to first reward**; benchmark against Domino's (20-point first reward after two orders) and Papa Johns ($1 per 10 points).
5. **Make weather-awareness visible but modest** in the MVP (banner suggestions, ETA buffers) and measure attach rate before expanding.
6. **Instrument every KPI** from day one with event names agreed in `10-…md`.
7. **Do not cite industry statistics** in the final presentation unless the source page is retrieved and archived.

---

## 5. Limitations

- Commission rates are **published list rates**; negotiated or regional contracts may differ. Update (2026-12-13): the knowledge builder for `personalization-analytics-engineer` reported that the DoorDash pricing page says "Pickup is 6% on all plans". It is recorded in `knowledge/personalization-analytics-engineer/docs/loyalty-and-commission-facts.md`; re-confirm it on the official DoorDash merchant pricing page before quoting it.
- Toast pricing, Square processing rates, and current ChowNow subscription pricing were not verified from official pages.
- No retrieved industry statistics (NRA, Census, Bain); market sizing is absent.
- Customer segments and location are assumptions; no owner sales data was available.
- The financial scenario ignores build cost, owner time, marketing spend, taxes, tips and refunds.
- Domino's earning threshold ($5) comes from a third-party summary; Domino's official page excerpt did not show it.

---

## 6. Risks (with mitigation)

| Risk | Impact | Mitigation |
|---|---|---|
| Customers stay on marketplaces out of habit | Low direct-order share; savings not realised | First-order bonus, QR inserts, faster reorder UX, loyalty only on direct channel |
| In-house delivery unavailable or costly | Direct delivery not viable | Start pickup-first; evaluate on-demand delivery services later |
| Loyalty cost exceeds incremental margin | Margin erosion | Cap reward value; monitor redemption rate and CLV monthly |
| AI recommendations feel intrusive or wrong (e.g., allergies) | Trust loss, safety issue | Opt-in personalization, explain "why", never recommend against stated dietary flags, human-approved menu tags |
| Weather data errors or outages | Wrong ETAs/promos | Fallback to default ETAs; cache last forecast; show uncertainty |
| Privacy/regulatory exposure from customer data | Legal and reputational | Data minimisation, RLS in Supabase, clear privacy policy (see `09-security.md`) |
| Marketplace terms on price parity | Contract conflict if direct prices differ | Owner reviews marketplace terms before setting direct-only pricing |
| Overstated impact in presentation | Academic credibility | Keep VERIFIED / PROPOSED / ASSUMPTION labels in all deliverables |

---

## 7. Decisions requiring owner approval

1. Confirm business location (Boca Raton assumption) and service radius.
2. Provide current channel mix, AOV, and actual marketplace plan/commission rates.
3. Choose delivery model: pickup-only MVP, in-house drivers, or third-party on-demand delivery.
4. Approve loyalty mechanic (points-per-dollar vs points-per-order) and reward cost cap.
5. Approve direct-channel pricing and fee policy (delivery fee, weather surcharge yes/no).
6. Approve which KPIs are reported and the "on-time" definition.
7. Approve AI personalization scope and data retention period.
8. Approve whether to keep, downgrade, or exit marketplace plans after launch.

---

## 8. Sources

| Title | URL | Retrieved |
|---|---|---|
| DoorDash Merchant Fees & Pricing | https://merchants.doordash.com/en-us/pricing | 2026-12-13 |
| DoorDash Pricing Plans Give Merchants More Options | https://merchants.doordash.com/en-us/blog/new-partnership-plans | 2026-12-13 |
| Uber Eats Merchant Pricing | https://merchants.ubereats.com/us/en/pricing/ | 2026-12-13 |
| Uber Help — New Marketplace Fees | https://help.uber.com/en/merchants-and-restaurants/article/uber-eats-marketplace-fee-changes--?nodeId=2cec9c6f-a7b8-47b5-8cc8-07c8a2c24569 | 2026-12-13 |
| ChowNow — Commission-Free Online Ordering | https://get.chownow.com/ | 2026-12-13 |
| ChowNow — Direct Online Ordering | https://get.chownow.com/products/direct-online-ordering/ | 2026-12-13 |
| Restaurant Dive — ChowNow, Instagram launch commission-free ordering (2019) | https://www.restaurantdive.com/news/chownow-instagram-launch-commission-free-online-food-ordering/576146/ | 2026-12-13 |
| Square Online Ordering for Restaurants | https://squareup.com/us/en/online-ordering | 2026-12-13 |
| Domino's Rewards | https://www.dominos.com/my-deals-and-rewards | 2026-12-13 |
| Domino's IR — Loyalty Program Just Became More Rewarding | https://ir.dominos.com/news-releases/news-release-details/dominosr-loyalty-program-just-became-more-rewarding | 2026-12-13 |
| The Points Guy — Domino's Rewards | https://thepointsguy.com/loyalty-programs/dominos-rewards | 2026-12-13 |
| Pizza Hut — FAQ (Hut Rewards) | https://www.pizzahut.com/faq-help | 2026-12-13 |
| Pizza Hut — Hut Rewards Terms | https://www.pizzahut.com/terms-hutrewards | 2026-12-13 |
| Papa Johns — Papa Rewards | https://www.papajohns.com/papa-rewards/ | 2026-12-13 |
| Papa Johns — How to Get Free Pizza | https://www.papajohns.com/free-pizza/ | 2026-12-13 |
| Papa Johns — Papa Rewards FAQs | https://www.papajohns.com/contact-us/frequently-asked-papa-rewards-questions.html | 2026-12-13 |
