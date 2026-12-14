import { describe, expect, it } from 'vitest';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { Markdown, safeHref } from '../../src/lib/markdown';
import { lineDiff, diffStats } from '../../src/lib/diff';
import { chooseStrategy } from '../../src/sw/routing';
import { deliveryWindows, planningSuggestions } from '../../src/features/business/automation';
import { isIOS } from '../../src/lib/install';

const O = 'https://unify.example';
const get = (path: string, extra: Record<string, unknown> = {}) => ({ url: `${O}${path}`, method: 'GET', ...extra });

describe('safe Markdown (T-M3)', () => {
  it('never renders raw HTML or unsafe links', () => {
    const html = renderToStaticMarkup(createElement(Markdown, { source: '# Hi\n<script>alert(1)</script>\n[x](javascript:alert(1)) [ok](https://open-meteo.com/) <img src=x onerror=alert(1)>' }));
    expect(html).not.toContain('<script');
    expect(html).not.toContain('<img');
    expect(html).not.toContain('href="javascript');
    expect(html).toContain('href="https://open-meteo.com/"');
    expect(html).toContain('&lt;script&gt;');
  });
  it('safeHref allows https and same-site paths only', () => {
    expect(safeHref('/menu')).toBe('/menu');
    expect(safeHref('http://x.example')).toBeNull();
    expect(safeHref('data:text/html,x')).toBeNull();
  });
});

describe('diff', () => {
  it('shows added and removed lines', () => {
    const d = lineDiff('a\nb\nc', 'a\nB\nc\nd');
    expect(diffStats(d)).toEqual({ added: 2, removed: 1 });
    expect(lineDiff(null, 'x')).toEqual([{ kind: 'add', text: 'x' }]);
  });
});

describe('service worker routing (Juno)', () => {
  it.each([
    ['/api/weather', 'network-only'], ['/api/orders', 'network-only'], ['/sw.js', 'network-only'], ['/version.json', 'network-only'],
    ['/account', 'network-only'], ['/orders', 'network-only'], ['/agents', 'network-only'],
    ['/assets/index-abc.js', 'cache-first'], ['/icons/icon-192.png', 'cache-first'], ['/menu.json', 'stale-while-revalidate'], ['/random.txt', 'network-only'],
  ])('%s -> %s', (path, strategy) => {
    expect(chooseStrategy(get(path), O)).toBe(strategy);
  });
  it('never caches cross-origin, non-GET or authorized requests', () => {
    expect(chooseStrategy({ url: 'https://x.supabase.co/rest/v1/orders', method: 'GET' }, O)).toBe('network-only');
    expect(chooseStrategy(get('/menu.json', { method: 'POST' }), O)).toBe('network-only');
    expect(chooseStrategy(get('/menu.json', { headers: new Headers({ Authorization: 'Bearer x' }) }), O)).toBe('network-only');
  });
  it('navigations are network-first (cached shell, then offline page)', () => {
    expect(chooseStrategy(get('/menu', { mode: 'navigate' }), O)).toBe('network-first');
  });
});

describe('automation and planning (Remy, Skye)', () => {
  const h = (time: string, condition: 'normal' | 'wet' | 'severe', bufferMin: number, gustMph = 10, feelsLikeF = 75) =>
    ({ time, code: 0, precipProbability: 0, gustMph, feelsLikeF, condition, bufferMin });
  it('groups delivery-delay windows and suggests a storm plan', () => {
    const hours = [h('2026-12-13T13:00', 'normal', 0), h('2026-12-13T14:00', 'severe', 15), h('2026-12-13T15:00', 'severe', 15), h('2026-12-13T16:00', 'wet', 5)];
    expect(deliveryWindows(hours)).toEqual([{ from: '2026-12-13T14:00', to: '2026-12-13T15:00', bufferMin: 15 }, { from: '2026-12-13T16:00', to: '2026-12-13T16:00', bufferMin: 5 }]);
    expect(planningSuggestions(hours, null)[0].title).toMatch(/Storm or heavy rain/);
  });
});

describe('install (Juno)', () => {
  it('detects iOS including iPadOS desktop mode', () => {
    expect(isIOS('Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)', 5)).toBe(true);
    expect(isIOS('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)', 5)).toBe(true);
    expect(isIOS('Mozilla/5.0 (Linux; Android 15; Pixel 9)', 5)).toBe(false);
  });
});
