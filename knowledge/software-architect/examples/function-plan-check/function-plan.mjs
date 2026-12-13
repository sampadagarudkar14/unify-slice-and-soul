// Checks a proposed Netlify Functions plan against the platform limits that shape
// Unify's architecture. Limits verified 2026-12-13 on
// https://docs.netlify.com/build/functions/configuration/ (default values table) and
// https://docs.netlify.com/manage/security/secure-access-to-sites/rate-limiting/.
// Node 22 built-ins only; pure function, no network.

export const NETLIFY_LIMITS = Object.freeze({
  syncSeconds: 60,          // synchronous and streaming functions (not configurable)
  scheduledSeconds: 30,
  backgroundSeconds: 15 * 60,
  bufferedPayloadBytes: 6 * 1024 * 1024,
  streamedResponseBytes: 20 * 1024 * 1024,
  backgroundPayloadBytes: 256 * 1024,
  rateLimitRulesPerProject: { free: 2, personal: 2, pro: 5 },
  maxRateLimitWindowSeconds: 180,
});

const MODES = new Set(['sync', 'streaming', 'background', 'scheduled']);

/**
 * @param {Array<object>} functions  one entry per planned function:
 *   { name, mode, worstCaseSeconds, path?, maxRequestBytes?, maxResponseBytes?, rateLimit?,
 *     streams?, needsPreviewRun?, verifiesJwt?, public? }  (public: true = no sign-in needed)
 * @param {{ plan?: 'free'|'personal'|'pro' }} options
 * @returns {{ ok: boolean, problems: string[] }}
 */
export function checkFunctionPlan(functions, { plan = 'free' } = {}) {
  const L = NETLIFY_LIMITS;
  const problems = [];
  let rules = 0;
  for (const f of functions) {
    const id = f.name ?? '(unnamed)';
    if (!MODES.has(f.mode)) { problems.push(`${id}: unknown mode "${f.mode}"`); continue; }
    const limit = { sync: L.syncSeconds, streaming: L.syncSeconds, background: L.backgroundSeconds, scheduled: L.scheduledSeconds }[f.mode];
    if (!(f.worstCaseSeconds < limit)) {
      problems.push(`${id}: worst case ${f.worstCaseSeconds}s does not fit the ${limit}s ${f.mode} limit`);
    }
    if (f.mode === 'background' && (f.maxRequestBytes ?? 0) > L.backgroundPayloadBytes) {
      problems.push(`${id}: background payload above 256 KB; pass an ID and read the data from Postgres`);
    }
    if ((f.mode === 'sync' || f.mode === 'background') && (f.maxResponseBytes ?? 0) > L.bufferedPayloadBytes) {
      problems.push(`${id}: buffered response above 6 MB`);
    }
    if (f.mode === 'streaming' && (f.maxResponseBytes ?? 0) > L.streamedResponseBytes) {
      problems.push(`${id}: streamed response above 20 MB`);
    }
    if (f.mode === 'scheduled' && f.needsPreviewRun) {
      problems.push(`${id}: scheduled functions run only on published (production) deploys`);
    }
    if ((f.mode === 'background' || f.mode === 'scheduled') && f.streams) {
      problems.push(`${id}: background and scheduled functions cannot stream`);
    }
    if (f.mode !== 'scheduled' && f.verifiesJwt !== true && f.public !== true) {
      problems.push(`${id}: every non-public function must verify the Supabase JWT (CLAUDE.md rule 4)`);
    }
    if (f.rateLimit) {
      rules += 1;
      if (f.rateLimit.windowSize > L.maxRateLimitWindowSeconds) problems.push(`${id}: rateLimit windowSize above 180 s`);
      if (!f.path) problems.push(`${id}: a function rateLimit requires config.path`);
    }
  }
  const allowed = L.rateLimitRulesPerProject[plan];
  if (rules > allowed) problems.push(`${rules} rate-limit rules planned, the ${plan} plan allows ${allowed} per project`);
  return { ok: problems.length === 0, problems };
}
