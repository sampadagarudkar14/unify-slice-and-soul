Source: https://playwright.dev/docs/accessibility-testing (retrieved 2026-12-13)

# Automated accessibility scans with @axe-core/playwright

## How
```js
import AxeBuilder from '@axe-core/playwright';
const results = await new AxeBuilder({ page })
  .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
  .analyze();
expect(results.violations).toEqual([]);
```
- `analyze()` scans the page **in its current state**. Open menus/dialogs and `waitFor()` the state first.
- `.include(selector)` limits the scan; `.exclude(selector)` skips an element **and all descendants** for **all** rules; `.disableRules(['rule-id'])` turns off specific rules (rule IDs from `violation.id`).
- The tags above match Accessibility Insights' automated checks (WCAG A and AA). Full tag list: axe-core API docs (not re-read).
- Known issues: don't snapshot the whole `violations` array (fragile); snapshot a fingerprint (`rule` + `targets`).
- Attach full results for debugging with `testInfo.attach('accessibility-scan-results', { body, contentType: 'application/json' })`.
- Share configuration with a fixture (`makeAxeBuilder`) built with `test.extend`.

## The disclaimer (quote)
"Automated accessibility tests can detect some common accessibility problems such as missing or invalid properties. But many accessibility problems can only be discovered through manual testing. We recommend using a combination of automated testing, manual accessibility assessments, and inclusive user testing."

## Unify use (PROPOSED)
- Scan every key screen state (menu, builder, cart, checkout, sign-in, order tracking, Agents page) on a phone viewport.
- Unify targets **WCAG 2.2 AA** (see `wcag-22-aa.md`). Whether axe-core offers a `wcag22aa` tag for the new 2.2 rules (e.g. target size) is **Not verified**; check the axe-core tag list when tests are written. Until then, 2.5.8 Target Size and 2.4.11 Focus Not Obscured need explicit checks (bounding-box size, focused element visible above the sticky cart bar).
- Manual VoiceOver (iPhone) and TalkBack (Android) passes stay on the release checklist.
