// Owner dashboard (Remy): first-party KPIs, the live pickup queue, weather planning for
// future delivery, and rule-based automation suggestions. super_admin only (RLS + SQL).
import { useCallback, useEffect, useState } from 'react';
import { formatCents } from '../../shared/money';
import { useAuth } from '../../lib/auth';
import { getSupabase } from '../../lib/supabase';
import { useWeather } from '../../lib/data';
import { Link } from '../../lib/router';
import { Attribution } from '../weather/WeatherChip';
import { deliveryWindows, planningSuggestions } from './automation';

interface Kpis {
  days: number; orders: number; revenue_cents: number; aov_cents: number; customers: number; repeat_customers: number;
  repeat_purchase_rate: number; rewards_redeemed: number; weather_delayed_orders: number;
  top_items: { id: string; name: string; qty: number }[]; by_day: { day: string; orders: number; revenue_cents: number }[];
}
interface QueueOrder { id: string; created_at: string; status: string; total_cents: number; pickup_eta: string; notes: string | null; order_items: { name_snapshot: string; quantity: number }[] }
const NEXT: Record<string, { to: string; label: string }> = {
  placed: { to: 'preparing', label: 'Start preparing' },
  preparing: { to: 'ready', label: 'Mark ready' },
  ready: { to: 'picked_up', label: 'Picked up' },
};

export default function BusinessPage() {
  const { configured, loading, isSuperAdmin } = useAuth();
  const weather = useWeather();
  const [days, setDays] = useState(30);
  const [kpis, setKpis] = useState<Kpis | null>(null);
  const [queue, setQueue] = useState<QueueOrder[]>([]);
  const [msg, setMsg] = useState('');

  const load = useCallback(async () => {
    const sb = await getSupabase();
    const { data } = await sb.rpc('business_kpis', { p_days: days });
    setKpis(data as Kpis);
    const { data: q } = await sb.from('orders').select('id, created_at, status, total_cents, pickup_eta, notes, order_items(name_snapshot, quantity)')
      .in('status', ['placed', 'preparing', 'ready']).order('created_at').limit(50);
    setQueue((q as QueueOrder[]) ?? []);
  }, [days]);
  useEffect(() => { if (isSuperAdmin) void load(); }, [isSuperAdmin, load]);

  if (!configured || loading) return <section><h1 tabIndex={-1}>Business</h1><p>{configured ? 'Loading…' : 'Needs sign-in, which is not connected yet.'}</p></section>;
  if (!isSuperAdmin) return <section><h1 tabIndex={-1}>Business</h1><p>This dashboard is only for the Slice & Soul super admin. <Link to="/">Home</Link></p></section>;

  async function advance(o: QueueOrder) {
    const sb = await getSupabase();
    const { error } = await sb.rpc('advance_order_status', { p_order_id: o.id, p_status: NEXT[o.status].to });
    setMsg(error ? 'Could not update the order.' : `Order ${o.id.slice(0, 8)} updated.`);
    void load();
  }

  const hours = weather?.hours ?? [];
  const suggestions = planningSuggestions(hours, kpis);
  const windows = deliveryWindows(hours);
  return (
    <section className="stack">
      <h1 tabIndex={-1}>Business</h1>
      <div className="row">
        <label htmlFor="days" style={{ margin: 0 }}>Period</label>
        <select id="days" value={days} onChange={(e) => setDays(Number(e.target.value))} style={{ width: 'auto' }}>
          <option value={7}>Last 7 days</option><option value={30}>Last 30 days</option><option value={90}>Last 90 days</option>
        </select>
      </div>
      {kpis && (
        <div className="kpis">
          <div className="card kpi"><span className="muted small">Orders</span><strong>{kpis.orders}</strong></div>
          <div className="card kpi"><span className="muted small">Revenue (recorded)</span><strong>{formatCents(kpis.revenue_cents)}</strong></div>
          <div className="card kpi"><span className="muted small">Average order value</span><strong>{formatCents(kpis.aov_cents)}</strong></div>
          <div className="card kpi"><span className="muted small">Customers</span><strong>{kpis.customers}</strong></div>
          <div className="card kpi"><span className="muted small">Repeat purchase rate</span><strong>{Math.round(kpis.repeat_purchase_rate * 100)}%</strong></div>
          <div className="card kpi"><span className="muted small">Rewards redeemed</span><strong>{kpis.rewards_redeemed}</strong></div>
          <div className="card kpi"><span className="muted small">Weather-delayed orders</span><strong>{kpis.weather_delayed_orders}</strong></div>
        </div>
      )}
      <div className="card">
        <h2>Pickup queue</h2>
        {queue.length === 0 ? <p className="muted">No open orders.</p> : (
          <div className="table-wrap"><table>
            <thead><tr><th scope="col">Placed</th><th scope="col">Items</th><th scope="col">Total</th><th scope="col">Status</th><th scope="col"><span className="visually-hidden">Action</span></th></tr></thead>
            <tbody>{queue.map((o) => (
              <tr key={o.id}>
                <td>{new Date(o.created_at).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}<br /><span className="small muted">ready ~{new Date(o.pickup_eta).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}</span></td>
                <td>{o.order_items.map((i) => `${i.quantity}× ${i.name_snapshot}`).join(', ')}{o.notes ? <><br /><span className="small muted">Note: {o.notes}</span></> : null}</td>
                <td className="price">{formatCents(o.total_cents)}</td>
                <td>{o.status}</td>
                <td><button className="btn btn-small btn-secondary" onClick={() => advance(o)}>{NEXT[o.status].label}</button></td>
              </tr>))}
            </tbody>
          </table></div>
        )}
        <p role="status" className="small">{msg}</p>
      </div>
      <div className="card stack">
        <h2 style={{ margin: 0 }}>Smart suggestions</h2>
        <ul style={{ margin: 0, paddingLeft: '1.2em' }}>{suggestions.map((s) => <li key={s.title}><strong>{s.title}.</strong> {s.detail}</li>)}</ul>
        <p className="small muted" style={{ margin: 0 }}>Suggestions only; nothing changes without you.</p>
        {hours.length > 0 && <Attribution />}
      </div>
      <div className="card stack">
        <h2 style={{ margin: 0 }}>Delivery planning (next 48 hours)</h2>
        <p className="small muted" style={{ margin: 0 }}>For a future delivery service. v1 is pickup only. Times are local to the Boca Raton prototype location.</p>
        {hours.length === 0 ? <p className="muted">Forecast unavailable.</p> : windows.length === 0 ? <p>No weather delays expected.</p> : (
          <ul style={{ margin: 0, paddingLeft: '1.2em' }}>
            {windows.map((w) => <li key={w.from}>{w.from.replace('T', ' ')} to {w.to.slice(11)}: +{w.bufferMin} min</li>)}
          </ul>
        )}
        {hours.length > 0 && <Attribution />}
      </div>
      {kpis && kpis.top_items.length > 0 && (
        <div className="card">
          <h2>Top items</h2>
          <ol style={{ margin: 0 }}>{kpis.top_items.map((t) => <li key={t.id}>{t.name}: {t.qty}</li>)}</ol>
        </div>
      )}
    </section>
  );
}
