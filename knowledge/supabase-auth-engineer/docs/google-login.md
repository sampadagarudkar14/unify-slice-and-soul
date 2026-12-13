Source: https://supabase.com/docs/guides/auth/social-login/auth-google (retrieved 2026-12-13; it now redirects to https://supabase.com/docs/guides/auth/social-sign-in/auth-google)

# Continue with Google (Supabase Auth)

## Setup in the Google Auth Platform console (verified)
1. **Data Access (Scopes):** `openid` (add manually), plus the default `.../auth/userinfo.email` and `.../auth/userinfo.profile`. Adding sensitive or restricted scopes can trigger a long verification.
2. **Branding / Verification** (optional): shows the app name and logo instead of the Supabase project ID on the consent screen. Brand verification "may take a few business days".
3. **Clients → Create client**, type **Web application**.
4. **Authorized JavaScript origins:** the app's URL. These should match the Supabase Site URL / redirect configuration.
5. **Authorized redirect URIs:** the Supabase project's callback URL (shown on the Supabase Google provider page, of the form `https://<project-ref>.supabase.co/auth/v1/callback`). Local CLI: `http://127.0.0.1:54321/auth/v1/callback`.
6. Paste the Client ID and Client Secret into Supabase → Authentication → Sign In / Providers → Google.

## Sign-in code paths (verified)
- **Browser (implicit flow, the supabase-js default):** `supabase.auth.signInWithOAuth({ provider: 'google', options: { redirectTo } })` redirects to Google and back with an access/refresh token pair.
- **PKCE (SSR):** `redirectTo` points at a server callback route that exchanges the code; the route must be on the redirect allow-list, otherwise Auth ignores it and usually falls back to the Site URL. With `@supabase/ssr` the code verifier lives in cookies. A `createClient` from supabase-js in an SSR app leaves the server with no session (tokens arrive in the URL fragment).
- Google's own button or One Tap: pass the ID token to `signInWithIdToken({ provider: 'google', token })`.

## Unify application (PROPOSED)
- Unify is a static PWA, so use the browser flow with `redirectTo` set to the current page's origin on the production domain.
- The Client Secret is a password: it goes only into the Supabase dashboard, never into code, prompts or Git (CLAUDE.md rule 3).
- Google sign-ups fire the same `auth.users` insert trigger as email sign-ups, so they get a `profiles` row with `role = 'user'` (see `../examples/01-profiles-migration/`). The Google name and picture come from `user_metadata` and are fine for **display only**.
- While the Google app is in *Testing*, only listed test users can sign in (from the professor's directory guide, see `professor-directory-login-guides.md`).
- Decisions for the owner: who owns the Google Cloud project and OAuth client; whether to pursue brand verification.
