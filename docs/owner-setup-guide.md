# Owner setup guide: Supabase, Google, Netlify, Anthropic and GitHub

> For the owner of Unify / Slice & Soul. Follow the parts in order. About 60–90 minutes.
> Prepared 2026-12-13 by the orchestrator (Marco) from the work of Dax (Supabase), Nova (Netlify), Ingrid (security) and Atlas (Agents page). Professor's guide steps 11, 13 and 15.

## Three safety rules before you start
1. **Never paste a key, token, password or client secret into a chat** (not to Claude, not to an agent, not in a GitHub issue). Type or paste them **only** into the dashboard fields named below.
2. Nothing in this guide costs money. Choose **Free** plans everywhere, and do not add a payment method unless you decide to.
3. If a secret ever leaks, **rotate it at once** (create a new one, delete the old one), then update Netlify.

You will collect these **non-secret** values on the way. Keep them in a note:
- `SITE_URL`, for example `https://unify-slice-and-soul.netlify.app` (Part C, step 2)
- `SUPABASE_URL`, for example `https://abcd1234.supabase.co` (Part A, step 3)
- `SUPABASE_PUBLISHABLE_KEY`, which starts with `sb_publishable_` (Part A, step 3). It is safe to expose.
- The Supabase **Google callback URL** (Part A, step 7)

Keep secret values (Google client secret, Anthropic key, GitHub token) only in a password manager, never in the note.

---

## Part 0. Put the code on `main` (5 min)
The app was built on the branch `claude/friendly-wozniak-zivhtv`. Netlify deploys `main`.
1. Open https://github.com/sampadagarudkar14/unify-slice-and-soul.
2. Click **Compare & pull request** for the branch (or **Pull requests → New**, base `main`, compare `claude/friendly-wozniak-zivhtv`).
3. Review, click **Create pull request**, then **Merge pull request**.

## Part A. Supabase (20 min)
1. Go to https://supabase.com/dashboard and sign in. Click **New project**. Name it `unify`, choose the **Free** plan and a US East region. Create a strong database password and save it **in your password manager only**.
2. Wait until the project is ready.
3. Go to **Project Settings → API Keys**. Copy the **Project URL** (this is `SUPABASE_URL`) and the **Publishable key** (`sb_publishable_…`) into your note. Unify **does not use the secret key**. Do not copy it anywhere.
4. Go to **Project Settings → JWT Keys** (signing keys). If the project still uses a "Legacy JWT secret", migrate to the new **asymmetric signing keys** (ECC P-256) and make that key current. Unify's functions verify sign-ins with the public keys and need this.
5. Create the database. Open **SQL Editor → New query**. In GitHub, open each file below, click **Raw**, copy everything, paste it into the editor and click **Run**. Do them in this order and wait for "Success" each time:
   1. `supabase/migrations/20261213000100_auth_profiles.sql`
   2. `supabase/migrations/20261213000200_menu_orders_loyalty.sql`
   3. `supabase/migrations/20261213000300_ai_budget_agents.sql`
   4. `supabase/seed.sql` (the 16 menu items)
6. Go to **Authentication → URL Configuration**:
   - **Site URL:** your `SITE_URL` (do this after Part C step 2; come back if needed).
   - **Redirect URLs:** add `SITE_URL/**` (for example `https://unify-slice-and-soul.netlify.app/**`) and `http://localhost:5173/**`. Do **not** add Deploy Preview addresses: previews are off (DR-05).
7. Go to **Authentication → Sign In / Providers**:
   - **Email:** enabled, with **Confirm email** on.
   - **Google:** click it and copy the **Callback URL (for OAuth)** into your note. Leave this page open; you finish it in Part B step 6.
8. Email: you decided to use Supabase's **built-in email** for academic testing (DR-04). It sends only about **2 emails per hour**, so test sign-ups slowly. Nothing to configure here.

## Part B. Google sign-in (15 min)
1. Go to https://console.cloud.google.com/ and create a project named `Unify` (no billing needed).
2. Open **Google Auth Platform** (APIs & Services → OAuth consent screen). Click **Get started**:
   - App name **Unify**, user support email = your email.
   - Audience **External**.
   - Contact email = your email. Agree and **Create**.
