# Slice & Soul tokens with contrast ratios (DR-15: forest green, cream, gold)

Values copied from `src/styles/tokens.css` (the source of truth). Ratios computed with the WCAG 2.x relative-luminance formula (https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html) on 2026-12-14, the same way `tests/unit/tokens-pwa.test.ts` computes them. Thresholds: 4.5:1 normal text, 3:1 large text and UI boundaries. If a value here disagrees with `tokens.css`, the CSS and its test win; update this file.

## Primitives
| Primitive | Light | Dark | Name / use |
|---|---|---|---|
| `bg` | `#FAF6EC` | `#0F1A14` | Cream / deep forest background |
| `surface` | `#FFFFFF` | `#17251D` | Cards, forms, glass fallback |
| `surface-2` | `#F2EBDA` | `#1F3127` | Deeper cream / grouped sections |
| `text` | `#14241B` | `#F3EEDF` | Near-black forest / cream text |
| `text-secondary` | `#46584C` | `#C5CCB9` | Secondary text |
| `brand` | `#1E5631` | `#9BD3A8` | Forest green (light: buttons + links; dark: links) |
| `brand-strong` | `#143D22` | — | Pressed (light) |
| `on-brand` | `#FFFFFF` | — | Label on forest green |
| `button` / `on-button` | — | `#2E7D46` / `#FFFFFF` | Button fill on dark |
| `gold` | `#C9A227` | `#E3C766` | Gold fill / decoration |
| `gold-text` | `#7A5C00` | `#E3C766` | Gold used as text |
| `on-gold` | `#14241B` | `#14241B` | Text on gold fill |
| `danger` | `#A1261B` | `#FFB4A9` | Errors |
| `focus` | `#0B57D0` | `#8AB4F8` | Focus ring |
| `border` | `#7A8B7F` | `#6F8577` | Input borders |
| `glass-tint` | `rgb(250 246 236 / 0.88)` | `rgb(23 37 29 / 0.88)` | Glass background |

## Measured pairs, light
| Foreground on background | Ratio | Allowed for |
|---|---|---|
| text on bg / surface / surface-2 | 14.99 / 16.18 / 13.61 | All text |
| text-secondary on bg / surface / surface-2 | 7.05 / 7.61 / 6.40 | All text |
| brand on bg / surface / surface-2 | 8.01 / 8.64 / 7.27 | Text, links |
| on-brand on brand | 8.64 | Primary button label |
| on-brand on brand-strong | 12.21 | Pressed button label |
| gold-text on bg | 5.79 | Gold text |
| on-gold on gold | 6.69 | Gold button label |
| danger on bg / surface-2 | 6.93 / 6.29 | Error text |
| border on bg / surface | 3.34 / 3.60 | Input boundary (UI, 3:1) |
| focus on bg | 5.92 | Focus ring (UI) |
| gold on bg | **2.24** | **Fails.** Decoration or fill only, never text or a required boundary |
| text on glass over pure black / pure white | 11.42 / 15.13 | Text on glass |

## Measured pairs, dark
| Foreground on background | Ratio | Allowed for |
|---|---|---|
| text on bg / surface / surface-2 | 15.37 / 13.73 / 11.86 | All text |
| text-secondary on bg / surface / surface-2 | 10.79 / 9.64 / 8.33 | All text |
| brand on bg / surface / surface-2 | 10.42 / 9.31 / 8.04 | Links |
| on-button on button | 5.07 | Button label |
| gold-text on bg | 10.72 | Gold text |
| on-gold on gold | 9.73 | Gold button label |
| danger on bg / surface-2 | 10.49 / 8.09 | Error text |
| border on bg / surface | 4.50 / 4.02 | Input boundary |
| focus on bg | 8.46 | Focus ring |
| text on glass over pure black / pure white | 14.40 / 9.47 | Text on glass |

Dark `brand` (`#9BD3A8`) is a link colour; white on it would fail, so dark buttons use `button` `#2E7D46` (5.07:1, the tightest passing pair; do not lighten it).
