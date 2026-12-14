// Server configuration from Netlify environment variables (entered by the owner in the UI).
// Secrets are read here and nowhere else; they are never logged or returned.
export interface ServerConfig {
  supabaseUrl: string | null;
  supabasePublishableKey: string | null;
  /** Server key first, then the browser's VITE_ copy if it differs (both public, RLS still applies). */
  supabasePublishableKeys: string[];
  anthropicApiKey: string | null;
  github: { token: string | null; owner: string; repo: string; branch: string };
  openMeteoBaseUrl: string;
  siteUrl: string | null;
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
    anthropicApiKey: clean(env.ANTHROPIC_API_KEY),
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
