# Unify release gate checklist (Quinn)

A release ships only when every box is ticked or the owner has accepted a named exception in writing. Evidence (test output, screenshots, device notes) goes in the release report. Budgets and device lists are PROPOSED (docs/10) until the owner approves them.

## 1. Automated tests (CI)
- [ ] Unit tests pass (pricing, cart totals, discount/loyalty rules, weather rules, path allow/deny list, manifest validator, SW routing table).
- [ ] Integration tests pass for every Netlify Function: missing/invalid Supabase token gives 401, wrong role gives 403, RLS stops user A reading user B's orders.
- [ ] Approve flow passes against **mocked** GitHub only: super_admin only, deny-listed paths rejected before any call, serial PUTs with `sha`, 409 handled (see `approve-flow-mock/`).
- [ ] No test calls real GitHub, Claude, Supabase production or Open-Meteo; a network guard fails the run if one does.
- [ ] Playwright end-to-end passes on an iPhone descriptor, an Android descriptor and a 320 px viewport: browse, customise, checkout (no real payment), order status, sign-in, Agents page (super_admin) and Agents page refused for a normal user.

## 2. Offline and install
- [ ] Offline test: after one online visit, offline navigation shows `/offline.html` with a working `tel:` link; ordering is blocked offline with a clear message.
- [ ] Cache Storage contains no `/.netlify/functions/`, auth, orders, admin or Agents URLs after a full flow.
- [ ] Manifest test passes (name/short_name, start_url, display, id, scope, 192 + 512 icons, maskable icon); icons checked in DevTools for the maskable safe zone.
- [ ] Installed and launched once on a real Android phone (Chrome with GMS) and a real iPhone (Add to Home Screen, opens standalone).
- [ ] New-version banner appears after a deploy; no forced reload during checkout.

## 3. Accessibility (WCAG 2.2 AA)
- [ ] axe scan (`wcag2a`, `wcag2aa`, `wcag21a`, `wcag21aa`) has zero violations on every key screen state; known exceptions use fingerprints, not full snapshots.
- [ ] Explicit checks for 2.2 rules axe may not cover: targets >= 24 x 24 CSS px (design target 44), focused element never fully hidden by sticky bars, no drag-only actions, paste allowed in sign-in fields, help/assistant in the same place on every screen.
- [ ] Manual pass with VoiceOver (iPhone) and TalkBack (Android), keyboard only, and 200% zoom on menu, checkout and sign-in.

## 4. Performance
- [ ] Lab on mobile profile: LCP <= 2.5 s, TBT < 200 ms, CLS <= 0.1, initial JS <= 150 KB gzipped.
- [ ] Field p75 (when real-user data exists): LCP <= 2.5 s, INP <= 200 ms, CLS <= 0.1.

## 5. Weather and content rules
- [ ] Every screen with weather-derived content shows "Weather data by Open-Meteo.com" linking to https://open-meteo.com/.
- [ ] Weather outage (mocked 400/5xx/timeout) leaves ordering working with no buffer and no weather promo.
- [ ] The browser never calls Open-Meteo, Claude or GitHub directly.

## 6. Security and secrets
- [ ] Secret scan of the diff and the built bundle: no `sk-ant-`, `ghp_`, `github_pat_`, `sb_secret_` or other keys; only the Supabase publishable key in the browser.
- [ ] Security-engineer sign-off on any change to functions, auth, headers or the Agents page.

## 7. Sign-off
- [ ] All failures fixed or listed as owner-accepted exceptions.
- [ ] Release report sent to the orchestrator with results, evidence, open risks and **Decisions for the owner**.
