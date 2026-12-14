// Test helpers: a fake Supabase client (records RPC calls) and signed test tokens.
import { exportJWK, generateKeyPair, SignJWT, createLocalJWKSet, type JWTVerifyGetKey } from 'jose';

export const SUPABASE_URL = 'https://test-project.supabase.co';

export async function makeKeys(): Promise<{ sign: (claims: Record<string, unknown>, opts?: { iss?: string; exp?: string; alg?: string }) => Promise<string>; keys: JWTVerifyGetKey }> {
  const { publicKey, privateKey } = await generateKeyPair('ES256');
  const jwk = { ...(await exportJWK(publicKey)), kid: 'k1', alg: 'ES256' };
  const keys = createLocalJWKSet({ keys: [jwk] });
  const sign = (claims: Record<string, unknown>, opts: { iss?: string; exp?: string } = {}) =>
    new SignJWT({ role: 'authenticated', ...claims })
      .setProtectedHeader({ alg: 'ES256', kid: 'k1' })
      .setIssuer(opts.iss ?? `${SUPABASE_URL}/auth/v1`)
      .setAudience('authenticated')
      .setIssuedAt()
      .setExpirationTime(opts.exp ?? '1h')
      .sign(privateKey);
  return { sign, keys };
}

type RpcHandler = (args: Record<string, unknown>) => { data?: unknown; error?: { message: string } | null };

export function fakeDb(opts: { role?: string | null; rpc?: Record<string, RpcHandler>; tables?: Record<string, unknown[]> } = {}) {
  const calls: { fn: string; args: Record<string, unknown> }[] = [];
  const inserts: { table: string; row: unknown }[] = [];
  const query = (table: string) => {
    const rows = table === 'profiles' ? (opts.role === null ? [] : [{ role: opts.role ?? 'user', personalize: false }]) : (opts.tables?.[table] ?? []);
    const q: Record<string, unknown> = {};
    const chain = () => q;
    Object.assign(q, {
      select: chain, eq: chain, order: chain, limit: chain, in: chain,
      maybeSingle: async () => ({ data: rows[0] ?? null, error: null }),
      insert: async (row: unknown) => { inserts.push({ table, row }); return { error: null }; },
      then: (res: (v: unknown) => void) => res({ data: rows, error: null }),
    });
    return q;
  };
  const db = {
    from: (t: string) => query(t),
    rpc: async (fn: string, args: Record<string, unknown> = {}) => {
      calls.push({ fn, args });
      const h = opts.rpc?.[fn];
      const r = h ? h(args) : {};
      return { data: r.data ?? null, error: r.error ?? null };
    },
  };
  return { db: db as never, calls, inserts };
}
