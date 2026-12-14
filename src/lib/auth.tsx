// Auth state for the app (Dax). The role shown in the UI only hides navigation; every
// Function and RLS policy re-checks the role in the database.
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import type { Session } from '@supabase/supabase-js';
import { getSupabase } from './supabase';
import { isSupabaseConfigured } from './config';

export interface Profile { id: string; display_name: string | null; role: 'user' | 'super_admin'; personalize: boolean }

interface AuthState {
  configured: boolean;
  loading: boolean;
  /** Error returned by Supabase/Google after an OAuth redirect or code exchange, shown to the user. */
  authError: string | null;
  session: Session | null;
  profile: Profile | null;
  isSuperAdmin: boolean;
  refreshProfile: () => Promise<void>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthState>({
  configured: false, loading: false, authError: null, session: null, profile: null, isSuperAdmin: false,
  refreshProfile: async () => {}, signOut: async () => {},
});

/** Reads and removes OAuth error parameters (query or hash) that Supabase adds to the redirect URL. */
export function takeOAuthErrorFromUrl(): string | null {
  const url = new URL(window.location.href);
  const hash = new URLSearchParams(url.hash.replace(/^#/, ''));
  const get = (k: string) => url.searchParams.get(k) ?? hash.get(k);
  const error = get('error');
  if (!error) return null;
  const description = get('error_description') ?? get('error_code') ?? error;
  for (const k of ['error', 'error_code', 'error_description']) { url.searchParams.delete(k); hash.delete(k); }
  const h = hash.toString();
  window.history.replaceState(window.history.state, '', `${url.pathname}${url.search}${h ? `#${h}` : ''}`);
  return description.replace(/\+/g, ' ').slice(0, 300);
}

/** Sign-out hygiene (Juno): purge runtime caches and user-scoped storage. */
export async function purgeUserData(): Promise<void> {
  for (const key of Object.keys(localStorage)) {
    if (key.startsWith('unify.user.') || key === 'unify.cart') localStorage.removeItem(key);
  }
  navigator.serviceWorker?.controller?.postMessage({ type: 'PURGE_USER_DATA' });
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(isSupabaseConfigured);
  const [authError, setAuthError] = useState<string | null>(null);

  const loadProfile = useCallback(async (s: Session | null) => {
    if (!s) { setProfile(null); return; }
    const sb = await getSupabase();
    const { data } = await sb.from('profiles').select('id, display_name, role, personalize').eq('id', s.user.id).maybeSingle();
    setProfile((data as Profile | null) ?? null);
  }, []);

  useEffect(() => {
    if (!isSupabaseConfigured) return;
    let unsub: (() => void) | undefined;
    const urlError = takeOAuthErrorFromUrl();
    if (urlError) setAuthError(urlError);
    getSupabase().then(async (sb) => {
      // initialize() finishes the PKCE code exchange (detectSessionInUrl) and reports its error.
      const init = await sb.auth.initialize();
      if (init.error && !urlError) setAuthError(init.error.message);
      const { data } = await sb.auth.getSession();
      setSession(data.session);
      await loadProfile(data.session).catch(() => setProfile(null));
      setLoading(false);
      const { data: sub } = sb.auth.onAuthStateChange((event, s) => {
        setSession(s);
        if (event === 'SIGNED_IN' || event === 'SIGNED_OUT' || event === 'USER_UPDATED') {
          void loadProfile(s).catch(() => setProfile(null));
        }
        if (event === 'SIGNED_IN') void sb.rpc('append_audit', { p_action: 'auth.sign_in' });
      });
      unsub = () => sub.subscription.unsubscribe();
    }).catch(() => setLoading(false));
    return () => unsub?.();
  }, [loadProfile]);

  const signOut = useCallback(async () => {
    if (!isSupabaseConfigured) return;
    const sb = await getSupabase();
    await sb.rpc('append_audit', { p_action: 'auth.sign_out' }).then(() => undefined, () => undefined);
    await sb.auth.signOut();
    await purgeUserData();
    setProfile(null);
  }, []);

  const value: AuthState = {
    configured: isSupabaseConfigured, loading, authError, session, profile,
    isSuperAdmin: profile?.role === 'super_admin',
    refreshProfile: () => loadProfile(session), signOut,
  };
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  return useContext(AuthContext);
}
