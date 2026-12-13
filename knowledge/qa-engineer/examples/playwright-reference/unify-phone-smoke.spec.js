// REFERENCE FILE: NOT RUN. Playwright and @axe-core/playwright are not installed in this
// repository (no installs allowed at this stage) and there is no Unify app to test yet.
// APIs used here come from playwright.dev (emulation, network, accessibility-testing,
// class-browsercontext), retrieved 2026-12-13. Expected location once the app exists:
// tests/e2e/unify-phone-smoke.spec.js, with baseURL set in playwright.config.
import { test, expect, devices } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

// Phone viewport: spread the device first, so later overrides would win.
test.use({ ...devices['iPhone 13'] });

// Mock every third-party and server call so the test is deterministic and free.
async function mockBackends(page) {
  await page.route('**/.netlify/functions/weather*', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        condition: 'wet', etaBufferMin: 5, menuMood: 'cozy',
        suggestion: 'Cozy night in: comfort bundle with garlic knots',
        attribution: { text: 'Weather data by Open-Meteo.com', href: 'https://open-meteo.com/' },
        source: 'open-meteo',
      }),
    }),
  );
  await page.route('**/api.open-meteo.com/**', (route) => route.abort()); // the browser must never call it directly
}

test.describe('Unify on a phone', () => {
  test('menu has no automatically detectable WCAG A/AA violations', async ({ page }) => {
    await mockBackends(page);
    await page.goto('/');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    const results = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
      .analyze();
    expect(results.violations).toEqual([]);
  });

  test('weather card shows the Open-Meteo attribution link', async ({ page }) => {
    await mockBackends(page);
    await page.goto('/');
    await expect(page.getByRole('link', { name: 'Weather data by Open-Meteo.com' })).toHaveAttribute('href', 'https://open-meteo.com/');
  });

  test('main buttons meet the 24x24 CSS px minimum (WCAG 2.5.8)', async ({ page }) => {
    await mockBackends(page);
    await page.goto('/');
    for (const button of await page.getByRole('button').all()) {
      const box = await button.boundingBox();
      if (box) expect(Math.min(box.width, box.height)).toBeGreaterThanOrEqual(24);
    }
  });

  test('offline: the precached offline page appears and nothing private was cached', async ({ page, context }) => {
    await mockBackends(page);
    await page.goto('/');
    // Wait until the service worker controls the page (it installs on the first visit).
    await page.evaluate(async () => { await navigator.serviceWorker.ready; });
    await page.reload();

    await context.setOffline(true);
    await page.goto('/menu');
    await expect(page.getByText(/you are offline/i)).toBeVisible();
    await expect(page.getByRole('link', { name: /call/i })).toHaveAttribute('href', /^tel:/);

    const cachedUrls = await page.evaluate(async () => {
      const urls = [];
      for (const name of await caches.keys()) {
        const cache = await caches.open(name);
        for (const req of await cache.keys()) urls.push(req.url);
      }
      return urls;
    });
    expect(cachedUrls.filter((u) => /\/\.netlify\/functions\/|\/auth|\/orders|\/admin|\/agents/i.test(new URL(u).pathname))).toEqual([]);
    await context.setOffline(false);
  });
});
