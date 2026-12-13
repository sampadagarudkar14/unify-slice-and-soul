---
name: slice-and-soul-design-system
description: 'The Slice & Soul visual system for Unify (PROPOSED, for Sable and Wren to refine). Use when choosing colours, type, spacing, radii, Liquid-Glass-inspired surfaces and their solid fallbacks, or building shared components, so every screen looks consistent and stays readable.'
when_to_use: 'Design tokens, colour palette, theme_color, glass card, blur, dark mode, typography, button style, component look.'
---

# Slice & Soul design system

> **Status: PROPOSED.** These tokens are a starting point from the research, not a brand approved by the owner. Sable (`ui-designer-apple-liquid-glass`) owns and refines them; Wren (`ux-designer-apple-hig`) reviews. Brand colours, logo and app icon are owner decisions.

## Direction
- **Warm brick-oven palette**: brick red, charcoal, crust cream, basil green, ember amber.
- **Liquid-Glass-inspired** translucent surfaces (Apple's design language) for floating chrome only: tab bar, sticky cart bar, sheets, the order-status card. Content (menu text, prices, forms, diffs) sits on **solid** surfaces.
- Readability beats effect. Every glass surface has a solid fallback.
- Apple HIG feel: clear hierarchy, generous spacing, system font, 44 px targets.

## Tokens
Full token table with measured contrast ratios: [tokens.md](tokens.md). Read it before choosing any colour pair. Summary:

| Token | Light | Use |
|---|---|---|
| `--color-bg` | `#FBF4EA` crust | App background |
| `--color-surface` | `#FFFFFF` | Cards, forms |
| `--color-text` | `#221C18` charcoal | Body text (15.4:1 on bg) |
| `--color-text-muted` | `#5C524B` ash | Secondary text (7.0:1 on bg) |
| `--color-brand` | `#9E3B26` brick | Primary buttons (white text 6.8:1), links |
| `--color-brand-strong` | `#7F2C1B` | Pressed state |
| `--color-accent` | `#2F6B3A` basil | Success, "veg" tag |
| `--color-ember` | `#E39B3B` | **Decoration only** on light backgrounds (2.1:1); text allowed only on charcoal |
| `--color-danger` | `#B3261E` | Errors (6.0:1 on bg) |

Use tokens only; never hard-code a hex in a component. `theme_color` in the manifest = `--color-brand`; `background_color` = `--color-bg`.

## Glass surfaces
```css
.glass {
  background: rgb(251 244 234 / 0.88);           /* crust at 88% (contrast-tested) */
  backdrop-filter: blur(20px) saturate(1.4);
  -webkit-backdrop-filter: blur(20px) saturate(1.4);
  border: 1px solid rgb(255 255 255 / 0.5);
  box-shadow: 0 8px 24px rgb(34 28 24 / 0.12);
}
/* Solid fallbacks */
@supports not ((backdrop-filter: blur(1px)) or (-webkit-backdrop-filter: blur(1px))) {
  .glass { background: var(--color-surface); }
}
@media (prefers-reduced-transparency: reduce), (prefers-contrast: more) {
  .glass { background: var(--color-surface); backdrop-filter: none; -webkit-backdrop-filter: none; }
}
```
Rules:
- Text on glass is charcoal (`--color-text`) at ≥ 15 px semibold. Never muted grey or brand red on glass.
- Glass opacity never below 0.88. Measure contrast against the **worst case**: a pure black and a pure white backdrop scrolling beneath it. If either fails 4.5:1, use the solid surface.
- **Source of truth for token values:** `knowledge/ui-designer-apple-liquid-glass/examples/slice-and-soul-tokens.css`, which is checked by `contrast.test.mjs` (44 tests passing on 2026-12-13). If this skill or `tokens.md` disagrees with that file, the tested file wins. Sable must re-run the test after any colour change.
- Browser support for `prefers-reduced-transparency` was not verified in our research; the `prefers-contrast` and `@supports` fallbacks cover the rest. Test on a real iPhone with Reduce Transparency on.
- No glass on the Agents page diff view, forms or checkout totals.

## Typography
- System font stack, no web-font download (helps LCP): `font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif;`
- Scale (rem, root 16 px): caption 0.8125, body 1 (min 16 px on inputs), callout 1.0625, title-3 1.25, title-2 1.375, title-1 1.75, large-title 2.125. Line-height 1.4 body, 1.2 headings.
- Use `rem` so OS/browser text size scales the layout; test at 200%.
- Prices use `font-variant-numeric: tabular-nums`.

## Space, shape, motion
- Spacing scale (px): 4, 8, 12, 16, 24, 32, 48. Screen padding 16; card padding 16.
- Radius: 12 (buttons, inputs), 16 (cards), 24 (sheets), 999 (pills).
- Minimum interactive size **44×44 px** (`--size-target: 44px`).
- Focus ring: 2 px solid `--color-text` with 2 px offset (≥ 3:1 on bg and surface).
- Motion 150–250 ms ease-out; disable non-essential motion under `prefers-reduced-motion: reduce`.

## Components (shared, one accessible set)
Button (primary/secondary/destructive), IconButton, TextField with label and error, Stepper, Card, Sheet/Dialog, Toast (live region), Tab bar, Sticky cart bar, Badge (veg/spicy/allergen with text, not colour only), Weather chip with the "Weather data by Open-Meteo.com" link, Offline banner, Diff viewer (Agents page, solid surfaces, monospace).

## Dark mode
Proposed dark values are in `tokens.md`; ship only after Sable verifies every pair.

Sources: https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html, https://www.w3.org/WAI/standards-guidelines/wcag/new-in-22/, https://web.dev/articles/vitals, https://web.dev/articles/maskable-icon; `docs/10-accessibility-performance-testing-analytics.md` §3.1, §4, `docs/02-pwa-mdn.md` §3.1, `docs/agent-brains.md` (Sable, Wren)
