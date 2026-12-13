// Retention and revenue KPIs for Unify (worked example for Remy).
// Formulas: docs/11-business-model.md §3.4 and docs/10-accessibility-performance-testing-analytics.md §3.5.
// These are standard industry definitions labelled PROPOSED; no official body defines them.
// Node 22 built-ins only. Money is integer cents. Dates are 'YYYY-MM-DD' (UTC days).

const DAY_MS = 86_400_000;

export function daysBetween(fromIso, toIso) {
  return Math.round((Date.parse(`${toIso}T00:00:00Z`) - Date.parse(`${fromIso}T00:00:00Z`)) / DAY_MS);
}

export const completed = (orders) => orders.filter((o) => o.status === 'completed');

function byCustomer(orders) {
  const map = new Map();
  for (const o of completed(orders)) {
    if (!map.has(o.customerId)) map.set(o.customerId, []);
    map.get(o.customerId).push(o);
  }
  for (const list of map.values()) list.sort((a, b) => a.placedAt.localeCompare(b.placedAt));
  return map;
}

/** AOV = total net revenue / number of completed orders (cents, or null if none). */
export function averageOrderValue(orders) {
  const done = completed(orders);
  if (done.length === 0) return null;
  return done.reduce((sum, o) => sum + o.subtotalCents, 0) / done.length;
}

/** Frequency = completed orders / unique ordering customers. */
export function orderFrequency(orders) {
  const customers = byCustomer(orders);
  return customers.size === 0 ? null : completed(orders).length / customers.size;
}

/** RPR = customers with >= 2 completed orders / customers with >= 1. */
export function repeatPurchaseRate(orders) {
  const customers = [...byCustomer(orders).values()];
  if (customers.length === 0) return null;
  return customers.filter((list) => list.length >= 2).length / customers.length;
}

/**
 * Retention_N = cohort customers with another completed order within N days of their
 * first order / cohort size. PROPOSED rule: a customer joins the cohort only if their
 * first order is at least N days before asOf, so new customers are not counted as lost.
 */
export function retention(orders, n, asOf) {
  let eligible = 0;
  let retained = 0;
  for (const list of byCustomer(orders).values()) {
    const first = list[0].placedAt;
    if (daysBetween(first, asOf) < n) continue;
    eligible += 1;
    if (list.slice(1).some((o) => { const d = daysBetween(first, o.placedAt); return d > 0 && d <= n; })) {
      retained += 1;
    }
  }
  return { eligible, retained, rate: eligible === 0 ? null : retained / eligible };
}

/**
 * Score 1..5 by rank: score = ceil(5 * share of customers whose value is no better).
 * Ties get the same score. For recency, smaller is better.
 */
function rankScore(values, value, smallerIsBetter) {
  const noBetter = values.filter((v) => (smallerIsBetter ? v >= value : v <= value)).length;
  return Math.ceil((5 * noBetter) / values.length);
}

/**
 * RFM over the window (default 365 days) ending at asOf.
 * R = days since last completed order, F = completed orders, M = spend in cents.
 */
export function rfm(orders, asOf, windowDays = 365) {
  const inWindow = orders.filter((o) => {
    const d = daysBetween(o.placedAt, asOf);
    return d >= 0 && d < windowDays;
  });
  const rows = [...byCustomer(inWindow).entries()].map(([customerId, list]) => ({
    customerId,
    recencyDays: daysBetween(list[list.length - 1].placedAt, asOf),
    frequency: list.length,
    monetaryCents: list.reduce((s, o) => s + o.subtotalCents, 0),
  }));
  const R = rows.map((r) => r.recencyDays);
  const F = rows.map((r) => r.frequency);
  const M = rows.map((r) => r.monetaryCents);
  return rows.map((r) => {
    const scored = {
      ...r,
      r: rankScore(R, r.recencyDays, true),
      f: rankScore(F, r.frequency, false),
      m: rankScore(M, r.monetaryCents, false),
    };
    return { ...scored, segment: rfmSegment(scored) };
  });
}

/** PROPOSED segment rules (owner decision D in docs/10 §7 item 4). First match wins. */
export function rfmSegment({ r, f, m, frequency }) {
  if (r >= 4 && f >= 4 && m >= 4) return 'Champions';
  if (r >= 4 && frequency === 1) return 'New';
  if (r <= 2 && (f >= 3 || m >= 3)) return 'At risk';
  if (r <= 2) return 'Lapsed';
  return 'Regular';
}

/** CLV (simple) = AOV x orders per year x gross margin x expected lifetime years. */
export function simpleClv({ aovCents, ordersPerYear, grossMargin, lifetimeYears }) {
  for (const [k, v] of Object.entries({ aovCents, ordersPerYear, grossMargin, lifetimeYears })) {
    if (!Number.isFinite(v) || v < 0) throw new RangeError(`${k} must be a non-negative number`);
  }
  if (grossMargin > 1) throw new RangeError('grossMargin is a fraction between 0 and 1');
  return Math.round(aovCents * ordersPerYear * grossMargin * lifetimeYears);
}
