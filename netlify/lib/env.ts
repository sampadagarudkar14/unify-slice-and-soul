// Server configuration from Netlify environment variables (entered by the owner in the UI).
// Secrets are read here and nowhere else; they are never logged or returned.
export interface ServerConfig {
  supabaseUrl: string | null;
  supabasePublishableKey: string | null;
  /** Server key first, then the browser's VITE_ copy if it differs (both public, RLS still applies). */
  supabasePublishableKeys: string[];
  /** Claude credentials: the key and the base URL always come as one matched pair. */
  anthropic: AnthropicConfig | null;
  github: { token: string | null; owner: string; repo: string; branch: string };
  openMeteoBaseUrl: string;
  siteUrl: string | null;
}

/** Where the Claude key came from (logged by name only, never the value). */
export type AnthropicSource = 'netlify_ai_gateway_injected' | 'netlify_ai_gateway' | 'anthropic_direct';
export interface AnthropicConfig {
  apiKey: string;
  baseURL: string;
  source: AnthropicSource;
}

const ANTHROPIC_DIRECT = 'https://api.anthropic.com';

/** A base URL is accepted only as plain https, no credentials; trailing slashes are removed. */
export function safeHttpsBase(value: string | null): string | null {
  if (!value) return null;
  try {
    const u = new URL(value);
    if (u.protocol !== 'https:' || u.username || u.password || u.search || u.hash) return null;
    return `${u.origin}${u.pathname}`.replace(/\/+$/, '');
  } catch {
    return null;
  }
}

/**
 * Netlify AI Gateway (DR-40). Docs: https://docs.netlify.com/build/ai-gateway/overview/
 * 1. ANTHROPIC_API_KEY + ANTHROPIC_BASE_URL, the pair the Gateway injects at Function start.
 * 2. NETLIFY_AI_GATEWAY_KEY + NETLIFY_AI_GATEWAY_URL, which the Gateway always injects and which
 *    never collide with user-set variables. Used when a leftover ANTHROPIC_API_KEY (project or
 *    team level) stopped Netlify from injecting the Anthropic pair.
 * 3. A lone ANTHROPIC_API_KEY (an owner's own paid key) goes straight to Anthropic.
 * A key is never sent to a base URL it did not come with.
 */
export function resolveAnthropic(env: Record<string, string | undefined>): AnthropicConfig | null {
  const key = clean(env.ANTHROPIC_API_KEY);
  const base = safeHttpsBase(clean(env.ANTHROPIC_BASE_URL));
  if (key && base) return { apiKey: key, baseURL: base, source: 'netlify_ai_gateway_injected' };
  const gwKey = clean(env.NETLIFY_AI_GATEWAY_KEY);
  const gwBase = safeHttpsBase(clean(env.NETLIFY_AI_GATEWAY_URL));
  if (gwKey && gwBase) return { apiKey: gwKey, baseURL: gwBase, source: 'netlify_ai_gateway' };
  if (key && !clean(env.ANTHROPIC_BASE_URL)) return { apiKey: key, baseURL: ANTHROPIC_DIRECT, source: 'anthropic_direct' };
  return null;
}

/** Non-secret summary of the AI variables, for the Function log when a call is rejected. */
export function anthropicEnvSummary(env: Record<string, string | undefined> = process.env) {
  const has = (k: string) => !!clean(env[k]);
  return {
    ANTHROPIC_API_KEY: has('ANTHROPIC_API_KEY'),
    ANTHROPIC_BASE_URL: has('ANTHROPIC_BASE_URL'),
    ANTHROPIC_AUTH_TOKEN: has('ANTHROPIC_AUTH_TOKEN'),
    NETLIFY_AI_GATEWAY_KEY: has('NETLIFY_AI_GATEWAY_KEY'),
    NETLIFY_AI_GATEWAY_URL: has('NETLIFY_AI_GATEWAY_URL'),
    base_host: (() => { try { return new URL(resolveAnthropic(env)?.baseURL ?? '').hostname; } catch { return null; } })(),
  };
}

const OPEN_METEO_HOSTS = new Set(['api.open-meteo.com', 'customer-api.open-meteo.com']);

/** Only https on the two Open-Meteo hosts is accepted (Skye). Anything else falls back to the free host. */
export function safeOpenMeteoBase(value: string | undefined): string {
  const fallback = 'https://api.open-meteo.com';
  if (!value) return fallback;
  try {
    const u = new URL(value);
    if (u.protocol !== 'https:' || !OPEN_METEO_HOSTS.has(u.hostname) || u.username || u.password || u.port) return fallback;
    return u.origin;
  } catch {
    return fallback;
  }
}

function clean(v: string | undefined): string | null {
  const t = v?.trim().replace(/^(['"])(.*)\1$/, '$2').trim();
  return t ? t : null;
}

/**
 * Supabase project URL, reduced to its https origin. Accepts values pasted with a path
 * (for example ".../rest/v1/") and rejects anything that is not plain https.
 */
export function normalizeSupabaseUrl(value: string | null): string | null {
  if (!value) return null;
  try {
    const u = new URL(value);
    if (u.protocol !== 'https:' || u.username || u.password) return null;
    return /^https:\/\/[a-z0-9.-]+(:\d+)?$/i.test(u.origin) ? u.origin : null;
  } catch {
    return null;
  }
}

export function readConfig(env: Record<string, string | undefined> = process.env): ServerConfig {
  // The VITE_ copies hold the same public values; they are a fallback when the server
  // names are missing, so Functions and the browser always talk to the same project.
  return {
    supabaseUrl: normalizeSupabaseUrl(clean(env.SUPABASE_URL)) ?? normalizeSupabaseUrl(clean(env.VITE_SUPABASE_URL)),
    supabasePublishableKey: clean(env.SUPABASE_PUBLISHABLE_KEY) ?? clean(env.VITE_SUPABASE_PUBLISHABLE_KEY),
    supabasePublishableKeys: [...new Set([clean(env.SUPABASE_PUBLISHABLE_KEY), clean(env.VITE_SUPABASE_PUBLISHABLE_KEY)].filter((k): k is string => !!k))],
    anthropic: resolveAnthropic(env),
    github: {
      token: clean(env.GITHUB_TOKEN),
      owner: clean(env.GITHUB_OWNER) ?? 'sampadagarudkar14',
      repo: clean(env.GITHUB_REPO) ?? 'unify-slice-and-soul',
      branch: clean(env.GITHUB_BRANCH) ?? 'main',
    },
    openMeteoBaseUrl: safeOpenMeteoBase(env.OPEN_METEO_BASE_URL),
    // Netlify sets URL to the site's main address at build and run time.
    siteUrl: clean(env.URL),
  };
}
