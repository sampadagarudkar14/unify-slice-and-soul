# knowledge/supabase-auth-engineer (Dax)

Read this folder before answering. Prefer it over memory, and cite the source line at the top of each note. Anything marked **Not verified** must be checked first.

| Read | When |
|---|---|
| `docs/profiles-rls-and-roles.md` | Any table, RLS policy, the `role` column, the single `super_admin`, or "should this use a token claim?" |
| `docs/api-keys-and-jwt-verification.md` | Choosing a key, putting a key in an env var, or checking a token inside a Netlify Function. |
| `docs/email-password-smtp-and-rate-limits.md` | Email/password sign-up, confirmation, password reset, SMTP, Site URL, or a 429 from Auth. |
| `docs/google-login.md` | Continue with Google: Google console settings, callback URL, `signInWithOAuth`. |
| `docs/professor-directory-login-guides.md` | Matching the course's Email Login / Google Login tutorials, and where Unify deliberately differs. |
| `examples/01-profiles-migration/` | Template for the profiles migration and the owner's promote script; re-run `rls-checks.sql` after any change. |
| `examples/02-jwt-verification/` | Template and contract tests for token checks plus the database role check. |
| `examples/README.md` | How the examples were run and their results. |

Project sources: `docs/06-supabase-auth.md` (main research), `docs/09-security.md` §3.1–3.2, `docs/decisions.md` (DR-03, DR-04).

## Updates to the research (verified 2026-12-13)
- "Confirm email" is **on by default** on hosted projects (was Not verified in `docs/06` §2.9).
- `aud` is `"authenticated"` for signed-in users (was Not verified in `docs/06` §3).
- The RBAC and Google pages moved (`/docs/guides/api/custom-claims-...`, `/docs/guides/auth/social-sign-in/auth-google`); old URLs redirect.

## Conflicts to flag through the orchestrator
- `docs/07-architecture.md` §3.3 sketches roles `customer/staff/admin/super_admin`; DR-03 says `user/super_admin` with default `user`. The examples follow DR-03.
- `docs/09-security.md` §3.1/§3.6 and `docs/07` use the secret (service-role) key in functions for role lookups and audit inserts; DR-03 says the secret key is never used in the app. With DR-03, functions read the role with the user's own JWT through RLS, and audit inserts need a `security definer` function or an owner decision.
