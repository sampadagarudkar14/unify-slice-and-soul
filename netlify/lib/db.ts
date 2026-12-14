// Supabase client for Functions: publishable key + the CALLER's JWT, so RLS and the
// security definer RPCs see auth.uid() = the caller (DR-03, no secret key anywhere).
import { createClient, type SupabaseClient } from '@supabase/supabase-js';

export function userDb(supabaseUrl: string, publishableKey: string, jwt: string): SupabaseClient {
  return createClient(supabaseUrl, publishableKey, {
    global: { headers: { Authorization: `Bearer ${jwt}` } },
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
}

export function anonDb(supabaseUrl: string, publishableKey: string): SupabaseClient {
  return createClient(supabaseUrl, publishableKey, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
}
