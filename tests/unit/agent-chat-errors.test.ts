// Provider errors on the Agents page must be explained, not reported as a generic failure.
import { describe, expect, it, vi } from 'vitest';
import { chatErrorCode } from '../../netlify/lib/agentChat';
import { ERROR_TEXT } from '../../src/lib/api';

describe('chatErrorCode', () => {
  vi.spyOn(console, 'warn').mockImplementation(() => {});
  it('names billing, key, rate and overload errors', () => {
    expect(chatErrorCode({ status: 400, error: { error: { type: 'invalid_request_error', message: 'Your credit balance is too low to access the Anthropic API.' } } })).toBe('ai_billing');
    expect(chatErrorCode({ status: 401 })).toBe('ai_key_rejected');
    expect(chatErrorCode({ status: 429 })).toBe('ai_rate_limited');
    expect(chatErrorCode({ status: 529 })).toBe('ai_overloaded');
    expect(chatErrorCode({ status: 400, error: { error: { message: 'max_tokens too large' } } })).toBe('agent_failed');
    expect(chatErrorCode(new Error('network'))).toBe('agent_failed');
  });
  it('has page text for every code', () => {
    for (const code of ['ai_billing', 'ai_key_rejected', 'ai_rate_limited', 'ai_overloaded', 'agent_failed']) expect(ERROR_TEXT[code]).toBeTruthy();
  });
  it('never logs the message text', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    chatErrorCode({ status: 400, error: { error: { type: 'x', message: 'secret-looking sk-ant-123' } } });
    expect(JSON.stringify(warn.mock.calls)).not.toContain('sk-ant');
  });
});
