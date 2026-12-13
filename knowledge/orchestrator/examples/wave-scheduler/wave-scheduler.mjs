// Computes waves from task dependencies: a task joins the earliest wave in which all of its
// inputs exist (team-workflow skill, "Waves"). Kahn's algorithm by levels. Node built-ins only.
export class PlanError extends Error {}

/**
 * tasks: [{ id, owner, needs: [ids] }]
 * options.maxParallel: split a wave into chunks of this size (Claude Code runs at least 20
 *   subagents at once by default; see docs/claude-code-subagents-orchestration.md).
 * Returns: [[id, ...], ...] — wave 1 first. Ids inside a wave keep input order.
 */
export function computeWaves(tasks, { maxParallel = Infinity } = {}) {
  const byId = new Map();
  for (const t of tasks) {
    if (!t || typeof t.id !== 'string' || t.id === '') throw new PlanError('every task needs a string id');
    if (byId.has(t.id)) throw new PlanError(`duplicate task id: ${t.id}`);
    byId.set(t.id, t);
  }
  for (const t of tasks) {
    for (const dep of t.needs ?? []) {
      if (!byId.has(dep)) throw new PlanError(`task ${t.id} needs unknown task ${dep}`);
      if (dep === t.id) throw new PlanError(`task ${t.id} depends on itself`);
    }
  }
  const remaining = new Map(tasks.map((t) => [t.id, new Set(t.needs ?? [])]));
  const waves = [];
  while (remaining.size > 0) {
    const ready = [...remaining.keys()].filter((id) => remaining.get(id).size === 0);
    if (ready.length === 0) throw new PlanError(`dependency cycle among: ${[...remaining.keys()].join(', ')}`);
    for (const id of ready) remaining.delete(id);
    for (const deps of remaining.values()) for (const id of ready) deps.delete(id);
    for (let i = 0; i < ready.length; i += maxParallel) waves.push(ready.slice(i, i + maxParallel));
  }
  return waves;
}

/** Owners who appear more than once in the same wave (file-conflict risk: give them separate files). */
export function sameOwnerInWave(tasks, waves) {
  const owner = new Map(tasks.map((t) => [t.id, t.owner]));
  return waves.map((wave, i) => {
    const counts = new Map();
    for (const id of wave) counts.set(owner.get(id), (counts.get(owner.get(id)) ?? 0) + 1);
    return { wave: i + 1, owners: [...counts].filter(([, n]) => n > 1).map(([o]) => o) };
  }).filter((w) => w.owners.length > 0);
}
