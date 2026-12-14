Source: https://supabase.com/docs/guides/auth/passwords (retrieved 2026-12-13)
Also: https://supabase.com/docs/guides/auth/rate-limits (retrieved 2026-12-13, page updated 2026-12-04)

# Email/password sign-in, SMTP and Auth rate limits

## Password-based auth (verified)
- Email authentication is **enabled by default**.
- Whether users must verify their email before signing in is configurable. **On hosted Supabase projects it is on by default**; on self-hosted and local development it is off by default. (This settles the "Not verified" item in `docs/06-supabase-auth.md` §2.9.)
- Two sign-up flows: **implicit** and **PKCE**. With client-only code, the default depends on the library: **implicit in JavaScript** and Dart, PKCE in Swift. SSR always uses PKCE. The implicit flow only works for client-only apps (the site receives the access token directly after the user confirms).
- Without a redirect URL, the user is sent to the **Site URL**, which defaults to `localhost:3000` until changed.
- Sign-up confirmation and password reset need an SMTP server. The built-in service is for trying things out: **2 emails per hour**, best effort. Configure custom SMTP for production.

## Auth rate limits (verified, defaults)

| Operation | Counted by | Default | Customizable |
|---|---|---|---|
| Emails sent by Auth (all email endpoints) | Project | **2 per hour with the built-in provider, on every plan** | Only with custom SMTP or the Send Email hook |
| Sign-ups and sign-ins (`/signup`, `/recover`, `/resend`, `/magiclink`, `/otp`, `/user`) | IP | 30 per 5 min, burst 30 | Yes |
| OTP / magic link, signup confirmation, password reset | User | 60 s between requests | Yes |
| `/verify` | IP | 30 per 5 min, burst 30 | Yes |
| `/token` (password, refresh, ID token, PKCE) | IP | 150 per 5 min, burst 30 | Yes |
| MFA challenge / verify | IP | 15 per min, burst 30 | **No** |
| Anonymous sign-ins | IP | 30 per hour | Yes |

- IP limits use a token bucket. Over the limit: **429**, with error codes `over_request_rate_limit`, `over_email_send_rate_limit` or `over_sms_send_rate_limit`.
- **IP forwarding** (`Sb-Forwarded-For`) lets a server rate-limit by the end user's IP; it requires a **secret** key and must be enabled explicitly. Unify does not plan to call Auth from functions, so this is not needed (and DR-03 keeps the secret key out of the app).

## Unify application (PROPOSED)
- Keep "Confirm email" **on** for real users and set up custom SMTP first. DR-04 (DECIDED (owner) 2026-12-14): academic testing uses the built-in email; custom SMTP is set up only before real customers, so no provider decision is open now. The professor's directory guide turns confirmation off for classroom testing only (see `professor-directory-login-guides.md`); never ship that setting.
- Set the Site URL to the production Netlify address and list exact redirect URLs, so reset links never point at `localhost:3000`.
- Use the browser client (`@supabase/supabase-js`, implicit flow by default) for the static PWA.
- Map 429 codes to friendly messages ("Too many attempts, try again in a few minutes").
