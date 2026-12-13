Source: https://www.w3.org/WAI/standards-guidelines/wcag/new-in-22/ (retrieved 2026-12-13)
Source: https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html (facts carried from docs/10 §2.1, verified there on 2026-12-13; not re-read for this note)

# WCAG 2.2 AA: what Unify tests

- WCAG 2.2 became a W3C Recommendation on **5 October 2023**, with **9 new success criteria** over 2.1. **4.1.1 Parsing is obsolete and removed.**

## New criteria at A/AA (the ones that bind Unify)
| SC | Level | Rule (W3C wording, shortened) | How QA checks it |
|---|---|---|---|
| 2.4.11 Focus Not Obscured (Minimum) | AA | A focused component is not *entirely* hidden by author content (e.g. sticky footer). | Tab through checkout; assert the focused element's box is not fully covered by the sticky cart bar. |
| 2.5.7 Dragging Movements | AA | Any drag action also works with a single pointer without dragging. | Pizza builder works with taps only. |
| 2.5.8 Target Size (Minimum) | AA | Targets at least **24 x 24 CSS px**, unless spacing (24 px circles don't overlap), equivalent control, inline, user-agent control or essential. | Measure bounding boxes of buttons (Unify design target is 44 px). |
| 3.2.6 Consistent Help | A | Help mechanisms repeated across pages (contact, self-help, chatbot) stay in the same relative order. | AI assistant/help entry in the same place on every screen. |
| 3.3.7 Redundant Entry | A | Information already entered in the same process is auto-filled or selectable (exceptions: essential, security, no longer valid). | Address reused at checkout. |
| 3.3.8 Accessible Authentication (Minimum) | AA | No cognitive function test in any login step unless an alternative or helping mechanism exists; password managers and copy-paste count. | Paste allowed in password/OTP fields; no puzzle CAPTCHA; Google sign-in alternative. |
AAA (not required, useful targets): 2.4.12 Focus Not Obscured (Enhanced), 2.4.13 Focus Appearance (2 CSS px perimeter, 3:1), 3.3.9 Accessible Authentication (Enhanced).

## Carried over from 2.1 (still required)
- 1.4.3 Contrast (Minimum) AA: **4.5:1** normal text, **3:1** large text.
- 1.4.11 Non-text Contrast (3:1) — **not re-read** this session; confirm in https://www.w3.org/TR/WCAG22/.
