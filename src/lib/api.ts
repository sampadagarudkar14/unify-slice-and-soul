// Calls to our own Netlify Functions (/api/*). Same origin; the access token is sent as a
// Bearer header. The service worker never caches these (network-only).
import { getSupabase } from './supabase';
import { isSupabaseConfigured } from './config';

export class ApiError extends Error {
  constructor(public status: number, public code: string) { super(code); }
}

export async function accessToken(): Promise<string | null> {
  if (!isSupabaseConfigured) return null;
  const sb = await getSupabase();
  const { data } = await sb.auth.getSession();
  return data.session?.access_token ?? null;
}

export async function api<T>(path: string, init: { method?: string; body?: unknown; auth?: boolean } = {}): Promise<T> {
  const headers: Record<string, string> = { Accept: 'application/json' };
  if (init.body !== undefined) headers['Content-Type'] = 'application/json';
  if (init.auth) {
    const token = await accessToken();
    if (!token) throw new ApiError(401, 'sign_in_required');
    headers.Authorization = `Bearer ${token}`;
  }
  let res: Response;
  try {
    res = await fetch(path, { method: init.method ?? 'GET', headers, body: init.body === undefined ? undefined : JSON.stringify(init.body) });
  } catch {
    throw new ApiError(0, 'offline');
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError(res.status, (data as { error?: string }).error ?? 'request_failed');
  return data as T;
}

export const ERROR_TEXT: Record<string, string> = {
  offline: 'You appear to be offline. Check your connection and try again.',
  sign_in_required: 'Please sign in first.',
  unauthorized: 'Your session expired. Please sign in again.',
  forbidden: 'You do not have access to this.',
  auth_not_configured: 'Sign-in is not set up yet (prototype configuration).',
  ordering_paused: 'Online ordering is paused right now.',
  not_enough_points: 'You do not have enough points for a reward yet.',
  item_unavailable: 'An item in your cart is no longer available.',
  ai_disabled: 'AI is switched off by the owner (budget not approved yet).',
  agents_disabled: 'The Agents page chat is switched off (kill switch).',
  approve_disabled: 'Approving changes is switched off (kill switch).',
  reauth_required: 'For safety, please confirm your sign-in again before approving.',
  daily_cap_reached: 'Two changes were already approved today. Try again tomorrow.',
  another_commit_in_progress: 'Another approval is still being committed.',
  not_claimable: 'This proposal can no longer be approved.',
  stale_base: 'The site changed since this proposal was made. Ask the agent again.',
  policy_violation: 'The proposal breaks the content-only rule and was blocked.',
  github_not_configured: 'GitHub is not connected yet (owner setup step).',
  github_rejected: 'GitHub rejected GITHUB_TOKEN (expired, wrong or missing access). Make a new token (owner setup guide, Part F).',
  github_unavailable: 'GitHub could not be read right now, so the agent cannot propose changes. Try again shortly.',
  ai_not_configured: 'The Claude API key is not set yet (owner setup step).',
  request_cap: 'Daily request limit reached.',
  user_budget: 'Your daily AI budget is used up.',
  global_budget: "Today's AI budget is used up.",
  agent_failed: 'The agent could not answer. Please try again.',
  ai_rate_limited: 'The AI service is busy. Wait a minute and try again.',
  ai_overloaded: 'The AI service is overloaded. Try again shortly.',
  ai_key_rejected: 'The AI key was rejected. Check the AI setup in Netlify (owner setup guide, Part E).',
  ai_billing: 'The AI account has no usable credit. See the owner setup guide, Part E (Netlify AI Gateway).',
};

export function errorText(err: unknown): string {
  const code = err instanceof ApiError ? err.code : err instanceof Error ? err.message : 'request_failed';
  // Unknown codes stay visible so a failure can be diagnosed (never secret: codes and status text only).
  return ERROR_TEXT[code] ?? `Something went wrong (${String(code).slice(0, 80)}). Please try again.`;
}
