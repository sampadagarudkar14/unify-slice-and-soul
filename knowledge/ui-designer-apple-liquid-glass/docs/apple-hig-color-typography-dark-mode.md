Source: https://developer.apple.com/design/human-interface-guidelines/color (retrieved 2026-12-13)
Source: https://developer.apple.com/design/human-interface-guidelines/typography (retrieved 2026-12-13)
Source: https://developer.apple.com/design/human-interface-guidelines/dark-mode (retrieved 2026-12-13)

# Apple HIG: Color, Typography and Dark Mode

## Color (VERIFIED, Apple HIG Color)
- "Avoid using the same color to mean different things." If brand colour marks interactive elements, don't use it for non-interactive text.
- "Make sure all your app's colors work well in light, dark, and increased contrast contexts." For a custom colour, supply light and dark variants **and an increased-contrast option for each**. "Even if your app ships in a single appearance mode, provide both light and dark colors to support Liquid Glass adaptivity."
- "Avoid relying solely on color to differentiate between objects, indicate interactivity, or communicate essential information."
- **Liquid Glass color:** by default the glass "has no inherent color" and takes colour from what is behind it. "Apply color sparingly"; to emphasise a primary action, "apply color to the background rather than to symbols or text"; "Refrain from adding color to the background of multiple controls." Over colourful content, prefer a monochromatic tab bar or an accent with enough differentiation. Make sure the resting state (top of a scroll view) stays legible.
- Avoid hard-coding Apple system colour values; they can change between releases (native apps). On the web we define our own tokens instead.

## Typography (VERIFIED, Apple HIG Typography; page change log latest: December 16, 2025)
- iOS/iPadOS default text size **17 pt**, minimum **11 pt**.
- "In general, avoid light font weights" (prefer Regular, Medium, Semibold, Bold; avoid Ultralight, Thin, Light).
- "Minimize the number of typefaces you use."
- Support Dynamic Type: layouts adapt to all sizes, keep truncation to a minimum, consider stacked layouts at large sizes, keep the hierarchy stable.
- iOS "Large (default)" Dynamic Type sizes in points: Large Title 34, Title 1 28, Title 2 22, Title 3 20, Headline 17 semibold, Body 17, Callout 16, Subhead 15, Footnote 13, Caption 1 12, Caption 2 11.
- SF Pro is the iOS system font.

## Dark Mode (VERIFIED, Apple HIG Dark Mode)
- "Avoid offering an app-specific appearance setting." Respect the system setting (on the web: `prefers-color-scheme`).
- Dark colours "aren't necessarily inversions of their light counterparts".
- "At a minimum, make sure the contrast ratio between colors is no lower than 4.5:1. For custom foreground and background colors, strive for a contrast ratio of 7:1, especially in small text."
- Test with Increase Contrast and Reduce Transparency on, separately and together.
- iOS dark mode uses **base** (dimmer) and **elevated** (brighter) background sets so foreground layers advance.

## Applied to Slice & Soul (PROPOSED)
- Web font stack `system-ui, -apple-system, …` so iPhones render SF Pro; no extra web-font download for body text (helps LCP, see `docs/10`).
- Body 17px, captions never below 11px; weights 400 and 600 only.
- Dark theme surface (#261A13) is lighter than the page (#1A120D), copying Apple's base/elevated idea.
- Primary and secondary text pairs exceed 7:1 in both themes; brand-on-glass pairs only just pass 4.5:1, so brand-coloured text on glass is limited to short labels (see the example README for ratios).
- Not verified: how iOS Safari maps the "Bold Text" accessibility setting into web pages.
