// Renders the PROPOSED "U" monogram app icons (DR-15) to PNG with Playwright's Chromium.
// Run once when the design changes: NODE_PATH=$(npm root -g) node scripts/generate-icons.mjs
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const out = fileURLToPath(new URL('../public/icons/', import.meta.url));

const svg = (size, maskable) => {
  const pad = maskable ? size * 0.2 : size * 0.06;
  const r = maskable ? 0 : size * 0.22;
  const inner = size - pad * 2;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">
  <rect width="${size}" height="${size}" rx="${r}" fill="#1E5631"/>
  <rect x="${pad}" y="${pad}" width="${inner}" height="${inner}" rx="${inner * 0.2}" fill="none" stroke="#C9A227" stroke-width="${size * 0.035}"/>
  <text x="50%" y="54%" text-anchor="middle" dominant-baseline="middle" font-family="Georgia, 'Times New Roman', serif" font-weight="700" font-size="${inner * 0.62}" fill="#FAF6EC">U</text>
</svg>`;
};
const browser = await chromium.launch();
const page = await browser.newPage();
for (const [name, size, maskable] of [['icon-192.png', 192, false], ['icon-512.png', 512, false], ['icon-maskable-512.png', 512, true], ['apple-touch-icon-180.png', 180, true]]) {
  await page.setViewportSize({ width: size, height: size });
  await page.setContent(`<html><body style="margin:0;background:transparent">${svg(size, maskable)}</body></html>`);
  await page.screenshot({ path: `${out}${name}`, omitBackground: !maskable });
}
await browser.close();
console.log('icons written');
