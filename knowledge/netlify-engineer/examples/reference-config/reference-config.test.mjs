// Run from the repo root: node --test 'knowledge/netlify-engineer/examples/**/*.test.mjs'
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parseHeadersFile, parseCsp } from './headers-parser.mjs';

const here = (f) => new URL(f, import.meta.url);
const headersText = readFileSync(here('./_headers'), 'utf8');
const tomlText = readFileSync(here('./netlify.toml'), 'utf8');
const rules = parseHeadersFile(headersText);
const all = rules.find((r) => r.path === '/*');

test('_headers has a catch-all rule with every required security header', () => {
  assert.ok(all, 'a "/*" rule exists');
  for (const name of ['content-security-policy', 'strict-transport-security', 'x-content-type-options',
    'x-frame-options', 'referrer-policy', 'permissions-policy']) {
    assert.ok(all.headers.has(name), `missing ${name}`);
  }
  assert.equal(all.headers.get('x-content-type-options'), 'nosniff');
  assert.equal(all.headers.get('x-frame-options'), 'DENY');
  assert.match(all.headers.get('strict-transport-security'), /max-age=\d{7,}/);
});

test('CSP is strict where it matters', () => {
  const csp = parseCsp(all.headers.get('content-security-policy'));
  assert.deepEqual(csp.get('default-src'), ["'self'"]);
  assert.deepEqual(csp.get('script-src'), ["'self'"], 'no inline or remote scripts');
  assert.deepEqual(csp.get('frame-ancestors'), ["'none'"]);
  assert.deepEqual(csp.get('object-src'), ["'none'"]);
  assert.deepEqual(csp.get('base-uri'), ["'self'"]);
  const connect = csp.get('connect-src').join(' ');
  assert.ok(!connect.includes('anthropic.com'), 'Claude is only called from functions');
  assert.ok(!connect.includes('api.github.com'), 'GitHub is only called from functions');
  assert.ok(connect.includes('api.open-meteo.com'));
  assert.ok(!csp.get('script-src').includes("'unsafe-eval'"));
});

test('service worker is never cached long-term', () => {
  const sw = rules.find((r) => r.path === '/sw.js');
  assert.equal(sw.headers.get('cache-control'), 'no-cache');
});

test('parser joins repeated header names and rejects orphan headers', () => {
  const r = parseHeadersFile('/*\n  cache-control: max-age=0\n  Cache-Control: no-store\n');
  assert.equal(r[0].headers.get('cache-control'), 'max-age=0,no-store');
  assert.throws(() => parseHeadersFile('  X-Frame-Options: DENY\n'), /before any path/);
});

test('netlify.toml: build, functions dir, SPA fallback, and no secrets', () => {
  assert.match(tomlText, /^\[build\]$/m);
  assert.match(tomlText, /^\s*publish = "dist"$/m);
  assert.match(tomlText, /^\s*directory = "netlify\/functions"$/m);
  assert.match(tomlText, /^\s*status = 200$/m);
  const active = tomlText.split('\n').filter((l) => !l.trim().startsWith('#')).join('\n');
  assert.doesNotMatch(active, /\[build\.environment\]/, 'env vars in netlify.toml are invisible to functions; do not use them for secrets');
  assert.doesNotMatch(active, /(API_KEY|TOKEN|SECRET|PASSWORD)\s*=/i);
  assert.doesNotMatch(active, /rateLimit/, 'function rate limits cannot be set in netlify.toml');
});
