// Agents page (Atlas; flows by Wren). super_admin only. The UI check only hides the page;
// every call is authorized again on the server (guard + RLS + SQL functions).
import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import manifest from '../../generated/agents-manifest.json';
import { useAuth } from '../../lib/auth';
import { getSupabase } from '../../lib/supabase';
import { accessToken, api, ApiError, errorText } from '../../lib/api';
import { readSse } from '../../lib/sse';
import { lineDiff, diffStats } from '../../lib/diff';
import { Link } from '../../lib/router';

interface AgentMeta { name: string; persona: string; title: string | null; description: string; model: string; skills: string[] }
interface Change { path: string; operation: string; old_content: string | null; new_content: string | null }
interface Proposal {
  id: string; created_at: string; agent: string; title: string; rationale: string; changes: Change[]; flags: string[];
  base_sha: string; status: string; commit_sha: string | null; error: string | null;
}
interface Settings { ai_enabled: boolean; agents_enabled: boolean; approve_enabled: boolean; approve_daily_cap: number }
type Msg = { role: 'user' | 'assistant' | 'system'; text: string };

const AGENTS = manifest as AgentMeta[];
const STATUS_TEXT: Record<string, string> = {
  proposed: 'Waiting for review', committing: 'Committing…', committed: 'Committed, deploying', deployed: 'Live',
  rejected: 'Rejected', commit_failed: 'Commit failed', deploy_failed: 'Deploy not confirmed', superseded: 'Superseded',
};

function DiffView({ change }: { change: Change }) {
  const lines = lineDiff(change.old_content, change.new_content);
  const { added, removed } = diffStats(lines);
  return (
    <div className="stack" style={{ gap: 'var(--space-2)' }}>
      <p style={{ margin: 0 }}><code>{change.path}</code> · {change.operation} · <span aria-label={`${added} lines added, ${removed} removed`}>+{added} −{removed}</span></p>
      <pre className="diff" aria-label={`Changes to ${change.path}`}>
        {lines.map((l, i) => (
          <span key={i} className={l.kind === 'same' ? '' : l.kind}>
            <span className="visually-hidden">{l.kind === 'add' ? 'added: ' : l.kind === 'del' ? 'removed: ' : ''}</span>
            {l.kind === 'add' ? '+ ' : l.kind === 'del' ? '- ' : '  '}{l.text}
          </span>
        ))}
      </pre>
    </div>
  );
}

function ReauthDialog({ email, onDone, onCancel }: { email: string; onDone: () => void; onCancel: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [password, setPassword] = useState('');
  const [err, setErr] = useState('');
  useEffect(() => { ref.current?.showModal?.(); }, []);
  async function submit(e: FormEvent) {
    e.preventDefault();
    const sb = await getSupabase();
    const { error } = await sb.auth.signInWithPassword({ email, password });
    if (error) { setErr('That password is not right.'); return; }
    ref.current?.close();
    onDone();
  }
  async function google() {
    const sb = await getSupabase();
    await sb.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: `${window.location.origin}/agents` } });
  }
  return (
    <dialog ref={ref} className="sheet" aria-labelledby="reauth-title" onClose={onCancel}>
      <h2 id="reauth-title">Confirm it is you</h2>
      <p>Approving publishes a change to the live site. Sign in again to continue (required within the last 10 minutes).</p>
      <form onSubmit={submit}>
        <div className="field">
          <label htmlFor="reauth-pw">Password for {email}</label>
          <input id="reauth-pw" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
        </div>
        {err && <p className="field-error" role="alert">{err}</p>}
        <div className="row">
          <button className="btn" disabled={!password}>Confirm and approve</button>
          <button type="button" className="btn btn-secondary" onClick={google}>Use Google instead</button>
          <button type="button" className="link-btn" onClick={() => ref.current?.close()}>Cancel</button>
        </div>
        <p className="small muted">With Google you return here; then press Approve again.</p>
      </form>
    </dialog>
  );
}

