import { describe, expect, it } from 'vitest';
import { checkPath, checkProposal, reviewFlags } from '../../netlify/lib/pathPolicy';

describe('path policy (Ingrid, DR-26)', () => {
  it.each(['src/content/home.json', 'src/content/how-it-works.md', 'src/content/promos/winter.md'])('allows %s', (p) => {
    expect(checkPath(p)).toEqual([]);
  });
  it.each([
    'src/main.tsx', 'src/content/x.ts', 'src/content/x.css', 'netlify/functions/agent-approve.mts', 'netlify.toml',
    'public/_headers', 'public/manifest.webmanifest', 'src/sw/sw.ts', 'supabase/migrations/a.sql', '.github/workflows/x.yml',
    '.claude/agents/orchestrator.md', 'CLAUDE.md', 'knowledge/x/README.md', 'package.json', 'index.html', 'vite.config.ts',
    '.env', 'src/content/../sw.ts', '/etc/passwd', 'src/content/%2e%2e/x.md', 'src\\content\\x.md', 'src/content/Home.json',
    'src/content/security-notes.md', 'src/content/auth.json', 'docs/decisions.md', 'scripts/build-agent-manifest.mjs',
  ])('blocks %s', (p) => {
    expect(checkPath(p).length).toBeGreaterThan(0);
  });
  it('blocks secrets, invalid JSON, too many files and oversize content', () => {
    expect(checkProposal([{ path: 'src/content/a.md', operation: 'update', new_content: 'key sk-ant-abcdefghijklmnopqrstuvwxyz123' }]).ok).toBe(false);
    expect(checkProposal([{ path: 'src/content/a.json', operation: 'update', new_content: '{bad' }]).ok).toBe(false);
    expect(checkProposal(Array.from({ length: 11 }, (_, i) => ({ path: `src/content/f${i}.md`, operation: 'create', new_content: 'x' }))).ok).toBe(false);
    expect(checkProposal([{ path: 'src/content/a.md', operation: 'update', new_content: 'x'.repeat(205_000) }]).ok).toBe(false);
    expect(checkProposal([{ path: 'src/content/a.md', operation: 'update', new_content: '# Hello' }]).ok).toBe(true);
  });
  it('flags URLs, scripts and handlers for the reviewer', () => {
    expect(reviewFlags('see https://x.example <script>a</script> <img onerror=x>')).toEqual(
      expect.arrayContaining(['contains a URL', 'contains <script>', 'contains an on*= handler']),
    );
  });
});
