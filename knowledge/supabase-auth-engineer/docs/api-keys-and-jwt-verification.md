Source: https://supabase.com/docs/guides/getting-started/api-keys (retrieved 2026-12-13)
Also: https://supabase.com/docs/guides/auth/jwts and https://supabase.com/docs/guides/auth/jwt-fields (both retrieved 2026-12-13)

# API keys (publishable vs secret) and verifying JWTs in Netlify Functions

## API keys (verified)
| Key | Format | Use |
|---|---|---|
| Publishable | `sb_publishable_...` | "Safe to expose online": web page, mobile app, source code. Runs as `anon`, or `authenticated` when a user JWT is sent. |
| Secret | `sb_secret_...` | Backend only (servers, APIs with their own authorization checks, Edge Functions). Full access; runs as `service_role`, which has `BYPASSRLS`. "Never put one in a browser, a shipped application, or source control." |

- Supabase is **deprecating the legacy `anon` and `service_role` keys in early 2027**; use the new keys.
- A secret key does not work in a browser: Supabase matches on `User-Agent` and returns 401. An attacker can still use a leaked key from other tools, so rotate it immediately.
- `GET /rest/v1/` (OpenAPI root) accepts only secret keys; to test a publishable key call a table route or `/auth/v1/health`.

**Unify (DR-03):** only the publishable key, in the browser. The secret key is never used in the app. Server-side role checks therefore call PostgREST **with the user's own JWT** and read their own `profiles` row, which the select-own-row policy allows.

## JWT claims (verified, claims reference)
Always present: `iss` (`https://<ref>.supabase.co/auth/v1`), `aud` (`"authenticated"` for signed-in users, `"anon"` otherwise), `exp`, `iat`, `sub` (user UUID), `role` (`authenticated` / `anon` / `service_role`), `aal` (`aal1` / `aal2`), `session_id`, `email`, `phone`, `is_anonymous`. Optional: `jti`, `nbf`, `app_metadata`, `user_metadata`, `amr`. Validate the signature first, then `exp`, `iss` and `aud`. (This settles the "Not verified" `aud` item in `docs/06-supabase-auth.md` §3.)

## Verification (verified, JWT page)
- Do not implement the algorithms yourself; use **`supabase.auth.getClaims()`** or a quality JWT library.
- JWKS: `GET https://<ref>.supabase.co/auth/v1/.well-known/jwks.json` (= `iss` + `/.well-known/jwks.json`). It returns keys **only for asymmetric signing keys** (ES256/RS256). It is cached at the Supabase edge for **10 minutes**; wait at least **20 minutes** after creating a standby key or revoking one, and do not cache it longer in your app without a purge path.
- Library example from the page: `jose` with `createRemoteJWKSet` + `jwtVerify`.
- With a shared-secret (HS256) key, verify by calling `GET /auth/v1/user` with the publishable key and the bearer token; Supabase "strongly" recommends against verifying with the shared secret itself. Leaks often happen through `NEXT_PUBLIC_`, `VITE_`, `PUBLIC_` env prefixes.
- `getClaims()` is meant only for tokens issued by Supabase Auth.
- **Not verified:** exactly how `getClaims()` behaves internally (local JWKS check vs a call to Auth). The reference page did not load in this session.

## Unify application (PROPOSED)
- Create the project with **asymmetric ES256 signing keys** so functions verify locally and do not share the per-IP `/auth/v1/user` bucket.
- In every function: verify the token (`getClaims()` or `jose`), require `aud = authenticated`, then read `profiles.role` from the database. Worked, tested version: `../examples/02-jwt-verification/`.
- For Approve, optionally also require `aal = aal2` and a recent `iat`.
