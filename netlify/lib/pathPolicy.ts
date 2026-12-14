// Agents-page path policy (Ingrid, DR-26): presentation content only.
// Allow: src/content/**.md|json. Deny-list always wins. Runs when a proposal is created
// AND again at Approve time; the database repeats a path check (proposal_path_ok).
import { posix } from 'node:path';

export const POLICY = Object.freeze({
  allowPrefixes: ['src/content/'],
  allowExtensions: ['.md', '.json'],
  denyPatterns: [
    /^\.github\//, /^\.claude\//, /^knowledge\//, /(^|\/)claude\.md$/,
    /^netlify\//, /^netlify\.toml$/, /(^|\/)_headers$/, /(^|\/)_redirects$/,
    /^supabase\//, /^scripts\//, /^tests\//, /^src\/sw\//, /(^|\/)(sw|service-worker)\.(js|mjs|ts)$/,
    /(^|\/)\.env(\.|$)/, /\.(pem|key|p12|pfx)$/, /(^|\/)secrets?(\.|\/|$)/,
    /(^|\/)package(-lock)?\.json$/, /(^|\/)(pnpm-lock\.yaml|yarn\.lock|npm-shrinkwrap\.json)$/,
    /(^|\/)vite\.config\./, /(^|\/)tsconfig[^/]*\.json$/, /^index\.html$/, /^public\/manifest\.webmanifest$/,
    /^src\/generated\//, /^docs\/(decisions|09-security|owner-setup-guide)\.md$/,
    /(^|\/)auth[^/]*\.(md|json)$/, /(^|\/)security[^/]*\.(md|json)$/,
  ],
  maxPathLength: 200,
  maxFiles: 10,
  maxFileBytes: 200 * 1024,
  maxTotalBytes: 500 * 1024,
});

export const SECRET_PATTERNS: { name: string; re: RegExp }[] = [
  { name: 'anthropic-api-key', re: /sk-ant-[A-Za-z0-9_-]{20,}/ },
  { name: 'github-token', re: /\bgh[pousr]_[A-Za-z0-9]{30,}/ },
  { name: 'github-fine-grained-pat', re: /github_pat_[A-Za-z0-9_]{20,}/ },
  { name: 'supabase-secret-key', re: /sb_secret_[A-Za-z0-9_-]{10,}/ },
  { name: 'private-key-block', re: /-----BEGIN [A-Z ]*PRIVATE KEY-----/ },
  { name: 'jwt-like-token', re: /\beyJ[A-Za-z0-9_-]{10,}\.eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}/ },
  { name: 'aws-access-key-id', re: /\bAKIA[0-9A-Z]{16}\b/ },
];

export function checkPath(path: unknown): string[] {
  if (typeof path !== 'string' || path.length === 0) return ['path must be a non-empty string'];
  const reasons: string[] = [];
  if (path.length > POLICY.maxPathLength) reasons.push('path too long');
  if (/[\u0000-\u001f\u007f]/.test(path)) reasons.push('control character in path');
  if (path.includes('\\')) reasons.push('backslash in path');
  if (path.includes('%')) reasons.push('percent-encoding in path');
  if (path.startsWith('/') || path.startsWith('~')) reasons.push('absolute or home-relative path');
  const segments = path.split('/');
  if (segments.some((s) => s === '..' || s === '.' || s === '')) reasons.push('traversal or empty segment');
  if (posix.normalize(path) !== path) reasons.push('path is not normalized');
  if (!/^[a-z0-9/_.-]+$/.test(path)) reasons.push('only lowercase letters, digits, "-", "_", "." and "/" are allowed');
  if (reasons.length) return reasons;
  if (!POLICY.allowPrefixes.some((p) => path.startsWith(p))) reasons.push('outside the allow-list (src/content/ only)');
  if (!POLICY.allowExtensions.includes(posix.extname(path))) reasons.push('only .md and .json content files');
  const hit = POLICY.denyPatterns.find((re) => re.test(path));
  if (hit) reasons.push(`blocked by deny-list ${hit}`);
  return reasons;
}

export function scanForSecrets(text: string): string[] {
  return SECRET_PATTERNS.filter(({ re }) => re.test(text)).map(({ name }) => name);
}

/** Things the reviewer must look at twice (shown on the Approve screen). */
export function reviewFlags(text: string): string[] {
  const flags: string[] = [];
  if (/https?:\/\/[^\s)"'>]+/i.test(text)) flags.push('contains a URL');
  if (/<script\b/i.test(text)) flags.push('contains <script>');
  if (/<iframe\b/i.test(text)) flags.push('contains <iframe>');
  if (/\son[a-z]+\s*=/i.test(text)) flags.push('contains an on*= handler');
  if (/javascript:/i.test(text)) flags.push('contains javascript:');
  if (/<[a-z][^>]*>/i.test(text)) flags.push('contains raw HTML (rendered as text)');
  return flags;
}

export interface ProposedChange { path: string; operation: 'create' | 'update' | 'delete'; new_content?: string }

export function checkProposal(changes: unknown): { ok: boolean; errors: string[] } {
  if (!Array.isArray(changes) || changes.length === 0) return { ok: false, errors: ['proposal must contain at least one file'] };
  const errors: string[] = [];
  if (changes.length > POLICY.maxFiles) errors.push(`more than ${POLICY.maxFiles} files`);
  const seen = new Set<string>();
  let total = 0;
  for (const raw of changes as ProposedChange[]) {
    const path = raw?.path;
    for (const reason of checkPath(path)) errors.push(`${String(path)}: ${reason}`);
    if (typeof path === 'string') {
      if (seen.has(path)) errors.push(`${path}: duplicate path`);
      seen.add(path);
    }
    if (!['create', 'update', 'delete'].includes(raw?.operation)) { errors.push(`${String(path)}: bad operation`); continue; }
    if (raw.operation === 'delete') continue;
    if (typeof raw.new_content !== 'string') { errors.push(`${String(path)}: new_content required`); continue; }
    const bytes = Buffer.byteLength(raw.new_content, 'utf8');
    total += bytes;
    if (bytes > POLICY.maxFileBytes) errors.push(`${path}: file larger than ${POLICY.maxFileBytes} bytes`);
    if (raw.new_content.includes('\u0000')) errors.push(`${path}: binary content`);
    for (const name of scanForSecrets(raw.new_content)) errors.push(`${path}: possible secret (${name})`);
    if (typeof path === 'string' && path.endsWith('.json')) {
      try { JSON.parse(raw.new_content); } catch { errors.push(`${path}: not valid JSON`); }
    }
  }
  if (total > POLICY.maxTotalBytes) errors.push(`proposal larger than ${POLICY.maxTotalBytes} bytes`);
  return { ok: errors.length === 0, errors };
}
