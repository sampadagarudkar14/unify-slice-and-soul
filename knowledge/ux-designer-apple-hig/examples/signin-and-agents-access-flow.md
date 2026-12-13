# Flow spec: sign-in and Agents-page access

Status: PROPOSED (worked example for Wren). Sources: `../docs/apple-hig-onboarding-and-accounts.md`, `../docs/apple-hig-entering-data-feedback-loading.md`, `../docs/wcag-22-new-aa-criteria.md`; project decisions DR-03 (Supabase email/password + Continue with Google, one `super_admin`) in `docs/decisions.md`; `docs/06-supabase-auth.md`; `docs/09-security.md` (server returns 403 to non-admins and logs it); CLAUDE.md rule 4.

## Principles
1. Sign-in is delayed until needed (HIG): browsing, menu and weather suggestions work signed out.
2. Buttons name the method: **Continue with Google**, **Sign in with email** (HIG: identify the authentication method).
3. No cognitive test without help (WCAG 3.3.8): paste allowed everywhere, password-manager autocomplete, Google as alternative, no CAPTCHA puzzle.
4. The UI hides the Agents entry from non-admins, but **the server decides** access on every request (role checked in the database by the Netlify Function; UI state is never trusted).

## Screen A: Sign-in sheet
```
┌──────────────────────────────────────┐
│ Sign in to Slice & Soul              │  <h1>, focus lands here
│ Reorder in one tap and earn points.  │  benefit line (HIG)
│                                      │
│ [ G  Continue with Google ]          │  44px+, full width
│ ─────────── or ───────────           │
│ Email                                │  <label for>, autocomplete="email",
│ [ you@example.com            ]       │  inputmode="email"
│ Password                             │  autocomplete="current-password",
│ [ ••••••••          ] [Show]         │  paste allowed, Show toggle
│ [ Sign in with email ]               │
│ Forgot password?   Create account    │
│ Help                                 │  same relative position as every screen (3.2.6)
└──────────────────────────────────────┘
```
Annotations:
- Password field is never prefilled by the app (HIG Entering data); the browser's password manager may fill it.
- Validation on blur: "Enter an email like name@example.com", shown under the field, linked by `aria-describedby`, text + icon.
- Wrong credentials: one generic message "Email or password is incorrect" (does not reveal which; security), focus moves to the message.
- Rate-limited by Supabase (30 sign-in requests per 5 minutes per IP, `docs/06`): message "Too many attempts. Try again in a few minutes."
- Create account uses `autocomplete="new-password"`; email confirmation required; the confirmation screen says where the email went and offers "Resend" (Supabase: 60-second gap between sends, `docs/06`).

## Screen B: Continue with Google
1. Tap **Continue with Google** → Google's consent page (outside our control) → redirect back to the allowed redirect URL (`docs/06` §2.7).
2. Back in Unify: a loading state "Signing you in…" (HIG Loading: show something immediately), then the screen the user came from, with their basket intact (WCAG 3.3.7).
3. Cancel or error at Google: return to Screen A with "Google sign-in was cancelled. You can try again or use email." (HIG Feedback: say why).

## Screen C: Agents page access
Entry points: Account > **Agents** (visible only when the signed-in user's role claim is `super_admin`), or a typed/bookmarked URL `/agents`.

| User state | What `/agents` shows | Server behaviour |
|---|---|---|
| Signed out | Sign-in sheet with line "Sign in with the owner account to open Agents." After sign-in, continue to the role check. | Functions return 401 without a valid token. |
| Signed in, role `user` | **No access** screen (below). No agent names, no chat, no data loaded. | Every Agents function re-checks the role in the database and returns **403**; the attempt is logged (`docs/09`). |
| Signed in, `super_admin` | Agents page loads. | Role re-checked in DB on every call, including Approve. |
| Was `super_admin`, demoted or signed out elsewhere | Next action shows "Your access has changed. Sign in again." | Server checks role (and session per `docs/06` §3) so a stale token up to 1 hour old cannot approve. |

**No access screen**
```
┌──────────────────────────────────────┐
│ Agents isn't available for this      │  <h1>
│ account                              │
│ This page is only for the Slice &    │
│ Soul owner. You're signed in as      │
│ sam@example.com.                     │
│ [ Back to menu ]   Switch account    │
│ Help                                 │
└──────────────────────────────────────┘
```
- Plain language, says why (HIG Feedback), offers a way out; no error code, no hint about which accounts are admins.
- Not shown in the tab bar for non-admins; a tab that is shown is never disabled (HIG Tab bars).
- HTTP status on the page's data calls is 403; the page itself is a normal app route.

## Acceptance criteria
1. **Given** a signed-out visitor, **when** they browse the menu, **then** no sign-in prompt appears until they check out, save a favourite, open Rewards or open Agents.
2. **Given** the sign-in sheet, **when** a password manager or paste is used for email, password or a code, **then** input is accepted (no `onpaste` blocking, correct `autocomplete` tokens).
3. **Given** the user taps Continue with Google and completes Google consent, **then** they return signed in to the screen they started from with their basket unchanged.
4. **Given** a signed-in user with role `user`, **when** they open `/agents` directly, **then** they see the No access screen, no agent data is fetched successfully, and every Agents function call returns 403 and is logged.
5. **Given** a signed-in user with role `user`, **when** they view Account or the tab bar, **then** no Agents entry is visible.
6. **Given** the `super_admin`, **when** they open Agents, **then** the page loads and each server call verifies the role in the database (verified by an integration test with a demoted account and a still-valid token).
7. All buttons ≥ 44px; every error is text + icon and announced; focus order is heading → Google → email → password → submit → links → Help.

## Decisions for the owner (flagged, not made here)
- Add a passwordless option (email magic link / OTP or passkeys)? WCAG 3.3.8 is already met with paste + password managers + Google, but W3C cites email links as "works well" (`docs/10` proposes it; DR-03 does not include it).
- Show the Agents entry as a fifth tab for the `super_admin` or keep it inside Account?
- Note a conflict to resolve: DR-03 puts the role in a `profiles.role` column; `docs/06` recommends a separate `user_roles` table or a column guard because users can update their own profile row. Owned by Dax (supabase-auth-engineer) and Ingrid (security-engineer).