function ProposalCard({ p, onChanged, email }: { p: Proposal; onChanged: () => void; email: string }) {
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const [reauth, setReauth] = useState(false);
  const [deploy, setDeploy] = useState<string | null>(null);
  const [commitUrl, setCommitUrl] = useState<string | null>(p.commit_sha ? `https://github.com/sampadagarudkar14/unify-slice-and-soul/commit/${p.commit_sha}` : null);

  const pollDeploy = useCallback(async () => {
    for (let i = 0; i < 90; i++) {
      try {
        const r = await api<{ status: string }>(`/api/agent-deploy-status?id=${p.id}`, { auth: true });
        setDeploy(r.status);
        if (r.status === 'deployed') { onChanged(); return; }
      } catch { /* keep polling */ }
      await new Promise((res) => setTimeout(res, 10_000));
    }
  }, [p.id, onChanged]);

  async function approve() {
    setBusy(true);
    setMsg('');
    try {
      const r = await api<{ commitSha: string; commitUrl: string }>('/api/agent-approve', { method: 'POST', auth: true, body: { proposalId: p.id } });
      setCommitUrl(r.commitUrl);
      setMsg('Committed to main. Netlify is rebuilding the site (about 1–3 minutes).');
      onChanged();
      void pollDeploy();
    } catch (e) {
      if (e instanceof ApiError && e.code === 'reauth_required') setReauth(true);
      else setMsg(errorText(e));
      onChanged();
    } finally {
      setBusy(false);
    }
  }
  async function reject() {
    const sb = await getSupabase();
    const { error } = await sb.rpc('transition_proposal', { p_id: p.id, p_to: 'rejected' });
    setMsg(error ? 'Could not reject.' : 'Rejected.');
    onChanged();
  }

  return (
    <article className="card stack" aria-labelledby={`p-${p.id}`}>
      <div className="row spread">
        <h3 id={`p-${p.id}`} style={{ margin: 0 }}>{p.title}</h3>
        <span className="status">{STATUS_TEXT[deploy === 'deployed' ? 'deployed' : p.status] ?? p.status}</span>
      </div>
      <p className="small muted" style={{ margin: 0 }}>
        By {AGENTS.find((a) => a.name === p.agent)?.persona ?? p.agent} ({p.agent}) · {new Date(p.created_at).toLocaleString()} · base <code>{p.base_sha.slice(0, 7)}</code>
      </p>
      {p.rationale && <p style={{ margin: 0 }}>{p.rationale}</p>}
      {p.flags.length > 0 && (
        <div className="notice notice-error"><strong>Check carefully:</strong>
          <ul className="flags" style={{ margin: 0 }}>{p.flags.map((f) => <li key={f}>{f}</li>)}</ul>
        </div>
      )}
      {p.changes.map((c) => <DiffView key={c.path} change={c} />)}
      {p.error && <p className="field-error">{p.error}</p>}
      {p.status === 'proposed' && (
        <div className="row">
          <button className="btn" onClick={approve} disabled={busy} aria-busy={busy}>{busy ? 'Committing…' : 'Approve and publish'}</button>
          <button className="btn btn-danger" onClick={reject} disabled={busy}>Reject</button>
          <span className="small muted">Approving commits to <code>main</code> and redeploys (15 Netlify credits).</span>
        </div>
      )}
      {commitUrl && <p style={{ margin: 0 }}><a href={commitUrl} target="_blank" rel="noopener noreferrer">View the commit on GitHub</a>{p.status === 'committed' && deploy !== 'deployed' && <> · <button className="link-btn" onClick={() => void pollDeploy()}>Check deploy</button></>}</p>}
      {(p.status === 'committed' || p.status === 'deployed') && <p className="small muted" style={{ margin: 0 }}>To undo: Netlify → Deploys → pick the previous deploy → "Publish deploy" (free instant rollback).</p>}
      <p role="status" className="small" style={{ margin: 0 }}>{msg}</p>
      {reauth && <ReauthDialog email={email} onCancel={() => setReauth(false)} onDone={() => { setReauth(false); void approve(); }} />}
    </article>
  );
}

