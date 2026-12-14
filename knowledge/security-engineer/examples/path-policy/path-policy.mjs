// Path policy for Agent Console proposals (Unify).
// Node 22 built-ins only. Pure functions: no network, no file system access.
//
// Implements the policy proposed in docs/09-security.md section 3.3
// (DR-10 in docs/decisions.md): allow-list + deny-list + traversal checks
// + size limits + secret-pattern scan. The server must run it twice:
// when a proposal is created and again at Approve time.
//
// SUPERSEDED allow-list (DR-26, C-22): the owner approved CONTENT ONLY, i.e. `.md`/`.json`
// text files under src/content/, enforced in netlify/lib/pathPolicy.ts and in the database
// (public.proposal_path_ok), re-checked at Approve. This file is kept as a teaching example
// of the method (normalisation, deny-wins, limits, secret scan); do not copy its allow-list.

import { posix } from 'node:path';

export const DEFAULT_POLICY = Object.freeze({
  // A path must start with one of these prefixes (owner confirms the final list, DR-10).
  allowPrefixes: ['src/', 'public/', 'content/', 'docs/', 'styles/'],
  // Any match denies, even inside an allowed prefix. Matched case-insensitively.
  denyPatterns: [
    /^\.github\//,                              // workflows, CODEOWNERS
    /^netlify\.toml$/, /(^|\/)_headers$/, /(^|\/)_redirects$/,
    /^netlify\//,                               // all server code (functions, edge functions)
    /(^|\/)\.env(\.|$)/,                        // .env, .env.local, ...
    /\.(pem|key|p12|pfx)$/,
    /(^|\/)secrets?(\.|\/|$)/,
    /^\.claude\//, /(^|\/)claude\.md$/,         // agents must not rewrite their own prompts
    /^supabase\//,                              // migrations and RLS
    /(^|\/)package(-lock)?\.json$/, /(^|\/)(pnpm-lock\.yaml|yarn\.lock|npm-shrinkwrap\.json)$/,
    /(^|\/)vite\.config\./, /(^|\/)tsconfig\.json$/,
    /^\.git\//, /(^|\/)node_modules\//, /^dist\//,
    /(^|\/)(sw|service-worker)\.(js|mjs|ts)$/,   // a malicious service worker persists in clients
    /^public\/.*\.(js|mjs|cjs)$/,                // public/ is for non-script assets only
  ],
  // Binary or executable content is never accepted from a model.
  deniedExtensions: ['.exe', '.dll', '.so', '.dylib', '.bin', '.zip', '.gz', '.tar', '.wasm', '.jar'],
  maxPathLength: 200,
  maxFiles: 10,
  maxFileBytes: 200 * 1024,
  maxTotalBytes: 500 * 1024,
});

// Secret formats. A hit blocks the proposal. Patterns are deliberately broad.
export const SECRET_PATTERNS = Object.freeze([
  { name: 'anthropic-api-key', re: /sk-ant-[A-Za-z0-9_-]{20,}/ },
  { name: 'github-classic-or-app-token', re: /\bgh[pousr]_[A-Za-z0-9]{30,}/ },
  { name: 'github-fine-grained-pat', re: /github_pat_[A-Za-z0-9_]{20,}/ },
  { name: 'supabase-secret-key', re: /sb_secret_[A-Za-z0-9_-]{10,}/ },
  { name: 'private-key-block', re: /-----BEGIN [A-Z ]*PRIVATE KEY-----/ },
  { name: 'jwt-like-token', re: /\beyJ[A-Za-z0-9_-]{10,}\.eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}/ },
  { name: 'aws-access-key-id', re: /\bAKIA[0-9A-Z]{16}\b/ },
]);

/**
 * Checks one path. Returns a list of reasons; an empty list means allowed.
 * The path is never "fixed": anything that is not already canonical is rejected.
 */
export function checkPath(path, policy = DEFAULT_POLICY) {
  const reasons = [];
  if (typeof path !== 'string' || path.length === 0) return ['path must be a non-empty string'];
  if (path.length > policy.maxPathLength) reasons.push(`path longer than ${policy.maxPathLength} characters`);
  // Control characters (including NUL), backslashes, percent-encoding, home or absolute paths.
  if (/[\u0000-\u001f\u007f]/.test(path)) reasons.push('control character in path');
  if (path.includes('\\')) reasons.push('backslash in path');
  if (path.includes('%')) reasons.push('percent-encoding in path');
  if (path.startsWith('/') || path.startsWith('~')) reasons.push('absolute or home-relative path');
  if (path.endsWith('/')) reasons.push('path names a directory');
  const segments = path.split('/');
  if (segments.some((s) => s === '..')) reasons.push('parent-directory segment (..)');
  if (segments.some((s) => s === '.' || s === '')) reasons.push('empty or "." segment');
  if (posix.normalize(path) !== path) reasons.push('path is not in normalized form');
  if (reasons.length > 0) return reasons;

  const folded = path.toLowerCase(); // protects against case-insensitive file systems
  if (!policy.allowPrefixes.some((prefix) => folded.startsWith(prefix))) {
    reasons.push('outside the allow-list');
  }
  const hit = policy.denyPatterns.find((re) => re.test(folded));
  if (hit) reasons.push(`matches deny-list rule ${hit}`);
  const ext = posix.extname(folded);
  if (policy.deniedExtensions.includes(ext)) reasons.push(`binary extension ${ext}`);
  return reasons;
}

/** Returns the names of secret patterns found in a text. */
export function scanForSecrets(text) {
  return SECRET_PATTERNS.filter(({ re }) => re.test(text)).map(({ name }) => name);
}

/**
 * Checks a whole proposal: [{ path, content }] where content is the full new
 * file text (a null content means delete). Returns { ok, errors }.
 */
export function checkProposal(files, policy = DEFAULT_POLICY) {
  const errors = [];
  if (!Array.isArray(files) || files.length === 0) {
    return { ok: false, errors: ['proposal must contain at least one file'] };
  }
  if (files.length > policy.maxFiles) errors.push(`more than ${policy.maxFiles} files`);

  const seen = new Set();
  let total = 0;
  for (const file of files) {
    const path = file?.path;
    for (const reason of checkPath(path, policy)) errors.push(`${String(path)}: ${reason}`);
    const key = typeof path === 'string' ? path.toLowerCase() : '';
    if (seen.has(key)) errors.push(`${path}: duplicate path (case-insensitive)`);
    seen.add(key);

    if (file.content === null) continue; // deletion: path checks are enough
    if (typeof file.content !== 'string') {
      errors.push(`${path}: content must be a string or null`);
      continue;
    }
    const bytes = Buffer.byteLength(file.content, 'utf8');
    total += bytes;
    if (bytes > policy.maxFileBytes) errors.push(`${path}: file larger than ${policy.maxFileBytes} bytes`);
    if (file.content.includes('\u0000')) errors.push(`${path}: NUL byte in content (binary)`);
    for (const name of scanForSecrets(file.content)) errors.push(`${path}: possible secret (${name})`);
    if (/\.mdx?$/i.test(path) && /<script\b/i.test(file.content)) {
      errors.push(`${path}: <script> tag in Markdown`);
    }
  }
  if (total > policy.maxTotalBytes) errors.push(`proposal larger than ${policy.maxTotalBytes} bytes in total`);
  return { ok: errors.length === 0, errors };
}
