// Teaching example: how a Netlify Function should check a Supabase access token
// (ES256, asymmetric signing keys) and then authorize from the DATABASE.
// Node 22 built-ins only (node:crypto). No network: the JWKS is passed in.
//
// In the real app, prefer supabase.auth.getClaims() or a maintained JWT library
// (Supabase: "avoid implementing the algorithms yourself"). This file does not
// implement ECDSA; it calls node:crypto.verify, and shows every check that a
// library performs, so reviewers know what to look for.
// Claims reference: https://supabase.com/docs/guides/auth/jwt-fields (aud "authenticated").

import { createPublicKey, verify } from 'node:crypto';

export class AuthError extends Error {
  constructor(status, code) {
    super(code);
    this.status = status; // 401 = not authenticated, 403 = authenticated but not allowed
    this.code = code;
  }
}

const ALLOWED_ALGS = new Set(['ES256']); // never 'none', never HS256 with a public key
const CLOCK_SKEW_SECONDS = 30;

function decodeSegment(segment, what) {
  try {
    return JSON.parse(Buffer.from(segment, 'base64url').toString('utf8'));
  } catch {
    throw new AuthError(401, `malformed_${what}`);
  }
}

/**
 * Verifies signature and standard claims. Returns the payload or throws AuthError(401).
 * @param {string} token  compact JWS from "Authorization: Bearer <token>"
 * @param {{ jwks: {keys: object[]}, issuer: string, audience?: string, now?: number }} opts
 */
export function verifySupabaseJwt(token, { jwks, issuer, audience = 'authenticated', now = Date.now() / 1000 }) {
  if (typeof token !== 'string') throw new AuthError(401, 'missing_token');
  const parts = token.split('.');
  if (parts.length !== 3 || parts.some((p) => p.length === 0)) throw new AuthError(401, 'malformed_token');
  const [h, p, s] = parts;

  const header = decodeSegment(h, 'header');
  if (!ALLOWED_ALGS.has(header.alg)) throw new AuthError(401, 'alg_not_allowed');
  const jwk = jwks.keys.find((k) => k.kid === header.kid && k.kty === 'EC' && k.crv === 'P-256');
  if (!jwk) throw new AuthError(401, 'unknown_kid');

  const signature = Buffer.from(s, 'base64url');
  const valid = verify(
    'sha256',
    Buffer.from(`${h}.${p}`),
    { key: createPublicKey({ key: jwk, format: 'jwk' }), dsaEncoding: 'ieee-p1363' },
    signature,
  );
  if (!valid) throw new AuthError(401, 'bad_signature');

  const claims = decodeSegment(p, 'payload'); // only trusted AFTER the signature check
  if (typeof claims.exp !== 'number' || claims.exp + CLOCK_SKEW_SECONDS <= now) throw new AuthError(401, 'expired');
  if (typeof claims.nbf === 'number' && claims.nbf - CLOCK_SKEW_SECONDS > now) throw new AuthError(401, 'not_yet_valid');
  if (claims.iss !== issuer) throw new AuthError(401, 'wrong_issuer');
  const aud = Array.isArray(claims.aud) ? claims.aud : [claims.aud];
  if (!aud.includes(audience)) throw new AuthError(401, 'wrong_audience');
  if (claims.role !== 'authenticated') throw new AuthError(401, 'not_a_user_token');
  if (typeof claims.sub !== 'string' || claims.sub.length === 0) throw new AuthError(401, 'missing_sub');
  return claims;
}

/**
 * Authorization for the Agents page. The role comes from public.profiles via
 * lookupRole(userId), never from user_metadata in the token. Fails closed.
 * @param {(userId: string) => Promise<string|null>} lookupRole
 */
export async function requireSuperAdmin(token, opts, lookupRole) {
  const claims = verifySupabaseJwt(token, opts);
  let role;
  try {
    role = await lookupRole(claims.sub);
  } catch {
    throw new AuthError(403, 'role_lookup_failed'); // fail closed
  }
  if (role !== 'super_admin') throw new AuthError(403, 'forbidden');
  return { userId: claims.sub, role };
}
