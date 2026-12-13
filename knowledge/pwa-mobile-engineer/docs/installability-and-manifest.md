Source: https://developer.mozilla.org/en-US/docs/Web/Progressive_web_apps/Guides/Making_PWAs_installable (retrieved 2026-12-13; page last modified 2026-12-10)
Source: https://web.dev/articles/maskable-icon (retrieved 2026-12-13)

# Installability and the web app manifest

## Manifest basics (MDN)
- A manifest is one JSON object linked with `<link rel="manifest" href="manifest.json" />`. "If the PWA has more than one page, every page must reference the manifest in this way."
- For a web app to be a PWA it must be installable, and to be installable it must include a manifest.

## Required members for Chromium browsers (Chrome, Samsung Internet, Edge)
- `name` **or** `short_name`
- `icons` containing a **192px** and a **512px** icon
- `start_url`
- `display` and/or `display_override`
- `prefer_related_applications` must be `false` or absent
- `id` is not required but **recommended** ("Always include an `id`").

## HTTPS
Installable PWAs must be served over `https`, or from `localhost` / `127.0.0.1` (with or without port). This is stricter than "secure context", which also accepts `file://`. Netlify serves HTTPS.

## Service worker is not required for install
MDN: "While not a requirement for a PWA to be installable, many PWAs use service workers to provide an offline experience." Unify still ships one, for the offline page.

## Display modes
- `"standalone"`: looks like a platform app, no browser UI. `"browser"`: opens in a tab.
- Unsupported modes fall back along a predefined sequence; `display_override` redefines it.

## Install UI
- In-page options (MDN, current guidance): the `<install>` element (declarative, no JS), `Navigator.install()` (programmatic), and `beforeinstallprompt` with `prompt()`, which "should only be used as a fallback for non-supporting browsers". Browser support for `<install>`/`Navigator.install()` is **Not verified**; treat them as progressive enhancement.
- `description` and `screenshots` appear in the install prompt **on Android only**.
- Platform support:
  - Android: only Chrome (with Google Mobile Services) and Samsung Internet (on Samsung devices) install **WebAPKs** (launcher, app switcher, settings). Firefox, Edge, Opera and Chrome without GMS add a browser-badged shortcut.
  - iOS 16.3 and earlier: install only with Safari. iOS 16.4+: from the Share menu in Safari, Chrome, Edge, Firefox and Orion.
  - Desktop Firefox does not install PWAs from a manifest; Safari 17+ on macOS supports Add to Dock.

## Maskable icons (web.dev)
- Android 8.0 adaptive icons crop icons into different shapes; non-maskable icons get a **white background**.
- Safe zone: important parts (logo) must sit in a central circle with **radius 40% of the icon width**; the outer edge may be cropped.
- `purpose` defaults to `"any"`. Set `"maskable"` for the adaptive version. Space-separated values such as `"any maskable"` are allowed, but a separate maskable file is clearer because a padded maskable image looks small when used as `any`.
- Check the safe area in Chrome DevTools > Application > Icons ("Show only the minimum safe area for maskable icons") or maskable.app.

## Unify application (PROPOSED)
- `id: "/"`, `start_url: "/?source=pwa"`, `scope: "/"`, `display: "standalone"`, icons 192 + 512 (`any`) and 512 (`maskable`). See `../examples/manifest/`.
- Add `<link rel="apple-touch-icon" href="/icons/apple-touch-180.png">` for iOS (see `ios-home-screen-and-push.md`).
- Colours and final names are owner/Sable decisions; `short_name` length limit for home screens is **Not verified** as a hard rule (keep it short, about 12 characters).
