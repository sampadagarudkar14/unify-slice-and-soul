// Supabase access-token verification (Dax). Local verification against the project's
// JWKS (asymmetric signing keys), never /auth/v1/user per request.
// Checks: signature, alg allow-list, exp/nbf, issuer = SUPABASE_URL/auth/v1, aud = authenticated,
// role = authenticated, sub present, not an anonymous session.
import { createRemoteJWKSet, jwtVerify, type JWTPayload, type JWTVerifyGetKey } from 'jose';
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

export async function verifyAccessToken(
  token: string,
  opts: { supabaseUrl: string; keys?: JWTVerifyGetKey },
): Promise<AccessClaims> {
  let payload: JWTPayload;
  try {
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
