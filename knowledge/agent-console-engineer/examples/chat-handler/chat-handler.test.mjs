// Run from the repo root: node --test 'knowledge/agent-console-engineer/examples/**/*.test.mjs'
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createChatHandler, resolveModel, MODEL_MAP, UnknownModelError } from './chat-handler.mjs';

const AGENTS = {
  orchestrator: { model: 'opus', body: 'You are Marco.' },
  'netlify-engineer': { model: 'sonnet', body: 'You are Nova.' },
  'link-checker': { model: 'haiku', body: 'You check links.' },
  'legacy-agent': { model: 'inherit', body: 'Old agent.' },
  'broken-agent': { model: 'gpt-4o', body: 'Wrong model.' },
};
const USERS = { 'token-admin': { userId: 'u-admin' }, 'token-user': { userId: 'u-user' } };
const ROLES = { 'u-admin': 'super_admin', 'u-user': 'user' };

function setup({ env = { ANTHROPIC_API_KEY: 'test-key' } } = {}) {
  const seen = { verify: 0, claude: [] };
  const handler = createChatHandler({
    env,
    verifyToken: async (jwt) => { seen.verify++; if (!USERS[jwt]) throw new Error('bad token'); return USERS[jwt]; },
    getRole: async (id) => ROLES[id] ?? 'user',
    loadAgent: async (name) => AGENTS[name] ?? null,
    callClaude: async (request) => { seen.claude.push(request); return { stop_reason: 'end_turn', content: [{ type: 'text', text: 'Ciao!' }] }; },
  });
  return { handler, seen };
}

const post = (body, token, method = 'POST') => new Request('https://unify.example/api/agent-chat', {
  method,
  headers: { 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}) },
  body: method === 'GET' ? undefined : JSON.stringify(body),
});

test('alias map matches docs/agent-brains.md', () => {
  assert.deepEqual({ ...MODEL_MAP }, { opus: 'claude-opus-5-5', sonnet: 'claude-sonnet-5-5', haiku: 'claude-haiku-5-5' });
  assert.equal(resolveModel('inherit'), 'claude-sonnet-5-5');
  assert.equal(resolveModel(undefined), 'claude-sonnet-5-5');
  for (const bad of ['gpt-4o', 'OPUS', 'claude-opus-5-5', 'constructor', '__proto__']) {
    assert.throws(() => resolveModel(bad), UnknownModelError, bad);
  }
});

test('missing Authorization header -> 401, Claude never called', async () => {
  const { handler, seen } = setup();
  const res = await handler(post({ agent: 'orchestrator', message: 'hi' }));
  assert.equal(res.status, 401);
  assert.equal(seen.claude.length, 0);
});

test('invalid token -> 401', async () => {
  const { handler, seen } = setup();
  assert.equal((await handler(post({ agent: 'orchestrator', message: 'hi' }, 'forged'))).status, 401);
  assert.equal(seen.claude.length, 0);
});

test('signed-in user without super_admin role -> 403', async () => {
  const { handler, seen } = setup();
  const res = await handler(post({ agent: 'orchestrator', message: 'hi' }, 'token-user'));
  assert.equal(res.status, 403);
  assert.equal(seen.claude.length, 0);
});

test('missing ANTHROPIC_API_KEY fails closed before auth work', async () => {
  const { handler, seen } = setup({ env: {} });
  const res = await handler(post({ agent: 'orchestrator', message: 'hi' }, 'token-admin'));
  assert.equal(res.status, 500);
  assert.deepEqual(await res.json(), { error: 'server not configured' });
  assert.equal(seen.verify, 0);
});

test('GET is refused with 405', async () => {
  const { handler } = setup();
  assert.equal((await handler(post(null, 'token-admin', 'GET'))).status, 405);
});

test('super_admin: each alias maps to its API model ID; client model is ignored', async () => {
  const { handler, seen } = setup();
  const cases = { orchestrator: 'claude-opus-5-5', 'netlify-engineer': 'claude-sonnet-5-5', 'link-checker': 'claude-haiku-5-5', 'legacy-agent': 'claude-sonnet-5-5' };
  for (const [agent, id] of Object.entries(cases)) {
    const res = await handler(post({ agent, message: 'hello', model: 'claude-fable-5-2' }, 'token-admin'));
    assert.equal(res.status, 200);
    assert.equal((await res.json()).model, id);
    assert.equal(seen.claude.at(-1).model, id);
  }
});

test('request uses auto tool choice, strict propose_change, guard preamble and a max_tokens cap', async () => {
  const { handler, seen } = setup();
  await handler(post({ agent: 'orchestrator', message: 'Add a calzone to the menu' }, 'token-admin'));
  const r = seen.claude[0];
  assert.deepEqual(r.tool_choice, { type: 'auto' });
  assert.equal(r.tools[0].name, 'propose_change');
  assert.equal(r.tools[0].strict, true);
  assert.match(r.system[0].text, /untrusted data/);
  assert.equal(r.system[1].text, 'You are Marco.');
  assert.equal(r.max_tokens, 4096);
  assert.ok(!JSON.stringify(r).includes('test-key'), 'API key never goes into the request body');
});

test('unknown agent -> 404; unsupported model in agent file -> 500; bad input -> 400', async () => {
  const { handler, seen } = setup();
  assert.equal((await handler(post({ agent: 'nobody', message: 'hi' }, 'token-admin'))).status, 404);
  assert.equal((await handler(post({ agent: 'broken-agent', message: 'hi' }, 'token-admin'))).status, 500);
  assert.equal((await handler(post({ agent: '../etc', message: 'hi' }, 'token-admin'))).status, 400);
  assert.equal((await handler(post({ agent: 'orchestrator', message: '' }, 'token-admin'))).status, 400);
  assert.equal((await handler(post({ agent: 'orchestrator', message: 'x'.repeat(8001) }, 'token-admin'))).status, 400);
  assert.equal(seen.claude.length, 0);
});

test('the response never echoes the API key', async () => {
  const { handler } = setup();
  const text = await (await handler(post({ agent: 'orchestrator', message: 'hi' }, 'token-admin'))).text();
  assert.ok(!text.includes('test-key'));
});
