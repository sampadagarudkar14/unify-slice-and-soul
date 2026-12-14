// End-to-end tests on phone viewports (Quinn). Real Chromium, production build served by
// `vite preview`, all network calls mocked (tests/e2e/mocks.mjs). Run: npm run test:e2e
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { execSync } from 'node:child_process';
import { installMocks, seedSession } from './mocks.mjs';

const require = createRequire(import.meta.url);
const globalRoot = execSync('npm root -g').toString().trim();
const { chromium, devices } = require(require.resolve('playwright', { paths: [process.cwd(), globalRoot] }));
const AXE = require.resolve('axe-core/axe.min.js');
const BASE = process.env.E2E_BASE_URL ?? 'http://localhost:4173';

const PHONES = { iphone: devices['iPhone 13'], android: devices['Pixel 7'] };
let browser;
before(async () => { browser = await chromium.launch(); });
after(async () => { await browser?.close(); });

async function newPage(phone = 'iphone', opts = {}) {
  const { defaultBrowserType: _d, ...device } = PHONES[phone];
  const context = await browser.newContext({ ...device, serviceWorkers: opts.serviceWorkers ?? 'block' });
  const state = await installMocks(context, { role: opts.role ?? null });
  if (opts.role) await seedSession(context);
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  return { context, page, state, errors };
}

