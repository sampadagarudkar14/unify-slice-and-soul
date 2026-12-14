import { describe, expect, it } from 'vitest';
import { verifyAccessToken } from '../../netlify/lib/auth';
import { guard } from '../../netlify/lib/guard';
import { readConfig } from '../../netlify/lib/env';
import { HttpError } from '../../netlify/lib/http';
import { fakeDb, makeKeys, SUPABASE_URL } from './helpers';

const config = readConfig({ SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_test', URL: 'https://unify.example' });
const req = (token?: string, init: RequestInit = {}) =>
  new Request('https://unify.example/api/x', { method: 'POST', ...init, headers: { ...(token ? { Authorization: `Bearer ${token}` } : {}), ...(init.headers as object) } });

describe('access token verification (Dax)', () => {
  it('accepts a valid token and rejects wrong issuer, expiry and anonymous sessions', async () => {
    const { sign, keys } = await makeKeys();
    const ok = await verifyAccessToken(await sign({ sub: 'u1' }), { supabaseUrl: SUPABASE_URL, keys });
    expect(ok.sub).toBe('u1');
    await expect(verifyAccessToken(await sign({ sub: 'u1' }, { iss: 'https://evil.example/auth/v1' }), { supabaseUrl: SUPABASE_URL, keys })).rejects.toThrow();
    await expect(verifyAccessToken(await sign({ sub: 'u1' }, { exp: '-5m' }), { supabaseUrl: SUPABASE_URL, keys })).rejects.toThrow();
    await expect(verifyAccessToken(await sign({ sub: 'u1', is_anonymous: true }), { supabaseUrl: SUPABASE_URL, keys })).rejects.toMatchObject({ code: 'anonymous_not_allowed' });
    await expect(verifyAccessToken(await sign({ sub: 'u1', role: 'anon' }), { supabaseUrl: SUPABASE_URL, keys })).rejects.toThrow();
  });
  it('rejects a token signed by another key', async () => {
    const a = await makeKeys();
    const b = await makeKeys();
    await expect(verifyAccessToken(await a.sign({ sub: 'u1' }), { supabaseUrl: SUPABASE_URL, keys: b.keys })).rejects.toThrow();
  });
});

describe('shared guard (Theo, Ingrid)', () => {
  it('refuses wrong methods and cross-origin requests', async () => {
    await expect(guard(req(undefined, { method: 'GET' }), { route: 't', methods: ['POST'], access: { kind: 'user' } }, { config })).rejects.toMatchObject({ status: 405 });
    await expect(guard(req(undefined, { headers: { Origin: 'https://evil.example' } }), { route: 't', methods: ['POST'], access: { kind: 'public', policy: 'x' } }, { config }))
      .rejects.toMatchObject({ code: 'cross_origin_refused' });
  });
  it('fails closed when Supabase is not configured', async () => {
    await expect(guard(req('a.b.c'), { route: 't', methods: ['POST'], access: { kind: 'user' } }, { config: readConfig({}) })).rejects.toMatchObject({ status: 503 });
  });
  it('requires a token, and reads the role from the database (not the token)', async () => {
    const { sign, keys } = await makeKeys();
    await expect(guard(req(), { route: 't', methods: ['POST'], access: { kind: 'user' } }, { config, keys })).rejects.toMatchObject({ status: 401 });
    const token = await sign({ sub: 'u1', user_metadata: { role: 'super_admin' }, app_role: 'super_admin' });
    const asUser = { config, keys, makeDb: () => fakeDb({ role: 'user' }).db };
    await expect(guard(req(token), { route: 't', methods: ['POST'], access: { kind: 'super_admin' } }, asUser)).rejects.toMatchObject({ status: 403 });
    const ok = await guard(req(token), { route: 't', methods: ['POST'], access: { kind: 'super_admin' } }, { config, keys, makeDb: () => fakeDb({ role: 'super_admin' }).db });
    expect(ok.role).toBe('super_admin');
    await expect(guard(req(token), { route: 't', methods: ['POST'], access: { kind: 'user' } }, { config, keys, makeDb: () => fakeDb({ role: null }).db }))
      .rejects.toBeInstanceOf(HttpError);
  });
});
