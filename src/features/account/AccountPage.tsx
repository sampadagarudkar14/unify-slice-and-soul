// Account: profile, loyalty, personalization consent, sign out (Dax, Remy, Wren).
import { useEffect, useState } from 'react';
import { formatCents } from '../../shared/money';
import { useAuth } from '../../lib/auth';
import { getSupabase } from '../../lib/supabase';
import { Link, useRouter } from '../../lib/router';

interface Loyalty { available: number; pending: number; rules: { reward_points: number; reward_cents: number; points_per_dollar: number } }

export default function AccountPage() {
  const { configured, loading, authError, session, profile, isSuperAdmin, signOut, refreshProfile } = useAuth();
  const { navigate } = useRouter();
  const [loyalty, setLoyalty] = useState<Loyalty | null>(null);
  const [name, setName] = useState('');
  const [saved, setSaved] = useState('');

  useEffect(() => { setName(profile?.display_name ?? ''); }, [profile]);
  useEffect(() => {
    if (!session) return;
    getSupabase().then((sb) => sb.rpc('my_loyalty')).then(({ data }) => setLoyalty(data as Loyalty)).catch(() => {});
  }, [session]);

  if (!configured) return <section><h1 tabIndex={-1}>Account</h1><p>Accounts are not connected in this prototype setup yet. You can still <Link to="/menu">browse the menu</Link>.</p></section>;
  if (loading) return <section><h1 tabIndex={-1}>Account</h1><p role="status">Loading…</p></section>;
  if (!session) {
    return (
      <section className="stack">
        <h1 tabIndex={-1}>Account</h1>
        {authError && <p className="field-error" role="alert">Sign-in did not finish: {authError}</p>}
        <p>Sign in to order for pickup, see your order history and collect rewards.</p>
        <p><Link to="/sign-in" className="btn">Sign in or create an account</Link></p>
      </section>
    );
  }

  async function update(fields: { display_name?: string; personalize?: boolean }) {
    const sb = await getSupabase();
    const { error } = await sb.from('profiles').update(fields).eq('id', session!.user.id);
    setSaved(error ? 'Could not save. Try again.' : 'Saved.');
    await refreshProfile();
  }

  const goal = loyalty?.rules.reward_points ?? 50;
  const progress = loyalty ? Math.min(100, Math.round((loyalty.available / goal) * 100)) : 0;
  return (
    <section className="stack">
      <h1 tabIndex={-1}>Account</h1>
      <div className="card stack">
        <h2 style={{ margin: 0 }}>Rewards</h2>
        {loyalty ? (
          <>
            <p style={{ margin: 0 }}><strong>{loyalty.available}</strong> points available{loyalty.pending ? `, ${loyalty.pending} pending until pickup` : ''}.</p>
            <div className="progress" role="progressbar" aria-label="Progress to next reward" aria-valuemin={0} aria-valuemax={goal} aria-valuenow={Math.min(goal, loyalty.available)}><span style={{ width: `${progress}%` }} /></div>
            <p className="small muted" style={{ margin: 0 }}>{loyalty.rules.points_per_dollar} point per dollar after pickup. {goal} points = {formatCents(loyalty.rules.reward_cents)} off.</p>
          </>
        ) : <p role="status" style={{ margin: 0 }}>Loading rewards…</p>}
      </div>
      <div className="card">
        <h2>Profile</h2>
        <p className="muted">{session.user.email}{isSuperAdmin ? ' · super admin' : ''}</p>
        <div className="field">
          <label htmlFor="display-name">Name shown on orders</label>
          <input id="display-name" type="text" maxLength={80} autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} />
        </div>
        <button className="btn btn-secondary btn-small" onClick={() => update({ display_name: name.trim() || undefined })}>Save name</button>
        <hr style={{ border: 0, borderTop: '1px solid var(--color-surface-2)', margin: 'var(--space-4) 0' }} />
        <label className="check">
          <input type="checkbox" checked={profile?.personalize ?? false} onChange={(e) => update({ personalize: e.target.checked })} />
          <span>Use my order history for personalized picks<br /><span className="small muted">Off by default. Only you and Slice & Soul see your orders.</span></span>
        </label>
        <p className="small" role="status">{saved}</p>
      </div>
      <div className="row">
        <Link to="/orders" className="btn btn-secondary">Order history</Link>
        {isSuperAdmin && <Link to="/agents" className="btn btn-secondary">Agents page</Link>}
        {isSuperAdmin && <Link to="/business" className="btn btn-secondary">Business dashboard</Link>}
        <button className="btn btn-danger" onClick={async () => { await signOut(); navigate('/'); }}>Sign out</button>
      </div>
    </section>
  );
}
