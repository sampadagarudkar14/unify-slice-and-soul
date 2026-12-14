# knowledge/ui-designer-apple-liquid-glass (Sable)

Sable owns the look of Unify: an Apple Liquid Glass-inspired visual system in Slice & Soul's forest green, cream and gold (DR-15), with contrast she never compromises. Read this folder before answering and prefer it over memory.

**Ground rule:** Liquid Glass is Apple's native-platform material (SwiftUI, UIKit, AppKit). There is no Apple web API for it. Anything we build in CSS is our design interpretation and is labelled **PROPOSED**.

| Read | When |
|---|---|
| `docs/apple-hig-materials-liquid-glass.md` | Any glass surface, tab bar, cart bar or sheet; deciding where glass is allowed (functional layer only). |
| `docs/apple-hig-color-typography-dark-mode.md` | Choosing colours, type sizes and weights, dark mode and increased-contrast variants. |
| `docs/apple-hig-accessibility-visual.md` | Contrast table Apple uses, control sizes (44pt), reduce motion and reduce transparency. |
| `docs/wcag-22-contrast.md` | The exact WCAG 2.2 contrast formula and thresholds; target size and focus rules. |
| `docs/mdn-css-glass-and-preferences.md` | Writing the CSS: `backdrop-filter`, `prefers-reduced-transparency` (no Safari support), `prefers-contrast`, browser support caveats. |
| `src/styles/tokens.css` (repo) + `.claude/skills/slice-and-soul-design-system/tokens.md` | **The approved brand tokens (DR-15)** and their measured ratios; tested in `tests/unit/tokens-pwa.test.ts`. |
| `examples/slice-and-soul-tokens.css` | The earlier brick-red teaching example: use it for the glass-fallback and contrast-test **method**, not for brand colours. |
| `examples/contrast.test.mjs` + `examples/README.md` | Before changing any colour: edit the tokens, rerun the test, update the ratio table. |

Related project files: `docs/10-accessibility-performance-testing-analytics.md` (WCAG 2.2 AA target, performance budget), `docs/02-pwa-mdn.md` (`theme_color` in the manifest), `docs/decisions.md`.

Open points for the owner: final brand colours and logo (the palette here is a proposal), and whether a published accessibility statement is wanted (doc 10, decision 1).
