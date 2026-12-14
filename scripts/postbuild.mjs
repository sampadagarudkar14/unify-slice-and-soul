// Runs after `vite build` (Nova + Juno + Ingrid):
//  1. bundles the service worker (src/sw/sw.ts) with the build id and precache list
//  2. writes dist/version.json (Netlify COMMIT_REF) for deploy-status checks (DR-32)
//  3. writes dist/_headers with a strict CSP using the exact Supabase host (DR-38)
//  4. fails the build if a secret-looking string or a server secret value is in dist/
import { build } from 'esbuild';
import { existsSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const dist = join(root, 'dist');
const commit = /^[0-9a-f]{40}$/.test(process.env.COMMIT_REF ?? '') ? process.env.COMMIT_REF : null;
const buildId = (commit ?? `local-${Date.now().toString(36)}`).slice(0, 12);

// 1. precache list: shell, offline page, menu, icons and the entry chunk + its CSS
const viteManifestPath = join(dist, '.vite', 'manifest.json');
const viteManifest = existsSync(viteManifestPath) ? JSON.parse(readFileSync(viteManifestPath, 'utf8')) : {};
const entry = Object.values(viteManifest).find((c) => c.isEntry);
const precache = ['/index.html', '/offline.html', '/menu.json', '/manifest.webmanifest', '/icons/icon-192.png'];
if (entry) {
  precache.push(`/${entry.file}`, ...(entry.css ?? []).map((c) => `/${c}`));
  for (const imp of entry.imports ?? []) if (viteManifest[imp]) precache.push(`/${viteManifest[imp].file}`);
}
rmSync(join(dist, '.vite'), { recursive: true, force: true });

for (const [src, out] of [['src/sw/sw.ts', 'sw.js'], ['src/sw/kill.ts', 'sw-kill.js']]) {
  await build({
    entryPoints: [join(root, src)], outfile: join(dist, out), bundle: true, minify: true, format: 'iife', target: 'es2020',
    define: { BUILD_ID: JSON.stringify(buildId), PRECACHE: JSON.stringify([...new Set(precache)]) },
  });
}

// 2. version.json
writeFileSync(join(dist, 'version.json'), `${JSON.stringify({ commit, buildId, builtAt: new Date().toISOString() })}\n`);

// 3. _headers (static files only; functions set their own headers)
let supabaseOrigin = '';
try {
  const u = new URL(process.env.VITE_SUPABASE_URL ?? '');
  if (u.protocol === 'https:') supabaseOrigin = u.origin;
} catch { /* not configured */ }
const connect = ["'self'", supabaseOrigin, supabaseOrigin && supabaseOrigin.replace('https://', 'wss://')].filter(Boolean).join(' ');
const csp = [
  "default-src 'self'", "script-src 'self'", "style-src 'self' 'unsafe-inline'", "img-src 'self' data:",
  `connect-src ${connect}`, "font-src 'self'", "worker-src 'self'", "manifest-src 'self'", "frame-ancestors 'none'",
  "base-uri 'self'", "form-action 'self'", "object-src 'none'", 'upgrade-insecure-requests',
].join('; ');
writeFileSync(join(dist, '_headers'), `/*
  Content-Security-Policy: ${csp}
  Strict-Transport-Security: max-age=31536000; includeSubDomains
  X-Content-Type-Options: nosniff
  X-Frame-Options: DENY
  Referrer-Policy: strict-origin-when-cross-origin
  Permissions-Policy: camera=(), microphone=(), geolocation=(), payment=()
  Cross-Origin-Opener-Policy: same-origin

/sw.js
  Cache-Control: no-cache

/sw-kill.js
  Cache-Control: no-cache

/manifest.webmanifest
  Cache-Control: no-cache

/version.json
  Cache-Control: no-cache

/menu.json
  Cache-Control: public, max-age=0, must-revalidate

/assets/*
  Cache-Control: public, max-age=31536000, immutable
`);

// 4. secret scan of the publish directory
const patterns = [/sk-ant-[A-Za-z0-9_-]{20,}/, /github_pat_[A-Za-z0-9_]{20,}/, /\bgh[pousr]_[A-Za-z0-9]{30,}/, /sb_secret_[A-Za-z0-9_-]{10,}/, /-----BEGIN [A-Z ]*PRIVATE KEY-----/];
const secretValues = ['ANTHROPIC_API_KEY', 'GITHUB_TOKEN'].map((k) => process.env[k]).filter((v) => v && v.length >= 12);
const walk = (dir) => readdirSync(dir).flatMap((f) => (statSync(join(dir, f)).isDirectory() ? walk(join(dir, f)) : [join(dir, f)]));
for (const file of walk(dist)) {
  const text = readFileSync(file, 'utf8');
  if (patterns.some((re) => re.test(text)) || secretValues.some((v) => text.includes(v))) {
    console.error(`postbuild: possible secret in ${file.slice(root.length)}; failing the build`);
    process.exit(1);
  }
}
console.log(`postbuild: sw.js (${buildId}, ${new Set(precache).size} precached), version.json, _headers${supabaseOrigin ? '' : ' (Supabase not configured)'}`);
