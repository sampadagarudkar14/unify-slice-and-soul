---
name: slice-and-soul-design-system
description: 'The Slice & Soul visual system for Unify (forest green, cream and gold, DR-15). Use when choosing colours, type, spacing, radii, Liquid-Glass-inspired surfaces and their solid fallbacks, or building shared components, so every screen looks consistent and stays readable.'
when_to_use: 'Design tokens, colour palette, theme_color, glass card, blur, dark mode, typography, button style, component look.'
---

# Slice & Soul design system

> **Status: palette DECIDED by the owner (DR-15): forest green, cream and gold.** The tested source of truth is `src/styles/tokens.css`, checked by the WCAG 2.2 AA contrast cases in `tests/unit/tokens-pwa.test.ts`. If this skill disagrees with that file, the code wins. Sable (`ui-designer-apple-liquid-glass`) owns the tokens; Wren (`ux-designer-apple-hig`) reviews. The "U" monogram app icon is DECIDED (owner) 2026-12-14.

## Direction
- **Forest green, cream and gold.** Forest green is the primary (buttons, links); cream is the background; gold is an accent. The old brick-red/crust palette is retired.
- **Liquid-Glass-inspired** translucent surfaces (Apple's design language) for floating chrome only: header, tab bar, sticky cart bar, sheets. Content (menu text, prices, forms, diffs) sits on **solid** surfaces.
- Readability beats effect. Every glass surface has a solid fallback.
- Apple HIG feel: clear hierarchy, generous spacing, system font, 44 px targets.

## Tokens
Full table with measured contrast ratios: [tokens.md](tokens.md). Read it before choosing any colour pair. Components use the **semantic** tokens (`--color-*`); the `--ss-light-*` / `--ss-dark-*` primitives exist only so the test can read them.

| Semantic token | Light | Dark | Use |
|---|---|---|---|
| `--color-bg` | `#FAF6EC` cream | `#0F1A14` | App background |
| `--color-surface` | `#FFFFFF` | `#17251D` | Cards, forms, glass fallback |
| `--color-surface-2` | `#F2EBDA` deeper cream | `#1F3127` | Grouped sections |
| `--color-text` | `#14241B` near-black forest | `#F3EEDF` | Body text |
| `--color-text-secondary` | `#46584C` | `#C5CCB9` | Secondary text |
| `--color-brand` | `#1E5631` forest green | `#9BD3A8` | Links (and light button fill) |
| `--color-brand-strong` | `#143D22` | `#9BD3A8` | Pressed state |
| `--color-button` / `--color-on-button` | `#1E5631` / `#FFFFFF` | `#2E7D46` / `#FFFFFF` | Primary button |
| `--color-gold` / `--color-on-gold` | `#C9A227` / `#14241B` | `#E3C766` / `#14241B` | Gold button or badge with dark text |
| `--color-gold-text` | `#7A5C00` | `#E3C766` | Gold used **as text** |
| `--color-danger` | `#A1261B` | `#FFB4A9` | Errors |
| `--color-focus` | `#0B57D0` | `#8AB4F8` | Focus ring |
| `--color-border` | `#7A8B7F` | `#6F8577` | Input borders (≥ 3:1) |

Use tokens only; never hard-code a hex in a component. Manifest: `theme_color` `#1E5631`, `background_color` `#FAF6EC` (asserted in the same test file).
- Light `--color-gold` `#C9A227` on cream is **2.24:1**: decoration or a fill under dark text only, never text. Use `--color-gold-text` for gold words.
- Under `prefers-contrast: more`, secondary text, borders and the glass border switch to `--color-text`.

## Glass surfaces
As built in `src/styles/app.css`: solid by default, glass only where supported.
```css
.glass { background: var(--color-glass-fallback); border: 1px solid var(--color-glass-border); }
@supports ((backdrop-filter: blur(1px)) or (-webkit-backdrop-filter: blur(1px))) {
  .glass {
    background: var(--color-glass-tint);   /* light rgb(250 246 236 / 0.88), dark rgb(23 37 29 / 0.88) */
    -webkit-backdrop-filter: blur(var(--glass-blur)) saturate(var(--glass-saturate)); /* 20px, 160% */
    backdrop-filter: blur(var(--glass-blur)) saturate(var(--glass-saturate));
  }
}
@media (prefers-reduced-transparency: reduce), (prefers-contrast: more) {
  .glass { background: var(--color-glass-fallback); -webkit-backdrop-filter: none; backdrop-filter: none; }
}
```
Rules:
- Text on glass is `--color-text`. Never secondary text or gold on glass.
- Glass opacity never below 0.88. The test measures text against the tint over the **worst case**, pure black and pure white backdrops (light 11.42 / 15.13; dark 14.40 / 9.47). If either fails 4.5:1, use the solid surface.
- After any colour change, run `npx vitest run tests/unit/tokens-pwa.test.ts` and update `tokens.md`.
- Browser support for `prefers-reduced-transparency` was not verified in our research; the `@supports` and `prefers-contrast` fallbacks cover the rest. Test on a real iPhone with Reduce Transparency on.
- No glass on the Agents page diff view, forms or checkout totals.
- `knowledge/ui-designer-apple-liquid-glass/examples/slice-and-soul-tokens.css` is the earlier brick-red teaching example (method only); it is **not** the brand.

## Typography
- System font stack, no web-font download (helps LCP): `--font-sans: system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif;`
- Scale (rem, root 16 px): caption 0.8125, body 1 (min 16 px on inputs), callout 1.0625, title-3 1.25, title-2 1.375, title-1 1.75, large-title 2.125. Line-height 1.4 body, 1.2 headings.
- Use `rem` so OS/browser text size scales the layout; test at 200%.
- Prices use `font-variant-numeric: tabular-nums`.

## Space, shape, motion
- Spacing scale (px): 4, 8, 12, 16, 24, 32, 48. Screen padding 16; card padding 16.
- Radius: 12 (buttons, inputs), 16 (cards), 24 (sheets), 999 (pills).
- Minimum interactive size **44×44 px** (`--target-min: 44px`).
- Focus ring: 3 px solid `--color-focus` with 2 px offset (5.92:1 light, 8.46:1 dark).
- Motion 150–250 ms ease-out; disable non-essential motion under `prefers-reduced-motion: reduce`.

## Components (shared, one accessible set)
Button (primary/secondary/destructive), IconButton, TextField with label and error, Stepper, Card, Sheet/Dialog, Toast (live region), Tab bar, Sticky cart bar, Badge (veg/spicy/allergen with text, not colour only), Weather chip with the "Weather data by Open-Meteo.com" link, Offline banner, Diff viewer (Agents page, solid surfaces, monospace).

## Dark mode
Built with `prefers-color-scheme: dark`; every dark pair is in the contrast test and `tokens.md`.

Sources: `src/styles/tokens.css`, `src/styles/app.css`, `tests/unit/tokens-pwa.test.ts`, `docs/decisions.md` DR-15; https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html, https://www.w3.org/WAI/standards-guidelines/wcag/new-in-22/, https://web.dev/articles/vitals, https://web.dev/articles/maskable-icon; `docs/10-accessibility-performance-testing-analytics.md` §3.1, §4, `docs/02-pwa-mdn.md` §3.1, `docs/agent-brains.md` (Sable, Wren)
