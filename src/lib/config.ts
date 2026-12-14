// Browser configuration. Only PUBLIC values (VITE_ prefix) are ever read here.
export const SUPABASE_URL = (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.trim() || '';
export const SUPABASE_PUBLISHABLE_KEY = (import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined)?.trim() || '';
export const isSupabaseConfigured = /^https:\/\//.test(SUPABASE_URL) && SUPABASE_PUBLISHABLE_KEY.length > 10;
export const GITHUB_REPO_URL = 'https://github.com/sampadagarudkar14/unify-slice-and-soul';
export const APP_NAME = 'Unify';
export const BRAND = 'Slice & Soul';
export const TAGLINE = 'Connecting Customers, Businesses and AI.';
