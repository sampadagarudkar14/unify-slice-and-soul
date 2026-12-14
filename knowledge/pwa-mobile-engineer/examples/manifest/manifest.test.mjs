import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { validateManifest } from './validate-manifest.mjs';

const manifest = JSON.parse(readFileSync(new URL('./unify.webmanifest', import.meta.url), 'utf8'));
const clone = () => structuredClone(manifest);

test('Unify manifest passes with no errors and no warnings', () => {
  assert.deepEqual(validateManifest(manifest), { errors: [], warnings: [] });
});

test('has the members Chromium needs to offer install', () => {
  assert.ok(manifest.name && manifest.short_name);
  assert.equal(manifest.start_url, '/?source=pwa');
  assert.equal(manifest.display, 'standalone');
  assert.equal(manifest.id, '/');
  assert.equal(manifest.scope, '/');
  assert.equal(manifest.prefer_related_applications, undefined);
});

test('colours follow the design-system tokens (forest green brand, cream background, DR-15)', () => {
  assert.equal(manifest.theme_color, '#1E5631');
  assert.equal(manifest.background_color, '#FAF6EC');
});

test('missing 512 icon is an error', () => {
  const m = clone();
  m.icons = m.icons.filter((i) => i.sizes !== '512x512' || i.purpose !== 'any');
  assert.ok(validateManifest(m).errors.includes('a 512x512 icon with purpose "any" is required'));
});

test('a maskable-only 192 icon does not count as the 192 "any" icon', () => {
  const m = clone();
  m.icons[0].purpose = 'maskable';
  assert.ok(validateManifest(m).errors.includes('a 192x192 icon with purpose "any" is required'));
});

test('missing maskable icon is an error', () => {
  const m = clone();
  m.icons = m.icons.filter((i) => i.purpose !== 'maskable');
  assert.ok(validateManifest(m).errors.some((e) => e.includes('maskable')));
});

test('no name and no short_name is an error; short_name alone is fine', () => {
  const m = clone();
  delete m.name; delete m.short_name;
  assert.ok(validateManifest(m).errors.includes('name or short_name is required'));
  const n = clone();
  delete n.name;
  assert.deepEqual(validateManifest(n).errors, []);
});

test('prefer_related_applications true blocks install', () => {
  const m = clone();
  m.prefer_related_applications = true;
  assert.ok(validateManifest(m).errors.includes('prefer_related_applications must be false or absent'));
});

test('start_url outside scope or on another origin is an error', () => {
  const m = clone();
  m.scope = '/app/';
  assert.ok(validateManifest(m).errors.includes('start_url must be inside scope'));
  const n = clone();
  n.start_url = 'https://evil.example/';
  assert.ok(validateManifest(n).errors.includes('start_url must be same-origin'));
});

test('missing id is a warning, not an error', () => {
  const m = clone();
  delete m.id;
  const r = validateManifest(m);
  assert.deepEqual(r.errors, []);
  assert.ok(r.warnings.some((w) => w.startsWith('id is recommended')));
});
