---
name: supabase-auth
description: 'How Unify does sign-in and authorization with Supabase. Use when building email/password or Google sign-in, the profiles table and role column, RLS policies, the single super_admin, Supabase keys, redirect URLs, SMTP, or verifying Supabase JWTs inside Netlify Functions.'
when_to_use: 'Sign in, sign up, Google login, profiles.role, RLS policy, super admin, publishable key, JWKS, getClaims, confirmation emails.'
---

# Supabase Auth at Unify (DR-03, DR-04)

## Sign-in methods
- **Email/password** with email confirmation required. Allow paste and password managers (WCAG 3.3.8).
- **Continue with Google** via `supabase.auth.signInWithOAuth({ provider: 'google', options: { redirectTo } })`.
  Google Cloud setup: OAuth client type **Web application**; scopes `openid`, `userinfo.email`, `userinfo.profile`; Authorized JavaScript origins = the site URL (+ `http://localhost:<port>` in dev only); Authorized redirect URI = the **Supabase project callback URL** shown on the provider page; paste Client ID/Secret into Supabase → Auth → Providers → Google (the owner does this).
- **Site URL** = the production Netlify URL. Redirect allow-list: the exact production URL, `http://localhost:<port>/**` for development only. Avoid broad `**` wildcards in production.
- **Email sender:** academic testing uses Supabase's **built-in email**, which allows only about **2 emails per hour** per project (DR-04, DECIDED (owner) 2026-12-14). Custom SMTP is set up only before real customers sign up; there is no open provider decision now.

## Keys
| Key | Where |
|---|---|
| `sb_publishable_…` | Browser **and** Netlify Functions (Functions call Supabase with it plus the user's JWT). Safe to expose; RLS protects data |
| `sb_secret_…` | **Not used anywhere, including Functions** (DR-03). It bypasses RLS and must never reach a browser, the repo, a Netlify env var or a client prefix. Any need for it is an owner decision |
Use the new publishable/secret key system, not the legacy `anon`/`service_role` keys (deprecated in early 2027).

## Profiles and roles
```sql
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text,
  role text not null default 'user' check (role in ('user', 'super_admin')),
  created_at timestamptz not null default now()
);
alter table public.profiles enable row level security;

create policy "read own profile" on public.profiles
  for select to authenticated using ((select auth.uid()) = id);
create policy "update own profile" on public.profiles
  for update to authenticated
  using ((select auth.uid()) = id) with check ((select auth.uid()) = id);

-- users may never change their role
revoke update (role) on public.profiles from authenticated;
```
- Rows are created by an `after insert on auth.users` trigger calling `public.handle_new_user()`, declared `security definer set search_path = ''` with **fully qualified** names (an error here blocks every sign-up). No client insert policy.
- **Exactly one `super_admin`**, set by the owner in the SQL editor. There is no UI to grant roles. Consider a unique partial index so a second one cannot exist.
- Roles are `user` and `super_admin` **only** (DR-03). Do not add staff/admin roles silently.
- **Never** use `user_metadata` / `raw_user_meta_data` for any authorization decision: users can edit it.
- The role-check list (`'user', 'super_admin'`) and the column-level `revoke` are our convention for DR-03. Research (doc 06) preferred a separate `user_roles` table; DR-03 chose `profiles.role`. Test that a signed-in user cannot update `role`.

## Privileged writes: `security definer` RPCs (DR-24)
Without a secret key, every privileged write is a SQL function called with the **user's** JWT (see `supabase/migrations/`). Every such function:
- derives the actor from `auth.uid()` (via `public.caller_id()`), never from a parameter, and rejects anonymous sessions;
- is `security definer set search_path = ''` with schema-qualified names;
- is `revoke execute … from public, anon` and `grant execute … to authenticated` only;
- re-checks `super_admin` itself where needed and validates every input (for example `place_order` ignores client prices).
Prove each rule with `tests/sql/` checks.

## RLS everywhere
- Enable RLS on **every** `public` table. Default deny, then explicit `to authenticated` policies using `(select auth.uid())`.
- Users read and update only their own rows (profile, orders, loyalty, consents). Order and loyalty inserts happen through functions that validate them.
- Table grants are checked before RLS: a missing grant errors; a policy matching nothing returns empty.
- Test policies as `anon`, as user A vs user B, and as `super_admin`.

## Verifying tokens in Netlify Functions
- The browser sends `Authorization: Bearer <access_token>`.
- Verify **locally** with asymmetric signing keys (ES256 recommended): `supabase.auth.getClaims(token)` or `jose` `createRemoteJWKSet(new URL(SUPABASE_URL + '/auth/v1/.well-known/jwks.json'))` + `jwtVerify` with `issuer: SUPABASE_URL + '/auth/v1'`. Confirm the expected audience against the JWT claims reference before relying on it.
- Avoid calling `/auth/v1/user` per request: all Netlify calls share one IP bucket. Use it (or `getUser()`) only when the live user record is needed, or if the project still uses an HS256 shared secret.
- After verifying, read `profiles.role` from the database with the **user's** token (RLS lets them read their own row). For Agents-page actions, require `role = 'super_admin'`.
- **Recent sign-in for Approve (DR-23):** Approve needs a real sign-in within the last **10 minutes** (600 s). The server reads the sign-in time of the caller's **session** from `auth.sessions.created_at` (matched by the JWT `session_id` and `auth.uid()`) in the `security definer` function `public.session_age_seconds()`, checked inside `claim_proposal_for_commit`. **Never use the JWT `iat`**: a silent token refresh resets it. A missing or revoked session counts as not recent (`reauth_required`). The token's `amr` timestamps are only a secondary check. The UI asks the super admin to sign in again before Approve. The 10-minute window is DECIDED (owner) 2026-12-14; still verify the mechanism on the live project.
- Access tokens live 1 hour (keep the default). A role change or sign-out does not invalidate issued tokens until `exp`, which is why functions check the role in the database every time.

## Limits to remember (Free plan)
- Auth rate limits: `/token` 150 per 5 min per IP; sign-ups/sign-ins 30 per 5 min per IP; 60 s between confirmation/reset emails per user. Exceeding returns 429.
- Free projects **pause after ~7 days of low activity**; restore from the dashboard.
- Optional hardening (owner decision): MFA (TOTP) for the super admin.

## Sign-out
Call `supabase.auth.signOut()`, clear user-scoped local storage/IndexedDB, and tell the service worker to purge runtime caches (`pwa-offline-install`).

Sources: https://supabase.com/docs/guides/getting-started/api-keys, https://supabase.com/docs/guides/auth/sessions, https://supabase.com/docs/guides/auth/jwts, https://supabase.com/docs/guides/auth/signing-keys, https://supabase.com/docs/guides/auth/managing-user-data, https://supabase.com/docs/guides/auth/social-login/auth-google, https://supabase.com/docs/guides/auth/redirect-urls, https://supabase.com/docs/guides/auth/rate-limits, https://supabase.com/docs/guides/platform/free-project-pausing, https://supabase.com/docs/guides/database/postgres/row-level-security; `docs/06-supabase-auth.md`, `docs/09-security.md` §3.1, `docs/decisions.md` (DR-03, DR-04, DR-23, DR-24), `supabase/migrations/`, `netlify/lib/agentApprove.ts`
