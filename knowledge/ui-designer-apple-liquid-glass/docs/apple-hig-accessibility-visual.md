Source: https://developer.apple.com/design/human-interface-guidelines/accessibility (retrieved 2026-12-13)

# Apple HIG: Accessibility (visual parts Sable owns)

Page change log: "March 7, 2025 Expanded and refined all guidance."

## VERIFIED (Apple)
- **Larger text:** "give people the option to enlarge text by at least 200 percent".
- **Contrast:** Apple names WCAG and APCA as popular standards. Accessibility Inspector uses these WCAG AA values:

| Text size | Text weight | Minimum contrast ratio |
|---|---|---|
| Up to 17 pts | All | 4.5:1 |
| 18 pts | All | 3:1 |
| All | Bold | 3:1 |

- "If your app doesn't provide this minimum contrast by default, ensure it at least provides a higher contrast color scheme when the system setting Increase Contrast is turned on." Check both light and dark appearances.
- "Prefer system-defined colors" (they have accessible variants).
- **Control sizes:** iOS/iPadOS default 44x44 pt, minimum 28x28 pt (macOS 28/20, visionOS 60/28, watchOS 44/28, tvOS 66/56).
- **Motion:** respect Reduce Motion; reduce automatic and repetitive animation, replace x/y/z transitions with fades.
- Reduce Transparency is treated as a setting the design must respect (see Materials and Dark Mode notes); on iOS it lives at Settings > Accessibility > Display & Text Size > Reduce Transparency (path quoted by MDN, see `mdn-css-glass-and-preferences.md`).

## Note on Apple's 3:1 row for bold text
Apple's table says all bold text needs only 3:1. WCAG 2.2 says large-scale is at least 18 point, or 14 point bold (see `wcag-22-contrast.md`). Small bold text (for example 12px bold) is **not** large-scale in WCAG. **Unify follows WCAG** for web: 4.5:1 for all text below 18pt/24px regular or 14pt/~18.66px bold.

## Applied (PROPOSED)
- Minimum touch target token 44px (Apple default), well above the WCAG 2.5.8 AA floor of 24 CSS px.
- `prefers-contrast: more` swaps to the high-contrast palette and makes glass opaque with a 2px border.
- `prefers-reduced-motion: reduce` shortens animations to near zero.
