Source: https://merchants.doordash.com/en-us/pricing (retrieved 2026-12-13, re-checked this session)
Source: https://merchants.ubereats.com/us/en/pricing/ (retrieved 2026-12-13, re-checked this session)
Source: https://www.papajohns.com/papa-rewards/ (retrieved 2026-12-13, re-checked this session)
Other links below were retrieved by the research in docs/11-business-model.md on 2026-12-13 and not re-opened here.

# Verified loyalty and commission facts (why retention matters for Unify)

## Marketplace commissions (VERIFIED)
| Platform | Plan | Delivery commission | Source |
|---|---|---|---|
| DoorDash (US) | Basic / Plus / Premier | 15% / 25% / 30% | https://merchants.doordash.com/en-us/pricing |
| Uber Eats (US) | Lite / Plus / Premium | 20% / 25% (30% on Uber One member orders, per docs/11) / 30% | https://merchants.ubereats.com/us/en/pricing/ ; https://help.uber.com/en/merchants-and-restaurants/article/uber-eats-marketplace-fee-changes--?nodeId=2cec9c6f-a7b8-47b5-8cc8-07c8a2c24569 |

- DoorDash's page description, read this session: "No monthly fee, no contract. Pay commission only when orders come in: 15% (Basic), 25% (Plus), or 30% (Premier) on delivery. **Pickup is 6% on all plans.**" docs/11 §5 listed US pickup commission as not verified; this re-check found it. Flag to update docs/11.
- Uber Eats re-check (page summary): Lite 20% with 7% pickup; Plus and Premium 25% and 30% after an initial 30 days at 0%; a 15% self-delivery option. The "0% for 30 days" and self-delivery details came from an automated page summary, so treat them as **Not verified** until read on the page itself.
- So the published US delivery range is 15–30% of subtotal (docs/11 §2.1). Negotiated contracts may differ; the owner's statements override.

## Pizza-chain loyalty mechanics (VERIFIED in docs/11 §2.3)
| Program | Mechanic | Source |
|---|---|---|
| Domino's Rewards | Points per order (10 per qualifying order); 20/40/60-point redemption tiers; first reward after two orders. The $5 minimum came from a third-party summary (not official). | https://www.dominos.com/my-deals-and-rewards ; https://ir.dominos.com/news-releases/news-release-details/dominosr-loyalty-program-just-became-more-rewarding |
| Pizza Hut Hut Rewards | "Earn 10 points for every $1 spent on eligible menu items" | https://www.pizzahut.com/faq-help ; https://www.pizzahut.com/terms-hutrewards |
| Papa Johns Papa Rewards | "1 point for every $1 spent"; 10 points = $1 Papa Dough (re-checked this session) | https://www.papajohns.com/papa-rewards/ |

- Two dominant mechanics: points per order (Domino's) vs points per dollar (Pizza Hut, Papa Johns). Loyalty is table stakes, not a differentiator (docs/11 §1).
- Commission-free direct ordering already exists (ChowNow, Square Online; docs/11 §2.2), so Unify differentiates on intelligence and experience.

## Illustrative model (FINANCIAL ASSUMPTIONS, docs/11 §3.5, not data)
At an assumed $30 subtotal and 25% blended commission, a converted order saves about $7.50 commission; after assumed direct costs (~$3.62) and an assumed +$1.50 AOV uplift, net ≈ $5.38 per converted order. Range ≈ $2.38 (15%) to $6.88 (30%). Never present these as forecasts.

## What Remy does with this (PROPOSED)
- Headline impact metrics: direct-order share and retention (docs/11 §4).
- Loyalty rule options for the owner (decision DR-11): points per dollar (simple, matches Pizza Hut/Papa Johns) plus an early first reward (Domino's style). Track redemption rate and reward cost against CLV monthly.
