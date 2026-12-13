// Expected values were computed by hand from synthetic-orders.mjs (see README.md).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ORDERS, AS_OF } from './synthetic-orders.mjs';
import {
  daysBetween, averageOrderValue, orderFrequency, repeatPurchaseRate, retention, rfm, simpleClv,
} from './kpi.mjs';

test('daysBetween counts calendar days', () => {
  assert.equal(daysBetween('2026-06-01', '2026-06-20'), 19);
  assert.equal(daysBetween('2026-07-01', '2026-09-15'), 76);
  assert.equal(daysBetween('2026-06-01', '2026-12-01'), 183);
});

test('AOV ignores cancelled orders: 26000 cents / 10 orders = 2600', () => {
  assert.equal(averageOrderValue(ORDERS), 2600);
  assert.equal(averageOrderValue([]), null);
});

test('order frequency: 10 completed orders / 5 customers = 2', () => {
  assert.equal(orderFrequency(ORDERS), 2);
});

test('repeat purchase rate: c1, c2, c4 of 5 customers = 0.6 (c6 only cancelled, not a customer)', () => {
  assert.equal(repeatPurchaseRate(ORDERS), 0.6);
});

test('30-day retention: c5 too new; c1 (19 d) and c4 (29 d) retained of 4', () => {
  assert.deepEqual(retention(ORDERS, 30, AS_OF), { eligible: 4, retained: 2, rate: 0.5 });
});

test('60-day retention: still 2 of 4 (c2 came back after 76 d)', () => {
  assert.deepEqual(retention(ORDERS, 60, AS_OF), { eligible: 4, retained: 2, rate: 0.5 });
});

test('90-day retention: c1, c2, c4 of 4 = 0.75; c3 only has a cancelled repeat', () => {
  assert.deepEqual(retention(ORDERS, 90, AS_OF), { eligible: 4, retained: 3, rate: 0.75 });
});

test('RFM scores and segments match the hand calculation', () => {
  const got = Object.fromEntries(rfm(ORDERS, AS_OF).map((x) => [x.customerId, x]));
  const expected = {
    c1: { recencyDays: 11, frequency: 3, monetaryCents: 9000, r: 5, f: 5, m: 5, segment: 'Champions' },
    c2: { recencyDays: 77, frequency: 2, monetaryCents: 4200, r: 2, f: 3, m: 3, segment: 'At risk' },
    c3: { recencyDays: 113, frequency: 1, monetaryCents: 4000, r: 1, f: 2, m: 2, segment: 'Lapsed' },
    c4: { recencyDays: 32, frequency: 3, monetaryCents: 6200, r: 3, f: 5, m: 4, segment: 'Regular' },
    c5: { recencyDays: 21, frequency: 1, monetaryCents: 2600, r: 4, f: 2, m: 1, segment: 'New' },
  };
  assert.deepEqual(Object.keys(got).sort(), Object.keys(expected));
  for (const [id, want] of Object.entries(expected)) {
    assert.deepEqual({ ...got[id], customerId: undefined }, { ...want, customerId: undefined }, id);
  }
});

test('simple CLV: 2600 x 6 x 0.30 x 2 = 9360 cents ($93.60)', () => {
  assert.equal(simpleClv({ aovCents: 2600, ordersPerYear: 6, grossMargin: 0.3, lifetimeYears: 2 }), 9360);
  assert.throws(() => simpleClv({ aovCents: 2600, ordersPerYear: 6, grossMargin: 30, lifetimeYears: 2 }), RangeError);
});
