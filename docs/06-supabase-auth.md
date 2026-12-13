# 06 — Supabase Auth: Email/Password, Google OAuth, JWTs, RLS and the Super Admin Role

> **Superseded notes (2026-12-13, orchestrator):** Superseded by **DR-03** (`profiles.role` = `user`/`super_admin`, not a `user_roles` table; **no secret key** anywhere: privileged writes use `security definer` RPCs with the user's JWT), **DR-23** (recent sign-in from `auth.sessions`, not JWT `iat`), and **C-17** (Deploy Previews are off, so no `**--<site>.netlify.app` redirect URLs).

> Research topic 6 · Retrieved **2026-12-13** · Status: research only (no application code)
> Labels: **VERIFIED FACT** = read in official docs on the retrieval date · **PROPOSED** = our design suggestion · **Not verified** = could not be confirmed in official docs during this session

## 1. Summary

Supabase Auth gives Unify email/password and Google sign-in. Each session is a short-lived **access token (JWT)**, 1 hour by default, plus a **single-use refresh token**. Authorization in the database uses **Row Level Security (RLS)**: policies compare `auth.uid()` or JWT claims with row data. User data lives in a `public.profiles` table that a `security definer` trigger on `auth.users` fills in.

Four findings matter most for Unify:

- **`user_metadata` is user-editable.** It must never decide who is super admin. Use `app_metadata`, a roles table, or a Custom Access Token Hook claim.
- **API keys have changed.** The legacy `anon` and `service_role` keys are being deprecated in "early 2027". New projects should use `sb_publishable_…` (browser) and `sb_secret_…` (server only; it bypasses RLS and refuses browser user-agents).
- **Asymmetric JWT signing keys (ES256 recommended)** let a Netlify Function verify tokens locally against `https://<ref>.supabase.co/auth/v1/.well-known/jwks.json`, or with `supabase.auth.getClaims()`, with no round trip to the Auth server.
- **Email limits and pausing:**
  - The built-in email provider sends only **2 emails per hour**, on every plan. Confirmation emails therefore need **custom SMTP** before launch.
  - Free-plan projects **pause after about 7 days of low activity**.

## 2. Verified facts

### 2.1 API keys (VERIFIED FACT — [API keys](https://supabase.com/docs/guides/getting-started/api-keys))

| Key | Format | Postgres role | Where it may live |
|---|---|---|---|
| Publishable | `sb_publishable_…` | `anon`, or `authenticated` when a user JWT is present | "Anything you ship: browser, mobile app, CLI" — "Safe to expose online" |
| Secret | `sb_secret_…` | `service_role` (has `BYPASSRLS`) | "Anything you control: server, Edge Function, cron job". "Never put one in a browser, a shipped application, or source control." |
| `anon` (legacy) | long-lived JWT | `anon` | legacy version of publishable |
| `service_role` (legacy) | long-lived JWT | `service_role` | legacy version of secret |

- "Supabase is deprecating the `anon` and `service_role` keys in early 2027."
- "A secret key doesn't work in a browser. Supabase matches on the `User-Agent` header and returns HTTP 401."
- Table grants are checked before RLS. A missing grant gives a permission error; a policy that matches no rows gives an empty result.
- The documentation warns against framework public prefixes such as `NEXT_PUBLIC_` for server keys, because "your bundler will ship the key."

### 2.2 Sessions and tokens (VERIFIED FACT — [User sessions](https://supabase.com/docs/guides/auth/sessions))
- **Tokens:**
  - A session is a JWT access token plus a refresh token.
  - Access tokens usually last "between 5 minutes and 1 hour". The **default of 1 hour** is recommended, and values under 5 minutes are discouraged.
  - Refresh tokens never expire but can be exchanged only once. There is a 10-second reuse interval and reuse detection: any other reuse revokes the whole session.
- **Client behaviour:**
  - `supabase-js` auto-refreshes tokens (`autoRefreshToken: true`). Refresh pauses while the tab is hidden.
  - `refreshSession()` forces a refresh, for example to pick up changed custom claims.
- **Session lifetime:**
  - Every access token carries a `session_id` claim that matches `auth.sessions`.
  - Sign-out deletes the session rows. You can check `session_id` against `auth.sessions` for the most sensitive operations.
  - Time-boxed sessions, inactivity timeouts and single-session-per-user are **Pro plan and up**.
- **HTTP-only cookies** for tokens are only feasible for server-rendered apps. Supabase JS gives them limited support.

### 2.3 JWTs and verification (VERIFIED FACT — [JWTs](https://supabase.com/docs/guides/auth/jwts), [JWT Signing Keys](https://supabase.com/docs/guides/auth/signing-keys))
- **Claims:**
  - Key claims are `iss` (`https://<ref>.supabase.co/auth/v1`), `exp`, `sub` (the user ID) and `role` (the Postgres role, for example `authenticated`).
  - Appending `/.well-known/jwks.json` to `iss` gives the public keys.
- **Signing keys:**
  - The legacy shared JWT secret is "**No longer recommended**". The new signing-keys system supports ES256 (P-256, recommended), RS256, and HS256 (not recommended for production). EdDSA is "coming soon".
  - With asymmetric keys, "JWT validation is fast and does not involve Auth server". Revocation propagates through the discovery endpoint.
  - The JWKS endpoint returns **no keys** if the project uses only a shared secret.
- **JWKS caching:**
  - The Supabase edge caches JWKS for 10 minutes, and client libraries may cache it for another 10. Wait at least 20 minutes after creating a standby key or revoking one.
  - Supabase's own products (Auth, Data API, Storage, Realtime) do **not** rely on this cache, so revocation is instant for them.
- **Recommended verification methods:**
  - `supabase.auth.getClaims()`, or a JWT library such as `jose` with `createRemoteJWKSet` + `jwtVerify`.
  - With HS256, verify via `GET /auth/v1/user` instead ("prefer routing to a server within the same geographical region").
- **Migrating to signing keys:**
  - Migration is done from the dashboard with no downtime.
  - Code that verifies against the legacy secret will break after rotation.
  - Private keys cannot be extracted once you move to signing keys.

### 2.4 Profiles pattern, RLS and metadata (VERIFIED FACT — [User Management](https://supabase.com/docs/guides/auth/managing-user-data))
- **`public.profiles` table:**
  - `auth` is not exposed by the Data API, so create `public.profiles (id uuid references auth.users on delete cascade, …)` and enable RLS.
  - Reference only primary keys of Supabase-managed tables.
- **Signup trigger:**
  - Fill the table from a trigger: `after insert on auth.users` → `public.handle_new_user()`, declared `security definer set search_path = ''`.
  - Fully qualify every name in the function, or sign-ups fail with "Database error saving new user". "If the trigger fails, it could block signups."
  - Do not insert profiles from the client; there is no insert policy.
- **Policy pattern:** `using ((select auth.uid()) = id)` for select and update, plus `with check ((select auth.uid()) = id)` on update so users cannot re-key their row.
- **Metadata:**
  - "Users can edit their own user metadata … **Don't use user metadata, including the `user_metadata` claim in the JWT, in RLS policies or authorization logic.**"
  - Store protected values in **`app_metadata`** (`raw_app_meta_data`). Users cannot change it; set it from a trusted server with the secret key, for example `auth.admin.updateUserById()`.
- **Deleting users:** removing a user cascades to sessions and invalidates refresh tokens. Access tokens already issued stay valid until `exp`.

### 2.5 Roles and custom claims (VERIFIED FACT — [Custom Claims & RBAC](https://supabase.com/docs/guides/database/postgres/custom-claims-and-role-based-access-control-rbac))
- The **Custom Access Token Hook** "runs before a token is issued" and can add claims such as `user_role`.
- **Example setup:**
  - Tables `public.user_roles` and `public.role_permissions`, both with RLS enabled and no policies for `anon` or `authenticated`.
  - `grant execute` on the hook to `supabase_auth_admin`; `revoke` it from `authenticated, anon, public`.
- **Enable it** under Dashboard → Authentication → Hooks (Beta).
- **In RLS:** a `security definer` `authorize()` function reads `auth.jwt() ->> 'user_role'`.
- The hook changes only the access token, not the auth response body. The client must decode `session.access_token` to read the claim.
- **Warning from the docs:** without RLS on the roles table, "any signed-in user could … insert a row that grants themselves the `admin` role."

### 2.6 Google OAuth (VERIFIED FACT — [Login with Google](https://supabase.com/docs/guides/auth/social-login/auth-google))
- **Google Auth Platform console setup:**
  1. Configure scopes: `openid` (add manually), plus `userinfo.email` and `userinfo.profile` (default). Extra sensitive scopes can trigger a lengthy verification.
  2. Create an OAuth client of type **Web application**.
  3. Under **Authorized JavaScript origins**, add the app URL (for example `https://example.com`), plus `http://localhost:<port>` for development. Remove localhost in production.
  4. Under **Authorized redirect URIs**, add the **Supabase project callback URL**, shown on the Supabase Google provider page. For the local CLI it is `http://127.0.0.1:54321/auth/v1/callback`.
  5. Save the Client ID and Client Secret into Supabase Dashboard → Auth → Providers → Google.
- **Optional:** branding and verification make the consent screen show the app name instead of the project ID. Brand verification "may take a few business days".
- **Flows:**
  - In the browser, `signInWithOAuth({provider:'google', options:{redirectTo}})` uses the implicit flow by default.
  - PKCE (SSR, `@supabase/ssr`) needs a callback route that exchanges the code. The `redirectTo` URL must be on the allow-list.
  - Google One Tap and the pre-built buttons are alternatives.

### 2.7 Site URL and redirect allow-list (VERIFIED FACT — [Redirect URLs](https://supabase.com/docs/guides/auth/redirect-urls))
- **Site URL:**
  - The Site URL is the fallback redirect. Change it from `http://localhost:3000` to production. It is "critical for email confirmations and password resets".
  - If `redirectTo` is missing or not allowed, Supabase uses the request's root URL if that is allowed, otherwise the Site URL.
- **Wildcards:** `*` (no separators; `.` and `/` count as separators), `**` (anything) and `?`.
- **Netlify:** set the Site URL to the official domain. Add `http://localhost:3000/**` and `https://**--<site>.netlify.app/**` for deploy previews. In production, use exact paths rather than `**`.
- When you use `redirectTo`, email templates may need `{{ .RedirectTo }}` instead of `{{ .SiteURL }}`.

### 2.8 Auth rate limits (VERIFIED FACT — [Auth rate limits](https://supabase.com/docs/guides/auth/rate-limits))

| Operation | Counted by | Default |
|---|---|---|
| Emails sent (all email endpoints) | Project | **2 emails/hour with the built-in provider, on every plan**; configurable only with custom SMTP or the Send Email hook |
| Sign-ups/sign-ins (`/signup`, `/recover`, `/resend`, `/magiclink`, `/otp`, `/user`) | IP | 30 per 5 minutes, burst 30 |
| Signup confirmation / password reset / OTP | User | 60-second window between requests |
| `/verify` | IP | 30 per 5 minutes |
| `/token` (password, refresh, ID token, PKCE grants) | IP | **150 per 5 minutes**, burst 30 |
| MFA challenge/verify | IP | 15/minute (not customizable) |
| Anonymous sign-ins | IP | 30/hour |

- Limits use a token bucket. Exceeding one returns `429` with `over_request_rate_limit`, `over_email_send_rate_limit` or `over_sms_send_rate_limit`.
- Server-side callers can forward the end user's IP via `Sb-Forwarded-For`. This requires a **secret** key and must be enabled explicitly.
- **Note for Unify:** if a Netlify Function calls `/auth/v1/user` for every request, all those calls come from Netlify IPs and share one per-IP bucket. This is another reason to verify JWTs locally with JWKS.

### 2.9 Email/password signup (partly verified — [Password-based Auth](https://supabase.com/docs/guides/auth/passwords))
- Verified from the page summary:
  - Email auth is enabled by default, and email verification can be required.
  - Implicit and PKCE sign-up flows exist.
  - Production email needs an SMTP server; the default provider is for testing.
- **Not verified this session:** whether "Confirm email" is ON by default for hosted projects. It has historically been ON; check under Dashboard → Auth → Providers → Email.

### 2.10 Free tier (VERIFIED FACT — [Project Pausing](https://supabase.com/docs/guides/platform/free-project-pausing), [Production Checklist](https://supabase.com/docs/guides/deployment/going-into-prod), [Pricing](https://supabase.com/pricing))
- "Supabase pauses Free Plan projects that show low activity over a 7-day period". A paused project keeps its data and settings and can be restored from the dashboard. "Upgrade to Pro to guarantee that we won't pause your project for inactivity."
- The Free plan allows 2 active free projects ([Billing](https://supabase.com/docs/guides/platform/billing-on-supabase)).
- Exact quotas (database size, MAU, egress): **Not verified** this session. Check the pricing page before launch.

## 3. Practical application to Unify (PROPOSED)

**Sign-in methods**
- Email/password with confirmation required. Set up custom SMTP, for example through the business's email provider, before inviting real users.
- Google OAuth through `signInWithOAuth`.
- The PWA is a static frontend, so use the browser client (implicit flow or PKCE) with `redirectTo` pointing at the production domain.

**Super admin model (defence in depth)**
1. `public.user_roles(user_id, role app_role)`, with RLS enabled and no client policies. This is the source of truth. Exactly one row holds `super_admin`, inserted manually in the SQL editor by the owner.
2. A Custom Access Token Hook copies the role into a `user_role` claim, so the UI can show or hide the Agent Console and RLS can use it cheaply.
3. **Every privileged Netlify Function re-checks the role in the database**, using the secret key. For Agent Console actions such as approving a commit, it also checks `session_id` against `auth.sessions`. A stale JWT (up to 1 hour old) therefore cannot approve after demotion or sign-out.
4. Never read `user_metadata` for any decision.

**Netlify Function auth middleware** (illustrative, no secrets):

```js
// netlify/functions/_auth.js — sketch only
import { createRemoteJWKSet, jwtVerify } from 'jose';
const JWKS = createRemoteJWKSet(new URL(`${process.env.SUPABASE_URL}/auth/v1/.well-known/jwks.json`));
export async function requireUser(req) {
  const token = req.headers.get('authorization')?.replace(/^Bearer /, '');
  const { payload } = await jwtVerify(token, JWKS, {
    issuer: `${process.env.SUPABASE_URL}/auth/v1`, audience: 'authenticated',
  });
  return payload; // sub, role, user_role, session_id
}
```

The `audience: 'authenticated'` value is **Not verified** in the docs read today. Confirm it against the [JWT Claims Reference](https://supabase.com/docs/guides/auth/jwt-fields).

**Environment variables**
- `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY` are public and go in the frontend build.
- `SUPABASE_SECRET_KEY` lives **only** in Netlify Function environment variables. It never gets a client-exposed prefix and is never committed.

## 4. Architecture recommendations (PROPOSED)

1. Create the project with **publishable and secret keys** and **asymmetric (ES256) signing keys** from day one. This avoids the early-2027 migration from legacy keys.
2. Enable RLS on **every** `public` table. Default-deny, then add explicit `to authenticated` policies using `(select auth.uid())`.
3. Use the `profiles` + trigger pattern, with a fully qualified `security definer` function. Add a migration test that signs up a user.
4. Store roles in a dedicated table, not in `profiles`, because users can update their own profile row. If a `role` column must live in `profiles`, add a column-level guard (revoke `update(role)` from `authenticated`) or a trigger.
5. Verify JWTs in Functions locally with JWKS, `jose` or `getClaims()`. Use `getUser()` only where you need the live user record.
6. Gate the Agent Console twice: in the UI with the `user_role` claim, and on the server with a DB role lookup plus a `session_id` check.
7. Set up custom SMTP before launch, and add SPF/DKIM records on the domain (see the DNS doc).
8. Redirect allow-list:
   - exact production URL
   - `https://**--<site>.netlify.app/**` for deploy previews
   - `http://localhost:<port>/**` in development only
9. Keep the JWT expiry at 1 hour. Decide whether Pro features are needed (inactivity timeout, single session, no pausing).
10. Optionally enable MFA (TOTP) for the super admin account.

## 5. Technical limitations

- **Emails:** the built-in provider sends 2 emails per hour per project, so it is unusable for real sign-ups.
- **Pausing:** Free projects pause after about 7 days of low activity. The first request after that fails until someone restores the project manually.
- **Stale tokens:** access tokens are stateless. Role changes, sign-out and user deletion take effect only at token expiry (up to 1 hour) unless the server checks `auth.sessions`.
- **Custom claims:** the hook's claim is visible only inside the decoded access token, not on `session.user`. It changes only after a refresh (`refreshSession()`).
- **Hook stability:** the Auth Hooks UI is labelled "Beta". If the hook function errors, token issuance can be affected. *(Exact failure behaviour: Not verified.)*
- **JWKS caching:** combined caches of up to about 20 minutes delay key revocation for self-verifying Functions.
- **Session controls:** time-box, inactivity and single-session settings require Pro.
- **Shared IP bucket:** calling `/auth/v1/user` from Functions counts against one Netlify IP bucket unless IP forwarding is enabled with a secret key.

## 6. Risks (with mitigation)

| Risk | Impact | Mitigation (PROPOSED) |
|---|---|---|
| Authorization based on `user_metadata` lets any user self-promote to super admin | Critical | Roles only in the `user_roles` table / `app_metadata`; code review checklist; grep for `user_metadata` in policies. |
| Secret key shipped to the browser, for example through a public env prefix | Critical | Server-only env var; no public prefix; secret keys refuse browser user-agents; rotate per [Rotate leaked keys](https://supabase.com/docs/guides/security/rotate-leaked-api-keys). |
| Table without RLS exposed through the Data API | High | Enable RLS on all tables; Supabase security advisor; integration tests as the `anon` and `authenticated` roles. |
| Stolen super admin session used to approve malicious commits | Critical | MFA for the admin; `session_id` check on approval; short JWT expiry; re-authentication prompt before "commit"; audit log. |
| Signup trigger bug blocks all sign-ups | High | Fully qualified names; `search_path = ''`; test sign-up in staging after each migration. |
| Project paused during low season (Free plan) | Medium | Upgrade to Pro before launch, or schedule a light keep-alive while still in development. |
| Confirmation emails throttled (2/hour) | High | Custom SMTP; raise the email rate limit afterwards. |
| Open-redirect / OAuth misconfiguration through broad `**` wildcards | Medium | Exact production redirect URLs; restrict wildcards to the Netlify preview subdomain pattern. |
| Legacy key deprecation (early 2027) breaks the app | Medium | Use `sb_publishable_` / `sb_secret_` from the start. |

## 7. Decisions requiring owner approval

1. **Supabase plan:** Free (pausing, 2 emails/hour without SMTP) vs **Pro** (no pausing, session controls). Recommendation: Pro before public launch.
2. **Custom SMTP provider** and sender domain for confirmation and reset emails.
3. **Sign-in methods:** email/password plus Google only? Require email confirmation (recommended: yes)?
4. **Super admin identity:** which single account (email) gets `super_admin`, and whether MFA is mandatory for it (recommended: yes).
5. **Role storage:** dedicated `user_roles` table plus a Custom Access Token Hook (recommended) vs `app_metadata` only.
6. **Google Cloud project ownership:** who owns the OAuth client and consent screen, and whether to pursue brand verification.
7. **JWT expiry** (default 1 hour) and whether privileged actions require re-authentication.

## 8. Sources

| Title | URL | Retrieved |
|---|---|---|
| API keys | https://supabase.com/docs/guides/getting-started/api-keys | 2026-12-13 |
| JWT Signing Keys | https://supabase.com/docs/guides/auth/signing-keys | 2026-12-13 |
| JSON Web Token (JWT) | https://supabase.com/docs/guides/auth/jwts | 2026-12-13 |
| User sessions | https://supabase.com/docs/guides/auth/sessions | 2026-12-13 |
| User Management (profiles, metadata) | https://supabase.com/docs/guides/auth/managing-user-data | 2026-12-13 |
| Custom Claims & RBAC | https://supabase.com/docs/guides/database/postgres/custom-claims-and-role-based-access-control-rbac | 2026-12-13 |
| Login with Google | https://supabase.com/docs/guides/auth/social-login/auth-google | 2026-12-13 |
| Redirect URLs | https://supabase.com/docs/guides/auth/redirect-urls | 2026-12-13 |
| Auth rate limits | https://supabase.com/docs/guides/auth/rate-limits | 2026-12-13 |
| Password-based Auth | https://supabase.com/docs/guides/auth/passwords | 2026-12-13 |
| Project Pausing | https://supabase.com/docs/guides/platform/free-project-pausing | 2026-12-13 |
| Production Checklist | https://supabase.com/docs/guides/deployment/going-into-prod | 2026-12-13 |
| About billing on Supabase | https://supabase.com/docs/guides/platform/billing-on-supabase | 2026-12-13 |
| Supabase Pricing | https://supabase.com/pricing | 2026-12-13 |
