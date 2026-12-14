// Rule-based recommendations (Remy). Used when paid AI is off (DR-27), when the
// customer is signed out, and as the fallback when Claude fails. Never recommends
// against stated dietary exclusions. Pure function: no network.
import type { MenuItem, Mood, Recommendation } from './types';

export interface RuleInput {
  menu: MenuItem[];
  mood: Mood | null;
  historyIds?: string[];          // item ids from the customer's own past orders (only with consent)
  popularIds?: string[];          // non-personal popular items
  excludeAllergens?: string[];
  requireTags?: string[];
  max?: number;
}

export function isEligible(item: MenuItem, excludeAllergens: string[] = [], requireTags: string[] = []): boolean {
  if (item.available === false) return false;
  if (item.allergens.some((a) => excludeAllergens.includes(a))) return false;
  return requireTags.every((t) => item.tags.includes(t));
}

const MOOD_REASON: Record<Mood, string> = {
  cozy: 'Comfort pick for rainy or stormy weather.',
  hot: 'Light and refreshing for a hot day.',
  cool: 'Warm and hearty for a cooler day.',
  mild: 'A great choice for a pleasant day.',
};

export function ruleRecommendations(input: RuleInput): Recommendation[] {
  const { menu, mood, historyIds = [], popularIds = [], excludeAllergens = [], requireTags = [], max = 3 } = input;
  const eligible = menu.filter((m) => isEligible(m, excludeAllergens, requireTags));
  const byId = new Map(eligible.map((m) => [m.id, m]));
  const counts = new Map<string, number>();
  for (const id of historyIds) counts.set(id, (counts.get(id) ?? 0) + 1);

  const scored = eligible.map((m) => {
    let score = 0;
    const reasons: string[] = [];
    const n = counts.get(m.id) ?? 0;
    if (n > 0) { score += 3 + Math.min(n, 3); reasons.push('One of your usual favourites.'); }
    if (mood && m.moods.includes(mood)) { score += 2; reasons.push(MOOD_REASON[mood]); }
    const popRank = popularIds.indexOf(m.id);
    if (popRank >= 0) { score += 1.5 - popRank * 0.1; reasons.push('Popular at Slice & Soul this month.'); }
    if (m.tags.includes('popular')) score += 0.5;
    if (m.tags.includes('signature')) score += 0.3;
    return { m, score, reason: reasons[0] ?? 'A Slice & Soul favourite.' };
  });
  scored.sort((a, b) => b.score - a.score || a.m.priceCents - b.m.priceCents || a.m.id.localeCompare(b.m.id));

  // Variety: at most one pick per category while possible.
  const out: Recommendation[] = [];
  const usedCats = new Set<string>();
  for (const s of scored) {
    if (out.length >= max) break;
    if (usedCats.has(s.m.category)) continue;
    usedCats.add(s.m.category);
    out.push({ id: s.m.id, reason: s.reason });
  }
  for (const s of scored) {
    if (out.length >= max) break;
    if (!out.some((o) => o.id === s.m.id) && byId.has(s.m.id)) out.push({ id: s.m.id, reason: s.reason });
  }
  return out;
}

const MAX_REASON = 140;

/** Validates model output: only real, eligible menu ids; short plain-text reasons; no duplicates. */
export function sanitizeAiRecommendations(
  raw: unknown,
  menu: MenuItem[],
  opts: { excludeAllergens?: string[]; requireTags?: string[]; max?: number } = {},
): Recommendation[] {
  const { excludeAllergens = [], requireTags = [], max = 3 } = opts;
  const list = (raw as { recommendations?: unknown })?.recommendations;
  if (!Array.isArray(list)) return [];
  const byId = new Map(menu.map((m) => [m.id, m]));
  const out: Recommendation[] = [];
  for (const r of list) {
    if (out.length >= max) break;
    const id = (r as { item_id?: unknown })?.item_id;
    const reason = (r as { reason?: unknown })?.reason;
    if (typeof id !== 'string' || typeof reason !== 'string') continue;
    const item = byId.get(id);
    if (!item || !isEligible(item, excludeAllergens, requireTags)) continue;
    if (out.some((o) => o.id === id)) continue;
    const clean = reason.replace(/[\u0000-\u001f<>]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, MAX_REASON);
    out.push({ id, reason: clean || 'Recommended for you.' });
  }
  return out;
}
