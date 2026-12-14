# 10 — Accessibility, Mobile Responsiveness, Performance, Testing and Retention Analytics for Unify

> **Superseded notes (2026-12-13, orchestrator):** CI note: there are no Deploy Previews (**DR-05**); Playwright + axe run locally/CI against `vite preview`. Performance budgets PROPOSED in `docs/professor-requirements-checklist.md`.

Project: **Unify** — "Connecting customers, businesses and AI." — mobile PWA for **Slice & Soul** (pizza).
Stack assumption: static frontend on Netlify + Netlify Functions, Supabase Auth/DB, Claude API (server-side).
Stage: RESEARCH ONLY. No application code. Snippets are illustrative.
Retrieval date for all sources: 2026-12-13.

Legend: **[VERIFIED]** = stated by the cited official source. **[PROPOSED]** = our recommendation. **Not verified** = not confirmed from an official source during this session.

---

## 1. Summary

- Target **WCAG 2.2 Level AA**. WCAG 2.2 (W3C Recommendation, 5 Oct 2023) adds 9 criteria; the AA ones most relevant to a mobile ordering app are **2.4.11 Focus Not Obscured (Minimum)**, **2.5.7 Dragging Movements**, **2.5.8 Target Size (Minimum) 24x24 CSS px**, and **3.3.8 Accessible Authentication (Minimum)**; plus Level A **3.2.6 Consistent Help** and **3.3.7 Redundant Entry**. Text contrast stays at **4.5:1** (3:1 for large text).
- Core Web Vitals "good" thresholds at the **75th percentile**: **LCP <= 2.5 s**, **INP <= 200 ms**, **CLS <= 0.1**. Lighthouse cannot measure INP (use TBT as lab proxy); field data (real-user monitoring) is required.
- Testing stack (proposed): Vitest for unit tests, Playwright for E2E (mobile viewports, offline), `@axe-core/playwright` for automated accessibility scans, Lighthouse CI for performance budgets — plus **manual** screen-reader testing, since automated tools catch only a subset of issues (Playwright docs say so explicitly).
- Retention analytics (proposed): cohort retention, repeat purchase rate, churn, CLV and RFM computed **server-side from order data in Supabase** (first-party, no third-party trackers), with consent obtained for any non-essential analytics storage/tracking per UK ICO/PECR guidance.

---

## 2. Verified facts (with inline sources)

