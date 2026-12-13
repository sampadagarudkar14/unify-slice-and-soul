Source: https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Properties/backdrop-filter (retrieved 2026-12-13)
Source: https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/At-rules/@media/prefers-reduced-transparency (retrieved 2026-12-13)
Source: https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/At-rules/@media/prefers-contrast (retrieved 2026-12-13)

# MDN: the CSS we use to approximate glass, and the user-preference queries

## `backdrop-filter` (VERIFIED, MDN)
- Applies filters such as `blur()` and `saturate()` to the area **behind** an element; the element or its background must be transparent or partly transparent to see it.
- Baseline 2024 ("Newly available", works across latest browsers since September 2024).
- Compat table (unprefixed, full support): Chrome 76, Edge 79, Firefox 103, Opera 63, **Safari 18 and Safari on iOS 18**, Chrome Android 76, Samsung Internet 12.
- **Backdrop root:** the effect only reaches back to the nearest backdrop-root ancestor. A parent with `opacity < 1`, `filter`, `will-change: opacity` and similar becomes a backdrop root, so the blur "appears to have no visible effect". Keep glass bars as direct children of the page, not inside faded containers.
- Not verified: the exact older Safari versions that need the `-webkit-backdrop-filter` prefix (MDN marks Safari with an implementation note we did not expand). We keep the prefixed declaration as a harmless fallback.

## `prefers-reduced-transparency` (VERIFIED, MDN)
- Values: `no-preference`, `reduce`. **Experimental and not Baseline.**
- Support: Chrome/Edge 118, Opera 104, Chrome Android 118, Samsung Internet 25. **No support in Safari, Safari on iOS, WebView on iOS or Firefox** (Firefox 113 behind a flag).
- OS settings it reads: Windows Transparency effects; macOS Reduce transparency; iOS Settings > Accessibility > Display & Text Size > Reduce Transparency.
- Consequence for Unify: an iPhone user who turns on Reduce Transparency is **not** detected in Safari. Our translucent tint must already pass contrast on its own (it does at 0.88 opacity, worst case 4.58:1), and the opaque fallback is the default before `@supports` enhancement.

## `prefers-contrast` (VERIFIED, MDN)
- Values: `no-preference`, `more`, `less`, `custom` (`custom` matches users of `forced-colors: active`).
- Baseline, widely available since May 2022: Chrome 96, Firefox 101, Safari 14.1, Safari on iOS 14.5, Samsung Internet 17 (no Opera Android).

## Pattern (PROPOSED, used in `../examples/slice-and-soul-tokens.css`)
1. Opaque `.glass` by default.
2. `@supports (backdrop-filter …) or (-webkit-backdrop-filter …)` adds the translucent tint and blur.
3. `@media (prefers-reduced-transparency: reduce)` and `@media (prefers-contrast: more)` come later in the file and restore the opaque surface.
