import { describe, expect, it } from 'vitest';
import { commitFiles, StaleBaseError } from '../../netlify/lib/github';
import { approveProposal, amrIsRecent, deployStatus } from '../../netlify/lib/agentApprove';
import { runAgentChat, validateChatBody, type ChatEvent } from '../../netlify/lib/agentChat';
import { estimateCostMicros, resolveModel } from '../../netlify/lib/models';
import { fakeDb } from './helpers';

const BASE = 'a'.repeat(40);
const NEW = 'c'.repeat(40);
const repo = { token: 'test-token', owner: 'o', repo: 'r', branch: 'main' };

function fakeGitHub(opts: { head?: string; files?: Record<string, string>; refUpdateStatus?: number } = {}) {
  const log: { method: string; url: string; body?: Record<string, unknown> }[] = [];
  const f = (async (url: string, init: RequestInit = {}) => {
    const method = init.method ?? 'GET';
    const body = init.body ? JSON.parse(String(init.body)) : undefined;
    log.push({ method, url, body });
    const ok = (data: unknown, status = 200) => new Response(JSON.stringify(data), { status });
    if (url.includes('/git/ref/heads/')) return ok({ object: { sha: opts.head ?? BASE } });
    if (url.includes('/git/commits/') && method === 'GET') return ok({ tree: { sha: 'tree0' } });
    if (url.endsWith('/git/blobs')) return ok({ sha: 'blob1' }, 201);
    if (url.endsWith('/git/trees')) return ok({ sha: 'tree1' }, 201);
    if (url.endsWith('/git/commits')) return ok({ sha: NEW }, 201);
    if (url.includes('/git/refs/heads/')) return ok({}, opts.refUpdateStatus ?? 200);
    if (url.includes('/git/trees/')) return ok({ tree: Object.keys(opts.files ?? {}).map((p) => ({ path: p, type: 'blob', size: 10 })), truncated: false });
    if (url.includes('/contents/')) {
      const path = decodeURIComponent(url.split('/contents/')[1].split('?')[0]);
      const text = opts.files?.[path];
      return text === undefined ? new Response('{}', { status: 404 }) : ok({ type: 'file', encoding: 'base64', content: Buffer.from(text).toString('base64') });
    }
    return new Response('{}', { status: 404 });
  }) as unknown as typeof fetch;
  return { f, log };
}

describe('atomic commit (Atlas)', () => {
  it('always sends base_tree, never forces, and returns the commit SHA', async () => {
    const gh = fakeGitHub();
    const r = await commitFiles({ fetch: gh.f, repo, baseSha: BASE, message: 'm', changes: [{ path: 'src/content/home.json', operation: 'update', new_content: '{}' }] });
    expect(r.commitSha).toBe(NEW);
    expect(gh.log.find((l) => l.url.endsWith('/git/trees'))?.body?.base_tree).toBe('tree0');
    expect(gh.log.find((l) => l.method === 'PATCH')?.body?.force).toBe(false);
  });
  it('refuses when main moved (409 path) and makes no write call', async () => {
    const gh = fakeGitHub({ head: 'b'.repeat(40) });
    await expect(commitFiles({ fetch: gh.f, repo, baseSha: BASE, message: 'm', changes: [{ path: 'src/content/home.json', operation: 'update', new_content: '{}' }] })).rejects.toBeInstanceOf(StaleBaseError);
    expect(gh.log.some((l) => l.method !== 'GET')).toBe(false);
  });
  it('re-checks the path policy before any network call', async () => {
    const gh = fakeGitHub();
    await expect(commitFiles({ fetch: gh.f, repo, baseSha: BASE, message: 'm', changes: [{ path: 'netlify.toml', operation: 'update', new_content: 'x' }] })).rejects.toThrow(/path policy/);
    expect(gh.log).toHaveLength(0);
  });
});