### 2.1 WCAG 2.2
- [VERIFIED] WCAG 2.2 published as W3C Recommendation on 5 October 2023; adds 9 success criteria vs 2.1; **4.1.1 Parsing is obsolete and removed**. ([W3C WAI: What's New in WCAG 2.2](https://www.w3.org/WAI/standards-guidelines/wcag/new-in-22/))
- [VERIFIED] **2.4.11 Focus Not Obscured (Minimum) (AA)**: when a component receives keyboard focus it is not *entirely* hidden by author-created content (W3C example: sticky footer/banner hiding focused items). (same source)
- [VERIFIED] **2.4.13 Focus Appearance** is **AAA** (2 CSS px perimeter, 3:1 change contrast) — not required for AA, useful as a design target. (same source)
- [VERIFIED] **2.5.7 Dragging Movements (AA)**: any dragging functionality must be achievable with a single pointer without dragging, unless essential. (same source)
- [VERIFIED] **2.5.8 Target Size (Minimum) (AA)**: pointer targets at least **24 by 24 CSS pixels**, with exceptions for spacing (24px-diameter circles do not intersect), equivalent control, inline text, user-agent control, essential. (same source)
- [VERIFIED] **3.2.6 Consistent Help (A)**: help mechanisms (human contact details/mechanism, self-help, fully automated contact e.g. chatbot) repeated across pages appear in the same relative order. (same source)
- [VERIFIED] **3.3.7 Redundant Entry (A)**: information already entered in the same process is auto-populated or selectable, except where essential, for security, or no longer valid. (same source)
- [VERIFIED] **3.3.8 Accessible Authentication (Minimum) (AA)**: no cognitive function test (e.g. remembering a password, solving a puzzle) in any auth step unless an alternative, assisting mechanism (e.g. password manager support, copy-paste), object recognition, or personal content is provided. W3C's example of "works well": email magic link. (same source)
- [VERIFIED] **1.4.3 Contrast (Minimum) (AA)**: at least **4.5:1** for normal text and **3:1** for large text; exceptions for inactive UI components, pure decoration, logos. ([W3C Understanding 1.4.3](https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html))
- 1.4.11 Non-text Contrast (AA, 3:1 for UI component boundaries and meaningful graphics): carried over from WCAG 2.1; **not re-read this session** — confirm against [WCAG 2.2](https://www.w3.org/TR/WCAG22/).

### 2.2 WAI-ARIA basics
- [PROPOSED, based on widely published W3C guidance — **not re-verified this session**] Prefer native HTML elements (`<button>`, `<a>`, `<label>`, `<dialog>`) over ARIA roles; use ARIA only to fill semantic gaps; follow the [W3C ARIA Authoring Practices Guide](https://www.w3.org/WAI/ARIA/apg/) patterns for dialog, tabs, combobox and disclosure; use `aria-live="polite"` for async status (order status updates, AI chat replies).

### 2.3 Core Web Vitals (web.dev)
- [VERIFIED] **LCP** (loading) good <= **2.5 s**; **INP** (interactivity) good <= **200 ms**; **CLS** (visual stability) good <= **0.1**. Measure at the **75th percentile** of page loads, segmented mobile/desktop; a page passes when all three meet targets at p75. All three are "Stable". ([web.dev: Web Vitals](https://web.dev/articles/vitals))
- [VERIFIED] INP replaced FID (INP promoted to pending in 2023 to retire FID). (same source)
- [VERIFIED] Lighthouse measures LCP and CLS in the lab but **not INP — use TBT instead**; lab data is not a substitute for field data; Google "strongly recommend[s]" sites set up their own real-user monitoring; the `web-vitals` JS library (`onLCP`, `onINP`, `onCLS`) is the easiest way, sending with `navigator.sendBeacon`. (same source)
- "Poor" thresholds (LCP > 4 s, INP > 500 ms, CLS > 0.25): from the individual web.dev metric pages; **not re-verified this session**.

### 2.4 Testing tools
- [VERIFIED] Playwright supports accessibility testing via `@axe-core/playwright` (`new AxeBuilder({ page }).analyze()`); `.withTags(['wcag2a','wcag2aa','wcag21a','wcag21aa'])` limits to WCAG A/AA rules; `.include()`/`.exclude()`/`.disableRules()` for scoping; scan only after UI is in the desired state; prefer violation "fingerprints" over full-array snapshots. ([Playwright: Accessibility testing](https://playwright.dev/docs/accessibility-testing))
- [VERIFIED] Playwright's disclaimer: automated tests "can detect some common accessibility problems… But many accessibility problems can only be discovered through manual testing"; recommends combining automated, manual and inclusive user testing. (same source)
- Whether axe-core has a `wcag22aa` tag for 2.2 rules (e.g. target-size): **Not verified** this session — check the [axe-core tags documentation](https://www.deque.com/axe/core-documentation/api-documentation/#axecore-tags) at implementation time.
- [VERIFIED] Lighthouse 12 removed the PWA category ([Lighthouse issue #15535](https://github.com/GoogleChrome/lighthouse/issues/15535)). Lighthouse remains for performance/accessibility/best-practices/SEO ([Lighthouse overview](https://developer.chrome.com/docs/lighthouse/overview)).
- Vitest features/config: **Not verified** this session ([vitest.dev](https://vitest.dev)). Proposed as the unit-test runner because it is Vite-native and Jest-compatible (general knowledge; confirm).

### 2.5 Consent and privacy (UK — confirm jurisdiction)
- [VERIFIED] UK ICO (PECR): users must be told about cookies and *similar technologies* (which includes local storage and similar device-storage/access) and consent obtained; an exemption applies only to storage **strictly necessary** for a service the user requested; analytics is not listed as strictly necessary. ([ICO: Cookies and similar technologies](https://ico.org.uk/for-organisations/direct-marketing-and-privacy-and-electronic-communications/guide-to-pecr/cookies-and-similar-technologies/))
- Data (Use and Access) Act 2025 changes to analytics-cookie exemptions in the UK: **Not verified** this session — owner/legal must confirm current position before launch.
- Business jurisdiction (UK/EU/US) of Slice & Soul: **Not verified** — affects GDPR/PECR vs other regimes.

### 2.6 Retention metrics
- No single official standards body defines these; definitions below are **standard industry formulas (PROPOSED for Unify, not cited to an official source)**.

---

## 3. Practical application to Unify (all PROPOSED)

### 3.1 Accessibility checklist for key screens
| Screen | Key requirements |
|---|---|
| Menu / product cards | Native `<button>` for "Add"; targets >= 44x44 CSS px (exceeds 24px AA minimum); price and allergen text >= 4.5:1; images with meaningful `alt` (or `alt=""` if decorative) |
| Pizza builder | No drag-only topping placement (2.5.7) — tap toggles; quantity steppers with labelled +/- buttons; announce price changes via `aria-live="polite"` |
| Sticky cart bar / bottom nav | Add `scroll-padding-bottom` equal to bar height so focused elements are never fully hidden (2.4.11) |
| Checkout | Autocomplete attributes (`autocomplete="street-address"`, `tel`, `email`); reuse saved address (3.3.7); errors linked with `aria-describedby`; don't rely on colour alone |
| Sign in (Supabase) | Offer email magic link / OTP with paste allowed / passkeys; never block paste or password managers (3.3.8); no CAPTCHA puzzles without alternative |
| AI assistant (Claude) chat | Help entry in a consistent location on every screen (3.2.6); messages in a `role="log"` region; keyboard-operable send; clear label "AI assistant" + human contact option (phone) |
| Order tracking | Status changes announced politely; not conveyed by colour/animation alone; respect `prefers-reduced-motion` |

### 3.2 Mobile responsiveness
- Mobile-first CSS, `<meta name="viewport" content="width=device-width, initial-scale=1">` without disabling zoom (`user-scalable=no` harms low-vision users).
- Fluid layout with CSS Grid/Flexbox and container queries; test widths 320, 375, 390, 414, 768 px and landscape.
- Respect safe areas in standalone mode (`env(safe-area-inset-*)`, `viewport-fit=cover`) so sticky bars don't sit under the iPhone home indicator.
- Support 200% text zoom and OS large text without horizontal scrolling (reflow).

### 3.3 Performance budget
| Metric | Target (p75, mobile) | Lab proxy |
|---|---|---|
| LCP | <= 2.5 s (stretch 2.0 s) | Lighthouse LCP on "Moto G Power / Slow 4G" profile |
| INP | <= 200 ms | TBT < 200 ms |
| CLS | <= 0.1 (stretch 0.05) | Lighthouse CLS |
| JS shipped (initial) | <= 150 KB gzipped | bundle analyser |

Tactics: pre-render/static HTML for menu; responsive images (AVIF/WebP, `srcset`, explicit `width`/`height` to avoid CLS); `fetchpriority="high"` on hero pizza image; lazy-load below-fold images; self-host fonts with `font-display: swap`; load AI chat bundle only on demand; keep Netlify Function cold starts off the critical render path; SW pre-cache app shell (doc 02).

### 3.4 Testing pyramid
1. **Unit (Vitest)**: pricing/cart totals, discount rules, RFM scoring functions, input validation, prompt-building helpers (no live Claude calls — mock).
2. **Integration**: Netlify Functions against a local/staging Supabase with RLS enabled; test that user A cannot read user B's orders.
3. **E2E (Playwright)**: projects for Pixel and iPhone device descriptors; flows: browse -> customise -> checkout (test payment mode) -> track; offline emulation shows `/offline.html`; assert Cache Storage contains no `/.netlify/functions/` or auth URLs.
4. **Accessibility**: axe scan on every E2E page state with WCAG A/AA tags; fail CI on new violations; quarterly manual audit with VoiceOver (iOS) and TalkBack (Android), keyboard-only, 200% zoom.
5. **Performance**: Lighthouse CI on PRs with budgets; field RUM via `web-vitals` beacons to a Netlify Function (aggregate p75 weekly).

### 3.5 Retention analytics (definitions)
| Metric | Definition (proposed) |
|---|---|
| Cohort retention | Customers grouped by first-order month; % placing >= 1 order in month N after first order |
| Repeat purchase rate | Customers with >= 2 orders in period / customers with >= 1 order in period |
| Churn | Customer with no order in X days (X = ~3x median inter-order gap; e.g. 60 days, to be calibrated) |
| Average order value (AOV) | Revenue / orders |
| Purchase frequency | Orders / unique customers in period |
| CLV (simple, historical) | AOV x purchase frequency x expected lifespan (or x gross margin for profit CLV) |
| RFM | Recency (days since last order), Frequency (orders in 12 months), Monetary (spend in 12 months), each scored 1-5 by quintile; segments e.g. "Champions" (5-5-5), "At risk" (low R, high F/M), "New" (high R, F=1) |

Use cases: "We miss you" offer to At-risk segment; loyalty tiers for Champions; AI assistant personalisation limited to the user's own order history with consent.

### 3.6 Privacy-friendly analytics approach
- **Primary source = order data already held for fulfilment** in Supabase (lawful basis to be confirmed by owner — likely contract/legitimate interests for aggregate business reporting). Compute metrics via SQL views/materialised views; dashboards show aggregates only.
- **Behavioural analytics** (page views, funnel drop-off): cookieless, first-party, self-hosted or EU-hosted privacy-focused tool, or own `sendBeacon` endpoint; no cross-site tracking, no ad pixels by default. Still run behind a consent banner unless legal advice confirms an exemption.
- **Consent**: granular toggles (Necessary / Analytics / Marketing / Push notifications); store consent record (timestamp, version) in Supabase; "Reject all" as prominent as "Accept all"; withdraw anytime in Settings.
- **Data minimisation**: no prompts/AI chat text in analytics; pseudonymous IDs; retention period for raw events (e.g. 13 months); exclude admin/staff accounts.

---

## 4. Architecture recommendations (PROPOSED)

1. **Design tokens** with pre-validated contrast pairs (text/background >= 4.5:1, UI borders >= 3:1) and a minimum interactive size token of 44px; enforce in component library.
2. **Single accessible component set** (Button, IconButton, Dialog, Toast/live region, FormField) reused across customer and admin UIs.
3. **CI pipeline (Netlify + GitHub Actions)**: lint -> Vitest -> build -> Playwright (+axe) against Netlify Deploy Preview -> Lighthouse CI budgets. Block merge on failures.
4. **RUM pipeline**: `web-vitals` -> `/.netlify/functions/vitals` -> Supabase table (no user ID, only route, metric, value, device class, app version) -> weekly p75 view.
5. **Analytics data model**: `orders`, `order_items`, `customers` (already needed) + `analytics_events` (consented only) + `consents`. Retention/RFM as SQL views; admin dashboard reads views via a role-restricted function.
6. **AI usage telemetry**: log token counts, latency, error rates per request (no content) for cost and INP-related UX monitoring.

---

## 5. Technical limitations

- Automated a11y tools catch only part of WCAG issues; manual testing is mandatory. [VERIFIED, Playwright]
- Lighthouse cannot report INP; lab != field. [VERIFIED, web.dev]
- CrUX field data needs sufficient traffic; a small local pizza business may not appear in CrUX — own RUM needed. (Traffic threshold: **Not verified**.)
- iOS Safari/WebKit cannot be driven as real Safari by Playwright on Linux CI; Playwright's WebKit build approximates it — real iPhone testing still required. (**Not verified** in this session; general knowledge.)
- Small customer base -> retention cohorts statistically noisy early on; use quarterly cohorts until volume grows.
- Order data only captures app orders; phone/walk-in orders invisible unless the POS is integrated.

---

## 6. Risks and mitigations

| Risk | Impact | Mitigation |
|---|---|---|
| Inaccessible checkout/login | Excludes customers; legal exposure (e.g. Equality Act 2010 in UK — **not verified** applicability) | WCAG 2.2 AA target; axe in CI; manual audits; magic-link auth |
| Sticky cart hides focused fields | Fails 2.4.11 | `scroll-padding`; E2E focus-visibility check |
| Heavy images/JS slow LCP on 4G | Lost orders | Performance budgets in CI; image pipeline; lazy AI bundle |
| Analytics without valid consent | ICO enforcement, trust damage | Consent manager; analytics off until consent; legal review |
| Over-collection (AI chat text in analytics) | Privacy breach | Content-free telemetry; schema review |
| Misleading metrics from small samples | Bad business decisions | Show confidence/sample size; quarterly cohorts |
| RFM-driven marketing seen as intrusive | Unsubscribes/churn | Marketing only with opt-in; frequency caps |
| Flaky E2E tests | CI ignored | Stable test data seeding; retries limited; quarantine policy |

---

## 7. Decisions requiring owner approval

1. Formal conformance target: WCAG 2.2 **AA** (recommended) and whether to publish an accessibility statement.
2. Legal jurisdiction and lawful bases for analytics; confirm whether any analytics may run without consent under current UK law (needs legal advice).
3. Choice of analytics tool: self-built first-party beacons vs a privacy-focused hosted product (cost, data location).
4. Churn window definition (e.g. 60 vs 90 days) and RFM segment names/actions.
5. Whether marketing (re-engagement offers, push promos) is in scope for v1.
6. Device test matrix and budget for real-device testing (minimum: one recent iPhone, one mid-range Android).
7. Performance budget values (proposed above) and whether CI should block on them.
8. Data retention periods for raw analytics events and Web Vitals data.

---

## 8. Sources

| Title | URL | Retrieved |
|---|---|---|
| W3C WAI — What's New in WCAG 2.2 | https://www.w3.org/WAI/standards-guidelines/wcag/new-in-22/ | 2026-12-13 |
| W3C — Understanding SC 1.4.3 Contrast (Minimum) | https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html | 2026-12-13 |
| W3C — WCAG 2.2 Recommendation | https://www.w3.org/TR/WCAG22/ | 2026-12-13 (linked, not fully re-read) |
| W3C WAI — ARIA Authoring Practices Guide | https://www.w3.org/WAI/ARIA/apg/ | 2026-12-13 (linked, not re-read) |
| web.dev — Web Vitals | https://web.dev/articles/vitals | 2026-12-13 |
| Playwright — Accessibility testing | https://playwright.dev/docs/accessibility-testing | 2026-12-13 |
| Deque — axe-core API documentation (tags) | https://www.deque.com/axe/core-documentation/api-documentation/#axecore-tags | 2026-12-13 (linked, not re-read) |
| Chrome for Developers — Lighthouse overview | https://developer.chrome.com/docs/lighthouse/overview | 2026-12-13 (search excerpt) |
| GitHub — GoogleChrome/lighthouse #15535 Remove PWA Category | https://github.com/GoogleChrome/lighthouse/issues/15535 | 2026-12-13 |
| ICO — Cookies and similar technologies (PECR) | https://ico.org.uk/for-organisations/direct-marketing-and-privacy-and-electronic-communications/guide-to-pecr/cookies-and-similar-technologies/ | 2026-12-13 |
| Vitest | https://vitest.dev | Not verified this session |
