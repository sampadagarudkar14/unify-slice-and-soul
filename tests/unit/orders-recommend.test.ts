import { describe, expect, it } from 'vitest';
import menuFile from '../../public/menu.json';
import { validateOrderBody } from '../../netlify/lib/orders';
import { parsePrefs, recommend } from '../../netlify/lib/recommend';
import { ruleRecommendations, sanitizeAiRecommendations } from '../../src/shared/recommendRules';
import type { MenuItem } from '../../src/shared/types';
import { fakeDb } from './helpers';

const menu = menuFile.items as MenuItem[];
const KEY = '3f1c1d1e-1111-4222-8333-944455556666';

describe('order input validation', () => {
  it('drops client prices and rejects bad input', () => {
    const v = validateOrderBody({ lines: [{ id: 'margherita', qty: 2, priceCents: 1 }], idempotencyKey: KEY });
    expect(v.lines).toEqual([{ id: 'margherita', qty: 2 }]);
    expect(() => validateOrderBody({ lines: [], idempotencyKey: KEY })).toThrow();
    expect(() => validateOrderBody({ lines: [{ id: 'margherita', qty: 1.5 }], idempotencyKey: KEY })).toThrow();
    expect(() => validateOrderBody({ lines: [{ id: 'DROP TABLE', qty: 1 }], idempotencyKey: KEY })).toThrow();
    expect(() => validateOrderBody({ lines: [{ id: 'margherita', qty: 1 }], idempotencyKey: 'nope' })).toThrow();
  });
});

describe('recommendations (Remy)', () => {
  it('rule picks respect allergen exclusions and follow the weather mood', () => {
    const picks = ruleRecommendations({ menu, mood: 'hot', excludeAllergens: ['dairy'] });
    expect(picks.length).toBe(3);
    for (const p of picks) expect(menu.find((m) => m.id === p.id)!.allergens).not.toContain('dairy');
  });
  it('AI output is reduced to real, eligible ids with short plain reasons', () => {
    const out = sanitizeAiRecommendations({ recommendations: [
      { item_id: 'not-real', reason: 'x' }, { item_id: 'caesar', reason: '<b>great</b>' + 'y'.repeat(300) }, { item_id: 'caesar', reason: 'dup' },
    ] }, menu, { excludeAllergens: [] });
    expect(out).toHaveLength(1);
    expect(out[0].reason).not.toMatch(/[<>]/);
    expect(out[0].reason.length).toBeLessThanOrEqual(140);
  });
  it('prefs accept only known allergens/tags', () => {
    expect(parsePrefs({ excludeAllergens: ['dairy', 'evil'], requireTags: ['vegan', 1] })).toEqual({ excludeAllergens: ['dairy'], requireTags: ['vegan'] });
  });
  const dbMenu = menu.map((m, i) => ({ id: m.id, name: m.name, description: m.description, category: m.category, price_cents: m.priceCents, tags: m.tags, allergens: m.allergens, available: true, sort: i }));
  it('uses rules (no Claude call) when paid AI is disabled', async () => {
    let called = false;
    const { db } = fakeDb({ tables: { menu_items: dbMenu }, rpc: { ai_reserve: () => ({ data: { allowed: false, reason: 'ai_disabled' } }) } });
    const claude = { messages: { create: async () => { called = true; throw new Error('no'); } } };
    const r = await recommend({ db, userId: 'u', mood: 'cozy', prefs: { excludeAllergens: [], requireTags: [] }, claude });
    expect(r.source).toBe('rules');
    expect(called).toBe(false);
  });
  it('uses Claude when allowed, records cost, and validates ids', async () => {
    const { db, calls } = fakeDb({ tables: { menu_items: dbMenu }, rpc: { ai_reserve: () => ({ data: { allowed: true } }) } });
    const claude = { messages: { create: async () => ({ stop_reason: 'end_turn', usage: { input_tokens: 1000, output_tokens: 100 },
      content: [{ type: 'text', text: JSON.stringify({ recommendations: [{ item_id: 'tiramisu', reason: 'Sweet finish.' }, { item_id: 'fake', reason: 'x' }] }) }] }) } };
    const r = await recommend({ db, userId: 'u', mood: null, prefs: { excludeAllergens: [], requireTags: [] }, claude });
    expect(r.source).toBe('ai');
    expect(r.items).toEqual([{ id: 'tiramisu', reason: 'Sweet finish.' }]);
    expect(calls.find((c) => c.fn === 'ai_record_cost')?.args.p_cost_micros).toBe(150);
  });
});
