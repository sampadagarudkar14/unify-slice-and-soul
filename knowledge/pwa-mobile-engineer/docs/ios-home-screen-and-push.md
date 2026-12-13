Source: https://webkit.org/blog/13878/web-push-for-web-apps-on-ios-and-ipados/ (retrieved 2026-12-13; post dated 2023-02-16, iOS/iPadOS 16.4)

# iPhone and iPad: Home Screen web apps and Web Push

## Home Screen web apps
- Users add a site with Share > **Add to Home Screen**. There is no `beforeinstallprompt` on iOS (see MDN in `installability-and-manifest.md`), so Unify shows a short instruction sheet instead.
- A manifest with `display` set to `standalone` or `fullscreen` makes the added site open as a **Home Screen web app** (own App Switcher entry). Without a manifest or the web-app-capable meta tag it is saved as a bookmark that opens in the default browser.
- Since iOS/iPadOS 16.4, third-party browsers can also offer Add to Home Screen; the manifest rule applies whichever browser added it.
- Icons: manifest `icons` are supported since iOS/iPadOS 15.4; `apple-touch-icon` in the HTML head also works, and **if both exist, `apple-touch-icon` takes precedence**. Without any icon, 16.4 shows a monogram.
- Manifest `id` is supported from 16.4; iOS combines it with the user-chosen name to tell multiple installs apart (Focus sync).

## Web Push (iOS/iPadOS 16.4+)
- Works only for web apps **added to the Home Screen**, using Push API + Notifications API + Service Workers.
- Permission may be requested **only in response to direct user interaction** (e.g. tapping a "Notify me" button).
- Notifications appear on the Lock Screen, in Notification Center and on a paired Apple Watch, and respect Focus.
- Same W3C Web Push as Safari 16.1 on macOS; use feature detection, not browser detection.
- No Apple Developer Program membership needed. If you control server push endpoints, allow `*.push.apple.com`.
- Badging API: `setAppBadge()` / `clearAppBadge()` supported for Home Screen web apps.

## Unify application (PROPOSED)
- Detect iOS non-standalone and offer a dismissible "Tap Share, then Add to Home Screen" sheet; never block content behind install.
- Push ("Your order is out for delivery") is phase 2 and an owner decision; ask only from an explicit button after an order; explain that iPhone users must add the app to the Home Screen first.
- **Not verified:** iOS storage eviction rules for Home Screen apps and Background Sync support. Assume caches can disappear and the app must work cache-cold.
