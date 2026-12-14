// Deployment readiness check (Nova): bundles every Netlify Function with esbuild (the
// bundler set in netlify.toml) and calls each handler WITHOUT credentials to prove it
// fails closed and never leaks configuration. Run: node scripts/check-functions.mjs
import { build } from 'esbuild';
import { readdirSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL, fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const out = mkdtempSync(join(tmpdir(), 'unify-fn-'));
const expected = {
  'weather.mts': [200],               // public; Open-Meteo unreachable -> condition "unknown", never an error
  'orders.mts': [503],                // auth not configured -> fail closed
  'recommend.mts': [503],
  'agent-chat.mts': [503],
  'agent-approve.mts': [503],
  'agent-deploy-status.mts': [503],
};
for (const k of ['SUPABASE_URL', 'SUPABASE_PUBLISHABLE_KEY', 'ANTHROPIC_API_KEY', 'ANTHROPIC_BASE_URL', 'NETLIFY_AI_GATEWAY_KEY', 'NETLIFY_AI_GATEWAY_URL', 'GITHUB_TOKEN']) delete process.env[k];
let failed = 0;
for (const file of readdirSync(join(root, 'netlify/functions')).filter((f) => f.endsWith('.mts')).sort()) {
  const outfile = join(out, file.replace('.mts', '.mjs'));
  await build({ entryPoints: [join(root, 'netlify/functions', file)], outfile, bundle: true, platform: 'node', format: 'esm', target: 'node20', logLevel: 'error',
    banner: { js: "import { createRequire } from 'node:module'; const require = createRequire(import.meta.url);" } });
  const mod = await import(pathToFileURL(outfile).href);
  const method = Array.isArray(mod.config.method) ? mod.config.method[0] : mod.config.method;
  const req = new Request(`https://unify.example${mod.config.path}`, { method, headers: { 'content-type': 'application/json' }, body: method === 'POST' ? '{}' : undefined });
  const res = await Promise.race([mod.default(req, {}), new Promise((r) => setTimeout(() => r(null), 15000))]);
  const body = res ? await res.text() : 'timeout';
  const ok = res && expected[file]?.includes(res.status) && !/sk-ant|github_pat|sb_secret/.test(body);
  if (!ok) failed++;
  console.log(`${ok ? 'PASS' : 'FAIL'} ${file.padEnd(26)} path=${mod.config.path} status=${res?.status} rateLimit=${mod.config.rateLimit ? 'yes' : 'no'} body=${body.slice(0, 70)}`);
}
rmSync(out, { recursive: true, force: true });
if (failed) { console.error(`${failed} function check(s) failed`); process.exit(1); }
console.log('all functions bundle and fail closed without credentials');
