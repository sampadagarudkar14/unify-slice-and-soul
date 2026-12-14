// HTTP helpers for every function: JSON responses with safe headers, same-origin checks,
// bounded body parsing and privacy-friendly logging (hashed IP, no bodies).
import { createHash } from 'node:crypto';

const BASE_HEADERS: Record<string, string> = {
  'Content-Type': 'application/json; charset=utf-8',
  'Cache-Control': 'no-store',
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
};

export function json(status: number, body: unknown, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), { status, headers: { ...BASE_HEADERS, ...headers } });
}

export class HttpError extends Error {
  constructor(public status: number, public code: string, public detail?: string) {
    super(code);
  }
}

export function errorResponse(err: unknown): Response {
  if (err instanceof HttpError) return json(err.status, { error: err.code, ...(err.detail ? { detail: err.detail } : {}) });
  console.error('unhandled', err instanceof Error ? err.name : typeof err);
  return json(500, { error: 'internal_error' });
}

/**
 * CORS policy: same origin only. Browsers send Origin on POST; a request from another
 * site is refused. No Access-Control-Allow-Origin header is ever returned.
 */
export function assertSameOrigin(req: Request, siteUrl: string | null): void {
  const origin = req.headers.get('origin');
  if (!origin) return; // non-browser clients still need a valid token for anything private
  const allowed = new Set<string>();
  allowed.add(new URL(req.url).origin);
  if (siteUrl) {
    try { allowed.add(new URL(siteUrl).origin); } catch { /* ignore */ }
  }
  if (!allowed.has(origin)) throw new HttpError(403, 'cross_origin_refused');
}

export async function readJsonBody<T = unknown>(req: Request, maxBytes = 32 * 1024): Promise<T> {
  const type = req.headers.get('content-type') ?? '';
  if (!type.toLowerCase().startsWith('application/json')) throw new HttpError(415, 'json_required');
  const text = await req.text();
  if (Buffer.byteLength(text, 'utf8') > maxBytes) throw new HttpError(413, 'body_too_large');
  try {
    return JSON.parse(text) as T;
  } catch {
    throw new HttpError(400, 'invalid_json');
  }
}

/** Daily-salted hash so logs can correlate abuse within a day without storing IPs (LOW finding). */
export function hashIp(ip: string | undefined | null, now = new Date()): string {
  const day = now.toISOString().slice(0, 10);
  return createHash('sha256').update(`${day}:${ip ?? 'unknown'}`).digest('hex').slice(0, 16);
}

export function logDenied(route: string, reason: string, ip?: string | null): void {
  console.warn(JSON.stringify({ event: 'denied', route, reason, ip: hashIp(ip) }));
}
