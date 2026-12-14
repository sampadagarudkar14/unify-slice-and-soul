// Builds the Agents-page manifest from .claude/agents/*.md (Atlas, agent-console-engineer).
//  - src/generated/agents-manifest.json      browser: METADATA ONLY (no prompt bodies)
//  - netlify/lib/generated/agents.json       server: metadata + body, bundled into the chat function
// Persona names and models are cross-checked against docs/agent-brains.md.
// Both outputs are git-ignored and rebuilt on every build/test. This script is on the
// Agents-page deny-list (DR-26): agents cannot change how they are loaded.
import { readFileSync, readdirSync, writeFileSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const ALLOWED_MODELS = new Set(['opus', 'sonnet', 'haiku']);

/** Minimal frontmatter reader for our agent files: scalar "key: value" and "key:\n  - item" lists. */
export function parseAgentFile(text) {
  if (!text.startsWith('---\n')) throw new Error('frontmatter must start on line 1');
  const end = text.indexOf('\n---', 4);
  if (end < 0) throw new Error('frontmatter not closed');
  const meta = {};
  let listKey = null;
  for (const line of text.slice(4, end).split('\n')) {
    const item = /^\s+-\s+(.+)$/.exec(line);
    if (item && listKey) { meta[listKey].push(item[1].trim()); continue; }
    const kv = /^([A-Za-z]+):\s*(.*)$/.exec(line);
    if (!kv) continue;
    const [, key, raw] = kv;
    if (raw === '') { meta[key] = []; listKey = key; continue; }
    listKey = null;
    meta[key] = raw.replace(/^['"]|['"]$/g, '');
  }
  const body = text.slice(end + 4).replace(/^\n+/, '');
  return { meta, body };
}

export function personaFromBody(body) {
  const m = /^# ([A-Z][a-z]+)\s+[—-]\s+(.+)$/m.exec(body);
  return m ? { persona: m[1], title: m[2].trim() } : { persona: null, title: null };
}

export function brainsTable(markdown) {
  const rows = new Map();
  for (const line of markdown.split('\n')) {
    const m = /^\| `([a-z-]+)` \| ([^|]+) \| (opus|sonnet|haiku) /.exec(line);
    if (m) rows.set(m[1], { persona: m[2].replace(/\*/g, '').trim(), model: m[3] });
  }
  return rows;
}

export function buildManifest(dir = `${root}.claude/agents`, brainsPath = `${root}docs/agent-brains.md`) {
  const brains = brainsTable(readFileSync(brainsPath, 'utf8'));
  const agents = [];
  for (const file of readdirSync(dir).filter((f) => f.endsWith('.md')).sort()) {
    const { meta, body } = parseAgentFile(readFileSync(`${dir}/${file}`, 'utf8'));
    if (!/^[a-z0-9-]{1,64}$/.test(meta.name ?? '')) throw new Error(`${file}: bad name`);
    if (`${meta.name}.md` !== file) throw new Error(`${file}: name does not match file`);
    if (!ALLOWED_MODELS.has(meta.model)) throw new Error(`${file}: unknown model ${meta.model}`);
    const brain = brains.get(meta.name);
    if (!brain || brain.model !== meta.model) throw new Error(`${file}: model differs from docs/agent-brains.md`);
    const { persona, title } = personaFromBody(body);
    agents.push({
      name: meta.name,
      persona: brain.persona || persona,
      title,
      description: meta.description,
      model: meta.model,
      skills: Array.isArray(meta.skills) ? meta.skills : [],
      color: meta.color ?? null,
      body,
    });
  }
  return agents;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const agents = buildManifest();
  mkdirSync(`${root}src/generated`, { recursive: true });
  mkdirSync(`${root}netlify/lib/generated`, { recursive: true });
  const publicManifest = agents.map(({ body: _body, ...meta }) => meta);
  writeFileSync(`${root}src/generated/agents-manifest.json`, `${JSON.stringify(publicManifest, null, 2)}\n`);
  writeFileSync(`${root}netlify/lib/generated/agents.json`, `${JSON.stringify(agents)}\n`);
  console.log(`agent manifest: ${agents.length} agents (${agents.map((a) => a.persona).join(', ')})`);
}
