// "Picked for you" (Remy). Signed-out: rule-based from weather + popularity, computed on the
// device. Signed-in: /api/recommend (rules, or Claude when the owner enables paid AI).
import { useEffect, useState } from 'react';
import type { Menu, RecommendResponse, WeatherSignal } from '../../shared/types';
import { ruleRecommendations } from '../../shared/recommendRules';
import { formatCents } from '../../shared/money';
import { api } from '../../lib/api';
import { useAuth } from '../../lib/auth';
import { useCart } from '../../lib/cart';
import { Attribution } from '../weather/WeatherChip';

export function Recommendations({ menu, weather }: { menu: Menu; weather: WeatherSignal | null | undefined }) {
  const { session } = useAuth();
  const { add } = useCart();
  const [result, setResult] = useState<RecommendResponse | null>(null);
  const [added, setAdded] = useState<string | null>(null);
  const mood = weather?.promoMood ?? null;

  useEffect(() => {
    let alive = true;
    const local: RecommendResponse = { items: ruleRecommendations({ menu: menu.items, mood }), source: 'rules', mood, personalized: false };
    setResult(local);
    if (session && navigator.onLine) {
      api<RecommendResponse>('/api/recommend', { method: 'POST', body: {}, auth: true })
        .then((r) => { if (alive && r.items.length) setResult(r); })
        .catch(() => { /* keep local picks */ });
    }
    return () => { alive = false; };
  }, [menu, mood, session]);

  if (!result) return null;
  const byId = new Map(menu.items.map((m) => [m.id, m]));
  return (
    <section aria-labelledby="recs-title" className="stack">
      <div className="row spread">
        <h2 id="recs-title" style={{ margin: 0 }}>Picked for you</h2>
        <span className="small muted">
          {result.source === 'ai' ? 'Suggested by AI' : 'Suggested by our rules'}{result.personalized ? ', using your order history' : ''}
        </span>
      </div>
      <div className="grid">
        {result.items.map((r) => {
          const item = byId.get(r.id);
          if (!item) return null;
          return (
            <article key={r.id} className="card menu-item">
              <div className="row spread"><h3>{item.name}</h3><span className="price">{formatCents(item.priceCents)}</span></div>
              <p className="muted" style={{ margin: 0 }}>{r.reason}</p>
              <button className="btn btn-secondary btn-small" onClick={() => { add(item.id); setAdded(item.name); }}>
                Add <span className="visually-hidden">{item.name}</span> to cart
              </button>
            </article>
          );
        })}
      </div>
      {mood && <Attribution />}
      <p className="visually-hidden" role="status">{added ? `${added} added to cart` : ''}</p>
    </section>
  );
}
