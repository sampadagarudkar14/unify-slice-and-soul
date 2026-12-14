import { lazy, Suspense, useEffect, useState, Component, type ReactNode } from 'react';
import { RouterProvider, useRouter, Link } from '../lib/router';
import { AuthProvider, useAuth } from '../lib/auth';
import { CartProvider, useCart } from '../lib/cart';
import { useOnline } from '../lib/data';
import { APP_NAME, BRAND, GITHUB_REPO_URL, isSupabaseConfigured, TAGLINE } from '../lib/config';
import { applyUpdate, onUpdateReady } from './sw-register';
import { BagIcon, ChartIcon, HomeIcon, MenuIcon, SparkIcon, UserIcon } from './icons';
import { HomePage } from '../features/menu/HomePage';
import { MenuPage } from '../features/menu/MenuPage';
import { CartPage } from '../features/cart/CartPage';

const OrdersPage = lazy(() => import('../features/orders/OrdersPage'));
const OrderConfirmedPage = lazy(() => import('../features/orders/OrderConfirmedPage'));
const AccountPage = lazy(() => import('../features/account/AccountPage'));
const SignInPage = lazy(() => import('../features/account/SignInPage'));
const ResetPasswordPage = lazy(() => import('../features/account/ResetPasswordPage'));
const AgentsPage = lazy(() => import('../features/agents/AgentsPage'));
const BusinessPage = lazy(() => import('../features/business/BusinessPage'));
const HowItWorksPage = lazy(() => import('../features/info/HowItWorksPage'));
const ResourcesPage = lazy(() => import('../features/info/ResourcesPage'));

/** Chunk-load errors after a deploy (Juno): offer a refresh instead of a blank page. */
class ChunkBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div className="notice notice-error" role="alert">
        <p><strong>This page could not load.</strong> A new version may be available, or you are offline.</p>
        <button className="btn" onClick={() => window.location.reload()}>Refresh</button>
      </div>
    );
  }
}

function Routes() {
  const { path } = useRouter();
  switch (path) {
    case '/': return <HomePage />;
    case '/menu': return <MenuPage />;
    case '/cart': return <CartPage />;
    case '/orders': return <OrdersPage />;
    case '/order-confirmed': return <OrderConfirmedPage />;
    case '/account': return <AccountPage />;
    case '/sign-in': return <SignInPage />;
    case '/reset-password': return <ResetPasswordPage />;
    case '/agents': return <AgentsPage />;
    case '/business': return <BusinessPage />;
    case '/how-it-works': return <HowItWorksPage />;
    case '/resources': return <ResourcesPage />;
    default:
      return (
        <section>
          <h1 tabIndex={-1}>Page not found</h1>
          <p>That page does not exist. <Link to="/menu">Go to the menu</Link>.</p>
        </section>
      );
  }
}

function Shell() {
  const { path } = useRouter();
  const { count } = useCart();
  const { isSuperAdmin } = useAuth();
  const online = useOnline();
  const [update, setUpdate] = useState<ServiceWorkerRegistration | null>(null);
  useEffect(() => onUpdateReady(setUpdate), []);
  useEffect(() => {
    const titles: Record<string, string> = {
      '/': 'Home', '/menu': 'Menu', '/cart': 'Cart', '/orders': 'Orders', '/account': 'Account', '/sign-in': 'Sign in',
      '/agents': 'Agents', '/business': 'Business', '/how-it-works': 'How it works', '/resources': 'Resources',
    };
    document.title = `${titles[path] ?? APP_NAME} · ${APP_NAME} by ${BRAND}`;
  }, [path]);

  const tabs = [
    { to: '/', label: 'Home', icon: <HomeIcon /> },
    { to: '/menu', label: 'Menu', icon: <MenuIcon /> },
    { to: '/cart', label: 'Cart', icon: <BagIcon />, badge: count },
    { to: '/account', label: 'Account', icon: <UserIcon /> },
    ...(isSuperAdmin ? [{ to: '/agents', label: 'Agents', icon: <SparkIcon /> }, { to: '/business', label: 'Business', icon: <ChartIcon /> }] : []),
  ];

  return (
    <>
      <a className="skip-link" href="#main">Skip to content</a>
      <header className="app-header glass">
        <div className="header-inner">
          <Link to="/" className="brand">
            <span className="brand-mark" aria-hidden="true">U</span>
            <span>{APP_NAME}<small>by {BRAND}</small></span>
          </Link>
          <nav className="top-nav" aria-label="Main">
            {tabs.map((t) => (
              <Link key={t.to} to={t.to} ariaCurrent={path === t.to}>
                {t.label}{t.badge ? <span className="badge-count" aria-label={`${t.badge} items`}>{t.badge}</span> : null}
              </Link>
            ))}
            <Link to="/orders" ariaCurrent={path === '/orders'}>Orders</Link>
          </nav>
        </div>
      </header>
      {!online && (
        <div className="offline-banner notice" role="status">
          <strong>You are offline.</strong> You can browse the menu (prices may have changed). Ordering needs a connection.
        </div>
      )}
      {update && (
        <div className="offline-banner notice" role="status">
          A new version of Unify is ready. <button className="btn btn-small" onClick={() => applyUpdate(update)}>Refresh</button>
        </div>
      )}
      {!isSupabaseConfigured && path !== '/' && path !== '/menu' && path !== '/how-it-works' && path !== '/resources' && (
        <div className="offline-banner notice" role="note">
          <strong>Prototype setup:</strong> sign-in is not connected yet, so ordering and accounts are unavailable. The menu works.
        </div>
      )}
      <main id="main">
        <ChunkBoundary>
          <Suspense fallback={<p role="status">Loading…</p>}>
            <Routes />
          </Suspense>
        </ChunkBoundary>
      </main>
      <footer className="app-footer">
        <nav className="footer-links" aria-label="More">
          <Link to="/orders">Order history</Link>
          <Link to="/how-it-works">How it works</Link>
          <Link to="/resources">Resources</Link>
          <a href={GITHUB_REPO_URL} target="_blank" rel="noopener noreferrer">GitHub repository</a>
        </nav>
        <p>{APP_NAME} by {BRAND}: {TAGLINE} An FAU academic prototype (non-commercial). Boca Raton is a prototype location.</p>
      </footer>
      <nav className="tab-bar glass" aria-label="Tabs" style={{ ['--tabs' as string]: tabs.length }}>
        {tabs.map((t) => (
          <Link key={t.to} to={t.to} ariaCurrent={path === t.to}>
            {t.icon}<span>{t.label}{t.badge ? <span className="visually-hidden">, {t.badge} items</span> : null}</span>
          </Link>
        ))}
      </nav>
    </>
  );
}

export function App() {
  return (
    <RouterProvider>
      <AuthProvider>
        <CartProvider>
          <Shell />
        </CartProvider>
      </AuthProvider>
    </RouterProvider>
  );
}
