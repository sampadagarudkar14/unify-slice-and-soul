Source: https://supabase.com/docs/guides/getting-started/architecture (retrieved 2026-12-13, page updated 2026-11-18)
Also: https://supabase.com/docs/guides/getting-started/api-keys, https://supabase.com/docs/guides/database/postgres/row-level-security and https://supabase.com/docs/guides/auth/jwts (retrieved 2026-12-13)

# Supabase architecture basics for Unify

## What a Supabase project is (verified)
Each project is one **Postgres** database with services in front of it, behind an **Envoy** API gateway:
- **Auth (GoTrue):** a JWT-based API that manages users and issues access tokens; integrates with Postgres Row Level Security.
- **PostgREST:** turns the database into a REST API (plus GraphQL via `pg_graphql`).
- **Realtime:** WebSocket engine for presence, broadcast and database changes.
- **Storage:** S3-compatible object storage with metadata in Postgres.
- **Edge Functions** (Deno), **postgres-meta**, **Supavisor** (connection pooler), **Studio** (dashboard).
Supabase does not abstract Postgres: you have full access. Principles include "everything works in isolation" and "everything is portable" (standard `pg_dump`, CSV).

## Facts that constrain the design (verified)
- **Authorization lives in the database.** Every Supabase product verifies the JWT and then applies Postgres roles and RLS policies. A table in an exposed schema without RLS is readable and writable by any role with a grant.
- **Keys:** the publishable key is safe in the browser; the secret key bypasses RLS and belongs only in backend code. Legacy `anon`/`service_role` keys are deprecated in early 2027.
- **Tokens:** asymmetric signing keys publish a JWKS at `<iss>/.well-known/jwks.json`, so a Netlify Function can verify tokens without calling Auth. The JWKS is cached for 10 minutes at the edge.
- From `docs/06-supabase-auth.md` (verified there): Free projects pause after about 7 days of low activity; the built-in email sends 2 per hour.

## Architectural consequences for Unify (PROPOSED)
1. **Read path:** browser → PostgREST with the publishable key + user JWT; RLS decides. No function needed for "my orders" or the menu.
2. **Write path for money, AI or code:** browser → Netlify Function → Postgres. Under DR-03 the function uses the caller's JWT; anything that must cross users (pricing an order, writing an audit row) is a reviewed `security definer` SQL function with `set search_path = ''`.
3. **Roles:** `profiles.role` (DR-03), read on every privileged request.
4. **Region:** put the Supabase project, the functions `region` and the Blobs `region` close together (`docs/07` §4).
5. Supabase Edge Functions are **not** used; all server code is Netlify Functions (`docs/expert-roster.md` decision).
