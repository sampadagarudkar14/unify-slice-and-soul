# Wren's worked examples

| File | What it shows |
|---|---|
| `reorder-usual-in-3-taps.md` | A full user-flow spec: goal and tap budget, happy path table (2 taps, 1 spare), alternate and error paths (unavailable item, price change, closed store, weather delay with Open-Meteo credit, expired session, offline, server error), accessibility details and Given/When/Then acceptance criteria. |
| `signin-and-agents-access-flow.md` | Annotated wireframes for the sign-in sheet (email/password and Continue with Google), the Google return path, and Agents-page access by role, including the "no access" screen for non-super-admins, server 401/403 behaviour, acceptance criteria and owner decisions. |

## Were these run?
These are design specs in Markdown, not code, so there is nothing to execute. They were checked by hand on 2026-12-13 against the sources in `../docs/` and the project decisions (DR-03, DR-12) and research docs 01, 02, 04, 06, 09, 10 and 11. The acceptance criteria are written so QA (Quinn) can turn them into Playwright tests later; none of those tests exist yet.
