Source: https://mcp-api.netlify.app/#email-login and https://mcp-api.netlify.app/#google-login (retrieved 2026-12-13 via Firecrawl; the page loaded in full)

# The professor-linked directory guides: Email Login and Google Login (Supabase)

These are course tutorials, not vendor documentation. They cite the official Supabase pages (passwords, auth-google, redirect URLs, MCP), which our other notes summarize. Use them to match the class workflow; where they simplify for a classroom, the official docs and Unify decisions win.

## Email Login (Supabase) — what the guide does
1. Connect the **Supabase connector** to Claude (claude.ai → Customize → Connectors), then check `/mcp` in Claude Code shows "claude.ai Supabase" connected. Alternative with an API-key login: `claude mcp add --scope project --transport http supabase https://mcp.supabase.com/mcp`, optionally with `?project_ref=...` and `&read_only=true` for a project with real users.
2. Create the project through the MCP, or reuse one.
3. Two dashboard switches the connector cannot change: Authentication → Sign In / Providers → Email: turn **off Confirm email for class** (built-in email sends about 2 per hour) and turn it back on with custom SMTP for a real app; Authentication → URL Configuration: Site URL = the live Netlify site, Redirect URLs = `https://<site>.netlify.app/**` and `http://localhost:5173/**`.
4. Prompt Claude Code to build sign up, log in, log out and "forgot password" with supabase-js, "Use only the publishable key, never the secret key."
5. "Go further": ask for a `profiles` table linked to `auth.users`, RLS so each user reads and updates only their own row, and a trigger that creates the profile on sign-up; then run the Supabase **security advisors**.
6. The optional Management API route needs a `SUPABASE_ACCESS_TOKEN` that "can change everything in your account": the guide says to keep it in a git-ignored `.env` and delete it afterwards.

## Google Login (Supabase) — what the guide does
1. Connect GitHub and Supabase connectors.
2. Restore the project if it is paused (Free projects pause after about a week without use).
3. Copy the **Callback URL (for OAuth)** from Sign In / Providers → Google.
4. Google Auth Platform: create a project, Branding, Audience = **External** (starts in *Testing*: add every test Gmail, or publish), Data Access optional for basic sign-in.
5. Create a **Web application** client: JavaScript origins = the Netlify URL and `http://localhost:5173`; redirect URI = the Supabase callback URL exactly. Client ID ends in `.apps.googleusercontent.com`; the secret is a password and goes only into Supabase.
6. In Supabase enable Google, paste ID and secret, set Site URL (no trailing slash) and Redirect URLs with `/**`.
7. Prompt Claude Code: `signInWithOAuth` with provider `google` and `redirectTo` the current page; URL and publishable key in environment variables; never the secret key.
8. Troubleshooting table: `redirect_uri_mismatch` (callback mismatch), "Access blocked" (not a test user), landing on `localhost:3000` (Site URL not set), "provider is not enabled" (wrong project).

## Differences from Unify's decisions (flag them)
- Classroom **Confirm email off** vs Unify production: keep it on with custom SMTP (DR-04).
- The guide's `profiles` table has no `role`; Unify adds `role text default 'user'` with a column-level guard (DR-03, `../examples/01-profiles-migration/`).
- The guide uses `/**` redirect wildcards for the live site; `docs/06-supabase-auth.md` recommends exact production paths and wildcards only for previews. Deploy Previews are off in Unify (DR-05), so exact URLs are enough.
- The guide shows the user's name and picture from `user_metadata`; fine for display, never for authorization.
