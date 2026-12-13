// SYNTHETIC DATA. Invented for the worked example; not Slice & Soul data,
// not real customers. Amounts are integer cents to avoid floating-point money.

export const AS_OF = '2026-12-01';

export const ORDERS = [
  { id: 'o1', customerId: 'c1', placedAt: '2026-06-01', status: 'completed', subtotalCents: 3000 },
  { id: 'o2', customerId: 'c1', placedAt: '2026-06-20', status: 'completed', subtotalCents: 2500 },
  { id: 'o3', customerId: 'c1', placedAt: '2026-11-20', status: 'completed', subtotalCents: 3500 },
  { id: 'o4', customerId: 'c2', placedAt: '2026-07-01', status: 'completed', subtotalCents: 2000 },
  { id: 'o5', customerId: 'c2', placedAt: '2026-09-15', status: 'completed', subtotalCents: 2200 },
  { id: 'o6', customerId: 'c3', placedAt: '2026-08-10', status: 'completed', subtotalCents: 4000 },
  { id: 'o7', customerId: 'c3', placedAt: '2026-08-12', status: 'cancelled', subtotalCents: 1500 },
  { id: 'o8', customerId: 'c4', placedAt: '2026-09-01', status: 'completed', subtotalCents: 1800 },
  { id: 'o9', customerId: 'c4', placedAt: '2026-09-30', status: 'completed', subtotalCents: 2000 },
  { id: 'o10', customerId: 'c4', placedAt: '2026-10-30', status: 'completed', subtotalCents: 2400 },
  { id: 'o11', customerId: 'c5', placedAt: '2026-11-10', status: 'completed', subtotalCents: 2600 },
  { id: 'o12', customerId: 'c6', placedAt: '2026-10-01', status: 'cancelled', subtotalCents: 3000 },
];

// SYNTHETIC menu for the recommendation example.
export const MENU = [
  { id: 'pz-margherita', name: 'Margherita', priceCents: 1400, available: true, tags: ['vegetarian'] },
  { id: 'pz-pepperoni', name: 'Pepperoni', priceCents: 1600, available: true, tags: [] },
  { id: 'pz-veggie', name: 'Garden Veggie', priceCents: 1550, available: true, tags: ['vegetarian', 'vegan-option'] },
  { id: 'sd-garlic-knots', name: 'Garlic Knots', priceCents: 650, available: true, tags: ['vegetarian'] },
  { id: 'sd-wings', name: 'Oven Wings', priceCents: 1100, available: false, tags: [] },
  { id: 'dr-lemonade', name: 'Basil Lemonade', priceCents: 450, available: true, tags: ['vegan'] },
];
