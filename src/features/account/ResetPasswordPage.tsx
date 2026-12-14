import { useState, type FormEvent } from 'react';
import { getSupabase } from '../../lib/supabase';
import { useAuth } from '../../lib/auth';
import { Link } from '../../lib/router';

export default function ResetPasswordPage() {
  const { session } = useAuth();
  const [password, setPassword] = useState('');
  const [msg, setMsg] = useState('');
  const [done, setDone] = useState(false);
  async function submit(e: FormEvent) {
    e.preventDefault();
    const sb = await getSupabase();
    const { error } = await sb.auth.updateUser({ password });
    if (error) setMsg('The password could not be changed. Open the newest reset link and try again.');
    else setDone(true);
  }
  if (done) return <section><h1 tabIndex={-1}>Password updated</h1><p><Link to="/account" className="btn">Go to your account</Link></p></section>;
  if (!session) return <section><h1 tabIndex={-1}>Reset password</h1><p>Open the reset link from your email on this device to continue.</p></section>;
  return (
    <section className="stack" style={{ maxWidth: 460 }}>
      <h1 tabIndex={-1}>Choose a new password</h1>
      <form className="card" onSubmit={submit}>
        <div className="field">
          <label htmlFor="new-password">New password</label>
          <input id="new-password" type="password" autoComplete="new-password" minLength={8} required value={password} onChange={(e) => setPassword(e.target.value)} />
        </div>
        {msg && <p className="field-error" role="alert">{msg}</p>}
        <button className="btn btn-block">Save password</button>
      </form>
    </section>
  );
}