async function axe(page) {
  await page.addScriptTag({ path: AXE });
  const result = await page.evaluate(async () => (await window.axe.run(document, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'] })).violations
    .filter((v) => v.impact === 'serious' || v.impact === 'critical').map((v) => `${v.id}: ${v.nodes.length} node(s)`));
  return result;
}

async function noHorizontalScroll(page) {
  return page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1);
}

for (const phone of Object.keys(PHONES)) {
  test(`${phone}: home shows brand, prototype location and weather with attribution`, async () => {
    const { page, context, errors } = await newPage(phone);
    await page.goto(BASE);
    await page.getByRole('heading', { level: 1 }).waitFor();
    assert.match(await page.textContent('body'), /Connecting Customers, Businesses and AI\./);
    assert.match(await page.textContent('body'), /prototype location/);
    const credit = page.getByRole('link', { name: 'Weather data by Open-Meteo.com' }).first();
    await credit.waitFor();
    assert.equal(await credit.getAttribute('href'), 'https://open-meteo.com/');
    assert.match(await page.textContent('body'), /Pickup estimate \+5 min/);
    assert.ok(await noHorizontalScroll(page), 'no horizontal scrolling');
    assert.deepEqual(await axe(page), [], 'no serious/critical axe violations on home');
    assert.deepEqual(errors, []);
    await context.close();
  });

  test(`${phone}: menu -> cart; signed-out checkout explains why ordering is blocked`, async () => {
    const { page, context } = await newPage(phone);
    await page.goto(`${BASE}/menu`);
    await page.getByRole('button', { name: 'Add Margherita to cart' }).click();
    await page.getByRole('button', { name: 'Add Garlic Knots to cart' }).click();
    await page.getByRole('link', { name: 'View cart' }).click();
    await page.getByRole('heading', { name: 'Cart' }).waitFor();
    assert.match(await page.textContent('.totals'), /\$20\.00/);
    assert.match(await page.textContent('body'), /Ready in about 20 minutes/);
    await page.getByRole('link', { name: 'Sign in to order' }).waitFor();
    const target = await page.getByRole('button', { name: /One more Margherita/ }).boundingBox();
    assert.ok(target.width >= 44 && target.height >= 44, 'stepper target is at least 44x44');
    assert.deepEqual(await axe(page), [], 'no serious/critical axe violations on cart');
    await context.close();
  });
}

test('iphone: sign in, place a pickup order, see install instructions after the first order', async () => {
  const { page, context, state } = await newPage('iphone');
  await page.goto(`${BASE}/menu`);
  await page.getByRole('button', { name: 'Add Pepperoni to cart' }).click();
  await page.goto(`${BASE}/sign-in?next=/cart`);
  await page.getByLabel('Email').fill('owner@example.test');
  await page.getByLabel('Password').fill('correct horse battery');
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await page.getByRole('button', { name: /Place pickup order/ }).click();
  await page.getByRole('heading', { name: 'Order placed' }).waitFor();
  assert.equal(state.orders.length, 1);
  assert.deepEqual(state.orders[0].lines, [{ id: 'pepperoni', qty: 1 }], 'only ids and quantities are sent, no prices');
  assert.match(state.orders[0].idempotencyKey, /^[0-9a-f-]{36}$/);
  const dialog = page.getByRole('dialog', { name: 'Add Unify to your Home Screen' });
  await dialog.waitFor();
  assert.match(await dialog.textContent(), /Add to Home Screen/);
  await context.close();
});

test('android: a normal user cannot see or use the Agents page', async () => {
  const { page, context } = await newPage('android', { role: 'user' });
  await page.goto(`${BASE}/agents`);
  await page.getByText('This page is only for the Slice & Soul super admin.').waitFor();
  assert.equal(await page.getByRole('link', { name: 'Agents' }).count(), 0);
  await context.close();
});

test('iphone: super admin sees the 13 agents, the full diff, and Approve asks to re-authenticate', async () => {
  const { page, context } = await newPage('iphone', { role: 'super_admin' });
  await page.goto(`${BASE}/agents`);
  await page.getByRole('heading', { name: 'Feature Garden Verde this week' }).waitFor();
  assert.equal(await page.locator('.agent-list button').count(), 13);
  const diff = page.getByLabel('Changes to src/content/home.json');
  assert.match(await diff.textContent(), /-\s+"text": "Try the Spicy Honey pizza"/);
  assert.match(await diff.textContent(), /\+\s+"text": "Try the Garden Verde pizza"/);
  await page.getByRole('button', { name: 'Approve and publish' }).click();
  await page.getByRole('dialog', { name: 'Confirm it is you' }).waitFor();
  assert.deepEqual(await axe(page), [], 'no serious/critical axe violations on Agents page');
  await context.close();
});

test('offline: the menu still opens after one online visit; ordering is disabled with a reason', async () => {
  const { page, context } = await newPage('android', { serviceWorkers: 'allow' });
  await page.goto(`${BASE}/menu`);
  await page.getByRole('heading', { name: 'Pizza' }).waitFor();
  await page.evaluate(async () => { await navigator.serviceWorker.ready; });
  await page.reload(); // let the active worker control the page and fill its caches
  await page.getByRole('heading', { name: 'Pizza' }).waitFor();
  await page.waitForTimeout(500);
  await context.setOffline(true);
  await page.reload();
  await page.getByRole('heading', { name: 'Pizza' }).waitFor();
  assert.match(await page.textContent('body'), /prices may have changed/);
  await page.getByRole('button', { name: 'Add Margherita to cart' }).click();
  await page.getByRole('link', { name: 'View cart' }).click();
  await page.getByText('You are offline. Ordering needs a connection.').waitFor();
  await context.close();
});

test('pages: How It Works lists the agent team; Resources links official docs and the repository', async () => {
  const { page, context } = await newPage('iphone');
  await page.goto(`${BASE}/how-it-works`);
  await page.getByRole('heading', { name: /The agent team \(13 agents\)/ }).waitFor();
  await page.goto(`${BASE}/resources`);
  const repo = page.getByRole('link', { name: 'Unify source code on GitHub' });
  assert.equal(await repo.getAttribute('href'), 'https://github.com/sampadagarudkar14/unify-slice-and-soul');
  assert.ok(await page.getByRole('link', { name: 'Open-Meteo forecast API' }).count());
  assert.deepEqual(await axe(page), []);
  await context.close();
});
