// Order history (own orders only, enforced by RLS) with one-tap reorder (Wren).
import { useEffect, useState } from 'react';
import { formatCents } from '../../shared/money';
import { useAuth } from '../../lib/auth';
import { useCart } from '../../lib/cart';
import { getSupabase } from '../../lib/supabase';
import { Link, useRouter } from '../../lib/router';

interface OrderRow {
  id: string; created_at: string; status: string; total_cents: number; pickup_eta: string; eta_buffer_min: number;
  order_items: { menu_item_id: string; name_snapshot: string; quantity: number; unit_price_cents: number }[];
}
const STATUS: Record<string, string> = { placed: 'Placed', preparing: 'Preparing', ready: 'Ready for pickup', picked_up: 'Picked up', cancelled: 'Cancelled' };

export default function OrdersPage() {
  const { session, configured, loading } = useAuth();
  const { replace } = useCart();
  const { navigate } = useRouter();
  const [orders, setOrders] = useState<OrderRow[] | null>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    if (!session) return;
    getSupabase()
      .then((sb) => sb.from('orders').select('id, created_at, status, total_cents, pickup_eta, eta_buffer_min, order_items(menu_item_id, name_snapshot, quantity, unit_price_cents)')
        .eq('user_id', session.user.id).order('created_at', { ascending: false }).limit(30))
      .then(({ data, error: e }) => { if (e) setError(true); else setOrders(data as OrderRow[]); })
      .catch(() => setError(true));
  }, [session]);

  if (!configured) return <section><h1 tabIndex={-1}>Orders</h1><p>Order history needs sign-in, which is not connected in this prototype setup yet.</p></section>;
  if (loading) return <section><h1 tabIndex={-1}>Orders</h1><p role="status">Loading…</p></section>;
  if (!session) return <section className="stack"><h1 tabIndex={-1}>Orders</h1><p>Sign in to see your orders.</p><p><Link to="/sign-in?next=/orders" className="btn">Sign in</Link></p></section>;
  return (
    <section className="stack">
      <h1 tabIndex={-1}>Your orders</h1>
      {error && <p className="notice notice-error" role="alert">Orders could not load. Check your connection.</p>}
      {orders === null && !error && <p role="status">Loading orders…</p>}
      {orders?.length === 0 && <p>No orders yet. <Link to="/menu">Start with the menu</Link>.</p>}
      {orders?.map((o) => (
        <article key={o.id} className="card stack">
          <div className="row spread">
            <h2 style={{ margin: 0, fontSize: 'var(--text-callout)' }}>{new Date(o.created_at).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })}</h2>
            <span className="status">{STATUS[o.status] ?? o.status}</span>
          </div>
          <ul style={{ margin: 0, paddingLeft: '1.2em' }}>
            {o.order_items.map((i) => <li key={i.menu_item_id}>{i.quantity} × {i.name_snapshot}</li>)}
          </ul>
          <div className="row spread">
            <span className="price">{formatCents(o.total_cents)}</span>
            <button className="btn btn-secondary btn-small" onClick={() => {
              replace(o.order_items.map((i) => ({ id: i.menu_item_id, qty: i.quantity })));
              navigate('/cart');
            }}>Order again</button>
          </div>
        </article>
      ))}
    </section>
  );
}
