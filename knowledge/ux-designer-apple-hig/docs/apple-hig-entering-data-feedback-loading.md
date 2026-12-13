Source: https://developer.apple.com/design/human-interface-guidelines/entering-data (retrieved 2026-12-13)
Source: https://developer.apple.com/design/human-interface-guidelines/feedback (retrieved 2026-12-13)
Source: https://developer.apple.com/design/human-interface-guidelines/loading (retrieved 2026-12-13)

# Apple HIG: Entering data, feedback and loading

## Entering data (VERIFIED)
- Pre-gather information and support all input methods.
- "Get information from the system whenever possible" instead of asking.
- "Be clear about the data you need": a label like "Email" or a prompt like "username@company.com"; prefill sensible defaults.
- Use a secure field for sensitive data. **"Never prepopulate a password field."**
- "When possible, offer choices instead of requiring text entry" (pickers, menus).
- Let people paste (and drag and drop) data.
- "Dynamically validate field values" and give feedback as soon as a problem is detected.
- Make it clear that required data must be entered before continuing (e.g. enable Continue only after required fields are filled).

## Feedback (VERIFIED)
- "Make sure all feedback is accessible": combine colour, text, sound and haptics so it reaches people with the sound off or using VoiceOver.
- Put status feedback near the items it describes.
- Use alerts only for critical, ideally actionable information.
- Warn before unexpected, irreversible data loss, but not when loss is the expected result.
- Confirm significant completed actions (Apple's example: a successful Apple Pay transaction).
- "Show people when a command can't be carried out and help them understand why."

## Loading (VERIFIED; change log latest: June 9, 2025)
- "Show something as soon as possible": placeholders instead of a blank screen.
- Let people do other things while content loads.
- Use a determinate progress indicator when duration is known, indeterminate when not.

## Applied to Unify (PROPOSED)
- Checkout: `autocomplete` on name, tel, email, street-address; saved address offered as a choice (also WCAG 3.3.7 Redundant Entry). Size and toppings are pickers/toggles, never free text.
- Errors appear inline under the field, linked with `aria-describedby`, with text and an icon, not colour alone.
- Order placed: a confirmation screen with order number, ETA and an `aria-live="polite"` status; Open-Meteo attribution shown if the ETA mentions weather (CLAUDE.md rule 5).
- Menu and AI suggestions load with skeleton cards; the static menu shows first and AI suggestions slot in later so a slow Claude call never blocks ordering.
- "Remove item" from cart has Undo instead of a confirmation alert (loss is expected and reversible).
