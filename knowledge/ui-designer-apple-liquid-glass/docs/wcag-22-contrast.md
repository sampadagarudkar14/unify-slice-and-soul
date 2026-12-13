Source: https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html (retrieved 2026-12-13)
Source: https://www.w3.org/WAI/standards-guidelines/wcag/new-in-22/ (retrieved 2026-12-13)

# WCAG 2.2: contrast rules and the exact formula

## SC 1.4.3 Contrast (Minimum), Level AA (VERIFIED, quoted)
"The visual presentation of text and images of text has a contrast ratio of at least 4.5:1, except for the following:"
- **Large Text:** large-scale text has at least **3:1**.
- **Incidental:** inactive UI components, pure decoration, invisible text, or text inside a picture with significant other content: no requirement.
- **Logotypes:** no requirement.

**Large scale** = at least 18 point, or 14 point bold. The Understanding page notes 14 and 18 point are roughly 1.2em and 1.5em of a 16px default (18.66px bold / 24px regular).

## Formulas (VERIFIED, definitions on the same page)
- **Contrast ratio** = (L1 + 0.05) / (L2 + 0.05), L1 = relative luminance of the lighter colour, L2 of the darker.
- **Relative luminance** (sRGB): L = 0.2126 R + 0.7152 G + 0.0722 B, where for each channel c = C8bit / 255, and
  - if c <= 0.04045 then c / 12.92, else ((c + 0.055) / 1.055) ^ 2.4.
- Note from W3C: before May 2021 the threshold was 0.03928; the change "has no practical effect".
- Failure F83: background images that do not give enough contrast with text. This is the risk with glass over photos.

## Other WCAG 2.2 facts Sable uses (VERIFIED, What's New in WCAG 2.2)
- WCAG 2.2 became a W3C Recommendation on 5 October 2023 and adds 9 success criteria.
- 2.5.8 Target Size (Minimum), AA: pointer targets at least 24 by 24 CSS px, with spacing/equivalent/inline/user-agent/essential exceptions.
- 2.4.11 Focus Not Obscured (Minimum), AA: a focused component is not entirely hidden by author content (for example a sticky glass cart bar).
- 2.4.13 Focus Appearance is AAA (2 CSS px perimeter, 3:1 change contrast): our design target, not a requirement.

## Not verified this session
- SC 1.4.11 Non-text Contrast (3:1 for UI boundaries and focus indicators) was not re-read; we test focus rings at 3:1 as a target (also flagged in `docs/10`).

## How Unify uses this (PROPOSED)
- `../examples/contrast.test.mjs` implements exactly the formula above and checks every token pair at 4.5:1, including glass tints alpha-composited over a pure black and a pure white backdrop. Because luminance rises with every channel, those two backdrops are the true worst cases for dark and light text.
