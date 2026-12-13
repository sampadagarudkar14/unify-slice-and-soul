Source: https://playwright.dev/docs/emulation (retrieved 2026-12-13)
Source: https://playwright.dev/docs/network (retrieved 2026-12-13)
Source: https://playwright.dev/docs/api/class-browsercontext (retrieved 2026-12-13, `setOffline` and `route` sections)

# Playwright: phones, network mocking and offline

## Device emulation
- `devices` (from `@playwright/test`) is a registry of device parameters: user agent, screen size, viewport, `hasTouch`. Use per project:
  ```js
  projects: [{ name: 'Mobile Safari', use: { ...devices['iPhone 13'] } }]
  ```
- Pre-configured devices assume a platform (e.g. "Desktop Chrome" gives a Windows UA).
- Override `viewport` (or `isMobile`) **after** spreading `devices[...]`, because devices define them too. `page.setViewportSize()` changes one page.
- `isMobile`: whether the meta viewport tag is honoured and touch events enabled.
- Also emulable: `locale`, `timezoneId` (browser only, not the test runner; use `TZ` for the runner), `permissions` (e.g. `notifications`), `geolocation`, `colorScheme`, `reducedMotion`, `forcedColors`, `contrast`, `userAgent`, `javaScriptEnabled: false`.

## Offline
- Config: `use: { offline: true }`. At runtime: `await browserContext.setOffline(true)` (in a test: `context.setOffline(true)`).
- Offline emulation affects HTTP requests (navigations, `fetch()`, `XMLHttpRequest`). WebSocket behaviour differs per browser, and WebRTC is not affected. Don't rely on it for WebSocket loss tests.
- Pattern for Unify: load the app online so the service worker installs and precaches, then `setOffline(true)`, then navigate and expect the offline page.

## Network mocking
- `page.route(pattern, handler)` or `context.route(...)` (context routes also apply to popups). Handlers call `route.fulfill({ status, body, ... })`, `route.continue()` or `route.abort()`.
- Glob patterns: `*` = any characters except `/`, `**` = any including `/`; the pattern must match the whole URL. Use RegExp for complex cases.
- `page.waitForResponse()` to wait for a call after a click (create the promise before clicking).
- **Service workers hide requests from routing**: "if it appears network events are missing, disable Service Workers by setting `serviceWorkers` to `'block'`." Mock Service Worker (MSW) also makes requests invisible to `route()`.

## Unify conventions (PROPOSED, `testing-standards` skill)
- Projects for one iPhone and one Android device descriptor plus a 320 px narrow viewport.
- Mock Open-Meteo, Supabase, Claude and GitHub with `route.fulfill` in UI tests; never call real services or spend credits in CI.
- Two kinds of offline test: (1) with service workers allowed, to prove the offline page works; (2) with `serviceWorkers: 'block'` when the test needs to see and mock every request.
- Playwright's WebKit is not real iOS Safari; real-iPhone checks stay on the release checklist (**Not verified** as an official Playwright statement; general knowledge from docs/10 §5).
