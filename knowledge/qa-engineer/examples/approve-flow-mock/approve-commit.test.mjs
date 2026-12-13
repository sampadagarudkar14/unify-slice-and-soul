import { test, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { approveProposal, assertWritablePath, GITHUB_API_VERSION } from './approve-commit.mjs';

// Dummy value, not a real token. Tests assert it never appears in errors.
const TOKEN = 'dummy-token-for-tests';
const OWNER = 'example-owner';
const REPO = 'unify-slice-and-soul';
const admin = { role: 'super_admin' };

// Safety net: if any code path used the real global fetch, the test fails loudly.
let realFetch;
beforeEach(() => {
  realFetch = globalThis.fetch;
  globalThis.fetch = () => { throw new Error('real network call attempted'); };
});
afterEach(() => { globalThis.fetch = realFetch; });

/** Fake GitHub: `existing` maps path -> blob sha; `putStatus` forces a PUT status. */
function fakeGitHub({ existing = {}, putStatus } = {}) {
  const calls = [];
  const fetchImpl = async (url, init) => {
    calls.push({ url, method: init.method, headers: init.headers, body: init.body ? JSON.parse(init.body) : undefined });
    const path = decodeURIComponent(new URL(url).pathname.split('/contents/')[1]);
    if (init.method === 'GET') {
      return existing[path]
        ? new Response(JSON.stringify({ type: 'file', path, sha: existing[path], encoding: 'base64' }), { status: 200 })
        : new Response(JSON.stringify({ message: 'Not Found' }), { status: 404 });
    }
    const status = putStatus ?? (existing[path] ? 200 : 201);
    if (status >= 400) return new Response(JSON.stringify({ message: 'error' }), { status });
    return new Response(JSON.stringify({ content: { path, sha: 'newblob' }, commit: { sha: `commit-${calls.length}` } }), { status });
  };
  return { fetchImpl, calls };
}

const proposal = {
  id: 'p-42',
  message: 'Update menu copy',
  files: [
    { path: 'content/menu.md', content: 'Margherita - $12\n' },
    { path: 'src/components/Banner.jsx', content: 'export const Banner = () => null;\n' },
  ],
};

test('Approve updates an existing file: GET sha, then PUT with base64 content and that sha', async () => {
  const gh = fakeGitHub({ existing: { 'content/menu.md': 'oldsha123' } });
  const result = await approveProposal({ user: admin, proposal: { ...proposal, files: [proposal.files[0]] }, token: TOKEN, owner: OWNER, repo: REPO, fetchImpl: gh.fetchImpl });

  assert.equal(gh.calls.length, 2);
  const [get, put] = gh.calls;
  assert.equal(get.method, 'GET');
  assert.equal(get.url, `https://api.github.com/repos/${OWNER}/${REPO}/contents/content/menu.md?ref=main`);
  assert.equal(put.method, 'PUT');
  assert.equal(put.url, `https://api.github.com/repos/${OWNER}/${REPO}/contents/content/menu.md`);
  assert.equal(put.headers.Authorization, `Bearer ${TOKEN}`);
  assert.equal(put.headers.Accept, 'application/vnd.github+json');
  assert.equal(put.headers['X-GitHub-Api-Version'], GITHUB_API_VERSION);
  assert.equal(put.body.sha, 'oldsha123');
  assert.equal(put.body.branch, 'main');
  assert.equal(Buffer.from(put.body.content, 'base64').toString('utf8'), 'Margherita - $12\n');
  assert.match(put.body.message, /agent proposal p-42/);
  assert.deepEqual(result.commits, [{ path: 'content/menu.md', created: false, commitSha: 'commit-2' }]);
});

test('a new file is created without sha (201)', async () => {
  const gh = fakeGitHub();
  const result = await approveProposal({ user: admin, proposal: { ...proposal, files: [proposal.files[1]] }, token: TOKEN, owner: OWNER, repo: REPO, fetchImpl: gh.fetchImpl });
  assert.equal('sha' in gh.calls[1].body, false);
  assert.equal(result.commits[0].created, true);
});

test('multi-file proposals are committed serially (GET, PUT, GET, PUT), never in parallel', async () => {
  const gh = fakeGitHub({ existing: { 'content/menu.md': 'a1' } });
  let inFlight = 0; let maxInFlight = 0;
  const slowFetch = async (url, init) => {
    inFlight++; maxInFlight = Math.max(maxInFlight, inFlight);
    await new Promise((r) => setTimeout(r, 5));
    try { return await gh.fetchImpl(url, init); } finally { inFlight--; }
  };
  await approveProposal({ user: admin, proposal, token: TOKEN, owner: OWNER, repo: REPO, fetchImpl: slowFetch });
  assert.deepEqual(gh.calls.map((c) => c.method), ['GET', 'PUT', 'GET', 'PUT']);
  assert.equal(maxInFlight, 1);
});

test('409 conflict stops the flow with a clear, token-free error', async () => {
  const gh = fakeGitHub({ existing: { 'content/menu.md': 'a1' }, putStatus: 409 });
  await assert.rejects(
    approveProposal({ user: admin, proposal, token: TOKEN, owner: OWNER, repo: REPO, fetchImpl: gh.fetchImpl }),
    (err) => err.code === 'conflict' && !err.message.includes(TOKEN),
  );
  assert.equal(gh.calls.length, 2); // the second file was not attempted
});

test('422 validation failure is reported', async () => {
  const gh = fakeGitHub({ putStatus: 422 });
  await assert.rejects(approveProposal({ user: admin, proposal, token: TOKEN, owner: OWNER, repo: REPO, fetchImpl: gh.fetchImpl }), { code: 'validation' });
});

test('only super_admin can approve, and nothing is sent to GitHub otherwise', async () => {
  const gh = fakeGitHub();
  for (const user of [{ role: 'user' }, { role: 'admin' }, null]) {
    await assert.rejects(approveProposal({ user, proposal, token: TOKEN, owner: OWNER, repo: REPO, fetchImpl: gh.fetchImpl }), { code: 'forbidden' });
  }
  assert.equal(gh.calls.length, 0);
});

test('deny-listed or unsafe paths are rejected before any GitHub call', async () => {
  const gh = fakeGitHub();
  for (const path of ['.github/workflows/deploy.yml', 'netlify/functions/agent-chat.mjs', 'netlify.toml', '.env', '.claude/agents/qa-engineer.md', 'public/sw.js', 'supabase/migrations/001.sql', 'package.json', 'src/../netlify.toml', '/etc/passwd', 'src\\x.js', 'random/file.txt', 'src/%2e%2e/x']) {
    await assert.rejects(
      approveProposal({ user: admin, proposal: { ...proposal, files: [{ path, content: 'x' }] }, token: TOKEN, owner: OWNER, repo: REPO, fetchImpl: gh.fetchImpl }),
      (err) => ['path_rejected', 'path_denied', 'path_not_allowed'].includes(err.code),
      path,
    );
  }
  assert.equal(gh.calls.length, 0);
});

test('allow-listed paths pass the path check', () => {
  for (const p of ['src/App.jsx', 'content/about.md', 'docs/notes.md', 'styles/tokens.css', 'public/images/logo.svg']) {
    assert.doesNotThrow(() => assertWritablePath(p), p);
  }
});

test('missing token is a config error (the token itself is never hard-coded)', async () => {
  const gh = fakeGitHub();
  await assert.rejects(approveProposal({ user: admin, proposal, token: '', owner: OWNER, repo: REPO, fetchImpl: gh.fetchImpl }), { code: 'config' });
});
