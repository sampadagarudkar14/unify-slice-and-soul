// Google/Supabase OAuth errors come back on the redirect URL; the app must show them, not drop them.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { takeOAuthErrorFromUrl } from '../../src/lib/auth';

function stubLocation(href: string) {
  const replaceState = vi.fn((_s: unknown, _t: string, url: string) => { current = new URL(url, href).href; });
  let current = href;
  vi.stubGlobal('window', {
    get location() { return { href: current }; },
    history: { state: null, replaceState },
  });
  return { replaceState, url: () => current };
}

afterEach(() => vi.unstubAllGlobals());

describe('takeOAuthErrorFromUrl', () => {
  it('returns the query-string error description and removes it from the URL', () => {
    const w = stubLocation('https://unify.example/account?error=server_error&error_code=unexpected_failure&error_description=Unable+to+exchange+external+code');
    expect(takeOAuthErrorFromUrl()).toBe('Unable to exchange external code');
    expect(w.url()).toBe('https://unify.example/account');
  });

  it('reads errors from the hash fragment too', () => {
    const w = stubLocation('https://unify.example/account#error=access_denied&error_description=Database+error+saving+new+user');
    expect(takeOAuthErrorFromUrl()).toBe('Database error saving new user');
    expect(w.url()).toBe('https://unify.example/account');
  });

  it('leaves a normal PKCE callback alone', () => {
    const w = stubLocation('https://unify.example/account?code=abc');
    expect(takeOAuthErrorFromUrl()).toBeNull();
    expect(w.replaceState).not.toHaveBeenCalled();
  });
});
