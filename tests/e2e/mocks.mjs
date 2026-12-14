// Network mocks for the end-to-end tests: Supabase (auth + PostgREST) and our /api/*.
// No real service is contacted. The weather mock is derived from the recorded fixture shape.
export const SB = 'https://mock-project.supabase.co';
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
export const USER_ID = '00000000-0000-4000-8000-00000000000a';

export function fakeJwt(sub = USER_ID) {
  const now = Math.floor(Date.now() / 1000);
  return `${b64({ alg: 'ES256', typ: 'JWT', kid: 'k1' })}.${b64({ sub, role: 'authenticated', aud: 'authenticated', iss: `${SB}/auth/v1`, exp: now + 3600, iat: now, email: 'owner@example.test', session_id: 's1' })}.c2ln`;
}

export const WEATHER = {
  store: { id: 'boca-raton-demo', name: 'Slice & Soul, Boca Raton (prototype location)', latitude: 26.3587, longitude: -80.0831, prototype: true },
  condition: 'wet', etaBufferMin: 5, windy: false, promoMood: 'cozy', feelsLikeF: 78, summary: 'Rain expected soon: allow a few extra minutes.',
  reasons: [], hours: [
    { time: '2026-12-13T14:00', code: 61, precipProbability: 70, gustMph: 20, feelsLikeF: 78, condition: 'wet', bufferMin: 5 },
    { time: '2026-12-13T15:00', code: 95, precipProbability: 80, gustMph: 35, feelsLikeF: 77, condition: 'hazard', bufferMin: 20 },
  ],
  fetchedAt: '2026-12-13T18:00:00Z', stale: false, source: 'open-meteo',
  attribution: { text: 'Weather data by Open-Meteo.com', href: 'https://open-meteo.com/' },
};

const PROPOSAL = {
  id: '11111111-1111-4111-8111-111111111111', created_at: '2026-12-13T18:00:00Z', agent: 'ui-designer-apple-liquid-glass',
  title: 'Feature Garden Verde this week', rationale: 'Lighter pick for warm days.', flags: [], base_sha: 'a'.repeat(40), status: 'proposed',
  commit_sha: null, error: null,
  changes: [{ path: 'src/content/home.json', operation: 'update', old_content: '{\n  "text": "Try the Spicy Honey pizza"\n}', new_content: '{\n  "text": "Try the Garden Verde pizza"\n}' }],
};

/** role: null = signed out, 'user' or 'super_admin' */
export async function installMocks(context, { role = null } = {}) {
  const state = { signedIn: role !== null, orders: [] };
  await context.route('**/api/weather', (r) => r.fulfill({ json: WEATHER }));
  await context.route('**/api/recommend', (r) => r.fulfill({ json: { items: [{ id: 'garlic-knots', reason: 'Comfort pick for rainy or stormy weather.' }], source: 'rules', mood: 'cozy', personalized: false } }));
  await context.route('**/api/orders', async (r) => {
    const body = r.request().postDataJSON();
    if (!r.request().headers().authorization?.startsWith('Bearer ')) return r.fulfill({ status: 401, json: { error: 'unauthorized' } });
    state.orders.push(body);
    return r.fulfill({ status: 201, json: { order_id: '99999999-9999-4999-8999-999999999999', total_cents: 2000, subtotal_cents: 2000, discount_cents: 0, pickup_eta: new Date(Date.now() + 20 * 60000).toISOString(), eta_buffer_min: 5, points_pending: 20, reused: false } });
  });
  await context.route('**/api/agent-approve', (r) => r.fulfill({ status: 401, json: { error: 'reauth_required' } }));
  await context.route(`${SB}/**`, async (r) => {
    const url = new URL(r.request().url());
    const accept = r.request().headers().accept ?? '';
    const one = (obj) => r.fulfill({ json: accept.includes('vnd.pgrst.object') ? obj : obj ? [obj] : [] });
    if (url.pathname === '/auth/v1/token') {
      state.signedIn = true;
      const token = fakeJwt();
      return r.fulfill({ json: { access_token: token, token_type: 'bearer', expires_in: 3600, expires_at: Math.floor(Date.now() / 1000) + 3600, refresh_token: 'refresh-mock', user: { id: USER_ID, aud: 'authenticated', email: 'owner@example.test', app_metadata: { provider: 'email' }, user_metadata: {}, created_at: '2026-12-13T00:00:00Z' } } });
    }
    if (url.pathname === '/auth/v1/logout') return r.fulfill({ status: 204, body: '' });
    if (url.pathname === '/rest/v1/profiles') return one(state.signedIn ? { id: USER_ID, display_name: 'Owner', role: role ?? 'user', personalize: false } : null);
    if (url.pathname === '/rest/v1/rpc/my_loyalty') return r.fulfill({ json: { available: 20, pending: 0, rules: { points_per_dollar: 1, reward_points: 50, reward_cents: 500 } } });
    if (url.pathname === '/rest/v1/rpc/append_audit') return r.fulfill({ status: 204, body: '' });
    if (url.pathname === '/rest/v1/agent_proposals') return r.fulfill({ json: role === 'super_admin' ? [PROPOSAL] : [] });
    if (url.pathname === '/rest/v1/app_settings') return one({ ai_enabled: false, agents_enabled: false, approve_enabled: true, approve_daily_cap: 2 });
    if (url.pathname === '/rest/v1/orders') return r.fulfill({ json: [] });
    return r.fulfill({ status: 404, json: {} });
  });
  return state;
}

/** Puts a session in localStorage the way supabase-js stores it, so the page starts signed in. */
export async function seedSession(context) {
  const key = `sb-${new URL(SB).hostname.split('.')[0]}-auth-token`;
  const session = { access_token: fakeJwt(), token_type: 'bearer', expires_in: 3600, expires_at: Math.floor(Date.now() / 1000) + 3600, refresh_token: 'refresh-mock',
    user: { id: USER_ID, aud: 'authenticated', email: 'owner@example.test', app_metadata: { provider: 'email' }, user_metadata: {} } };
  await context.addInitScript(([k, v]) => localStorage.setItem(k, v), [key, JSON.stringify(session)]);
}
