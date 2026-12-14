// Server-side agent definitions, bundled into the function at build time from
// .claude/agents/*.md by scripts/build-agent-manifest.mjs. The browser never sends a
// system prompt, model or tool list: it sends only the agent name.
import agents from './generated/agents.json';

export interface AgentDef {
  name: string; persona: string; title: string | null; description: string;
  model: string; skills: string[]; body: string;
}

const BY_NAME = new Map((agents as AgentDef[]).map((a) => [a.name, a]));

export function loadAgent(name: unknown): AgentDef | null {
  if (typeof name !== 'string' || !/^[a-z0-9-]{1,64}$/.test(name)) return null;
  return BY_NAME.get(name) ?? null;
}

export function agentCount(): number {
  return BY_NAME.size;
}
