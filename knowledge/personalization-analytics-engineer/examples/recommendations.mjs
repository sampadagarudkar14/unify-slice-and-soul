// Server-side post-processor for Claude menu recommendations (worked example for Remy).
// Runs inside a Netlify Function AFTER the Claude call; no network here.
// Rules (docs/04-claude-api.md §6): only menu IDs from the database are accepted,
// prices always come from the menu, never from model text.

/**
 * JSON schema sent in output_config.format (type "json_schema") on the Messages API.
 * Follows the documented limits: additionalProperties false on every object, no
 * minLength/maxLength/maxItems (unsupported), so length and count are enforced below.
 * Building an enum of current menu IDs is allowed, but enum casing is not guaranteed,
 * so the post-processor still validates every ID.
 */
export function recommendationSchema(menuIds) {
  return {
    type: 'object',
    properties: {
      recommendations: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            item_id: { type: 'string', enum: [...menuIds] },
            reason: { type: 'string', description: 'One short customer-facing sentence, under 140 characters.' },
          },
          required: ['item_id', 'reason'],
          additionalProperties: false,
        },
      },
    },
    required: ['recommendations'],
    additionalProperties: false,
  };
}

const MAX_REASON = 140;

/**
 * @param {object} response  Messages API response: { stop_reason, content: [{type:'text', text}] }
 * @param {object} opts
 * @param {Array}  opts.menu          [{ id, name, priceCents, available, tags }]
 * @param {number} [opts.max=3]       maximum recommendations returned
 * @param {string[]} [opts.excludeTags=[]]  customer's stated exclusions, e.g. ['contains-nuts']
 * @param {string[]} [opts.requireTags=[]] customer's dietary needs, e.g. ['vegetarian']
 * @param {string[]} [opts.fallbackIds=[]] non-AI popular items if nothing valid remains
 * @returns {{ items: Array, dropped: Array, source: 'ai'|'fallback' }}
 */
export function processRecommendations(response, opts) {
  const { menu, max = 3, excludeTags = [], requireTags = [], fallbackIds = [] } = opts;
  const byId = new Map(menu.map((m) => [m.id, m]));
  const dropped = [];

  const eligible = (item) =>
    item.available &&
    !item.tags.some((t) => excludeTags.includes(t)) &&
    requireTags.every((t) => item.tags.includes(t));

  const toCard = (item, reason) => ({ id: item.id, name: item.name, priceCents: item.priceCents, reason });

  const fallback = (why) => {
    const items = fallbackIds.map((id) => byId.get(id)).filter((m) => m && eligible(m)).slice(0, max)
      .map((m) => toCard(m, 'Popular at Slice & Soul'));
    return { items, dropped: [...dropped, { id: null, why }], source: 'fallback' };
  };

  if (!response || response.stop_reason !== 'end_turn') {
    return fallback(`stop_reason ${response?.stop_reason ?? 'missing'}`);
  }
  const textBlock = (response.content ?? []).find((b) => b.type === 'text');
  let parsed;
  try {
    parsed = JSON.parse(textBlock?.text ?? '');
  } catch {
    return fallback('invalid JSON');
  }
  if (!parsed || !Array.isArray(parsed.recommendations)) return fallback('missing recommendations array');

  const items = [];
  const seen = new Set();
  for (const rec of parsed.recommendations) {
    const rawId = typeof rec?.item_id === 'string' ? rec.item_id.trim() : '';
    // Enum casing is not guaranteed by structured outputs: compare case-insensitively,
    // then always use the canonical menu ID.
    const item = byId.get(rawId) ?? menu.find((m) => m.id.toLowerCase() === rawId.toLowerCase());
    if (!item) { dropped.push({ id: rawId, why: 'unknown id' }); continue; }
    if (seen.has(item.id)) { dropped.push({ id: item.id, why: 'duplicate' }); continue; }
    if (!eligible(item)) { dropped.push({ id: item.id, why: item.available ? 'dietary filter' : 'unavailable' }); continue; }
    seen.add(item.id);
    const reason = typeof rec.reason === 'string' ? rec.reason.trim().slice(0, MAX_REASON) : '';
    // Any price, discount or name the model wrote is ignored: we build the card from the menu row.
    items.push(toCard(item, reason));
    if (items.length === max) break;
  }
  if (items.length === 0) return fallback('no valid recommendations');
  return { items, dropped, source: 'ai' };
}
