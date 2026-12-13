// Run from the repo root: node --test 'knowledge/agent-console-engineer/examples/**/*.test.mjs'
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { commitFiles, checkPath, PathPolicyError, StaleBaseError, GitHubError, API_VERSION } from './atomic-commit.mjs';

const HEAD = 'a'.repeat(40);
const BASE_TREE = 'b'.repeat(40);

// A tiny GitHub double: records every call and answers by method + URL.
function mockGitHub({ headSha = HEAD, failOn } = {}) {
  const calls = [];
  let n = 0;
  const fetch = async (url, init) => {
    const body = init.body ? JSON.parse(init.body) : undefined;
    calls.push({ method: init.method, url, headers: init.headers, body });
    if (failOn && url.endsWith(failOn)) return new Response('{"message":"nope"}', { status: 422 });
    const json = (obj) => new Response(JSON.stringify(obj), { status: 200, headers: { 'content-type': 'application/json' } });
    if (init.method === 'GET' && url.includes('/git/ref/heads/')) return json({ object: { sha: headSha } });
    if (init.method === 'GET' && url.includes('/git/commits/')) return json({ sha: headSha, tree: { sha: BASE_TREE } });
    if (init.method === 'POST' && url.endsWith('/git/blobs')) return json({ sha: `blob${++n}`.padEnd(40, '0') });
    if (init.method === 'POST' && url.endsWith('/git/trees')) return json({ sha: 'c'.repeat(40) });
    if (init.method === 'POST' && url.endsWith('/git/commits')) return json({ sha: 'd'.repeat(40) });
    if (init.method === 'PATCH' && url.includes('/git/refs/heads/')) return json({ object: { sha: body.sha } });
    return new Response('not mocked', { status: 404 });
  };
  return { fetch, calls };
}

const args = (fetch, changes, extra = {}) => ({
  fetch, token: 'test-token', owner: 'example-owner', repo: 'example-repo', branch: 'main',
  baseSha: HEAD, message: 'Agent proposal 42', changes, ...extra,
});

test('happy path: one atomic commit in the documented order', async () => {
  const gh = mockGitHub();
  const out = await commitFiles(args(gh.fetch, [
    { path: 'src/menu.json', operation: 'update', content: '{"pizza":"margherita"}' },
    { path: 'docs/notes.md', operation: 'create', content: '# Notes' },
  ]));
  assert.equal(out.commitSha, 'd'.repeat(40));
  assert.deepEqual(gh.calls.map((c) => `${c.method} ${c.url.replace(/^.*example-repo/, '')}`), [
    `GET /git/ref/heads/main`, `GET /git/commits/${HEAD}`, 'POST /git/blobs', 'POST /git/blobs',
    'POST /git/trees', 'POST /git/commits', 'PATCH /git/refs/heads/main',
  ]);
  const commit = gh.calls.find((c) => c.method === 'POST' && c.url.endsWith('/git/commits'));
  assert.deepEqual(commit.body.parents, [HEAD]);
  const patch = gh.calls.at(-1);
  assert.equal(patch.body.force, false);
  for (const c of gh.calls) {
    assert.equal(c.headers['X-GitHub-Api-Version'], API_VERSION);
    assert.equal(c.headers.Authorization, 'Bearer test-token');
  }
  const blob = gh.calls.find((c) => c.url.endsWith('/git/blobs'));
  assert.equal(Buffer.from(blob.body.content, 'base64').toString('utf8'), '{"pizza":"margherita"}');
});

test('base_tree is always set, including delete-only proposals', async () => {
  for (const changes of [
    [{ path: 'src/a.js', operation: 'create', content: 'export {}' }],
    [{ path: 'public/old.txt', operation: 'delete' }],
  ]) {
    const gh = mockGitHub();
    await commitFiles(args(gh.fetch, changes));
    const tree = gh.calls.find((c) => c.url.endsWith('/git/trees'));
    assert.equal(tree.body.base_tree, BASE_TREE);
  }
});

test('delete uses sha: null and creates no blob', async () => {
  const gh = mockGitHub();
  await commitFiles(args(gh.fetch, [{ path: 'public/old.txt', operation: 'delete' }]));
  assert.equal(gh.calls.filter((c) => c.url.endsWith('/git/blobs')).length, 0);
  const tree = gh.calls.find((c) => c.url.endsWith('/git/trees'));
  assert.deepEqual(tree.body.tree, [{ path: 'public/old.txt', mode: '100644', type: 'blob', sha: null }]);
});

test('deny-list wins and no GitHub call is made', async () => {
  const denied = [
    '.github/workflows/deploy.yml', 'netlify.toml', 'NETLIFY.TOML', '.env', '.env.local',
    'src/.env.production', '.claude/agents/orchestrator.md', '.claude/settings.json',
    'netlify/functions/agent-chat.mjs', 'Netlify/Functions/x.mjs', 'src/netlify.toml', 'public/_headers',
  ];
  for (const path of denied) {
    const gh = mockGitHub();
    await assert.rejects(commitFiles(args(gh.fetch, [{ path, operation: 'create', content: 'x' }])), PathPolicyError, path);
    assert.equal(gh.calls.length, 0, `no network call for ${path}`);
  }
});

test('path traversal and odd encodings are rejected', () => {
  const bad = ['../etc/passwd', 'src/../netlify.toml', 'src/./a.js', '/src/a.js', '~/a', 'src\\a.js',
    'src/%2e%2e/a.js', 'src//a.js', 'src/a.js\0', '', 'src/'];
  for (const path of bad) assert.throws(() => checkPath(path), PathPolicyError, JSON.stringify(path));
});

test('paths outside the allow-list are rejected; allowed paths pass', () => {
  for (const path of ['README.md', 'scripts/build.sh', 'index.html']) assert.throws(() => checkPath(path), PathPolicyError, path);
  for (const path of ['src/app.js', 'public/icons/pizza.svg', 'docs/menu.md', 'styles/glass.css']) assert.equal(checkPath(path), path);
});

test('stale base: branch moved, nothing is written', async () => {
  const gh = mockGitHub({ headSha: 'e'.repeat(40) });
  await assert.rejects(commitFiles(args(gh.fetch, [{ path: 'src/a.js', operation: 'update', content: '1' }])), StaleBaseError);
  assert.equal(gh.calls.filter((c) => c.method !== 'GET').length, 0);
});

test('size and count limits', async () => {
  const gh = mockGitHub();
  const eleven = Array.from({ length: 11 }, (_, i) => ({ path: `src/f${i}.js`, operation: 'create', content: 'x' }));
  await assert.rejects(commitFiles(args(gh.fetch, eleven)), /too many files/);
  const big = [{ path: 'src/big.js', operation: 'create', content: 'x'.repeat(200 * 1024 + 1) }];
  await assert.rejects(commitFiles(args(gh.fetch, big)), /file too large/);
  assert.equal(gh.calls.length, 0);
});

test('GitHub errors surface with their status; the ref is not moved', async () => {
  const gh = mockGitHub({ failOn: '/git/trees' });
  await assert.rejects(commitFiles(args(gh.fetch, [{ path: 'src/a.js', operation: 'update', content: '1' }])),
    (err) => err instanceof GitHubError && err.status === 422);
  assert.equal(gh.calls.filter((c) => c.method === 'PATCH').length, 0);
});

test('missing token fails closed before any call', async () => {
  const gh = mockGitHub();
  await assert.rejects(commitFiles(args(gh.fetch, [{ path: 'src/a.js', operation: 'update', content: '1' }], { token: '' })), /token missing/);
  assert.equal(gh.calls.length, 0);
});
