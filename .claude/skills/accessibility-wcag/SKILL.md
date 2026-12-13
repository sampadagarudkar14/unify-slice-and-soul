---
name: accessibility-wcag
description: 'The WCAG 2.2 AA rules Unify enforces. Use when designing, building or testing any screen or component: contrast, target size, focus visibility, labels, forms, sign-in, motion, live regions, zoom and reflow, and the accessibility checks that gate a release.'
when_to_use: 'Contrast check, tap target, focus ring, screen reader, VoiceOver, TalkBack, aria-live, form errors, accessible login, reduced motion.'
---

# Accessibility: WCAG 2.2 AA

Our target is **WCAG 2.2 Level AA** for every customer screen and the Agents page. Owners: Wren (flows), Sable (visuals), Quinn (tests), Juno (mobile).

## Non-negotiables
| Rule | Requirement | Unify standard |
|---|---|---|
| 1.4.3 Contrast (AA) | 4.5:1 normal text, 3:1 large text | Use only token pairs pre-checked in `slice-and-soul-design-system`; text on glass is measured against the worst-case backdrop |
| 1.4.11 Non-text contrast (AA, from 2.1) | 3:1 for component boundaries and meaningful icons | Borders, focus rings, form outlines |
| 2.5.8 Target Size (AA) | ≥ 24×24 CSS px (spacing exceptions) | **44×44 px** minimum for every tap target |
| 2.4.11 Focus Not Obscured (AA) | Focused item not entirely hidden by author content | `scroll-padding-bottom` = sticky cart/bottom-nav height; test with keyboard |
| 2.5.7 Dragging Movements (AA) | Single-pointer alternative to any drag | Pizza builder uses taps/toggles, never drag-only |
| 3.3.8 Accessible Authentication (AA) | No cognitive test without help | Allow paste and password managers; Google sign-in; no puzzle CAPTCHA |
| 3.3.7 Redundant Entry (A) | Don't ask twice in one process | Reuse saved address and details at checkout |
| 3.2.6 Consistent Help (A) | Help in the same relative place | Help/AI assistant and phone contact in the same spot on every screen |
| 2.4.13 Focus Appearance (AAA) | Not required | Design target: 2 px ring, 3:1 against adjacent colours |

## Build rules
- Native elements first: `<button>`, `<a href>`, `<label>`, `<input>`, `<dialog>`. ARIA only to fill gaps; follow the ARIA Authoring Practices patterns for dialog, tabs, combobox, disclosure.
- Every input has a visible `<label>`. Errors are text, linked with `aria-describedby`, never colour alone.
- Checkout fields use `autocomplete` (`name`, `email`, `tel`, `street-address`, `postal-code`).
- Images: meaningful `alt`, or `alt=""` if decorative. Icon-only buttons have an accessible name.
- Async status (price change, order status, AI reply, offline) uses `aria-live="polite"`; chat transcript is a `role="log"` region.
- Respect `prefers-reduced-motion` (no parallax or large animations) and the design system's reduced-transparency fallback.
- Viewport: `width=device-width, initial-scale=1`. **Never** disable zoom (`user-scalable=no`, `maximum-scale=1`).
- Reflow: works at 320 px wide and at 200% text size without horizontal scrolling. Support OS large text.
- In standalone mode respect safe areas: `viewport-fit=cover` + `env(safe-area-inset-*)`.
- Weather attribution link and the offline banner are real, focusable, labelled elements.
- Language: `<html lang="en">`. Page titles are unique per screen.

## Screen checklist
| Screen | Must have |
|---|---|
| Menu | "Add" is a `<button>` ≥ 44 px; price and allergen text ≥ 4.5:1 |
| Pizza builder | Labelled +/- steppers; price change announced politely; no drag-only |
| Cart / bottom nav | Focus never hidden under sticky bars |
| Checkout | Autocomplete, saved details, linked errors, offline reason in text |
| Sign in | Paste allowed, Google option, clear error text |
| AI assistant | Same location everywhere, labelled "AI assistant", human phone contact |
| Order tracking | Status in text, announced politely, not colour/animation only |
| Agents page | Diff readable at 200% zoom; Approve/Reject are distinct, labelled buttons; confirmation dialog traps and restores focus |

## Testing (see `testing-standards`)
- Automated: `@axe-core/playwright` on every E2E page state, tags `wcag2a`, `wcag2aa`, `wcag21a`, `wcag21aa` (check whether axe-core offers WCAG 2.2 tags at implementation time). CI fails on new violations.
- Automated tools find only some issues. Manual checks each release: keyboard-only, VoiceOver (iPhone), TalkBack (Android), 200% zoom, 320 px width.
- Record contrast ratios for any new colour pair in the design-system token file.

Sources: https://www.w3.org/WAI/standards-guidelines/wcag/new-in-22/, https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html, https://www.w3.org/TR/WCAG22/, https://www.w3.org/WAI/ARIA/apg/, https://playwright.dev/docs/accessibility-testing; `docs/10-accessibility-performance-testing-analytics.md`
