// Netlify AI Gateway credentials (DR-40): key and base URL always travel as one matched pair.
import { describe, expect, it, vi } from 'vitest';
import { anthropicEnvSummary, readConfig, resolveAnthropic } from '../../netlify/lib/env';
import { chatErrorCode } from '../../netlify/lib/agentChat';

const GW = 'https://gateway.example.netlify.app';

describe('resolveAnthropic', () => {
  it('uses the Anthropic pair the Gateway injects', () => {
    expect(resolveAnthropic({ ANTHROPIC_API_KEY: 'k1', ANTHROPIC_BASE_URL: `${GW}/` })).toEqual({
      apiKey: 'k1', baseURL: GW, source: 'netlify_ai_gateway_injected',
    });
  });

  it('falls back to NETLIFY_AI_GATEWAY_* when a leftover key blocked the Anthropic pair', () => {
    expect(resolveAnthropic({ ANTHROPIC_API_KEY: 'old-key', NETLIFY_AI_GATEWAY_KEY: 'gw', NETLIFY_AI_GATEWAY_URL: GW })).toEqual({
      apiKey: 'gw', baseURL: GW, source: 'netlify_ai_gateway',
    });
  });

  it('never sends the Gateway key to api.anthropic.com', () => {
    const r = resolveAnthropic({ NETLIFY_AI_GATEWAY_KEY: 'gw', NETLIFY_AI_GATEWAY_URL: GW });
    expect(r?.baseURL).toBe(GW);
    expect(resolveAnthropic({ NETLIFY_AI_GATEWAY_KEY: 'gw' })).toBeNull();
  });

  it('a lone own key goes straight to Anthropic', () => {
    expect(resolveAnthropic({ ANTHROPIC_API_KEY: 'own' })).toEqual({ apiKey: 'own', baseURL: 'https://api.anthropic.com', source: 'anthropic_direct' });
  });

  it('rejects non-https or credentialed base URLs', () => {
    expect(resolveAnthropic({ ANTHROPIC_API_KEY: 'k', ANTHROPIC_BASE_URL: 'http://evil.example' })).toBeNull();
    expect(resolveAnthropic({ NETLIFY_AI_GATEWAY_KEY: 'k', NETLIFY_AI_GATEWAY_URL: 'https://u:p@x.example' })).toBeNull();
  });

  it('returns null with no AI variables, so agent-chat answers ai_not_configured', () => {
    expect(resolveAnthropic({})).toBeNull();
    expect(readConfig({}).anthropic).toBeNull();
  });
});

describe('AI diagnostics never log secrets', () => {
  it('summary holds only booleans and the host', () => {
    const s = anthropicEnvSummary({ ANTHROPIC_API_KEY: 'secret-value-123', NETLIFY_AI_GATEWAY_KEY: 'gw-secret', NETLIFY_AI_GATEWAY_URL: GW });
    expect(JSON.stringify(s)).not.toMatch(/secret/);
    expect(s.base_host).toBe('gateway.example.netlify.app');
  });

  it('a 401 maps to ai_key_rejected and logs which variables exist', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    expect(chatErrorCode({ status: 401 })).toBe('ai_key_rejected');
    expect(warn.mock.calls[0][0]).toContain('ai_env');
    warn.mockRestore();
  });
});

describe('GitHub errors are not reported as AI key errors', () => {
  it('a GitHub 401/403 maps to github_rejected', async () => {
    const { GitHubError } = await import('../../netlify/lib/github');
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    expect(chatErrorCode(new GitHubError('GitHub GET /git/ref failed', 401))).toBe('github_rejected');
    expect(chatErrorCode(new GitHubError('GitHub GET /git/ref failed', 403))).toBe('github_rejected');
    expect(chatErrorCode(new GitHubError('GitHub read failed', 500))).toBe('agent_failed');
    expect(warn.mock.calls[0][0]).toContain('"source":"github"');
    warn.mockRestore();
  });
});
