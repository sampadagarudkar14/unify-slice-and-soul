// Run from the repo root:
//   node --test knowledge/software-architect/examples/function-plan-check/*.test.mjs

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { checkFunctionPlan } from './function-plan.mjs';

// The function inventory proposed in docs/03 §3 and docs/07 §3, with DR-05 (Approve commits
// to main, so there is no separate merge step) and the Free plan (DR-02).
const unifyPlan = [
  { name: 'orders', mode: 'sync', worstCaseSeconds: 5, verifiesJwt: true },
  { name: 'weather', mode: 'sync', worstCaseSeconds: 8, public: true },
  { name: 'recommend', mode: 'streaming', worstCaseSeconds: 45, maxResponseBytes: 200_000, verifiesJwt: true },
  { name: 'agent-chat', mode: 'streaming', worstCaseSeconds: 50, verifiesJwt: true, path: '/api/agent/chat',
    rateLimit: { windowLimit: 20, windowSize: 60 } },
  { name: 'agent-approve', mode: 'sync', worstCaseSeconds: 20, verifiesJwt: true, path: '/api/agent/approve',
    rateLimit: { windowLimit: 10, windowSize: 60 } },
  { name: 'weather-refresh', mode: 'scheduled', worstCaseSeconds: 10 },
];

test('the proposed Unify plan fits the Netlify Free plan', () => {
  assert.deepEqual(checkFunctionPlan(unifyPlan, { plan: 'free' }), { ok: true, problems: [] });
});

test('a long Claude call cannot run synchronously', () => {
  const r = checkFunctionPlan([{ name: 'agent-propose', mode: 'sync', worstCaseSeconds: 180, verifiesJwt: true }]);
  assert.match(r.problems.join(), /does not fit the 60s sync limit/);
  const ok = checkFunctionPlan([{ name: 'agent-propose', mode: 'background', worstCaseSeconds: 180, verifiesJwt: true }]);
  assert.equal(ok.ok, true);
});

test('background payloads must stay under 256 KB', () => {
  const r = checkFunctionPlan([{ name: 'agent-propose', mode: 'background', worstCaseSeconds: 60, maxRequestBytes: 400_000, verifiesJwt: true }]);
  assert.match(r.problems.join(), /256 KB/);
});

test('a third rate-limit rule needs the Pro plan', () => {
  const third = { name: 'recommend', mode: 'streaming', worstCaseSeconds: 30, verifiesJwt: true, path: '/api/recommend',
    rateLimit: { windowLimit: 30, windowSize: 60 } };
  const plan = [...unifyPlan.filter((f) => f.name !== 'recommend'), third];
  assert.match(checkFunctionPlan(plan, { plan: 'free' }).problems.join(), /3 rate-limit rules/);
  assert.equal(checkFunctionPlan(plan, { plan: 'pro' }).ok, true);
});

test('rate limits need a path and a window of at most 180 s', () => {
  const r = checkFunctionPlan([{ name: 'x', mode: 'sync', worstCaseSeconds: 1, verifiesJwt: true, rateLimit: { windowLimit: 5, windowSize: 300 } }]);
  assert.match(r.problems.join(), /above 180 s/);
  assert.match(r.problems.join(), /requires config.path/);
});

test('functions must verify the JWT unless explicitly public', () => {
  const r = checkFunctionPlan([{ name: 'orders', mode: 'sync', worstCaseSeconds: 2 }]);
  assert.match(r.problems.join(), /must verify the Supabase JWT/);
});

test('scheduled functions do not run on previews and nothing background streams', () => {
  const r = checkFunctionPlan([
    { name: 'cron', mode: 'scheduled', worstCaseSeconds: 5, needsPreviewRun: true },
    { name: 'bg', mode: 'background', worstCaseSeconds: 5, streams: true, verifiesJwt: true },
    { name: 'odd', mode: 'edge', worstCaseSeconds: 1 },
  ]);
  assert.equal(r.problems.length, 3);
});
