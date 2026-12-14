// One model map (docs/agent-brains.md): a model retirement is a one-line change here.
export const MODEL_IDS = Object.freeze({
  opus: 'claude-opus-5-5',
  sonnet: 'claude-sonnet-5-5',
  haiku: 'claude-haiku-5-5',
} as const);
export type ModelAlias = keyof typeof MODEL_IDS;
export const DEFAULT_ALIAS: ModelAlias = 'sonnet';
export const RECOMMEND_ALIAS: ModelAlias = 'haiku'; // DR-39 (PROPOSED)

export function resolveModel(alias: unknown): string {
  const key = alias === undefined || alias === null || alias === '' || alias === 'inherit' ? DEFAULT_ALIAS : alias;
  if (typeof key !== 'string' || !Object.hasOwn(MODEL_IDS, key)) throw new Error('unknown model alias');
  return MODEL_IDS[key as ModelAlias];
}

// USD per million tokens (input, output), from the claude-api-integration skill (2026-12-13).
// Haiku uses its published "from" price; estimates round UP so budgets stay conservative.
const PRICES: Record<string, { input: number; output: number }> = {
  'claude-opus-5-5': { input: 4, output: 20 },
  'claude-sonnet-5-5': { input: 2, output: 10 },
  'claude-haiku-5-5': { input: 0.1, output: 0.5 },
};

export interface Usage {
  input_tokens?: number | null;
  output_tokens?: number | null;
  cache_creation_input_tokens?: number | null;
  cache_read_input_tokens?: number | null;
}

/** Estimated cost in micro-dollars (1,000,000 = $1). Cache writes are priced as input (conservative). */
export function estimateCostMicros(modelId: string, usage: Usage): number {
  const p = PRICES[modelId] ?? PRICES['claude-opus-5-5'];
  const input = (usage.input_tokens ?? 0) + (usage.cache_creation_input_tokens ?? 0) + (usage.cache_read_input_tokens ?? 0);
  const output = usage.output_tokens ?? 0;
  return Math.ceil(input * p.input + output * p.output);
}

export const MAX_TOKENS = Object.freeze({ recommend: 400, agentChat: 2000 });
