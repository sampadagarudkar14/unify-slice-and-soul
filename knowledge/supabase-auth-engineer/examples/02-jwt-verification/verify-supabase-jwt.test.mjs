// Run from the repo root:
//   node --test knowledge/supabase-auth-engineer/examples/02-jwt-verification/*.test.mjs
// Node 22 built-ins only. A fresh P-256 key pair is generated for every run;
// no key material is stored in this repository.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { generateKeyPairSync, sign, randomUUID } from 'node:crypto';
import { verifySupabaseJwt, requireSuperAdmin, AuthError } from './verify-supabase-jwt.mjs';

const ISSUER = 'https://example-project.supabase.co/auth/v1';
const NOW = 1_800_000_000; // fixed clock for deterministic tests

function makeKey(kid) {
  const { privateKey, publicKey } = generateKeyPairSync('ec', { namedCurve: 'P-256' });
  const jwk = { ...publicKey.export({ format: 'jwk' }), kid, alg: 'ES256', use: 'sig' };
  return { privateKey, jwk };
}

const b64 = (obj) => Buffer.from(JSON.stringify(obj)).toString('base64url');

function signToken(payload, { privateKey, kid, alg = 'ES256' }) {
  const head = b64({ alg, typ: 'JWT', kid });
  const body = b64(payload);
  const sig = sign('sha256', Buffer.from(`${head}.${body}`), { key: privateKey, dsaEncoding: 'ieee-p1363' });
  return `${head}.${body}.${sig.toString('base64url')}`;
}

const signer = makeKey('key-1');
const stranger = makeKey('key-1'); // same kid, different key pair
const jwks = { keys: [signer.jwk] };
const opts = { jwks, issuer: ISSUER, now: NOW };

function claims(overrides = {}) {
  return {
    iss: ISSUER, aud: 'authenticated', role: 'authenticated', sub: randomUUID(),
    iat: NOW - 60, exp: NOW + 3600, aal: 'aal1', session_id: randomUUID(),
    user_metadata: {}, app_metadata: { provider: 'email' }, ...overrides,
  };
}
const good = (c = claims()) => signToken(c, { privateKey: signer.privateKey, kid: 'key-1' });

const rejects = (fn, status, code) =>
  assert.throws(fn, (e) => e instanceof AuthError && e.status === status && e.code === code);

test('accepts a valid ES256 token and returns its claims', () => {
  const c = claims();
  assert.equal(verifySupabaseJwt(good(c), opts).sub, c.sub);
});

test('rejects an expired token', () => {
  rejects(() => verifySupabaseJwt(good(claims({ exp: NOW - 120 })), opts), 401, 'expired');
});

test('rejects a token for the wrong audience or issuer', () => {
  rejects(() => verifySupabaseJwt(good(claims({ aud: 'anon' })), opts), 401, 'wrong_audience');
  rejects(() => verifySupabaseJwt(good(claims({ iss: 'https://other.supabase.co/auth/v1' })), opts), 401, 'wrong_issuer');
});

test('rejects a tampered payload (signature no longer matches)', () => {
  const [h, , s] = good().split('.');
  const forged = b64(claims({ user_metadata: { role: 'super_admin' } }));
  rejects(() => verifySupabaseJwt(`${h}.${forged}.${s}`, opts), 401, 'bad_signature');
});

test('rejects a token signed by a different key with the same kid', () => {
  const t = signToken(claims(), { privateKey: stranger.privateKey, kid: 'key-1' });
  rejects(() => verifySupabaseJwt(t, opts), 401, 'bad_signature');
});

test('rejects alg "none", HS256 and unknown key ids', () => {
  const body = b64(claims());
  rejects(() => verifySupabaseJwt(`${b64({ alg: 'none', kid: 'key-1' })}.${body}.x`, opts), 401, 'alg_not_allowed');
  rejects(() => verifySupabaseJwt(`${b64({ alg: 'HS256', kid: 'key-1' })}.${body}.x`, opts), 401, 'alg_not_allowed');
  const t = signToken(claims(), { privateKey: signer.privateKey, kid: 'retired-key' });
  rejects(() => verifySupabaseJwt(t, opts), 401, 'unknown_kid');
});

test('rejects malformed input and non-user tokens', () => {
  rejects(() => verifySupabaseJwt(undefined, opts), 401, 'missing_token');
  rejects(() => verifySupabaseJwt('a.b', opts), 401, 'malformed_token');
  rejects(() => verifySupabaseJwt(good(claims({ role: 'anon' })), opts), 401, 'not_a_user_token');
});

test('super admin comes from the database lookup, never from user_metadata', async () => {
  const c = claims({ user_metadata: { role: 'super_admin' } }); // user-editable, must be ignored
  const db = new Map([[c.sub, 'user']]);
  await assert.rejects(
    requireSuperAdmin(good(c), opts, async (id) => db.get(id) ?? null),
    (e) => e.status === 403 && e.code === 'forbidden',
  );
});

test('allows the user whose profiles.role is super_admin', async () => {
  const c = claims();
  const db = new Map([[c.sub, 'super_admin']]);
  const result = await requireSuperAdmin(good(c), opts, async (id) => db.get(id) ?? null);
  assert.deepEqual(result, { userId: c.sub, role: 'super_admin' });
});

test('fails closed when the role lookup errors or finds no profile', async () => {
  await assert.rejects(
    requireSuperAdmin(good(), opts, async () => { throw new Error('db down'); }),
    (e) => e.status === 403 && e.code === 'role_lookup_failed',
  );
  await assert.rejects(requireSuperAdmin(good(), opts, async () => null), (e) => e.status === 403);
});

test('an invalid token never reaches the database', async () => {
  let called = false;
  await assert.rejects(
    requireSuperAdmin(good(claims({ exp: NOW - 999 })), opts, async () => { called = true; return 'super_admin'; }),
    (e) => e.status === 401,
  );
  assert.equal(called, false);
});
