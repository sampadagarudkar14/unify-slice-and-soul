# Slice & Soul tokens with contrast ratios (PROPOSED)

Ratios computed with the WCAG 2.x relative-luminance formula (https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html) on 2026-12-13. Re-check every new pair the same way before use. Thresholds: 4.5:1 normal text, 3:1 large text and UI boundaries.

## Light palette
| Token | Hex | Name |
|---|---|---|
| `--color-bg` | `#FBF4EA` | Crust cream |
| `--color-surface` | `#FFFFFF` | Mozzarella white |
| `--color-surface-alt` | `#F3E6D3` | Dough |
| `--color-text` | `#221C18` | Charcoal |
| `--color-text-muted` | `#5C524B` | Ash |
| `--color-brand` | `#9E3B26` | Brick |
| `--color-brand-strong` | `#7F2C1B` | Deep brick |
| `--color-tomato` | `#C8402B` | Tomato |
| `--color-accent` | `#2F6B3A` | Basil |
| `--color-ember` | `#E39B3B` | Ember |
| `--color-danger` | `#B3261E` | Error red |

## Measured pairs (light)
| Foreground on background | Ratio | Allowed for |
|---|---|---|
| Charcoal on crust | 15.42 | All text |
| Charcoal on white | 16.84 | All text |
| Charcoal on dough | 13.69 | All text |
| Ash on crust | 6.96 | All text |
| Ash on white | 7.60 | All text |
| Ash on dough | 6.18 | All text |
| Brick on crust | 6.19 | Text, links |
| Brick on white | 6.76 | Text, links |
| Brick on dough | 5.49 | Text, links |
| White on brick | 6.76 | Primary button label |
| White on deep brick | 9.22 | Pressed button label |
| Crust on deep brick | 8.44 | Text |
| White on tomato / tomato on white | 4.97 | Text (just above 4.5; avoid small sizes) |
| Basil on crust | 5.85 | Text, success |
| White on basil | 6.39 | Button label |
| Error red on crust | 5.99 | Error text |
| Error red on white | 6.54 | Error text |
| Ember on crust | **2.13** | **Fails.** Decoration only, never text or a required boundary |
| Ember on charcoal | 7.23 | Text on dark |

## Dark palette (draft, verify before shipping)
| Token | Hex |
|---|---|
| `--color-bg` | `#16120F` |
| `--color-text` | `#F7EFE4` |
| `--color-text-muted` | `#BFB3A8` |
| `--color-ember` (accent text) | `#F0B261` |

| Pair | Ratio |
|---|---|
| Cream text on dark bg | 16.34 |
| Muted on dark bg | 9.07 |
| Ember on dark bg | 9.97 |

Brand red and basil on the dark background have not been measured yet; Sable picks lighter variants and records their ratios here.
