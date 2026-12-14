// Supabase access-token verification (Dax). Local verification against the project's
// JWKS (asymmetric signing keys), never /auth/v1/user per request.
// Checks: signature, alg allow-list, exp/nbf, issuer = SUPABASE_URL/auth/v1, aud = authenticated,
// role = authenticated, sub present, not an anonymous session.
import { createRemoteJWKSet, decodeJwt, decodeProtectedHeader, jwtVerify, type JWTPayload, type JWTVerifyGetKey } from 'jose';
import { HttpError } from './http';

export interface AccessClaims extends JWTPayload {
  sub: string;
  role: string;
  session_id?: string;
  is_anonymous?: boolean;
  aal?: string;
  amr?: { method: string; timestamp: number }[];
}

const jwksCache = new Map<string, JWTVerifyGetKey>();
export function remoteJwks(supabaseUrl: string): JWTVerifyGetKey {
  let jwks = jwksCache.get(supabaseUrl);
  if (!jwks) {
    jwks = createRemoteJWKSet(new URL(`${supabaseUrl}/auth/v1/.well-known/jwks.json`), {
      cacheMaxAge: 10 * 60 * 1000,
      timeoutDuration: 3000,
    });
    jwksCache.set(supabaseUrl, jwks);
  }
  return jwks;
}

export function bearerToken(req: Request): string {
  const header = req.headers.get('authorization') ?? '';
  const m = /^Bearer ([A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+)$/.exec(header);
  if (!m) throw new HttpError(401, 'unauthorized');
  return m[1];
}

/**
 * Projects still on the legacy shared JWT secret sign with HS256, which cannot be checked
 * locally without the secret. Those tokens are verified by Supabase Auth itself
 * (GET /auth/v1/user), then the same claim checks run on the decoded payload.
 */
async function verifyLegacyWithSupabase(
  token: string,
  opts: { supabaseUrl: string; publishableKey: string; fetchImpl?: typeof fetch },
): Promise<JWTPayload> {
  const res = await (opts.fetchImpl ?? fetch)(`${opts.supabaseUrl}/auth/v1/user`, {
    headers: { apikey: opts.publishableKey, authorization: `Bearer ${token}` },
    signal: AbortSignal.timeout(4000),
  });
  if (!res.ok) throw new Error('rejected');
  const user = (await res.json()) as { id?: string };
  const payload = decodeJwt(token);
  if (!user.id || user.id !== payload.sub) throw new Error('mismatch');
  const now = Math.floor(Date.now() / 1000);
  if (payload.iss !== `${opts.supabaseUrl}/auth/v1`) throw new Error('issuer');
  const aud = Array.isArray(payload.aud) ? payload.aud : [payload.aud];
  if (!aud.includes('authenticated')) throw new Error('audience');
  if (typeof payload.exp !== 'number' || payload.exp + 30 < now) throw new Error('expired');
  return payload;
}

export async function verifyAccessToken(
  token: string,
  opts: { supabaseUrl: string; keys?: JWTVerifyGetKey; publishableKey?: string | string[]; fetchImpl?: typeof fetch },
): Promise<AccessClaims> {
  let payload: JWTPayload;
  let alg: string | undefined;
  try { alg = decodeProtectedHeader(token).alg; } catch { throw new HttpError(401, 'unauthorized'); }
  try {
    if (alg === 'HS256') {
      const apiKeys = [opts.publishableKey ?? []].flat().filter(Boolean);
      if (!apiKeys.length) throw new Error('no_key');
      let verified: JWTPayload | null = null;
      for (const publishableKey of apiKeys) {
        try { verified = await verifyLegacyWithSupabase(token, { supabaseUrl: opts.supabaseUrl, publishableKey, fetchImpl: opts.fetchImpl }); break; } catch { /* try the next public key */ }
      }
      if (!verified) throw new Error('rejected');
      payload = verified;
    } else
    ({ payload } = await jwtVerify(token, opts.keys ?? remoteJwks(opts.supabaseUrl), {
      issuer: `${opts.supabaseUrl}/auth/v1`,
      audience: 'authenticated',
      algorithms: ['ES256', 'RS256'],
      clockTolerance: 30,
    }));
  } catch {
    throw new HttpError(401, 'unauthorized');
  }
  const claims = payload as AccessClaims;
  if (claims.role !== 'authenticated' || typeof claims.sub !== 'string' || !claims.sub) {
    throw new HttpError(401, 'unauthorized');
  }
  if (claims.is_anonymous === true) throw new HttpError(403, 'anonymous_not_allowed');
  return claims;
}
