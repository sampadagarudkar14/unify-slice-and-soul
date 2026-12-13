// Server-side helper behind the Agents page "Approve" button (DR-05: commit to main,
// Netlify then redeploys). Uses the GitHub REST "Create or update file contents" endpoint:
// PUT /repos/{owner}/{repo}/contents/{path} with base64 `content`, commit `message`,
// and the current blob `sha` when updating (https://docs.github.com/en/rest/repos/contents,
// retrieved 2026-12-13). Calls are made one after another, never in parallel (GitHub: parallel
// create/update/delete calls conflict). `fetchImpl` is injected so tests never touch GitHub.

const API = 'https://api.github.com';
export const GITHUB_API_VERSION = '2026-03-10'; // version shown on the docs page 2026-12-13

// Simplified from docs/09-security.md §3.3 (the security-engineer owns the real list).
const ALLOW_PREFIXES = ['src/', 'public/', 'content/', 'docs/', 'styles/'];
const DENY_PATTERNS = [
  /^\.github\//, /^netlify\.toml$/, /(^|\/)_headers$/, /(^|\/)_redirects$/, /^netlify\/functions\//,
  /(^|\/)\.env/, /\.pem$/, /\.key$/, /(^|\/)secrets/, /^\.claude\//, /^claude\.md$/,
  /^supabase\//, /(^|\/)package(-lock)?\.json$/, /^vite\.config\./, /^\.git\//, /^node_modules\//, /^dist\//,
  /(^|\/)sw\.js$/, /(^|\/)service-worker\./,
];

export class ApproveError extends Error {
  constructor(code, message) { super(message); this.code = code; }
}

export function assertWritablePath(p) {
  if (typeof p !== 'string' || p === '' || p.includes('\0') || p.includes('\\') || p.includes('%') || p.startsWith('/') || p.startsWith('~')) {
    throw new ApproveError('path_rejected', `path not allowed: ${String(p)}`);
  }
  const parts = p.split('/');
  if (parts.some((s) => s === '..' || s === '.' || s === '')) throw new ApproveError('path_rejected', `path not allowed: ${p}`);
  const lower = p.toLowerCase();
  if (DENY_PATTERNS.some((re) => re.test(lower))) throw new ApproveError('path_denied', `path on deny-list: ${p}`);
  if (!ALLOW_PREFIXES.some((a) => lower.startsWith(a))) throw new ApproveError('path_not_allowed', `path not on allow-list: ${p}`);
}

function headers(token) {
  return {
    Accept: 'application/vnd.github+json',
    Authorization: `Bearer ${token}`,
    'X-GitHub-Api-Version': GITHUB_API_VERSION,
    'Content-Type': 'application/json',
  };
}
const encodePath = (p) => p.split('/').map(encodeURIComponent).join('/');

/**
 * @param {object} args
 * @param {{role: string}} args.user            already verified server-side from the Supabase JWT
 * @param {{id: string, files: {path: string, content: string}[], message: string}} args.proposal
 * @param {string} args.token                    from process.env.GITHUB_TOKEN at runtime; never logged
 * @param {Function} args.fetchImpl              injected fetch (tests pass a mock)
 */
export async function approveProposal({ user, proposal, token, owner, repo, branch = 'main', fetchImpl }) {
  if (user?.role !== 'super_admin') throw new ApproveError('forbidden', 'only super_admin may approve');
  if (typeof token !== 'string' || token === '') throw new ApproveError('config', 'GitHub token missing');
  if (!proposal?.files?.length || proposal.files.length > 10) throw new ApproveError('bad_proposal', 'proposal must have 1-10 files');
  for (const f of proposal.files) {
    assertWritablePath(f.path);
    if (typeof f.content !== 'string' || f.content.includes('\0')) throw new ApproveError('bad_proposal', `bad content for ${f.path}`);
    if (Buffer.byteLength(f.content, 'utf8') > 200 * 1024) throw new ApproveError('bad_proposal', `file too large: ${f.path}`);
  }

  const commits = [];
  for (const f of proposal.files) { // serial on purpose
    const url = `${API}/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/contents/${encodePath(f.path)}`;

    // 1. Current blob sha (404 = new file).
    const getRes = await fetchImpl(`${url}?ref=${encodeURIComponent(branch)}`, { method: 'GET', headers: headers(token) });
    let sha;
    if (getRes.status === 200) sha = (await getRes.json()).sha;
    else if (getRes.status !== 404) throw new ApproveError('github_error', `GET ${f.path} failed with ${getRes.status}`);

    // 2. Create or update.
    const body = {
      message: `${proposal.message} (agent proposal ${proposal.id})`,
      content: Buffer.from(f.content, 'utf8').toString('base64'),
      branch,
      ...(sha ? { sha } : {}),
    };
    const putRes = await fetchImpl(url, { method: 'PUT', headers: headers(token), body: JSON.stringify(body) });
    if (putRes.status === 409) throw new ApproveError('conflict', `${f.path} changed on ${branch}; regenerate the proposal`);
    if (putRes.status === 422) throw new ApproveError('validation', `GitHub rejected ${f.path} (422)`);
    if (putRes.status !== 200 && putRes.status !== 201) throw new ApproveError('github_error', `PUT ${f.path} failed with ${putRes.status}`);
    const json = await putRes.json();
    commits.push({ path: f.path, created: putRes.status === 201, commitSha: json.commit.sha });
  }
  return { status: 'committed', branch, commits };
}
