// Sign in / create account (Dax + Wren): email/password with confirmation, Continue with
// Google, and password reset. Paste and password managers allowed (WCAG 3.3.8).
import { useState, type FormEvent } from 'react';
import { getSupabase } from '../../lib/supabase';
import { useAuth } from '../../lib/auth';
import { Link, useRouter } from '../../lib/router';

function safeNext(search: string): string {
  const next = new URLSearchParams(search).get('next') ?? '/account';
  return /^\/[a-z-]*$/.test(next) ? next : '/account';
}

export default function SignInPage() {
  const { configured, session, authError } = useAuth();
  const { search, navigate } = useRouter();
  const [mode, setMode] = useState<'sign-in' | 'sign-up' | 'reset'>('sign-in');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [msg, setMsg] = useState<{ kind: 'error' | 'ok'; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const next = safeNext(search);

  if (!configured) return <section><h1 tabIndex={-1}>Sign in</h1><p>Sign-in is not connected in this prototype setup yet. The owner adds the Supabase settings in Netlify (see the owner setup guide).</p></section>;
  if (session) return <section className="stack"><h1 tabIndex={-1}>You are signed in</h1><p><Link to={next} className="btn">Continue</Link></p></section>;

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMsg(null);
    try {
      const sb = await getSupabase();
      if (mode === 'sign-in') {
        const { error } = await sb.auth.signInWithPassword({ email, password });
        if (error) throw error;
        navigate(next, { replace: true });
      } else if (mode === 'sign-up') {
        const { data, error } = await sb.auth.signUp({ email, password, options: { emailRedirectTo: `${window.location.origin}/account` } });
        if (error) throw error;
        if (data.session) navigate(next, { replace: true });
        else setMsg({ kind: 'ok', text: 'Check your email to confirm your account, then sign in.' });
      } else {
        const { error } = await sb.auth.resetPasswordForEmail(email, { redirectTo: `${window.location.origin}/reset-password` });
        if (error) throw error;
        setMsg({ kind: 'ok', text: 'If an account exists for that email, a reset link is on its way.' });
      }
    } catch (err) {
      const text = (err as { message?: string })?.message ?? '';
      setMsg({ kind: 'error', text: /invalid login/i.test(text) ? 'Email or password is not right.' : /rate|429/i.test(text) ? 'Too many attempts. Please wait a minute and try again.' : text || 'Something went wrong. Please try again.' });
    } finally {
      setBusy(false);
    }
  }

  async function google() {
    setMsg(null);
    const sb = await getSupabase();
    const { error } = await sb.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: `${window.location.origin}${next}` } });
    if (error) setMsg({ kind: 'error', text: 'Google sign-in is not available right now.' });
  }

  const title = mode === 'sign-in' ? 'Sign in' : mode === 'sign-up' ? 'Create your account' : 'Reset your password';
  return (
    <section className="stack" style={{ maxWidth: 460 }}>
      <h1 tabIndex={-1}>{title}</h1>
      {mode !== 'reset' && (
        <>
          <button type="button" className="btn btn-secondary btn-block" onClick={google}>Continue with Google</button>
          <div className="divider">or use email</div>
        </>
      )}
      <form onSubmit={submit} className="card" noValidate={false}>
        <div className="field">
          <label htmlFor="email">Email</label>
          <input id="email" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
        </div>
        {mode !== 'reset' && (
          <div className="field">
            <label htmlFor="password">Password</label>
            <input id="password" type="password" required minLength={8} aria-describedby="pw-hint"
              autoComplete={mode === 'sign-up' ? 'new-password' : 'current-password'} value={password} onChange={(e) => setPassword(e.target.value)} />
            {mode === 'sign-up' && <div id="pw-hint" className="field-hint">At least 8 characters.</div>}
          </div>
        )}
        {authError && !msg && <p className="field-error" role="alert">Sign-in did not finish: {authError}</p>}
        {msg && <p className={msg.kind === 'error' ? 'field-error' : 'notice'} role={msg.kind === 'error' ? 'alert' : 'status'}>{msg.text}</p>}
        <button className="btn btn-block" disabled={busy} aria-busy={busy}>{busy ? 'Please wait…' : title}</button>
      </form>
      <div className="row">
        {mode !== 'sign-in' && <button className="link-btn" onClick={() => setMode('sign-in')}>I have an account</button>}
        {mode !== 'sign-up' && <button className="link-btn" onClick={() => setMode('sign-up')}>Create an account</button>}
        {mode !== 'reset' && <button className="link-btn" onClick={() => setMode('reset')}>Forgot password?</button>}
      </div>
      <p className="small muted">We use your email only for your account and orders. See <Link to="/how-it-works">How it works</Link>.</p>
    </section>
  );
}
