Source: https://developer.apple.com/design/human-interface-guidelines/layout (retrieved 2026-12-13)
Source: https://developer.apple.com/design/human-interface-guidelines/tab-bars (retrieved 2026-12-13)

# Apple HIG: Layout and tab bars (navigation)

## Layout (VERIFIED, Apple HIG Layout)
- "Order content by relative importance": most important items near the top and leading side.
- Align elements; use indentation for hierarchy; group related items with space, containers or separators.
- "Use progressive disclosure to make layouts cleaner and easier to interact with."
- "Differentiate controls from content": use Liquid Glass and a scroll edge effect for controls instead of a solid bar background (native apps).
- "Design a layout that adapts gracefully and consistently" by respecting safe areas, margins and guides. "Be prepared for text-size changes" (Dynamic Type).
- "Determine layout based on size classes, not device type or orientation." "Keep functionality the same as size classes change." Larger spaces can switch a tab bar to a sidebar.
- A **safe area** is the part of the window not covered by hardware features or bars (tab bar, status bar, Dynamic Island). "Respecting the safe area is essential."

## Tab bars (VERIFIED, Apple HIG Tab bars; change log latest: June 8, 2026)
- "Use a tab bar to support navigation, not to provide actions." Actions go in a toolbar.
- "Make sure the tab bar is visible when people navigate to different sections of your app." Exception: a modal covering it.
- Fewer tabs are easier; "Avoid overflow tabs" (the More tab hides content).
- "Don't disable or hide tab bar buttons, even when their content is unavailable." If a section is empty, explain why.
- "Include tab labels"; single words when possible. Prefer filled symbols.
- Badges only for critical information.
- On iOS the tab bar "floats above content at the bottom of the screen" on a Liquid Glass background. If people can customise tabs, keep a default of **five or fewer** (iPadOS guidance).

## Applied to Unify (PROPOSED)
- Customer tab bar, 4 tabs, one-word labels + icons: **Menu**, **Orders**, **Rewards**, **Account**. The cart is not a tab (it is an action); it is a sticky cart bar above the tab bar that appears when the cart is non-empty.
- The **Agents** entry is not a customer tab. It appears only for a signed-in `super_admin`, inside Account (or as a fifth tab for that role only). Rule from the HIG applied: a tab that exists is never shown disabled; non-admins never see it at all, and a direct visit to `/agents` shows a clear "no access" screen (see `../examples/signin-and-agents-access-flow.md`).
- PWA in standalone mode: pad the tab bar and cart bar with `env(safe-area-inset-bottom)` and add `scroll-padding-bottom` equal to both bars' height so focused items are never hidden (WCAG 2.4.11; `docs/10` §3.1–3.2).
- Not verified: Apple gives no web-specific tab bar height; we use a 49px-plus-safe-area bar as a PROPOSED value to be checked on device.
