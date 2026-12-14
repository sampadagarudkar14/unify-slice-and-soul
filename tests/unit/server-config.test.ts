// Ordering failed with auth_not_configured when the server Supabase variables were missing or
// pasted with a path. These tests pin the fallback and normalization, and legacy-token checks.
import { describe, expect, it, vi } from 'vitest';
import { SignJWT } from 'jose';
import { normalizeSupabaseUrl, readConfig } from '../../netlify/lib/env';
import { verifyAccessToken } from '../../netlify/lib/auth';

const URL_ = 'https://abcd1234.supabase.co';

describe('readConfig Supabase values', () => {
  it('falls back to the VITE_ copies when server names are missing', () => {
    const c = readConfig({ VITE_SUPABASE_URL: URL_, VITE_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_x' });
    expect(c.supabaseUrl).toBe(URL_);
    expect(c.supabasePublishableKey).toBe('sb_publishable_x');
  });
  it('prefers the server names', () => {
    const c = readConfig({ SUPABASE_URL: URL_, SUPABASE_PUBLISHABLE_KEY: 'a', VITE_SUPABASE_PUBLISHABLE_KEY: 'b' });
    expect(c.supabasePublishableKey).toBe('a');
  });
  it('accepts a URL pasted with a path, trailing slash or quotes', () => {
    expect(normalizeSupabaseUrl(`${URL_}/rest/v1/`)).toBe(URL_);
    expect(readConfig({ SUPABASE_URL: `"${URL_}/"`, SUPABASE_PUBLISHABLE_KEY: 'k' }).supabaseUrl).toBe(URL_);
  });
  it('still rejects non-https and credentials', () => {
    expect(normalizeSupabaseUrl('http://abcd1234.supabase.co')).toBeNull();
    expect(normalizeSupabaseUrl('https://u:p@abcd1234.supabase.co')).toBeNull();
    expect(normalizeSupabaseUrl('not a url')).toBeNull();
  });
  it('stays unconfigured when nothing is set', () => {
    expect(readConfig({}).supabaseUrl).toBeNull();
  });
});

describe('legacy HS256 tokens are verified by Supabase Auth', () => {
  const secret = new TextEncoder().encode('legacy-secret-not-known-to-functions-0123456789');
  const sign = (claims: Record<string, unknown>, iss = `${URL_}/auth/v1`) =>
    new SignJWT({ role: 'authenticated', ...claims }).setProtectedHeader({ alg: 'HS256' })
      .setIssuer(iss).setAudience('authenticated').setIssuedAt().setExpirationTime('1h').sign(secret);
  const okFetch = (id: string) => vi.fn(async () => new Response(JSON.stringify({ id }), { status: 200 })) as unknown as typeof fetch;

  it('accepts when Supabase confirms the same user', async () => {
    const f = okFetch('u1');
    const c = await verifyAccessToken(await sign({ sub: 'u1' }), { supabaseUrl: URL_, publishableKey: 'k', fetchImpl: f });
    expect(c.sub).toBe('u1');
    expect(f).toHaveBeenCalledWith(`${URL_}/auth/v1/user`, expect.anything());
  });
  it('rejects when Supabase refuses the token', async () => {
    const f = vi.fn(async () => new Response('{}', { status: 401 })) as unknown as typeof fetch;
    await expect(verifyAccessToken(await sign({ sub: 'u1' }), { supabaseUrl: URL_, publishableKey: 'k', fetchImpl: f })).rejects.toMatchObject({ status: 401 });
  });
  it('rejects a user mismatch, wrong issuer, anonymous user or missing key', async () => {
    await expect(verifyAccessToken(await sign({ sub: 'u1' }), { supabaseUrl: URL_, publishableKey: 'k', fetchImpl: okFetch('u2') })).rejects.toThrow();
    await expect(verifyAccessToken(await sign({ sub: 'u1' }, 'https://evil.example/auth/v1'), { supabaseUrl: URL_, publishableKey: 'k', fetchImpl: okFetch('u1') })).rejects.toThrow();
    await expect(verifyAccessToken(await sign({ sub: 'u1', is_anonymous: true }), { supabaseUrl: URL_, publishableKey: 'k', fetchImpl: okFetch('u1') })).rejects.toMatchObject({ code: 'anonymous_not_allowed' });
    await expect(verifyAccessToken(await sign({ sub: 'u1' }), { supabaseUrl: URL_ })).rejects.toMatchObject({ status: 401 });
  });
});
