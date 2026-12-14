# Sable's worked examples

| File | What it shows |
|---|---|
| `slice-and-soul-tokens.css` | Teaching example (superseded palette): the earlier warm brick-oven palette (light, dark, increased contrast), a `.glass` surface that is opaque by default, translucent only behind `@supports (backdrop-filter …)`, and opaque again for `prefers-reduced-transparency: reduce` and `prefers-contrast: more`. Liquid Glass is Apple's native material; this CSS is our web approximation, not an Apple API. |
| `contrast.test.mjs` | Reads the `--ss-*` primitives from the CSS file and computes WCAG 2.2 contrast ratios with the W3C relative-luminance formula. Asserts >= 4.5:1 for every normal-text pair (opaque surfaces and the glass fallback), >= 4.5:1 for text on each glass tint alpha-composited over the worst-case backdrop (pure black for dark text, pure white for light text), >= 3:1 for focus rings, and checks the fallback rules exist in the right order. |

## Run record (real run)
- Command (from the repository root): `node --test knowledge/ui-designer-apple-liquid-glass/examples/*.test.mjs`
- Date: 2026-12-13 (22:33 UTC), Node v22.23.5, built-ins only, no network.
- Result: **44 tests, 44 pass, 0 fail** (0 cancelled, 0 skipped).
- Note: passing the folder path alone (`node --test knowledge/.../examples/`) fails on Node 22 with "Cannot find module"; pass the file glob as above.

## How the palette was iterated
The first draft used a glass tint at 0.72 opacity. Over a pure black backdrop, secondary text (#6B4A3A) on the light glass measured **3.78:1**, and over pure white the dark-theme secondary text measured **3.40:1**: both fail. Raising the tint to 0.80 still failed (4.49:1 dark secondary); 0.88 passes everything, so the tokens use 0.88. The dark button was also changed from #B8432A (4.68:1 with #F6EDE3, too thin a margin) to #A83D25 (5.40:1).

## Key ratios from the final palette
| Pair | Ratio |
|---|---|
| Light text #2B1A12 on light glass over black (composite #E0DAD2) | 12.01:1 |
| Light secondary #6B4A3A on light glass over black | 5.68:1 |
| Light brand #A63A1F on light glass over black | 4.66:1 (lowest light pair; keep brand text on glass to short labels) |
| Dark text #F6EDE3 on dark glass over white (composite #443831) | 9.78:1 |
| Dark secondary #CDB8A6 on dark glass over white | 5.93:1 |
| Dark brand #F0896A on dark glass over white | 4.58:1 (lowest pair overall) |
| White on brick button #A63A1F | 6.47:1 |
| #F6EDE3 on dark button #A83D25 | 5.40:1 |
| Focus ring #1D5FBF on #FBF5EC / #8AB4F8 on #261A13 | 5.63:1 / 8.04:1 |

## Limits
- The test proves token arithmetic only. Real rendering (blur, saturate, anti-aliasing, photos under the bar) still needs a manual check on an iPhone and an Android phone, plus an axe scan (QA's job).
- The `@media` / `@supports` behaviour was not run in a browser here; it is checked only by text pattern in the test.

## Conflict to flag (not resolved silently)
The shared skill `.claude/skills/slice-and-soul-design-system/` (written in parallel) proposes slightly different hex values and a glass tint `rgb(251 244 234 / 0.78)`, measured against "a dark pizza photo". Measured with this test's formula over a **pure black** backdrop, that tint gives 9.14:1 for #221C18 text but **4.12:1** for muted #5C524B and **3.67:1** for brand #9E3B26 (fail). Over real photos it may pass. Sable should pick one palette and one worst-case rule (pure black/white here, or a measured photo); the orchestrator routes this to `agent-builder` to align the skill and this example.

**Resolved 2026-12-13 (agent-builder):** the skill now uses glass opacity 0.88, with the rule "never below 0.88; worst case pure black/white backdrop", and names `slice-and-soul-tokens.css` (checked by `contrast.test.mjs`) as the source of truth for token values. The final brand palette is still an owner decision.

**Superseded 2026-12-14 (agent-builder):** the owner chose forest green, cream and gold (DR-15). The brand tokens now live in `src/styles/tokens.css`, tested by `tests/unit/tokens-pwa.test.ts` with the same formula and the same pure black/white worst case. This folder's CSS and ratios stay as a worked example of the method only.
