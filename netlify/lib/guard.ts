// The shared guard every Netlify Function calls first (Theo's design, Ingrid's rules).
//  1. method allow-list  2. same-origin  3. config present (fail closed)
//  4. token verified locally  5. role read from the DATABASE (never from the token)
// Public endpoints must say so explicitly with access: 'public' and a policy sentence.
import type { SupabaseClient } from '@supabase/supabase-js';
import type { JWTVerifyGetKey } from 'jose';
import { readConfig, type ServerConfig } from './env';
import { assertSameOrigin, HttpError, logDenied } from './http';
import { bearerToken, verifyAccessToken, type AccessClaims } from './auth';
import { userDb } from './db';

export type Access = { kind: 'public'; policy: string } | { kind: 'user' } | { kind: 'super_admin' };

export interface GuardResult {
  config: ServerConfig;
  claims: AccessClaims | null;
  role: 'user' | 'super_admin' | null;
  db: SupabaseClient | null;
  token: string | null;
}

export interface GuardDeps {
  config?: ServerConfig;
  keys?: JWTVerifyGetKey;
  makeDb?: (url: string, key: string, jwt: string) => SupabaseClient;
}

export async function guard(
  req: Request,
  opts: { route: string; methods: string[]; access: Access },
  deps: GuardDeps = {},
): Promise<GuardResult> {
  const config = deps.config ?? readConfig();
  const ip = req.headers.get('x-nf-client-connection-ip');
  if (!opts.methods.includes(req.method)) throw new HttpError(405, 'method_not_allowed');
  assertSameOrigin(req, config.siteUrl);

  if (opts.access.kind === 'public') {
    return { config, claims: null, role: null, db: null, token: null };
  }
  if (!config.supabaseUrl || !config.supabasePublishableKey) throw new HttpError(503, 'auth_not_configured');

  let token: string;
  let claims: AccessClaims;
  try {
    token = bearerToken(req);
    claims = await verifyAccessToken(token, { supabaseUrl: config.supabaseUrl, keys: deps.keys, publishableKey: config.supabasePublishableKeys?.length ? config.supabasePublishableKeys : (config.supabasePublishableKey ?? undefined) });
  } catch (err) {
    logDenied(opts.route, err instanceof HttpError ? err.code : 'unauthorized', ip);
    throw err instanceof HttpError ? err : new HttpError(401, 'unauthorized');
  }

  // The role is read with the caller's JWT under RLS. If Supabase rejects the server's
  // publishable key (for example a mistyped or rotated SUPABASE_PUBLISHABLE_KEY), retry with
  // the browser's key. Both are public keys; RLS decides what the caller can read.
  const keys = config.supabasePublishableKeys?.length ? config.supabasePublishableKeys : [config.supabasePublishableKey];
  let db: SupabaseClient | null = null;
  let data: { role: string } | null = null;
  let lastError = 'no_profile_row';
  for (const key of keys) {
    const candidate = (deps.makeDb ?? userDb)(config.supabaseUrl, key, token);
    const res = await candidate.from('profiles').select('role').eq('id', claims.sub).maybeSingle();
    if (!res.error) { db = candidate; data = res.data as { role: string } | null; lastError = 'no_profile_row'; break; }
    lastError = `db_${res.error.code ?? 'error'}`;
  }
  if (!db || !data) {
    logDenied(opts.route, `role_lookup_failed:${lastError}`, ip);
    throw new HttpError(403, 'forbidden'); // fail closed
  }
  const role = data.role === 'super_admin' ? 'super_admin' : 'user';
  if (opts.access.kind === 'super_admin' && role !== 'super_admin') {
    logDenied(opts.route, 'not_super_admin', ip);
    throw new HttpError(403, 'forbidden');
  }
  return { config, claims, role, db, token };
}
