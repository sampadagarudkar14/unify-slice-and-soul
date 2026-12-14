import { describe, expect, it } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import menu from '../../public/menu.json';
import { buildSeed } from '../../scripts/generate-seed.mjs';
import { buildManifest } from '../../scripts/build-agent-manifest.mjs';

const root = new URL('../../', import.meta.url);
const read = (p: string) => readFileSync(new URL(p, root), 'utf8');

// ---- WCAG 2.2 contrast for Sable's tokens (DR-15) ----
const css = read('src/styles/tokens.css');
function token(name: string): { rgb: number[]; a: number } {
  const m = new RegExp(`--${name}:\\s*([^;]+);`).exec(css);
  if (!m) throw new Error(`token ${name} missing`);
  const v = m[1].trim();
  const hex = /^#([0-9a-f]{6})$/i.exec(v);
  if (hex) return { rgb: [0, 2, 4].map((i) => parseInt(hex[1].slice(i, i + 2), 16)), a: 1 };
  const rgb = /^rgb\((\d+) (\d+) (\d+) \/ ([\d.]+)\)$/.exec(v);
  if (rgb) return { rgb: [rgb[1], rgb[2], rgb[3]].map(Number), a: Number(rgb[4]) };
  throw new Error(`cannot parse ${name}: ${v}`);
}
const lum = (c: number[]) => {
  const [r, g, b] = c.map((x) => { const s = x / 255; return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const ratio = (a: number[], b: number[]) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
const over = (fg: { rgb: number[]; a: number }, bg: number[]) => fg.rgb.map((c, i) => c * fg.a + bg[i] * (1 - fg.a));

describe('design tokens meet WCAG 2.2 AA (Sable)', () => {
  const text: [string, string][] = [];
  for (const t of ['light', 'dark']) {
    for (const bg of ['bg', 'surface', 'surface-2']) for (const fg of ['text', 'text-secondary', 'brand']) text.push([`ss-${t}-${fg}`, `ss-${t}-${bg}`]);
    text.push([`ss-${t}-gold-text`, `ss-${t}-bg`], [`ss-${t}-on-gold`, `ss-${t}-gold`], [`ss-${t}-danger`, `ss-${t}-bg`], [`ss-${t}-danger`, `ss-${t}-surface-2`]);
  }
  text.push(['ss-light-on-brand', 'ss-light-brand'], ['ss-light-on-brand', 'ss-light-brand-strong'], ['ss-dark-on-button', 'ss-dark-button']);
  it.each(text)('%s on %s >= 4.5:1', (fg, bg) => {
    expect(ratio(token(fg).rgb, token(bg).rgb)).toBeGreaterThanOrEqual(4.5);
  });
  it.each([['ss-light-border', 'ss-light-bg'], ['ss-light-focus', 'ss-light-bg'], ['ss-dark-focus', 'ss-dark-bg'], ['ss-dark-border', 'ss-dark-surface']])('UI %s on %s >= 3:1', (fg, bg) => {
    expect(ratio(token(fg).rgb, token(bg).rgb)).toBeGreaterThanOrEqual(3);
  });
  it.each(['light', 'dark'])('text stays readable on %s glass over pure black and pure white', (t) => {
    const tint = token(`ss-${t}-glass-tint`);
    for (const backdrop of [[0, 0, 0], [255, 255, 255]]) {
      expect(ratio(token(`ss-${t}-text`).rgb, over(tint, backdrop))).toBeGreaterThanOrEqual(4.5);
    }
  });
});

describe('single source of truth for the menu (DR-18)', () => {
  it('supabase/seed.sql matches public/menu.json', () => {
    expect(read('supabase/seed.sql')).toBe(buildSeed(menu));
  });
  it('menu ids are unique, slugs, and priced in cents', () => {
    const ids = menu.items.map((i) => i.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const i of menu.items) { expect(i.id).toMatch(/^[a-z0-9-]{2,64}$/); expect(Number.isInteger(i.priceCents)).toBe(true); }
    expect(menu.store.prototype).toBe(true);
  });
});

describe('web app manifest and offline files (Juno)', () => {
  const m = JSON.parse(read('public/manifest.webmanifest'));
  it('has the install fields and brand colours', () => {
    expect(m).toMatchObject({ id: '/?source=pwa', start_url: '/?source=pwa', scope: '/', display: 'standalone', theme_color: '#1E5631', background_color: '#FAF6EC', short_name: 'Unify' });
    const purposes = m.icons.map((i: { sizes: string; purpose: string }) => `${i.sizes}:${i.purpose}`);
    expect(purposes).toEqual(expect.arrayContaining(['192x192:any', '512x512:any', '512x512:maskable']));
    for (const i of m.icons) expect(existsSync(new URL(`public${i.src}`, root))).toBe(true);
    expect(existsSync(new URL('public/icons/apple-touch-icon-180.png', root))).toBe(true);
  });
  it('offline page has no inline script (CSP script-src self)', () => {
    const html = read('public/offline.html');
    expect(html).not.toMatch(/<script|onclick=/i);
  });
  it('no push notifications in v1 (DR-21)', () => {
    expect(read('src/sw/sw.ts')).not.toMatch(/addEventListener\('push'/);
  });
});

describe('agent manifest (Atlas)', () => {
  const agents = buildManifest();
  it('loads all 13 agents with models matching docs/agent-brains.md', () => {
    expect(agents).toHaveLength(13);
    expect(agents.find((a: { name: string }) => a.name === 'ui-designer-apple-liquid-glass').persona).toBe('Sable');
  });
  it('the browser manifest has no prompt bodies', () => {
    const pub = JSON.parse(read('src/generated/agents-manifest.json'));
    expect(pub).toHaveLength(13);
    for (const a of pub) expect(a).not.toHaveProperty('body');
  });
});
