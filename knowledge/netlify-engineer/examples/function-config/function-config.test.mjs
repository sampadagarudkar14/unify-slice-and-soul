// Run from the repo root: node --test 'knowledge/netlify-engineer/examples/**/*.test.mjs'
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { requireEnv, missingEnv, MissingEnvError } from './env-guard.mjs';
import { config, createApproveHandler, REQUIRED_ENV } from './agent-approve.mjs';

const FAKE_ENV = { ANTHROPIC_API_KEY: 'test-key', GITHUB_TOKEN: 'test-token' };

test('rateLimit config follows the documented shape', () => {
  assert.ok(config.path, 'rateLimit requires path');
  assert.equal(config.schedule, undefined, 'schedule and path are mutually exclusive');
  assert.ok(Number.isInteger(config.rateLimit.windowLimit) && config.rateLimit.windowLimit > 0);
  assert.ok(config.rateLimit.windowSize > 0 && config.rateLimit.windowSize <= 180);
  for (const a of config.rateLimit.aggregateBy) assert.ok(['ip', 'domain'].includes(a));
  assert.deepEqual(config.method, ['POST']);
});

test('env guard: missing, empty and whitespace values all count as missing', () => {
  assert.deepEqual(missingEnv(REQUIRED_ENV, {}), ['ANTHROPIC_API_KEY', 'GITHUB_TOKEN']);
  assert.deepEqual(missingEnv(REQUIRED_ENV, { ANTHROPIC_API_KEY: '', GITHUB_TOKEN: '  ' }), ['ANTHROPIC_API_KEY', 'GITHUB_TOKEN']);
  assert.deepEqual(missingEnv(REQUIRED_ENV, { ANTHROPIC_API_KEY: 'test-key' }), ['GITHUB_TOKEN']);
  assert.deepEqual(requireEnv(REQUIRED_ENV, FAKE_ENV), FAKE_ENV);
});

test('env guard error lists names, never values', () => {
  try {
    requireEnv(REQUIRED_ENV, { ANTHROPIC_API_KEY: 'test-key' });
    assert.fail('should throw');
  } catch (err) {
    assert.ok(err instanceof MissingEnvError);
    assert.deepEqual(err.missing, ['GITHUB_TOKEN']);
    assert.ok(!err.message.includes('test-key'));
  }
});

for (const missing of ['ANTHROPIC_API_KEY', 'GITHUB_TOKEN']) {
  test(`handler fails closed (503) without ${missing} and never authorizes or approves`, async (t) => {
    t.mock.method(console, 'error', () => {});
    let authorized = 0, approved = 0;
    const env = { ...FAKE_ENV };
    delete env[missing];
    const handler = createApproveHandler({ env, authorize: async () => { authorized++; return { id: 'u' }; }, approve: async () => { approved++; return {}; } });
    const res = await handler(new Request('https://unify.example/api/agent/approve', { method: 'POST' }));
    assert.equal(res.status, 503);
    assert.deepEqual(await res.json(), { error: 'server not configured' });
    assert.equal(authorized, 0);
    assert.equal(approved, 0);
  });
}

test('handler: 403 when not super_admin, 200 when allowed; token passed server-side only', async () => {
  const deny = createApproveHandler({ env: FAKE_ENV, authorize: async () => null, approve: async () => ({}) });
  assert.equal((await deny(new Request('https://unify.example/api/agent/approve', { method: 'POST' }))).status, 403);
  let seenToken;
  const allow = createApproveHandler({ env: FAKE_ENV, authorize: async () => ({ id: 'admin' }), approve: async (_req, { githubToken }) => { seenToken = githubToken; return { commitSha: 'abc' }; } });
  const res = await allow(new Request('https://unify.example/api/agent/approve', { method: 'POST' }));
  assert.equal(res.status, 200);
  assert.equal(res.headers.get('cache-control'), 'no-store');
  const body = await res.text();
  assert.ok(!body.includes('test-token'));
  assert.equal(seenToken, 'test-token');
});
