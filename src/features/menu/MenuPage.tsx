import { useState } from 'react';
import { formatCents } from '../../shared/money';
import { useCart } from '../../lib/cart';
import { useMenu, useOnline } from '../../lib/data';
import { Link } from '../../lib/router';

export function MenuPage() {
  const { menu, error } = useMenu();
  const { add, count } = useCart();
  const online = useOnline();
  const [announce, setAnnounce] = useState('');
  if (error) return <section><h1 tabIndex={-1}>Menu</h1><p className="notice notice-error" role="alert">The menu could not load. Open Unify once while online so it is saved for offline use.</p></section>;
  if (!menu) return <section><h1 tabIndex={-1}>Menu</h1><p role="status">Loading menu…</p></section>;
  return (
    <section className="stack">
      <div>
        <h1 tabIndex={-1}>Menu</h1>
        <p className="muted" style={{ margin: 0 }}>{menu.store.name} · {menu.store.city}. Pickup only; pay at the counter.</p>
        {!online && <p className="notice" role="note">Offline menu: prices may have changed. Ordering needs a connection.</p>}
      </div>
      <nav className="category-nav" aria-label="Menu categories">
        {menu.categories.map((c) => <a key={c.id} href={`#cat-${c.id}`}>{c.name}</a>)}
      </nav>
      {menu.categories.map((c) => (
        <section key={c.id} id={`cat-${c.id}`} aria-labelledby={`h-${c.id}`} className="stack">
          <h2 id={`h-${c.id}`} style={{ margin: 0 }}>{c.name}</h2>
          <div className="grid">
            {menu.items.filter((i) => i.category === c.id).map((item) => (
              <article key={item.id} className="card menu-item">
                <div className="row spread"><h3>{item.name}</h3><span className="price">{formatCents(item.priceCents)}</span></div>
                <p className="muted" style={{ margin: 0 }}>{item.description}</p>
                {item.tags.length > 0 && (
                  <ul className="tags" aria-label="Tags" style={{ listStyle: 'none', padding: 0, margin: 0 }}>
                    {item.tags.map((t) => <li key={t} className={t === 'signature' ? 'tag tag-gold' : 'tag'}>{t}</li>)}
                  </ul>
                )}
                <p className="allergens" style={{ margin: 0 }}>Allergens: {item.allergens.length ? item.allergens.join(', ') : 'none listed'}</p>
                <button className="btn btn-small" onClick={() => { add(item.id); setAnnounce(`${item.name} added. ${count + 1} items in cart.`); }}>
                  Add <span className="visually-hidden">{item.name}</span> to cart
                </button>
              </article>
            ))}
          </div>
        </section>
      ))}
      <p className="small muted">Allergen information is for guidance; tell staff about allergies when you pick up.</p>
      <p className="visually-hidden" role="status">{announce}</p>
      {count > 0 && (
        <div className="cart-bar glass">
          <span><strong>{count}</strong> {count === 1 ? 'item' : 'items'} in your cart</span>
          <Link to="/cart" className="btn btn-small">View cart</Link>
        </div>
      )}
    </section>
  );
}
