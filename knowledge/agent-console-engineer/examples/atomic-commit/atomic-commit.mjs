// Atomic multi-file commit through the GitHub Git Data API.
// Sequence: get ref -> get commit -> create blobs -> create tree (base_tree!) -> create commit -> update ref.
// Node 22 built-ins only. `fetch` is injected so tests can mock GitHub.
// Facts: knowledge/agent-console-engineer/docs/github-contents-and-git-data.md
import { posix } from 'node:path';
import { Buffer } from 'node:buffer';

export const GITHUB_API = 'https://api.github.com';
export const API_VERSION = '2026-03-10';

// DR-10 / docs/09-security.md §3.3. The allow-list is the research example; the owner confirms the final list.
export const ALLOWED_PREFIXES = ['src/', 'public/', 'content/', 'docs/', 'styles/'];
// The deny-list always wins over the allow-list. Matched case-insensitively.
export const DENIED_PREFIXES = ['.github/', '.claude/', 'netlify/functions/', '.git/', 'node_modules/', 'supabase/'];
export const DENIED_FILES = ['netlify.toml', '_headers', '_redirects', 'package.json', 'package-lock.json', 'claude.md'];

export const LIMITS = { maxFiles: 10, maxFileBytes: 200 * 1024, maxTotalBytes: 500 * 1024 };

export class PathPolicyError extends Error {}
export class StaleBaseError extends Error {}
export class GitHubError extends Error {
  constructor(message, status) { super(message); this.status = status; }
}

/** Throws PathPolicyError unless `path` is a clean, allow-listed, non-denied repository path. */
export function checkPath(path) {
  if (typeof path !== 'string' || path.length === 0) throw new PathPolicyError('path must be a non-empty string');
  if (path.includes('\0')) throw new PathPolicyError(`NUL byte in path`);
  if (path.includes('\\')) throw new PathPolicyError(`backslash in path: ${path}`);
  if (path.includes('%')) throw new PathPolicyError(`percent-encoding in path: ${path}`);
  if (path.startsWith('/') || path.startsWith('~')) throw new PathPolicyError(`absolute path: ${path}`);
  const segments = path.split('/');
  if (segments.some((s) => s === '..' || s === '.' || s === '')) throw new PathPolicyError(`path traversal or empty segment: ${path}`);
  if (posix.normalize(path) !== path) throw new PathPolicyError(`path is not normalized: ${path}`);

  const lower = path.toLowerCase();
  const base = posix.basename(lower);
  if (DENIED_PREFIXES.some((p) => lower.startsWith(p))) throw new PathPolicyError(`denied path: ${path}`);
  if (DENIED_FILES.includes(lower) || DENIED_FILES.includes(base)) throw new PathPolicyError(`denied file: ${path}`);
  if (base.startsWith('.env')) throw new PathPolicyError(`denied env file: ${path}`);
  if (!ALLOWED_PREFIXES.some((p) => lower.startsWith(p))) throw new PathPolicyError(`not in allow-list: ${path}`);
  return path;
}

/** Validates every change before any network call. Returns the total byte count. */
export function checkChanges(changes) {
  if (!Array.isArray(changes) || changes.length === 0) throw new PathPolicyError('no changes');
  if (changes.length > LIMITS.maxFiles) throw new PathPolicyError(`too many files: ${changes.length} > ${LIMITS.maxFiles}`);
  const seen = new Set();
  let total = 0;
  for (const c of changes) {
    checkPath(c.path);
    if (seen.has(c.path.toLowerCase())) throw new PathPolicyError(`duplicate path: ${c.path}`);
    seen.add(c.path.toLowerCase());
    if (c.operation === 'delete') continue;
    if (c.operation !== 'create' && c.operation !== 'update') throw new PathPolicyError(`unknown operation: ${c.operation}`);
    if (typeof c.content !== 'string') throw new PathPolicyError(`content missing for ${c.path}`);
    if (c.content.includes('\0')) throw new PathPolicyError(`binary content in ${c.path}`);
    const bytes = Buffer.byteLength(c.content, 'utf8');
    if (bytes > LIMITS.maxFileBytes) throw new PathPolicyError(`file too large: ${c.path}`);
    total += bytes;
  }
  if (total > LIMITS.maxTotalBytes) throw new PathPolicyError(`proposal too large: ${total} bytes`);
  return total;
}

function headers(token) {
  return {
    Accept: 'application/vnd.github+json',
    'X-GitHub-Api-Version': API_VERSION,
    Authorization: `Bearer ${token}`,
    'Content-Type': 'application/json',
  };
}

async function gh(fetchImpl, token, method, url, body) {
  const res = await fetchImpl(url, { method, headers: headers(token), body: body ? JSON.stringify(body) : undefined });
  if (!res.ok) throw new GitHubError(`GitHub ${method} ${url} failed with ${res.status}`, res.status);
  return res.json();
}

/**
 * Commit `changes` to `branch` as ONE commit, only if the branch still points at `baseSha`.
 * changes: [{ path, operation: 'create'|'update'|'delete', content? }]
 */
export async function commitFiles({ fetch: fetchImpl, token, owner, repo, branch, baseSha, message, changes }) {
  if (!token) throw new Error('GitHub token missing (fail closed)');
  checkChanges(changes); // policy first: no network call for a rejected proposal
  const base = `${GITHUB_API}/repos/${owner}/${repo}`;

  const ref = await gh(fetchImpl, token, 'GET', `${base}/git/ref/heads/${branch}`);
  const headSha = ref.object.sha;
  if (headSha !== baseSha) throw new StaleBaseError(`branch moved: proposal base ${baseSha}, head ${headSha}`);

  const headCommit = await gh(fetchImpl, token, 'GET', `${base}/git/commits/${headSha}`);
  const baseTree = headCommit.tree.sha;
  if (!baseTree) throw new GitHubError('head commit has no tree sha', 500);

  const tree = [];
  for (const c of changes) { // serial on purpose: stays under GitHub's secondary limits
    if (c.operation === 'delete') {
      tree.push({ path: c.path, mode: '100644', type: 'blob', sha: null });
      continue;
    }
    const blob = await gh(fetchImpl, token, 'POST', `${base}/git/blobs`, {
      content: Buffer.from(c.content, 'utf8').toString('base64'),
      encoding: 'base64',
    });
    tree.push({ path: c.path, mode: '100644', type: 'blob', sha: blob.sha });
  }

  // base_tree is ALWAYS set: without it every unlisted file would be deleted by the commit.
  const newTree = await gh(fetchImpl, token, 'POST', `${base}/git/trees`, { base_tree: baseTree, tree });
  const commit = await gh(fetchImpl, token, 'POST', `${base}/git/commits`, { message, tree: newTree.sha, parents: [headSha] });
  // force: false = fast-forward only, never overwrite someone else's work.
  await gh(fetchImpl, token, 'PATCH', `${base}/git/refs/heads/${branch}`, { sha: commit.sha, force: false });
  return { commitSha: commit.sha, treeSha: newTree.sha, files: changes.length };
}