export default function AgentsPage() {
  const { configured, loading, session, isSuperAdmin } = useAuth();
  const [selected, setSelected] = useState<AgentMeta>(AGENTS.find((a) => a.name === 'ui-designer-apple-liquid-glass') ?? AGENTS[0]);
  const [conversations, setConversations] = useState<Record<string, string>>({});
  const [messages, setMessages] = useState<Record<string, Msg[]>>({});
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [proposals, setProposals] = useState<Proposal[]>([]);
  const [settings, setSettings] = useState<Settings | null>(null);
  const logRef = useRef<HTMLDivElement>(null);

  const loadProposals = useCallback(async () => {
    const sb = await getSupabase();
    const { data } = await sb.from('agent_proposals').select('*').order('created_at', { ascending: false }).limit(20);
    setProposals((data as Proposal[]) ?? []);
    const { data: s } = await sb.from('app_settings').select('ai_enabled, agents_enabled, approve_enabled, approve_daily_cap').maybeSingle();
    setSettings(s as Settings | null);
  }, []);
  useEffect(() => { if (isSuperAdmin) void loadProposals(); }, [isSuperAdmin, loadProposals]);
  useEffect(() => { logRef.current?.scrollTo({ top: logRef.current.scrollHeight }); }, [messages]);

  if (!configured) return <section><h1 tabIndex={-1}>Agents</h1><p>The Agents page needs sign-in, which is not connected in this prototype setup yet.</p></section>;
  if (loading) return <section><h1 tabIndex={-1}>Agents</h1><p role="status">Loading…</p></section>;
  if (!session || !isSuperAdmin) {
    return (
      <section className="stack">
        <h1 tabIndex={-1}>Agents</h1>
        <p>This page is only for the Slice & Soul super admin. {session ? '' : <Link to="/sign-in?next=/agents">Sign in</Link>}</p>
        <p>Curious how Unify was built? See <Link to="/how-it-works">How it works</Link>.</p>
      </section>
    );
  }

  const convId = conversations[selected.name];
  const log = messages[selected.name] ?? [];
  const push = (m: Msg) => setMessages((all) => ({ ...all, [selected.name]: [...(all[selected.name] ?? []), m] }));
  const appendAssistant = (text: string) => setMessages((all) => {
    const list = [...(all[selected.name] ?? [])];
    const last = list[list.length - 1];
    if (last?.role === 'assistant') list[list.length - 1] = { ...last, text: last.text + text };
    else list.push({ role: 'assistant', text });
    return { ...all, [selected.name]: list };
  });

  async function send(e: FormEvent) {
    e.preventDefault();
    const text = input.trim();
    if (!text) return;
    const id = convId ?? crypto.randomUUID();
    if (!convId) setConversations((c) => ({ ...c, [selected.name]: id }));
    setInput('');
    push({ role: 'user', text });
    setSending(true);
    try {
      const token = await accessToken();
      const res = await fetch('/api/agent-chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ agent: selected.name, conversationId: id, message: text }),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new ApiError(res.status, (body as { error?: string }).error ?? `http_${res.status}`);
      }
      for await (const ev of readSse(res)) {
        const d = ev.data as Record<string, unknown>;
        if (ev.event === 'text') appendAssistant(String(d.text ?? ''));
        else if (ev.event === 'proposal') { push({ role: 'system', text: `Proposal ready for review: "${String(d.title)}" (${String(d.files)} file(s)).` }); void loadProposals(); }
        else if (ev.event === 'proposal_rejected') push({ role: 'system', text: `A proposal was blocked by the safety rules: ${(d.errors as string[]).join('; ')}` });
        else if (ev.event === 'notice') push({ role: 'system', text: errorText(new ApiError(200, String(d.error))) });
        else if (ev.event === 'error') push({ role: 'system', text: errorText(new ApiError(500, String(d.error))) });
      }
    } catch (err) {
      push({ role: 'system', text: errorText(err) });
    } finally {
      setSending(false);
    }
  }

  return (
    <section className="stack">
      <h1 tabIndex={-1}>Agents</h1>
      <p className="muted" style={{ margin: 0 }}>Chat with the 13-agent team. Agents can only propose changes to presentation content (<code>src/content/</code>). You review the full diff, confirm your sign-in, and approve. At most {settings?.approve_daily_cap ?? 2} approvals per day.</p>
      {settings && (!settings.ai_enabled || !settings.agents_enabled || !settings.approve_enabled) && (
        <p className="notice" role="note">
          Kill switches: AI {settings.ai_enabled ? 'on' : 'off'} · agent chat {settings.agents_enabled ? 'on' : 'off'} · approve {settings.approve_enabled ? 'on' : 'off'}.
          Paid AI stays off until you approve the budget (see <code>supabase/scripts/kill-switches.sql</code>).
        </p>
      )}
      <div className="agents-layout">
        <div className="card">
          <h2 style={{ fontSize: 'var(--text-callout)' }}>Team</h2>
          <div className="agent-list" role="list">
            {AGENTS.map((a) => (
              <div role="listitem" key={a.name}>
                <button aria-pressed={a.name === selected.name} onClick={() => setSelected(a)}>
                  <strong>{a.persona}</strong><span className="small muted">{a.title ?? a.name} · {a.model}</span>
                </button>
              </div>
            ))}
          </div>
        </div>
        <div className="card stack">
          <h2 style={{ margin: 0 }}>{selected.persona} <span className="small muted">({selected.name})</span></h2>
          <p className="small muted" style={{ margin: 0 }}>{selected.description}</p>
          <div className="chat-log" ref={logRef} aria-live="polite" aria-label={`Conversation with ${selected.persona}`}>
            {log.length === 0 && <p className="muted" style={{ margin: 0 }}>Try: “Update the home page special to feature the Garden Verde pizza.”</p>}
            {log.map((m, i) => (
              <div key={i} className={`bubble ${m.role === 'user' ? 'bubble-user' : ''}`}>
                {m.role === 'system' ? <em>{m.text}</em> : m.text}
              </div>
            ))}
          </div>
          <form onSubmit={send} className="stack" style={{ gap: 'var(--space-2)' }}>
            <label htmlFor="agent-msg">Message to {selected.persona}</label>
            <textarea id="agent-msg" maxLength={4000} value={input} onChange={(e) => setInput(e.target.value)} />
            <button className="btn" disabled={sending || !input.trim()} aria-busy={sending}>{sending ? `${selected.persona} is replying…` : 'Send'}</button>
          </form>
        </div>
      </div>
      <h2>Proposed changes</h2>
      {proposals.length === 0 && <p className="muted">No proposals yet.</p>}
      {proposals.map((p) => <ProposalCard key={p.id} p={p} onChanged={loadProposals} email={session.user.email ?? ''} />)}
    </section>
  );
}
