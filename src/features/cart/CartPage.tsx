// Cart and checkout (Wren's flow): review, pickup estimate with weather, optional reward,
// place order. Ordering is disabled offline with a text reason (Juno).
import { useEffect, useMemo, useState } from 'react';
import { cartSubtotal, formatCents } from '../../shared/money';
import { useCart } from '../../lib/cart';
import { useAuth } from '../../lib/auth';
import { useMenu, useOnline, useWeather } from '../../lib/data';
import { api, errorText } from '../../lib/api';
import { getSupabase } from '../../lib/supabase';
import { Link, useRouter } from '../../lib/router';
import { Attribution } from '../weather/WeatherChip';

const KEY = 'unify.user.pendingOrderKey';
interface Loyalty { available: number; pending: number; rules: { reward_points: number; reward_cents: number; points_per_dollar: number } }

export function CartPage() {
  const { lines, setQty, clear } = useCart();
  const { menu } = useMenu();
  const { session, configured } = useAuth();
  const online = useOnline();
  const weather = useWeather();
  const { navigate } = useRouter();
  const [notes, setNotes] = useState('');
  const [redeem, setRedeem] = useState(false);
  const [loyalty, setLoyalty] = useState<Loyalty | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!session) return;
    getSupabase().then((sb) => sb.rpc('my_loyalty')).then(({ data }) => setLoyalty(data as Loyalty)).catch(() => {});
  }, [session]);

  const byId = useMemo(() => new Map((menu?.items ?? []).map((m) => [m.id, m])), [menu]);
  const rows = lines.map((l) => ({ ...l, item: byId.get(l.id) })).filter((r) => r.item);
  const subtotal = cartSubtotal(rows.map((r) => ({ priceCents: r.item!.priceCents, qty: r.qty })));
  const canRedeem = loyalty !== null && loyalty.available >= loyalty.rules.reward_points;
  const discount = redeem && canRedeem ? Math.min(loyalty!.rules.reward_cents, subtotal) : 0;
  const buffer = weather && weather.condition !== 'unknown' ? weather.etaBufferMin : 0;

  let blocker = '';
  if (!online) blocker = 'You are offline. Ordering needs a connection.';
  else if (!configured) blocker = 'Ordering is not connected in this prototype setup yet.';
  else if (!session) blocker = 'Sign in to place your pickup order.';

  async function placeOrder() {
    setBusy(true);
    setError('');
    const key = sessionStorage.getItem(KEY) ?? crypto.randomUUID();
    sessionStorage.setItem(KEY, key);
    try {
      const res = await api<{ order_id: string; total_cents: number; pickup_eta: string; eta_buffer_min: number; points_pending: number }>(
        '/api/orders',
        { method: 'POST', auth: true, body: { lines: rows.map((r) => ({ id: r.id, qty: r.qty })), idempotencyKey: key, redeem: redeem && canRedeem, notes: notes.trim() || null } },
      );
      sessionStorage.removeItem(KEY);
      sessionStorage.setItem('unify.user.lastOrder', JSON.stringify(res));
      clear();
      navigate(`/order-confirmed?id=${encodeURIComponent(res.order_id)}`);
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  }

  if (!menu) return <section><h1 tabIndex={-1}>Cart</h1><p role="status">Loading…</p></section>;
  if (rows.length === 0) {
    return (
      <section className="stack">
        <h1 tabIndex={-1}>Cart</h1>
        <p>Your cart is empty.</p>
        <p><Link to="/menu" className="btn">Browse the menu</Link></p>
      </section>
    );
  }
  return (
    <section className="stack">
      <h1 tabIndex={-1}>Cart</h1>
      <div className="card">
        <h2 className="visually-hidden">Items</h2>
        {rows.map((r) => (
          <div key={r.id} className="line">
            <div>
              <strong>{r.item!.name}</strong>
              <div className="muted small price">{formatCents(r.item!.priceCents)} each</div>
            </div>
            <div className="stepper" role="group" aria-label={`Quantity of ${r.item!.name}`}>
              <button type="button" onClick={() => setQty(r.id, r.qty - 1)} aria-label={r.qty === 1 ? `Remove ${r.item!.name}` : `One less ${r.item!.name}`}>−</button>
              <output aria-live="polite">{r.qty}</output>
              <button type="button" onClick={() => setQty(r.id, r.qty + 1)} aria-label={`One more ${r.item!.name}`} disabled={r.qty >= 20}>+</button>
            </div>
          </div>
        ))}
      </div>

      <div className="card stack">
        <h2 style={{ margin: 0 }}>Pickup</h2>
        <p style={{ margin: 0 }}>
          Ready in about <strong>{15 + buffer} minutes</strong> at Slice & Soul, Boca Raton (prototype location).
          {buffer > 0 && <> Includes +{buffer} min for the weather.</>}
        </p>
        {weather && weather.condition !== 'unknown' && <Attribution />}
        <div className="field" style={{ marginBottom: 0 }}>
          <label htmlFor="notes">Notes for the kitchen (optional)</label>
          <textarea id="notes" maxLength={200} value={notes} onChange={(e) => setNotes(e.target.value)} aria-describedby="notes-hint" />
          <div id="notes-hint" className="field-hint">{200 - notes.length} characters left. Tell staff about allergies in person too.</div>
        </div>
        {session && loyalty && (
          canRedeem
            ? <label className="check"><input type="checkbox" checked={redeem} onChange={(e) => setRedeem(e.target.checked)} />Use {loyalty.rules.reward_points} points for {formatCents(loyalty.rules.reward_cents)} off (you have {loyalty.available})</label>
            : <p className="small muted" style={{ margin: 0 }}>Rewards: {loyalty.available} of {loyalty.rules.reward_points} points for {formatCents(loyalty.rules.reward_cents)} off.</p>
        )}
      </div>

      <div className="card stack">
        <div className="totals">
          <div><span>Subtotal</span><span>{formatCents(subtotal)}</span></div>
          {discount > 0 && <div><span>Reward</span><span>−{formatCents(discount)}</span></div>}
          <div className="grand"><span>Total (pay at pickup)</span><span>{formatCents(subtotal - discount)}</span></div>
        </div>
        <p className="small muted" style={{ margin: 0 }}>Prices are confirmed by our server when you order. No card payment in this version.</p>
        {error && <p className="notice notice-error" role="alert"><strong>Order not placed.</strong> {error}</p>}
        {blocker
          ? <>
              <p className="notice" id="order-blocker">{blocker}</p>
              {online && configured && !session && <Link to="/sign-in?next=/cart" className="btn btn-block">Sign in to order</Link>}
            </>
          : <button className="btn btn-block" onClick={placeOrder} disabled={busy} aria-busy={busy}>
              {busy ? 'Placing order…' : `Place pickup order · ${formatCents(subtotal - discount)}`}
            </button>}
      </div>
    </section>
  );
}
