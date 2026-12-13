Source: https://www.w3.org/WAI/standards-guidelines/wcag/new-in-22/ (retrieved 2026-12-13)

# WCAG 2.2: the new criteria that shape Unify's flows

WCAG 2.2 became a W3C Recommendation on 5 October 2023. It adds 9 success criteria to 2.1, and 4.1.1 Parsing is obsolete and removed (VERIFIED).

| SC | Level | Rule (VERIFIED, from W3C text) | Where it bites in Unify (PROPOSED) |
|---|---|---|---|
| 2.4.11 Focus Not Obscured (Minimum) | AA | When a component receives keyboard focus it is "not entirely hidden due to author-created content". W3C's problem example is a sticky footer banner. | Sticky cart bar and floating tab bar. Use `scroll-padding-bottom` and safe-area padding. |
| 2.5.7 Dragging Movements | AA | Anything done by dragging can be done with a single pointer without dragging, unless essential. | Pizza builder: tap to toggle toppings; reorder favourites with up/down buttons. |
| 2.5.8 Target Size (Minimum) | AA | Pointer targets at least **24 by 24 CSS pixels**, except spacing (24px circles don't intersect), equivalent control, inline text, user-agent control, essential. | We go further: 44px minimum (Apple iOS default control size). |
| 3.2.6 Consistent Help | A | Help mechanisms repeated across pages (human contact details or mechanism, self-help, fully automated contact) appear "in the same relative order". | "Help" (AI assistant + phone number) sits in the same place on every screen, e.g. Account > Help and a fixed header icon. |
| 3.3.7 Redundant Entry | A | Information already entered or provided in the same process is auto-populated or selectable, except when essential, for security, or no longer valid. | Delivery address and phone carried from profile and earlier steps; "Same as last order" choice. |
| 3.3.8 Accessible Authentication (Minimum) | AA | No cognitive function test (remembering a password, solving a puzzle) in any authentication step unless there is an alternative method, a mechanism to help (W3C notes: password-manager support, copy and paste), object recognition, or personal content. W3C's "works well" example: an emailed sign-in link. | Allow paste and password managers (`autocomplete="email"`, `current-password`, `new-password`); Continue with Google is the alternative; no CAPTCHA puzzles; OTP fields accept paste. |

Also in WCAG 2.2 but AAA (design targets only): 2.4.12 Focus Not Obscured (Enhanced), 2.4.13 Focus Appearance, 3.3.9 Accessible Authentication (Enhanced).

Related existing AA rule Wren relies on: 1.4.3 Contrast (Minimum), 4.5:1 normal text (see Sable's `knowledge/ui-designer-apple-liquid-glass/docs/wcag-22-contrast.md`).

## Apple HIG accessibility points for flows (VERIFIED, https://developer.apple.com/design/human-interface-guidelines/accessibility, retrieved 2026-12-13)
- iOS default control size 44x44 pt, minimum 28x28 pt.
- Support text enlarged to at least 200 percent.
- Respect Reduce Motion: replace sliding transitions with fades.

## Not verified
- Whether Supabase's built-in email OTP / magic link is enabled in our setup: magic link is mentioned in `docs/10` but not in DR-03. Owner decision.