describe('approve flow (Atlas, Ingrid)', () => {
  const proposal = { id: '11111111-1111-4111-8111-111111111111', agent: 'ui-designer-apple-liquid-glass', title: 'Special', base_sha: BASE,
    changes: [{ path: 'src/content/home.json', operation: 'update', new_content: '{"a":1}' }] };
  const claims = { sub: 'admin', role: 'authenticated' } as never;

  it('maps database refusals: re-auth, daily cap', async () => {
    for (const [reason, status] of [['reauth_required', 401], ['daily_cap_reached', 429], ['approve_disabled', 403]] as const) {
      const { db } = fakeDb({ rpc: { claim_proposal_for_commit: () => ({ data: { ok: false, reason } }) } });
      await expect(approveProposal({ db, claims, fetch: fakeGitHub().f, repo, proposalId: proposal.id })).rejects.toMatchObject({ status, code: reason });
    }
  });
  it('commits, then records committed with the SHA', async () => {
    const { db, calls } = fakeDb({ rpc: { claim_proposal_for_commit: () => ({ data: { ok: true, proposal } }) } });
    const r = await approveProposal({ db, claims, fetch: fakeGitHub().f, repo, proposalId: proposal.id });
    expect(r.commitSha).toBe(NEW);
    expect(calls.map((c) => c.fn)).toEqual(['recover_stuck_proposals', 'claim_proposal_for_commit', 'transition_proposal']);
    expect(calls[2].args).toMatchObject({ p_to: 'committed', p_commit_sha: NEW });
  });
  it('stale base -> commit_failed and 409', async () => {
    const { db, calls } = fakeDb({ rpc: { claim_proposal_for_commit: () => ({ data: { ok: true, proposal } }) } });
    await expect(approveProposal({ db, claims, fetch: fakeGitHub({ head: 'f'.repeat(40) }).f, repo, proposalId: proposal.id })).rejects.toMatchObject({ status: 409, code: 'stale_base' });
    expect(calls.at(-1)?.args).toMatchObject({ p_to: 'commit_failed' });
  });
  it('a tampered stored proposal is blocked at approve time', async () => {
    const bad = { ...proposal, changes: [{ path: 'src/sw/sw.ts', operation: 'update', new_content: 'x' }] };
    const { db } = fakeDb({ rpc: { claim_proposal_for_commit: () => ({ data: { ok: true, proposal: bad } }) } });
    await expect(approveProposal({ db, claims, fetch: fakeGitHub().f, repo, proposalId: proposal.id })).rejects.toMatchObject({ code: 'policy_violation' });
  });
  it('amr timestamps older than 15 minutes require re-auth', () => {
    const now = 1_000_000;
    expect(amrIsRecent({ amr: [{ method: 'password', timestamp: now - 60 }] } as never, now)).toBe(true);
    expect(amrIsRecent({ amr: [{ method: 'password', timestamp: now - 3600 }] } as never, now)).toBe(false);
  });
  it('deploy status turns deployed when version.json matches the commit', async () => {
    const { db, calls } = fakeDb({ tables: { agent_proposals: [{ id: proposal.id, status: 'committed', commit_sha: NEW }] } });
    const f = (async () => new Response(JSON.stringify({ commit: NEW }))) as unknown as typeof fetch;
    const r = await deployStatus({ db, fetch: f, siteUrl: 'https://unify.example', proposalId: proposal.id });
    expect(r.status).toBe('deployed');
    expect(calls[0]).toMatchObject({ fn: 'transition_proposal', args: { p_to: 'deployed' } });
  });
});

