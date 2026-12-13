// Run from the repo root: node --test knowledge/security-engineer/examples/path-policy/*.test.mjs
// Node 22 built-ins only. Fake secrets are assembled at runtime from random
// bytes so that no realistic-looking key is ever stored in this file.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { checkPath, checkProposal, scanForSecrets, DEFAULT_POLICY } from './path-policy.mjs';

const rand = (n) => randomBytes(n).toString('hex').slice(0, n); // [0-9a-f]{n}
const fakeAnthropic = () => ['sk', 'ant', 'api03', rand(40)].join('-');
const fakeGithubPat = () => 'github' + '_pat_' + rand(30);
const fakeSupabaseSecret = () => 'sb' + '_secret_' + rand(24);
const fakeGhp = () => 'gh' + 'p_' + rand(36);

test('allows a normal file inside the allow-list', () => {
  assert.deepEqual(checkPath('src/content/menu.json'), []);
  assert.deepEqual(checkPath('styles/theme.css'), []);
  assert.deepEqual(checkPath('public/icons/icon-192.png'), []);
});

test('rejects paths outside the allow-list', () => {
  assert.match(checkPath('README.md').join(), /outside the allow-list/);
  assert.match(checkPath('scripts/deploy.sh').join(), /outside the allow-list/);
});

test('deny-list wins over the allow-list', () => {
  assert.match(checkPath('src/.env.local').join(), /deny-list/);
  assert.match(checkPath('src/sw.js').join(), /deny-list/);
  assert.match(checkPath('docs/secrets.md').join(), /deny-list/);
  assert.match(checkPath('public/app.js').join(), /deny-list/);
});

test('protected server, CI and agent files are refused', () => {
  for (const p of ['.github/workflows/ci.yml', 'netlify.toml', 'netlify/functions/agent-approve.mts',
    '.claude/agents/orchestrator.md', 'CLAUDE.md', 'supabase/migrations/001_profiles.sql', 'package.json']) {
    assert.notDeepEqual(checkPath(p), [], `${p} should be refused`);
  }
});

test('deny-list matching is case-insensitive', () => {
  assert.match(checkPath('src/SW.JS').join(), /deny-list/);
  assert.match(checkPath('SRC/.ENV').join(), /deny-list/);
});

test('rejects traversal and non-canonical paths without fixing them', () => {
  const bad = ['src/../netlify/functions/x.mts', '../etc/passwd', 'src/./a.css', 'src//a.css',
    '/src/a.css', '~/a.css', 'src\\a.css', 'src/%2e%2e/a.css', 'src/a\u0000.css', 'src/dir/'];
  for (const p of bad) assert.notDeepEqual(checkPath(p), [], `${JSON.stringify(p)} should be refused`);
  assert.match(checkPath('src/../netlify/functions/x.mts').join(), /parent-directory/);
});

test('rejects binary extensions and over-long paths', () => {
  assert.match(checkPath('public/tool.exe').join(), /binary extension/);
  assert.match(checkPath('src/' + 'a'.repeat(250) + '.css').join(), /longer than/);
});

test('rejects non-string paths', () => {
  assert.deepEqual(checkPath(undefined), ['path must be a non-empty string']);
  assert.deepEqual(checkPath(''), ['path must be a non-empty string']);
});

test('secret scan finds each known format', () => {
  assert.deepEqual(scanForSecrets(`key = "${fakeAnthropic()}"`), ['anthropic-api-key']);
  assert.deepEqual(scanForSecrets(fakeGithubPat()), ['github-fine-grained-pat']);
  assert.deepEqual(scanForSecrets(fakeSupabaseSecret()), ['supabase-secret-key']);
  assert.deepEqual(scanForSecrets(fakeGhp()), ['github-classic-or-app-token']);
  assert.deepEqual(scanForSecrets('-----BEGIN ' + 'PRIVATE KEY-----'), ['private-key-block']);
  assert.deepEqual(scanForSecrets('Plain menu copy: Margherita, 12.50'), []);
});

test('accepts a small valid proposal', () => {
  const result = checkProposal([
    { path: 'src/content/specials.json', content: '{"today":"Margherita"}' },
    { path: 'styles/old.css', content: null },
  ]);
  assert.deepEqual(result, { ok: true, errors: [] });
});

test('blocks a proposal that contains a secret', () => {
  const result = checkProposal([{ path: 'src/config.ts', content: `export const k = '${fakeAnthropic()}';` }]);
  assert.equal(result.ok, false);
  assert.match(result.errors.join(), /possible secret \(anthropic-api-key\)/);
});

test('enforces file count, file size and total size limits', () => {
  const many = Array.from({ length: DEFAULT_POLICY.maxFiles + 1 }, (_, i) => ({ path: `src/f${i}.css`, content: 'a{}' }));
  assert.match(checkProposal(many).errors.join(), /more than 10 files/);

  const big = 'x'.repeat(DEFAULT_POLICY.maxFileBytes + 1);
  assert.match(checkProposal([{ path: 'src/big.css', content: big }]).errors.join(), /file larger than/);

  const third = 'y'.repeat(180 * 1024);
  const total = checkProposal([1, 2, 3].map((i) => ({ path: `src/p${i}.css`, content: third })));
  assert.match(total.errors.join(), /in total/);
});

test('blocks NUL bytes, duplicates, script tags in Markdown and empty proposals', () => {
  assert.match(checkProposal([{ path: 'src/a.css', content: 'a\u0000b' }]).errors.join(), /NUL byte/);
  assert.match(checkProposal([{ path: 'src/a.css', content: '' }, { path: 'SRC/A.css', content: '' }]).errors.join(), /duplicate/);
  assert.match(checkProposal([{ path: 'docs/menu.md', content: '<script>alert(1)</script>' }]).errors.join(), /<script>/);
  assert.equal(checkProposal([]).ok, false);
  assert.match(checkProposal([{ path: 'src/a.css', content: 42 }]).errors.join(), /content must be/);
});
