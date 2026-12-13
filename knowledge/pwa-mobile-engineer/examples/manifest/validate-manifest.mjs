// Checks installability-relevant manifest members. Node 22 built-ins only.
// Rules: MDN "Making PWAs installable" (Chromium required members, id recommended),
// web.dev "maskable icons" (purpose "maskable"). Retrieved 2026-12-13.
// It checks the JSON only: it cannot prove that the icon files exist or are the right pixel size.

function sizesOf(icon) {
  return String(icon.sizes ?? '').split(/\s+/).filter(Boolean);
}
function purposesOf(icon) {
  return String(icon.purpose ?? 'any').split(/\s+/).filter(Boolean);
}

/** Returns { errors: string[], warnings: string[] }. errors = would block install in Chromium or break Unify rules. */
export function validateManifest(m, { origin = 'https://unify.example' } = {}) {
  const errors = [];
  const warnings = [];
  if (m === null || typeof m !== 'object' || Array.isArray(m)) return { errors: ['manifest must be a JSON object'], warnings };

  if (!m.name && !m.short_name) errors.push('name or short_name is required');
  if (m.short_name && m.short_name.length > 12) warnings.push('short_name longer than 12 characters may be truncated on home screens (guideline, not verified as a hard limit)');
  if (typeof m.start_url !== 'string' || m.start_url === '') errors.push('start_url is required');
  if (!m.display && !Array.isArray(m.display_override)) errors.push('display or display_override is required');
  if (m.display && !['fullscreen', 'standalone', 'minimal-ui', 'browser'].includes(m.display)) errors.push(`unknown display mode: ${m.display}`);
  if (m.display === 'browser') warnings.push('display "browser" opens in a tab; iOS needs standalone or fullscreen for a Home Screen web app');
  if (m.prefer_related_applications === true) errors.push('prefer_related_applications must be false or absent');
  if (!m.id) warnings.push('id is recommended (MDN: always include an id)');

  // Unify rules: scope covers start_url, and both are same-origin.
  if (typeof m.scope !== 'string') errors.push('scope is required by Unify (use "/")');
  if (typeof m.start_url === 'string' && typeof m.scope === 'string') {
    const start = new URL(m.start_url, origin);
    const scope = new URL(m.scope, origin);
    if (start.origin !== new URL(origin).origin) errors.push('start_url must be same-origin');
    if (!start.pathname.startsWith(scope.pathname)) errors.push('start_url must be inside scope');
  }
  if (m.id) {
    const id = new URL(m.id, origin);
    if (id.origin !== new URL(origin).origin) errors.push('id must resolve to the app origin');
  }

  const icons = Array.isArray(m.icons) ? m.icons : [];
  if (icons.length === 0) errors.push('icons array is required');
  const anyIcons = icons.filter((i) => purposesOf(i).includes('any'));
  for (const size of ['192x192', '512x512']) {
    if (!anyIcons.some((i) => sizesOf(i).includes(size))) errors.push(`a ${size} icon with purpose "any" is required`);
  }
  if (!icons.some((i) => purposesOf(i).includes('maskable'))) errors.push('a maskable icon is required by Unify (Android adaptive icons)');
  for (const i of icons) {
    if (typeof i.src !== 'string' || i.src === '') errors.push('every icon needs src');
    else if (/^https?:/i.test(i.src) && new URL(i.src).origin !== new URL(origin).origin) warnings.push(`icon ${i.src} is cross-origin`);
    if (!i.type) warnings.push(`icon ${i.src} has no type`);
  }
  if (!m.theme_color) warnings.push('theme_color missing');
  if (!m.background_color) warnings.push('background_color missing');
  return { errors, warnings };
}
