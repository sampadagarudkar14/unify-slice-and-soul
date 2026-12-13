# Flow spec: "Reorder my usual in under 3 taps"

Status: PROPOSED (worked example for Wren). Sources: `../docs/` notes (Apple HIG Tab bars, Managing accounts, Entering data, Feedback, Loading; WCAG 2.2 new criteria), `docs/11-business-model.md` (families segment: "reorder in one tap"; risk "customers stay on marketplaces": "faster reorder UX"), `docs/04-claude-api.md` (prices computed server-side).

## Goal and measure
- A signed-in returning customer repeats their usual order with **at most 3 taps** from opening the app to "Order placed", and **no typing**.
- Tap count starts when the Home/Menu screen is visible and counts only taps (scrolling is not a tap). Payment is out of scope (DR-12: orders recorded without card payment).
- KPIs it should move (definitions owned by Remy, `docs/11` §3.4): repeat purchase rate, 30/60/90-day retention, direct-order share.

## Preconditions
- Signed in (session still valid) with at least one completed order.
- "Usual" = the most frequent identical basket in the last 90 days; ties broken by most recent; if none repeats, the most recent order. (PROPOSED rule; Remy owns the final definition.)
- Saved default address and contact details exist (WCAG 3.3.7 Redundant Entry).

## Happy path (3 taps)

| Step | Screen | What the user sees | Tap |
|---|---|---|---|
| 0 | Menu (default tab) | A "Your usual" card at the top (Apple Layout: most important content first): item names, size, total price from the **current menu**, pickup/delivery mode and address. | — |
| 1 | Menu | Taps **Reorder usual** (44px+ button, label names the action). | **Tap 1** |
| 2 | Review sheet (opaque bottom sheet, focus moves to its heading) | Items, current prices, fees, address, ETA ("about 35 min"), "Change" links. Primary button "Place order · $31.50". | — |
| 3 | Review sheet | Taps **Place order**. | **Tap 2** |
| 4 | Confirmation | Order number, ETA, status announced with `aria-live="polite"`; "Track order" button. | done (2 taps) |

The third tap is reserved as a budget for one correction (e.g. "Pickup instead"), so the target "under 3 taps" holds even with one change.

## Alternate and error paths
| Case | Behaviour | Source/why |
|---|---|---|
| An item in the usual is no longer on the menu | Card shows "1 item unavailable"; review sheet lists it struck out with text (not colour alone) and offers "Replace with…" suggestions. Place order stays enabled for the rest. | HIG Feedback: show why a command can't be carried out. Remy's post-processor drops unknown IDs. |
| Price changed since last time | Show current price only; small note "Prices updated since your last order". Never reuse old prices. | `docs/04` §6: prices always from the menu table server-side. |
| Store closed / outside hours | "Reorder usual" becomes "Schedule for 5:00 pm" (still one tap) with a reason line. | HIG Feedback. |
| Bad weather delays delivery | ETA shows the weather buffer and "Weather data by Open-Meteo.com" link. | CLAUDE.md rule 5, `docs/01`. |
| Session expired | Tapping Reorder opens sign-in; after sign-in the user returns to the review sheet with the basket intact (no re-tapping). | HIG Managing accounts: delay sign-in; WCAG 3.3.7. |
| Offline | Card still visible from cache; tapping Place order shows "You're offline. We'll keep your order here until you're back online" and does not fake success. | `docs/02` offline fallback. |
| Network/server error on Place order | Inline error in the sheet with Retry; basket kept; no duplicate order on retry (idempotency key, architect's call). | HIG Feedback. |

## Accessibility acceptance details
- All targets ≥ 44x44 CSS px (Apple default; WCAG 2.5.8 floor is 24px).
- Sticky cart bar/tab bar never hide the focused element (WCAG 2.4.11): `scroll-padding-bottom` set.
- Screen reader order: card heading "Your usual", contents, then button "Reorder usual: 2 items, $31.50".
- Respect `prefers-reduced-motion`: sheet fades instead of sliding.
- Works at 200% text size without horizontal scrolling.

## Acceptance criteria (Given/When/Then)
1. **Given** a signed-in customer with a usual order and saved address, **when** they open Unify and tap Reorder usual then Place order, **then** an order is created with exactly the usual's items and the confirmation shows within the time the network allows, after **2 taps** and **0 typed characters**.
2. **Given** the usual contains an item ID not in the current menu, **when** the card renders, **then** the unavailable item is labelled in text and excluded from the total, and the order can still be placed.
3. **Given** a menu price changed, **when** the review sheet opens, **then** every price and the total equal the current menu values computed server-side.
4. **Given** the user navigates with a keyboard or switch control, **when** focus moves through the review sheet, **then** no focused element is entirely hidden by the cart bar or tab bar.
5. **Given** VoiceOver is on, **when** the order is placed, **then** "Order placed, number 1042, ready in about 35 minutes" is announced once.
6. **Given** the device is offline, **when** Place order is tapped, **then** no success message appears and the basket is kept.
7. Playwright test (QA) counts taps on the iPhone and Pixel profiles and fails if the happy path needs more than 3.
