Source: https://developer.apple.com/design/human-interface-guidelines/onboarding (retrieved 2026-12-13)
Source: https://developer.apple.com/design/human-interface-guidelines/managing-accounts (retrieved 2026-12-13)

# Apple HIG: Onboarding and managing accounts (sign-in)

## Onboarding (VERIFIED; change log latest: June 10, 2024)
- Ideally people understand the app by using it; if onboarding is needed make it "fast, fun, and optional". It happens after launch, not during it.
- "Teach through interactivity." Prefer context-specific tips near the relevant UI over one long flow.
- A required onboarding flow must be brief and not demand memorisation. A tutorial should be optional, not shown again once skipped, and findable later in help/account/settings.
- "Postpone nonessential setup flows or customization steps"; provide reasonable defaults.
- Ask for permission to private data when people first use the feature that needs it (or in onboarding only if the app cannot work without it), explaining why.
- "Prefer letting people experience your app or game before prompting them for ratings or purchases."

## Managing accounts (VERIFIED)
- "Ask people to create an account only if your core functionality requires it."
- "Explain the benefits of creating an account and how to sign up" in the sign-in view.
- **"Delay sign-in for as long as possible."** Apple's example: a shopping app lets people browse freely and asks for sign-in only at purchase.
- If you don't use Sign in with Apple, prefer passkeys; if passwords remain, augment them with two-factor authentication.
- "Always identify the authentication method you offer" (for example "Sign In with Face ID", not just "Sign In"). Refer only to methods available on this device.
- "Avoid using the term passcode" for account authentication.
- Account deletion: if people can create an account in the app they must be able to delete it (not only deactivate), with a clear, easy-to-find path; tell them when deletion completes.

## Applied to Unify (PROPOSED)
- Browse menu, see prices and weather-aware suggestions **without** an account. Ask to sign in at checkout, when saving favourites, and for Rewards, with a one-line benefit ("Sign in to reorder in one tap and earn points").
- Sign-in methods follow DR-03 (Supabase email/password + **Continue with Google**). Buttons name the method: "Continue with Google", "Sign in with email".
- Sign in with Apple and passkeys are **not** in the current decisions (DR-03). Flag as an owner decision; Apple recommends them for native apps, and their availability for our Supabase web setup is **Not verified** here.
- No onboarding carousel. Use contextual tips (e.g. first time on Orders: "Tap Reorder to repeat a past order").
- Account screen includes "Delete account" (Apple pattern; legal requirement for Unify **Not verified**).
