// Run from the repo root: node --test 'knowledge/orchestrator/examples/**/*.test.mjs'
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { computeWaves, sameOwnerInWave, PlanError } from './wave-scheduler.mjs';

const plan = JSON.parse(readFileSync(new URL('./unify-build-tasks.json', import.meta.url), 'utf8'));
const roster = ['orchestrator', 'agent-builder', 'software-architect', 'open-meteo-integrator', 'pwa-mobile-engineer',
  'security-engineer', 'agent-console-engineer', 'ui-designer-apple-liquid-glass', 'ux-designer-apple-hig',
  'qa-engineer', 'netlify-engineer', 'supabase-auth-engineer', 'personalization-analytics-engineer'];

test('independent tasks share a wave; dependants wait', () => {
  const waves = computeWaves([
    { id: 'a', needs: [] }, { id: 'b', needs: [] }, { id: 'c', needs: ['a'] }, { id: 'd', needs: ['a', 'b'] }, { id: 'e', needs: ['c', 'd'] },
  ]);
  assert.deepEqual(waves, [['a', 'b'], ['c', 'd'], ['e']]);
});

test('the Unify build graph produces the waves in wave-plan-build-unify.md', () => {
  const waves = computeWaves(plan.tasks);
  assert.deepEqual(waves, [
    ['arch-plan', 'threat-model', 'ux-flows', 'design-tokens', 'weather-rules', 'auth-design', 'kpi-spec', 'test-strategy'],
    ['netlify-config', 'console-plan', 'pwa-shell-plan', 'review-ux-ui', 'review-auth', 'build-recs'],
    ['build-auth', 'build-pwa', 'build-weather', 'review-console'],
    ['build-console', 'review-structure'],
    ['review-console-code'],
    ['release-gate'],
  ]);
});

test('every owner in the Unify graph is a roster agent, and Marco never assigns work to himself', () => {
  for (const t of plan.tasks) {
    assert.ok(roster.includes(t.owner), `${t.owner} is not in docs/expert-roster.md`);
    assert.notEqual(t.owner, 'orchestrator');
  }
});

test('the release gate depends (directly or not) on every other task', () => {
  const needs = new Map(plan.tasks.map((t) => [t.id, t.needs]));
  const seen = new Set();
  const visit = (id) => { for (const d of needs.get(id)) if (!seen.has(d)) { seen.add(d); visit(d); } };
  visit('release-gate');
  assert.equal(seen.size, plan.tasks.length - 1);
});

test('flags an owner who appears twice in one wave', () => {
  const waves = computeWaves(plan.tasks);
  assert.deepEqual(sameOwnerInWave(plan.tasks, waves), []);
  const tasks = [{ id: 'x', owner: 'qa-engineer', needs: [] }, { id: 'y', owner: 'qa-engineer', needs: [] }];
  assert.deepEqual(sameOwnerInWave(tasks, computeWaves(tasks)), [{ wave: 1, owners: ['qa-engineer'] }]);
});

test('maxParallel splits a wide wave', () => {
  const tasks = Array.from({ length: 5 }, (_, i) => ({ id: `t${i}`, needs: [] }));
  assert.deepEqual(computeWaves(tasks, { maxParallel: 2 }), [['t0', 't1'], ['t2', 't3'], ['t4']]);
});

test('bad plans are rejected: cycle, unknown dependency, duplicate id, self-dependency', () => {
  assert.throws(() => computeWaves([{ id: 'a', needs: ['b'] }, { id: 'b', needs: ['a'] }]), /cycle/);
  assert.throws(() => computeWaves([{ id: 'a', needs: ['ghost'] }]), /unknown task ghost/);
  assert.throws(() => computeWaves([{ id: 'a', needs: [] }, { id: 'a', needs: [] }]), /duplicate/);
  assert.throws(() => computeWaves([{ id: 'a', needs: ['a'] }]), PlanError);
});
