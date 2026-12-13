// Minimal parser for Netlify's _headers syntax (docs: https://docs.netlify.com/manage/routing/headers/):
// a path line, then indented "Name: value" lines; '#' lines are comments; names are case-insensitive;
// repeated names are joined with ',' like Netlify does.
export function parseHeadersFile(text) {
  const rules = [];
  let current = null;
  for (const [i, raw] of text.split(/\r?\n/).entries()) {
    const line = raw.trimEnd();
    if (line.trim() === '' || line.trim().startsWith('#')) continue;
    if (!/^\s/.test(line)) {
      current = { path: line.trim(), headers: new Map() };
      rules.push(current);
      continue;
    }
    if (!current) throw new Error(`line ${i + 1}: header before any path`);
    const idx = line.indexOf(':');
    if (idx <= 0) throw new Error(`line ${i + 1}: expected "Name: value"`);
    const name = line.slice(0, idx).trim().toLowerCase();
    const value = line.slice(idx + 1).trim();
    current.headers.set(name, current.headers.has(name) ? `${current.headers.get(name)},${value}` : value);
  }
  return rules;
}

/** Parses a CSP string into a Map of directive -> array of sources. */
export function parseCsp(csp) {
  const out = new Map();
  for (const part of csp.split(';')) {
    const [name, ...sources] = part.trim().split(/\s+/);
    if (name) out.set(name.toLowerCase(), sources);
  }
  return out;
}
