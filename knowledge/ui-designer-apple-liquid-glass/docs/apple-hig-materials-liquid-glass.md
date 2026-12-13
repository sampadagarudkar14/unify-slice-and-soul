Source: https://developer.apple.com/design/human-interface-guidelines/materials (retrieved 2026-12-13)
Source: https://developer.apple.com/documentation/technologyoverviews/adopting-liquid-glass (retrieved 2026-12-13)

# Apple HIG: Materials and Liquid Glass

Page change log (Materials): "June 9, 2025 Added guidance for Liquid Glass"; "September 9, 2025 Updated guidance for Liquid Glass".

## What Liquid Glass is (VERIFIED, Apple)
- Apple platforms have two kinds of material: **Liquid Glass** and **standard materials** (blur, vibrancy, blending modes).
- Liquid Glass "forms a distinct functional layer for controls and navigation elements — like tab bars and sidebars — that floats above the content layer". Content scrolls and "peeks through" underneath while controls stay legible.
- Adopting Liquid Glass: standard SwiftUI, UIKit and AppKit components (bars, sheets, popovers, controls) adopt it automatically. Custom views use `glassEffect(_:in:)` (SwiftUI), `UIGlassEffect` (UIKit) or `NSGlassEffectView` (AppKit).

## Rules Apple gives (VERIFIED, quoted or close paraphrase)
1. **"Don't use Liquid Glass in the content layer."** Use standard materials for content such as app backgrounds. Exception: transient controls like sliders and toggles take on Liquid Glass while being used.
2. **"Use Liquid Glass effects sparingly."** Limit it to the most important functional elements; overuse distracts from content.
3. Two variants: **regular** (blurs and adjusts luminosity for legibility; use where there is a lot of text, such as alerts, sidebars, popovers) and **clear** (highly translucent; only over visually rich media).
4. For clear glass over bright content, "consider adding a dark dimming layer of 35% opacity". Not needed over dark content.
5. The variants' appearance changes with system settings: a preferred Liquid Glass look, **reduce transparency** and **increase contrast**.
6. Standard materials: "Thicker materials, which are more opaque, can provide better contrast for text and other elements with fine features." iOS keeps four standard materials: ultra-thin, thin, regular (default), thick. Avoid quaternary vibrancy labels on thin and ultra-thin materials (contrast too low).
7. Adopting Liquid Glass: reduce custom backgrounds on bars and controls; "Test your interface with a variety of display and accessibility settings" (reduce transparency, reduce motion); avoid "layering Liquid Glass elements on top of each other"; use the scroll edge effect so content scrolling under a custom bar does not hurt legibility; use rounded shapes concentric with their containers.

## What this means for Slice & Soul on the web (PROPOSED, our interpretation)
- **Liquid Glass is a native Apple material, not a web API.** There is no Apple CSS for it. On the web we approximate it with a translucent tint plus CSS `backdrop-filter: blur() saturate()`, and we always ship an opaque fallback. This is Sable's design interpretation and must be labelled PROPOSED in every deliverable.
- Glass only on the functional layer: bottom tab bar, sticky cart bar, bottom sheets, the Agents-page composer bar. Menu cards, order history and text-heavy content sit on opaque surfaces.
- Use the "regular"-style approach: a high-opacity tint (0.88 in our tokens) so text passes WCAG contrast even over a pure black or white backdrop. Our "clear" equivalent is only for icon-only controls over food photos, with a 35% dark scrim as Apple suggests.
- Brand colour goes on the background of the primary action (Apple: "apply color to the background rather than to symbols or text"), never on several controls at once.
- See `../examples/slice-and-soul-tokens.css` and `../examples/contrast.test.mjs`.

## Not verified
- Apple publishes no numeric blur radius, tint opacity or saturation for Liquid Glass. Our 20px blur, 160% saturate and 0.88 tint are our own values, to be tuned on real iPhones and Android phones.
