import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MENU } from './synthetic-orders.mjs';
import { processRecommendations, recommendationSchema } from './recommendations.mjs';

const reply = (obj, stop_reason = 'end_turn') => ({
  stop_reason,
  content: [{ type: 'text', text: typeof obj === 'string' ? obj : JSON.stringify(obj) }],
});

test('schema follows structured-output limits (additionalProperties false, no length constraints)', () => {
  const s = recommendationSchema(MENU.map((m) => m.id));
  assert.equal(s.additionalProperties, false);
  assert.equal(s.properties.recommendations.items.additionalProperties, false);
  const json = JSON.stringify(s);
  for (const banned of ['maxItems', 'maxLength', 'minLength', 'oneOf', 'minimum', 'maximum']) {
    assert.ok(!json.includes(banned), `schema must not use ${banned}`);
  }
});

test('unknown IDs are dropped and prices come from the menu, not the model', () => {
  const out = processRecommendations(
    reply({ recommendations: [
      { item_id: 'pz-pepperoni', reason: 'Your usual favourite', price: '$1.00', priceCents: 100 },
      { item_id: 'pz-hawaiian-deluxe', reason: 'Invented item' },
      { item_id: 'dr-lemonade', reason: 'Hot day ahead' },
    ] }),
    { menu: MENU },
  );
  assert.equal(out.source, 'ai');
  assert.deepEqual(out.items, [
    { id: 'pz-pepperoni', name: 'Pepperoni', priceCents: 1600, reason: 'Your usual favourite' },
    { id: 'dr-lemonade', name: 'Basil Lemonade', priceCents: 450, reason: 'Hot day ahead' },
  ]);
  assert.deepEqual(out.dropped, [{ id: 'pz-hawaiian-deluxe', why: 'unknown id' }]);
});

test('unavailable, duplicate and dietary-conflicting items are dropped; casing is normalised', () => {
  const out = processRecommendations(
    reply({ recommendations: [
      { item_id: 'sd-wings', reason: 'Game night' },
      { item_id: 'PZ-Margherita', reason: 'Classic' },
      { item_id: 'pz-margherita', reason: 'Again' },
      { item_id: 'pz-pepperoni', reason: 'Meaty' },
    ] }),
    { menu: MENU, requireTags: ['vegetarian'] },
  );
  assert.deepEqual(out.items.map((i) => i.id), ['pz-margherita']);
  assert.deepEqual(out.dropped, [
    { id: 'sd-wings', why: 'unavailable' },
    { id: 'pz-margherita', why: 'duplicate' },
    { id: 'pz-pepperoni', why: 'dietary filter' },
  ]);
});

test('result is capped at max and reasons are trimmed to 140 characters', () => {
  const long = 'x'.repeat(300);
  const out = processRecommendations(
    reply({ recommendations: MENU.map((m) => ({ item_id: m.id, reason: long })) }),
    { menu: MENU, max: 2 },
  );
  assert.equal(out.items.length, 2);
  assert.ok(out.items.every((i) => i.reason.length === 140));
});

test('refusal, max_tokens, bad JSON or nothing valid fall back to non-AI popular items', () => {
  const opts = { menu: MENU, fallbackIds: ['pz-margherita', 'sd-wings', 'sd-garlic-knots'] };
  for (const r of [
    reply({ recommendations: [] }, 'refusal'),
    reply('{"recommendations": [', 'max_tokens'),
    reply('not json'),
    reply({ recommendations: [{ item_id: 'nope', reason: 'x' }] }),
  ]) {
    const out = processRecommendations(r, opts);
    assert.equal(out.source, 'fallback');
    // sd-wings is unavailable, so it is skipped even in the fallback.
    assert.deepEqual(out.items.map((i) => [i.id, i.priceCents]), [['pz-margherita', 1400], ['sd-garlic-knots', 650]]);
  }
});