describe('agent chat (Atlas)', () => {
  const conv = '22222222-2222-4222-8222-222222222222';
  function streamOf(final: { content: unknown[] }) {
    return {
      messages: {
        stream: (req: Record<string, unknown>) => {
          lastReq = req;
          return {
            async *[Symbol.asyncIterator]() { yield { type: 'content_block_delta', delta: { type: 'text_delta', text: 'Sure.' } }; },
            finalMessage: async () => ({ stop_reason: 'tool_use', usage: { input_tokens: 1000, output_tokens: 200 }, ...final }),
          };
        },
      },
    };
  }
  let lastReq: Record<string, unknown> = {};
  async function collect(gen: AsyncGenerator<ChatEvent>) { const out: ChatEvent[] = []; for await (const e of gen) out.push(e); return out; }

  it('validates the body and only accepts known agents', () => {
    expect(() => validateChatBody({ agent: 'nobody', conversationId: conv, message: 'hi' })).toThrow();
    expect(() => validateChatBody({ agent: 'orchestrator', conversationId: 'x', message: 'hi' })).toThrow();
    expect(validateChatBody({ agent: 'orchestrator', conversationId: conv, message: ' hi ' }).message).toBe('hi');
  });
  it('server chooses model, tools and max_tokens; valid proposal is recorded', async () => {
    const files = { 'src/content/home.json': '{"special":"old"}' };
    const { db, calls } = fakeDb({ rpc: { create_proposal: () => ({ data: 'pid' }) } });
    const claude = streamOf({ content: [{ type: 'text', text: 'Sure.' }, { type: 'tool_use', name: 'propose_change', input: { title: 'New special', rationale: 'r', changes: [{ path: 'src/content/home.json', operation: 'update', new_content: '{"special":"new"}' }] } }] });
    const input = validateChatBody({ agent: 'ui-designer-apple-liquid-glass', conversationId: conv, message: 'change special' });
    const events = await collect(runAgentChat({ db, claude, fetch: fakeGitHub({ files }).f, repo, input }));
    expect(lastReq.model).toBe('claude-sonnet-5-5');
    expect(lastReq.max_tokens).toBe(2000);
    expect((lastReq.tools as { name: string }[]).map((t) => t.name)).toEqual(['propose_change']);
    expect(events.map((e) => e.event)).toEqual(['text', 'proposal', 'done']);
    const created = calls.find((c) => c.fn === 'create_proposal')!.args;
    expect(created.p_base_sha).toBe(BASE);
    expect((created.p_changes as { old_content: string }[])[0].old_content).toBe('{"special":"old"}');
    expect(calls.find((c) => c.fn === 'ai_record_cost')?.args.p_cost_micros).toBe(estimateCostMicros('claude-sonnet-5-5', { input_tokens: 1000, output_tokens: 200 }));
  });
  it('a proposal outside src/content is blocked and audited, never stored', async () => {
    const { db, calls } = fakeDb();
    const claude = streamOf({ content: [{ type: 'tool_use', name: 'propose_change', input: { title: 'x', rationale: '', changes: [{ path: 'netlify/functions/agent-approve.mts', operation: 'update', new_content: 'evil' }] } }] });
    const input = validateChatBody({ agent: 'security-engineer', conversationId: conv, message: 'm' });
    const events = await collect(runAgentChat({ db, claude, fetch: fakeGitHub().f, repo, input }));
    expect(events.some((e) => e.event === 'proposal_rejected')).toBe(true);
    expect(calls.some((c) => c.fn === 'create_proposal')).toBe(false);
    expect(calls.some((c) => c.fn === 'append_audit' && c.args.p_action === 'agent.blocked')).toBe(true);
  });
  it('a rejected GitHub token still gives the Claude reply, with a notice, and blocks proposals', async () => {
    const { db, calls } = fakeDb();
    const claude = streamOf({ content: [{ type: 'text', text: 'Sure.' }, { type: 'tool_use', name: 'propose_change', input: { title: 't', rationale: '', changes: [{ path: 'src/content/home.json', operation: 'update', new_content: '{}' }] } }] });
    const input = validateChatBody({ agent: 'netlify-engineer', conversationId: conv, message: 'hi' });
    const badToken = (async () => new Response('{"message":"Bad credentials"}', { status: 401 })) as unknown as typeof fetch;
    const events = await collect(runAgentChat({ db, claude, fetch: badToken, repo, input }));
    expect(events.map((e) => e.event)).toEqual(['notice', 'text', 'proposal_rejected', 'done']);
    expect(events[0].data).toEqual({ error: 'github_rejected' });
    expect(calls.some((c) => c.fn === 'create_proposal')).toBe(false);
  });
  it('model map refuses unknown aliases', () => {
    expect(resolveModel('opus')).toBe('claude-opus-5-5');
    expect(() => resolveModel('gpt')).toThrow();
  });
});
