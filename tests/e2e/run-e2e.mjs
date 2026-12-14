// Builds with a MOCK Supabase URL (no real project), serves dist/ with `vite preview`,
// runs the Playwright tests, and stops the server. Run: npm run test:e2e
import { spawn, spawnSync } from 'node:child_process';

const env = { ...process.env, VITE_SUPABASE_URL: 'https://mock-project.supabase.co', VITE_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_mock_for_tests_only' };
const b = spawnSync('npm', ['run', 'build'], { stdio: 'inherit', env });
if (b.status !== 0) process.exit(b.status ?? 1);
const server = spawn('npx', ['vite', 'preview', '--port', '4173', '--strictPort'], { stdio: 'ignore', env, detached: true });
const stop = () => { try { process.kill(-server.pid, 'SIGTERM'); } catch { /* already stopped */ } };
process.on('exit', stop);
for (let i = 0; i < 50; i++) {
  try { if ((await fetch('http://localhost:4173/')).ok) break; } catch { /* not up yet */ }
  await new Promise((r) => setTimeout(r, 200));
}
const t = spawnSync('node', ['--test', '--test-concurrency=1', 'tests/e2e/unify.e2e.mjs'], { stdio: 'inherit' });
stop();
process.exit(t.status ?? 1);
