// How It Works (Wren): customer explanation (agent-editable Markdown) + the agent team.
import howItWorks from '../../content/how-it-works.md?raw';
import manifest from '../../generated/agents-manifest.json';
import { Markdown } from '../../lib/markdown';
import { GITHUB_REPO_URL } from '../../lib/config';
import { Link } from '../../lib/router';

interface AgentMeta { name: string; persona: string; title: string | null; model: string; skills: string[] }

export default function HowItWorksPage() {
  const agents = manifest as AgentMeta[];
  return (
    <article className="stack">
      <h1 tabIndex={-1}>How it works</h1>
      <div className="card"><Markdown source={howItWorks} headingOffset={0} /></div>
      <section className="card" aria-labelledby="team-title">
        <h2 id="team-title">The agent team ({agents.length} agents)</h2>
        <p className="muted">Each agent has its own instructions, shared skills and a knowledge folder of official documentation. Models: opus for hard reasoning, sonnet for everyday engineering and design.</p>
        <div className="table-wrap"><table>
          <thead><tr><th scope="col">Agent</th><th scope="col">Role</th><th scope="col">Model</th><th scope="col">Skills</th></tr></thead>
          <tbody>{agents.map((a) => (
            <tr key={a.name}><td><strong>{a.persona}</strong><br /><code className="small">{a.name}</code></td><td>{a.title}</td><td>{a.model}</td><td className="small">{a.skills.join(', ')}</td></tr>
          ))}</tbody>
        </table></div>
      </section>
      <section className="card">
        <h2>Architecture</h2>
        <ul>
          <li>Installable web app (PWA) on Netlify's global CDN; the menu works offline.</li>
          <li>Netlify Functions check your sign-in on every request and call Open-Meteo, Claude and GitHub. Keys never reach your browser.</li>
          <li>Supabase handles sign-in (email or Google) and the database, with row-level security so you only see your own orders.</li>
          <li>Weather comes from Open-Meteo's free, non-commercial API for this academic prototype.</li>
        </ul>
        <p style={{ margin: 0 }}>Source code: <a href={GITHUB_REPO_URL} target="_blank" rel="noopener noreferrer">GitHub repository</a> · <Link to="/resources">Official documentation</Link></p>
      </section>
    </article>
  );
}
