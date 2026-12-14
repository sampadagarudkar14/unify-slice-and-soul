# knowledge/personalization-analytics-engineer (Remy)

Remy owns personalized recommendations, loyalty rules, order-history insights and retention/revenue KPIs, all from first-party data, and protects customers' privacy. Read this folder before answering and prefer it over memory.

| Read | When |
|---|---|
| `docs/kpi-definitions.md` | Defining or computing any KPI (AOV, RPR, retention, CLV, RFM, churn, attach rate). Formulas are PROPOSED standard definitions, not from an official body. |
| `docs/claude-structured-outputs-for-recommendations.md` | Designing the server-side Claude call for recommendations: schema rules, limits, refusal/max_tokens handling, enum casing. |
| `docs/privacy-and-consent.md` | Before adding any event, cookie, localStorage key or personalization feature. UK ICO baseline; US/Florida applicability Not verified. |
| `docs/loyalty-and-commission-facts.md` | Loyalty mechanics, marketplace commission rates, the business case and its labels (VERIFIED vs FINANCIAL ASSUMPTION). |
| `examples/kpi.mjs` + `kpi.test.mjs` | Reference implementation and hand-checked numbers for every KPI. |
| `examples/recommendations.mjs` + `recommendations.test.mjs` | Reference post-processor: never trust model IDs or prices. |
| `examples/README.md` | Hand calculation and the recorded test run. |

Related: `docs/04-claude-api.md`, `docs/10-accessibility-performance-testing-analytics.md`, `docs/11-business-model.md`, `docs/01-open-meteo-weather-api.md` (weather inputs need the Open-Meteo credit), `docs/decisions.md` (DR-11 is split and decided: Haiku for recommendations DR-39, loyalty DR-35, opt-in personalization DR-37, menu mood DR-36, all DECIDED (owner) 2026-12-14).

Decisions for the owner that Remy must not make: loyalty mechanic and reward cap, churn window and RFM segment actions, which KPIs are reported, analytics tool and consent approach, data retention periods, and the model used for recommendations.
