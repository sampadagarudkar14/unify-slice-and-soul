// GitHub access for the Agents page (Atlas). Fine-grained PAT, one repo, Contents R/W (DR-06).
// Atomic multi-file commit through the Git Data API, ALWAYS with base_tree, fast-forward only
// (force: false), and only if main still points at the proposal's base SHA (else 409).
import { checkProposal } from './pathPolicy';

export const GITHUB_API = 'https://api.github.com';
export const API_VERSION = '2026-03-10'; // github-commit-flow skill (verified 2026-12-13)

export class StaleBaseError extends Error {}
export class GitHubError extends Error {
  constructor(message: string, public status: number) { super(message); }
}

export interface Repo { token: string; owner: string; repo: string; branch: string }
type FetchLike = typeof fetch;

function headers(token: string): Record<string, string> {
  return {
    Accept: 'application/vnd.github+json',
    'X-GitHub-Api-Version': API_VERSION,
    Authorization: `Bearer ${token}`,
    'Content-Type': 'application/json',
    'User-Agent': 'unify-agents-page',
  };
}

async function gh<T>(f: FetchLike, r: Repo, method: string, path: string, body?: unknown): Promise<T> {
  const res = await f(`${GITHUB_API}/repos/${r.owner}/${r.repo}${path}`, {
    method, headers: headers(r.token), body: body === undefined ? undefined : JSON.stringify(body),
  });
  if (!res.ok) throw new GitHubError(`GitHub ${method} ${path.split('?')[0]} failed`, res.status);
  return (await res.json()) as T;
}

export async function headSha(f: FetchLike, r: Repo): Promise<string> {
  const ref = await gh<{ object: { sha: string } }>(f, r, 'GET', `/git/ref/heads/${encodeURIComponent(r.branch)}`);
  return ref.object.sha;
}

/** Lists blob paths under src/content/ at a commit (used to give the agent read-only context). */
export async function listContentFiles(f: FetchLike, r: Repo, sha: string): Promise<{ path: string; size: number }[]> {
  const tree = await gh<{ tree: { path: string; type: string; size?: number }[]; truncated: boolean }>(
    f, r, 'GET', `/git/trees/${sha}?recursive=1`,
  );
  return tree.tree
    .filter((e) => e.type === 'blob' && e.path.startsWith('src/content/') && /\.(md|json)$/.test(e.path))
    .map((e) => ({ path: e.path, size: e.size ?? 0 }));
}

/** Reads one file at a commit. Returns null if it does not exist. */
export async function readFileAt(f: FetchLike, r: Repo, path: string, sha: string): Promise<string | null> {
  const res = await f(
    `${GITHUB_API}/repos/${r.owner}/${r.repo}/contents/${path.split('/').map(encodeURIComponent).join('/')}?ref=${sha}`,
    { headers: headers(r.token) },
  );
  if (res.status === 404) return null;
  if (!res.ok) throw new GitHubError('GitHub read failed', res.status);
  const body = (await res.json()) as { content?: string; encoding?: string; type?: string };
  if (body.type !== 'file' || body.encoding !== 'base64' || typeof body.content !== 'string') return null;
  return Buffer.from(body.content, 'base64').toString('utf8');
}

export interface CommitChange { path: string; operation: 'create' | 'update' | 'delete'; new_content?: string }

export async function commitFiles(args: {
  fetch: FetchLike; repo: Repo; baseSha: string; message: string; changes: CommitChange[];
}): Promise<{ commitSha: string }> {
  const { fetch: f, repo: r, baseSha, message, changes } = args;
  if (!r.token) throw new GitHubError('GitHub token missing', 503);
  const policy = checkProposal(changes); // policy first: no network call for a rejected proposal
  if (!policy.ok) throw new GitHubError(`path policy: ${policy.errors.join('; ')}`, 422);

  const head = await headSha(f, r);
  if (head !== baseSha) throw new StaleBaseError('main moved since the proposal was made');
  const commit = await gh<{ tree: { sha: string } }>(f, r, 'GET', `/git/commits/${head}`);
  if (!commit.tree?.sha) throw new GitHubError('head commit has no tree', 502);

  const tree: { path: string; mode: '100644'; type: 'blob'; sha: string | null }[] = [];
  for (const c of changes) {
    if (c.operation === 'delete') { tree.push({ path: c.path, mode: '100644', type: 'blob', sha: null }); continue; }
    const blob = await gh<{ sha: string }>(f, r, 'POST', '/git/blobs', {
      content: Buffer.from(c.new_content ?? '', 'utf8').toString('base64'), encoding: 'base64',
    });
    tree.push({ path: c.path, mode: '100644', type: 'blob', sha: blob.sha });
  }
  // base_tree is ALWAYS set: without it every unlisted file would be deleted.
  const newTree = await gh<{ sha: string }>(f, r, 'POST', '/git/trees', { base_tree: commit.tree.sha, tree });
  const created = await gh<{ sha: string }>(f, r, 'POST', '/git/commits', { message, tree: newTree.sha, parents: [head] });
  try {
    await gh(f, r, 'PATCH', `/git/refs/heads/${encodeURIComponent(r.branch)}`, { sha: created.sha, force: false });
  } catch (err) {
    if (err instanceof GitHubError && err.status === 422) throw new StaleBaseError('main moved during the commit');
    throw err;
  }
  return { commitSha: created.sha };
}
