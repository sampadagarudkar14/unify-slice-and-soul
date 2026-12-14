// Approve -> commit to main (Atlas; Ingrid's T-H1, T-M1, DR-05, DR-25, DR-26).
// Order: recover stuck claims -> claim in the database (super_admin, approve switch,
// recent sign-in, max two a day, one in flight) -> path policy AGAIN -> atomic commit with
// base-SHA check -> record the commit SHA. No database lock is held during GitHub calls.
import type { SupabaseClient } from '@supabase/supabase-js';
import type { AccessClaims } from './auth';
import { HttpError } from './http';
import { checkProposal } from './pathPolicy';
import { commitFiles, StaleBaseError, type Repo } from './github';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const REAUTH_MAX_AGE_S = 600;

const CLAIM_ERRORS: Record<string, [number, string]> = {
  approve_disabled: [403, 'approve_disabled'],
  reauth_required: [401, 'reauth_required'],
  daily_cap_reached: [429, 'daily_cap_reached'],
  another_commit_in_progress: [409, 'another_commit_in_progress'],
  not_claimable: [409, 'not_claimable'],
};

/** Secondary check on the token's authentication-method timestamps (primary check is in SQL). */
export function amrIsRecent(claims: AccessClaims, nowS = Date.now() / 1000, maxAgeS = REAUTH_MAX_AGE_S + 300): boolean {
  if (!Array.isArray(claims.amr) || claims.amr.length === 0) return true; // absent: rely on auth.sessions
  const latest = Math.max(...claims.amr.map((a) => Number(a?.timestamp) || 0));
  return nowS - latest <= maxAgeS;
}

interface ProposalRow {
  id: string; agent: string; title: string; base_sha: string;
  changes: { path: string; operation: 'create' | 'update' | 'delete'; new_content: string | null }[];
}

export async function approveProposal(deps: {
  db: SupabaseClient; claims: AccessClaims; fetch: typeof fetch; repo: Repo; proposalId: unknown;
}): Promise<{ commitSha: string; commitUrl: string }> {
  const { db, repo } = deps;
  if (typeof deps.proposalId !== 'string' || !UUID.test(deps.proposalId)) throw new HttpError(400, 'invalid_proposal');
  if (!amrIsRecent(deps.claims)) throw new HttpError(401, 'reauth_required');
  if (!repo.token) throw new HttpError(503, 'github_not_configured');

  await db.rpc('recover_stuck_proposals');
  const { data: claim, error } = await db.rpc('claim_proposal_for_commit', { p_id: deps.proposalId, p_max_age_seconds: REAUTH_MAX_AGE_S });
  if (error) throw new HttpError(403, 'forbidden');
  if (!claim?.ok) {
    const [status, code] = CLAIM_ERRORS[String(claim?.reason)] ?? [409, 'not_claimable'];
    throw new HttpError(status, code);
  }
  const p = claim.proposal as ProposalRow;
  const fail = async (code: string, status: number, message: string): Promise<never> => {
    await db.rpc('transition_proposal', { p_id: p.id, p_to: 'commit_failed', p_error: message });
    throw new HttpError(status, code);
  };

  const changes = p.changes.map((c) => ({ path: c.path, operation: c.operation, new_content: c.new_content ?? undefined }));
  const policy = checkProposal(changes);
  if (!policy.ok) return fail('policy_violation', 422, `path policy at approve: ${policy.errors.slice(0, 3).join('; ')}`);

  const message = [
    `agent(${p.agent}): ${p.title}`.slice(0, 100),
    '',
    `Proposed by the ${p.agent} agent on the Unify Agents page and approved by the`,
    'super admin after reviewing the full diff (DR-05).',
    `Proposal: ${p.id}`,
    `Base: ${p.base_sha}`,
  ].join('\n');

  let commitSha: string;
  try {
    ({ commitSha } = await commitFiles({ fetch: deps.fetch, repo, baseSha: p.base_sha, message, changes }));
  } catch (err) {
    if (err instanceof StaleBaseError) return fail('stale_base', 409, 'main moved since this proposal was made; ask the agent again');
    return fail('commit_failed', 502, 'GitHub commit failed');
  }
  const { error: tErr } = await db.rpc('transition_proposal', { p_id: p.id, p_to: 'committed', p_commit_sha: commitSha });
  if (tErr) console.error('transition to committed failed after commit', commitSha);
  return { commitSha, commitUrl: `https://github.com/${repo.owner}/${repo.repo}/commit/${commitSha}` };
}

/** Deploy status without a Netlify token (DR-32): compare /version.json with the commit SHA. */
export async function deployStatus(deps: {
  db: SupabaseClient; fetch: typeof fetch; siteUrl: string | null; proposalId: unknown;
}): Promise<{ status: string; commitSha: string | null; liveCommit: string | null }> {
  if (typeof deps.proposalId !== 'string' || !UUID.test(deps.proposalId)) throw new HttpError(400, 'invalid_proposal');
  const { data: p } = await deps.db.from('agent_proposals').select('id,status,commit_sha').eq('id', deps.proposalId).maybeSingle();
  if (!p) throw new HttpError(404, 'not_found');
  let liveCommit: string | null = null;
  if (deps.siteUrl) {
    try {
      const res = await deps.fetch(`${deps.siteUrl.replace(/\/$/, '')}/version.json`, { headers: { 'Cache-Control': 'no-cache' } });
      if (res.ok) liveCommit = ((await res.json()) as { commit?: string }).commit ?? null;
    } catch { liveCommit = null; }
  }
  let status = p.status as string;
  if ((status === 'committed' || status === 'deploy_failed') && p.commit_sha && liveCommit === p.commit_sha) {
    const { error } = await deps.db.rpc('transition_proposal', { p_id: p.id, p_to: 'deployed' });
    if (!error) status = 'deployed';
  }
  return { status, commitSha: p.commit_sha, liveCommit };
}