3. Under **Data access**, add the scopes `openid`, `.../auth/userinfo.email` and `.../auth/userinfo.profile`. Save.
4. Under **Audience**, while the app is in **Testing**, add your own Google address (and your professor's) as **Test users**. Publishing to production is optional for a prototype.
5. Under **Clients → Create client**:
   - Application type **Web application**, name `Unify web`.
   - **Authorized JavaScript origins:** your `SITE_URL` and `http://localhost:5173`.
   - **Authorized redirect URIs:** the Supabase **Callback URL** from Part A step 7 (it looks like `https://<project>.supabase.co/auth/v1/callback`).
   - Click **Create**.
6. Google shows a **Client ID** and **Client secret**. Paste both **directly** into the Supabase Google provider page you left open (Part A step 7), turn Google **on** and click **Save**. Do not store the secret anywhere else.

## Part C. Netlify (15 min)
1. Go to https://app.netlify.com/ (Free plan). Click **Add new project → Import an existing project → GitHub**, then choose `sampadagarudkar14/unify-slice-and-soul`.
2. Settings: branch `main`; the build command `npm run build` and publish directory `dist` are read from `netlify.toml`. Click **Deploy**. Your site address (for example `https://unify-slice-and-soul.netlify.app`) is your `SITE_URL`. You can rename it under **Project configuration → General → Project name**.
3. Turn off Deploy Previews (DR-05): **Project configuration → Build & deploy → Continuous deployment → Deploy Previews → Don't deploy pull requests**. Under **Branch deploys**, choose **Deploy only the production branch**.
4. Go to **Project configuration → Environment variables → Add a variable** and add each row below. For the two secrets, tick **Contains secret values**.

| Name | Value | Secret? |
|---|---|---|
| `VITE_SUPABASE_URL` | your `SUPABASE_URL` | No (public) |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | your publishable key | No (public) |
| `SUPABASE_URL` | your `SUPABASE_URL` | No |
| `SUPABASE_PUBLISHABLE_KEY` | your publishable key | No |
| `GITHUB_OWNER` | `sampadagarudkar14` | No |
| `GITHUB_REPO` | `unify-slice-and-soul` | No |
| `GITHUB_BRANCH` | `main` | No |
| `OPEN_METEO_BASE_URL` | `https://api.open-meteo.com` | No |
| `ANTHROPIC_API_KEY` | from Part E (add later) | **Yes** |
| `GITHUB_TOKEN` | from Part F (add later) | **Yes** |

Never add `SUPABASE_SECRET_KEY`, a service-role key or a Netlify API token: Unify does not use them.

5. Go to **Deploys → Trigger deploy → Deploy project**, so the `VITE_` values are built in. Each production deploy uses 15 of your 300 free monthly credits, so add all variables first, then deploy once.
6. Go back to Supabase Part A step 6 and set the **Site URL** if you skipped it.

## Part D. Make yourself the super admin (3 min)
1. Open your site, tap **Account → Sign in or create an account**, and sign up with your email (confirm it from the email) or with Google.
2. In Supabase **SQL Editor**, open `supabase/scripts/promote-super-admin.sql` from GitHub. Paste it, replace `owner@example.com` on the marked line with **your** sign-in email, and click **Run**. It must say "Promoted … to super_admin".
3. Sign out and back in on the site. **Agents** and **Business** now appear in your navigation. Only one super admin can exist.

At this point Unify works **without any paid AI**: menu, offline menu, ordering, order history, rewards, rule-based recommendations, weather-aware pickup times and the Business dashboard.

## Part E (zero-cost route). Claude through Netlify AI Gateway
Netlify AI Gateway (available on the Free plan) gives Netlify Functions a Claude key automatically and bills usage from your **300 free monthly Netlify credits** ($1 of model usage = 180 credits). No Anthropic account, card or credit purchase is needed. Unify's Functions use the official Anthropic SDK and pass it a matched key and base URL: the Gateway's `ANTHROPIC_API_KEY` + `ANTHROPIC_BASE_URL`, or, if a leftover Anthropic variable blocked those, the always-injected `NETLIFY_AI_GATEWAY_KEY` + `NETLIFY_AI_GATEWAY_URL`. Source: https://docs.netlify.com/build/ai-gateway/overview/
1. Netlify → **Usage**: check how many credits are left this month. Keep at least 60 for one demo (chat ≈ 5–25 credits per turn, plus 15 for the redeploy). On the Free plan, running out pauses the site until the next month; it is never charged.
2. **Project configuration → Environment variables:** **delete `ANTHROPIC_API_KEY`** and make sure `ANTHROPIC_BASE_URL` and `ANTHROPIC_AUTH_TOKEN` are not set, in every deploy context. Check **Team settings → Environment variables** (shared variables) too. Netlify only injects its Gateway key when you have not set your own.
   If the Agents page still says "The AI key was rejected", open **Logs → Functions → agent-chat** and find `agent_chat_error`: `ai_env` lists which AI variables exist (true/false only, never values) and `base_host` shows where the call went.
3. Team settings: AI features must **not** be disabled.
4. Lower the AI budgets so the Gateway cannot drain your credits, in Supabase **SQL Editor** (customers keep rule-based recommendations; the Agents page gets $0.30/day ≈ 54 credits):
   ```sql
   update public.app_settings
      set user_daily_ai_micros = 0, admin_daily_ai_micros = 300000, global_daily_ai_micros = 300000,
          ai_enabled = true, agents_enabled = true, approve_enabled = true, updated_at = now();
   ```
5. **Deploys → Trigger deploy → Deploy project** (the Gateway needs a production deploy).

## Part E (paid route). Claude API with a hard budget (LATER: skip until you approve billing)
**Do not do this part yet.** Paid AI stays **off** until you explicitly approve billing (DR-27). The app is fully usable without it. The approved safeguards are already enforced by the database: a **$5/month** Anthropic workspace limit (set in step 2); in the app at most **$0.60/day** in total, **$0.02/day** per customer and **$0.50/day** for the Agents page.
1. Go to https://platform.claude.com/ (Anthropic Console). Create a **workspace** named `unify-prototype`.
2. In that workspace, open **Limits** and set a **spend limit of $5 per month** (or less).
3. In the same workspace, open **API keys → Create key** (name `unify-netlify`). Copy it **straight into Netlify** as `ANTHROPIC_API_KEY` with **Contains secret values** ticked. Close the dialog without saving the key anywhere else.
4. Redeploy (**Deploys → Trigger deploy**).
5. Switch AI on in Supabase **SQL Editor**. The script `supabase/scripts/kill-switches.sql` has every switch. To turn on AI recommendations and the Agents chat:
   ```sql
   update public.app_settings set ai_enabled = true, agents_enabled = true, updated_at = now();
   ```
   **Emergency off** (one line, takes effect immediately):
   ```sql
   update public.app_settings set ai_enabled = false, agents_enabled = false, approve_enabled = false, updated_at = now();
   ```

## Part F. GitHub token for "Approve → commit" (5 min, optional)
1. On GitHub, go to your avatar → **Settings → Developer settings → Personal access tokens → Fine-grained tokens → Generate new token**.
2. Name `unify-agents-page`, expiration **90 days**, resource owner `sampadagarudkar14`.
3. **Repository access → Only select repositories →** `unify-slice-and-soul`.
4. **Repository permissions → Contents: Read and write.** Metadata becomes Read-only automatically. Give **no other permissions**: no Workflows, no Administration, no Pull requests.
5. Click **Generate token** and paste it **straight into Netlify** as `GITHUB_TOKEN` with **Contains secret values** ticked. Redeploy.
6. Allow approvals in Supabase **SQL Editor** (at most 2 per day, enforced by the database):
   ```sql
   update public.app_settings set approve_enabled = true, updated_at = now();
   ```
7. Put a reminder in your calendar to renew the token before 90 days.

## Part G. Your first agent-approved change (guide step 15, for the hand-in screenshots)
1. Sign in as the super admin and open **Agents**. Pick **Sable** (UI designer) and type: *"Update the home page special to feature the Garden Verde pizza."*
2. Wait for "Proposal ready for review". Under **Proposed changes**, read the full diff (only files in `src/content/` can change).
3. Click **Approve and publish**. If it is more than 10 minutes since you signed in, Unify asks for your password (or Google) again. This is the "recent sign-in" safety rule (DR-23).
4. You get a GitHub commit link. After 1–3 minutes the status changes to **Live**. Reload the home page to see the change.
5. **Undo, if needed:** Netlify → **Deploys** → open the previous deploy → **Publish deploy** (instant and free).
6. Screenshots to take: the chat, the diff, the commit on GitHub, the deploy in Netlify and the changed home page. Never capture a screen that shows a key.

## Part H. Quick checks
- [ ] The home page shows the weather card with "Weather data by Open-Meteo.com".
- [ ] Sign up with email works, and Continue with Google works.
- [ ] You can place a pickup order and see it under **Orders**. In **Business**, move it to "Picked up" and the points appear in **Account**.
- [ ] On iPhone (Safari): Share → **Add to Home Screen**. On Android (Chrome): the **Install** button appears after your first order.
- [ ] Turn on airplane mode: the menu still opens, and ordering shows "You are offline".
- [ ] A normal (non-admin) account cannot open **Agents** or **Business**.

## Also on your list
- Part G (agent-approved change) needs Parts E and F, so it waits until you approve AI billing.
- Supabase Free projects **pause after about 7 days without activity**. Open the site, or restore the project from the dashboard, before a demo.

Sources: https://supabase.com/docs/guides/auth/social-login/auth-google, https://supabase.com/docs/guides/auth/redirect-urls, https://supabase.com/docs/guides/getting-started/api-keys, https://supabase.com/docs/guides/auth/signing-keys, https://docs.netlify.com/build/environment-variables/overview/, https://docs.netlify.com/build/environment-variables/secrets-controller/, https://docs.github.com/en/authentication/keeping-your-account-and-data-secure/managing-your-personal-access-tokens, https://platform.claude.com/docs/en/api/rate-limits; `docs/decisions.md`, `.claude/skills/supabase-auth/SKILL.md`, `.claude/skills/netlify-serverless-patterns/SKILL.md`, `.claude/skills/github-commit-flow/SKILL.md`

## Troubleshooting: Google sign-in returns to the sign-in page
Unify now shows the reason in red ("Sign-in did not finish: …"). You can also see it in Supabase under **Logs → Auth**.
- **"Unable to exchange external code"**: the Client ID or Client secret in Supabase is wrong. In Google Cloud, open **Clients → Unify web**, click **Add secret**, and paste the new secret and the full Client ID (ending in `.apps.googleusercontent.com`) into Supabase **Authentication → Sign In / Providers → Google**. Save.
- **"Error getting user email from external provider"**: add the `openid`, `userinfo.email` and `userinfo.profile` scopes under Google Auth Platform **Data access**.
- **Google shows "redirect_uri_mismatch"**: the **Authorized redirect URI** in Google must be exactly the Supabase Callback URL `https://<project>.supabase.co/auth/v1/callback`.
- **"Access blocked" / "app is being tested"**: add your Google address under **Audience → Test users**.
- **"Database error saving new user"**: re-run `supabase/migrations/20261213000100_auth_profiles.sql` only if the `on_auth_user_created` trigger is missing; otherwise check **Logs → Postgres**.

## Troubleshooting: "Order not placed. Sign-in is not set up yet"
The order Function could not read the Supabase settings. Since 2026-12-14 the Functions also accept the `VITE_SUPABASE_URL` / `VITE_SUPABASE_PUBLISHABLE_KEY` values, and a URL pasted with a path (`/rest/v1/`). Netlify Functions only see variables that existed **when the site was last deployed**, so after any change to environment variables run **Deploys → Trigger deploy → Clear cache and deploy project**. In each variable's settings, the **Functions** scope must be ticked (or "All scopes").

## Troubleshooting: "Order not placed. You do not have access to this."
The order Function verified your sign-in but could not read your profile with the server's Supabase key. Make `SUPABASE_PUBLISHABLE_KEY` exactly the same value as `VITE_SUPABASE_PUBLISHABLE_KEY` (the `sb_publishable_…` key from Supabase **Project Settings → API Keys**), then **Trigger deploy → Clear cache and deploy project**. Since 2026-12-14 the Functions also retry with the browser key, and Netlify **Logs → Functions → orders** shows `role_lookup_failed:<code>` if it still fails.
