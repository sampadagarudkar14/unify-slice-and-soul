import { useState } from 'react';
import { formatCents } from '../../shared/money';
import { Link } from '../../lib/router';
import { shouldOfferInstallAfterOrder } from '../../lib/install';
import { InstallSheet } from '../install/InstallSheet';

interface LastOrder { order_id: string; total_cents: number; pickup_eta: string; eta_buffer_min: number; points_pending: number; reused?: boolean }

export default function OrderConfirmedPage() {
  const [order] = useState<LastOrder | null>(() => {
    try { return JSON.parse(sessionStorage.getItem('unify.user.lastOrder') ?? 'null'); } catch { return null; }
  });
  const [showInstall, setShowInstall] = useState(() => order !== null && shouldOfferInstallAfterOrder());
  if (!order) return <section><h1 tabIndex={-1}>Order</h1><p>See your <Link to="/orders">order history</Link>.</p></section>;
  const eta = new Date(order.pickup_eta);
  return (
    <section className="stack">
      <h1 tabIndex={-1}>Order placed</h1>
      <div className="card stack" role="status">
        <p style={{ margin: 0 }}>Thank you! Your order is in the oven queue.</p>
        <p style={{ margin: 0 }}>Pickup around <strong>{eta.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}</strong>
          {order.eta_buffer_min > 0 ? ` (includes +${order.eta_buffer_min} min for the weather)` : ''}.</p>
        <p style={{ margin: 0 }}>Total to pay at the counter: <strong className="price">{formatCents(order.total_cents)}</strong></p>
        <p style={{ margin: 0 }} className="muted">You will earn {order.points_pending} points when you pick it up.</p>
        <p className="small muted" style={{ margin: 0 }}>Order reference: <code>{order.order_id.slice(0, 8)}</code></p>
      </div>
      <div className="row"><Link to="/orders" className="btn">View my orders</Link><Link to="/menu" className="btn btn-secondary">Back to menu</Link></div>
      {showInstall && <InstallSheet onClose={() => setShowInstall(false)} />}
    </section>
  );
}
