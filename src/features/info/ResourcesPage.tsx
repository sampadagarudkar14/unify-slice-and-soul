import resources from '../../content/resources.json';
import { safeHref } from '../../lib/markdown';

export default function ResourcesPage() {
  return (
    <article className="stack">
      <h1 tabIndex={-1}>Resources</h1>
      <p>{resources.intro}</p>
      <p className="card" style={{ margin: 0 }}>
        <a href={safeHref(resources.repository.href) ?? '#'} target="_blank" rel="noopener noreferrer"><strong>{resources.repository.label}</strong></a>
      </p>
      {resources.groups.map((g) => (
        <section key={g.title} className="card">
          <h2>{g.title}</h2>
          <ul style={{ margin: 0 }}>
            {g.links.map((l) => {
              const href = safeHref(l.href);
              return <li key={l.href}>{href ? <a href={href} target="_blank" rel="noopener noreferrer">{l.label}</a> : l.label}</li>;
            })}
          </ul>
        </section>
      ))}
      <p className="small muted">Weather data by <a href="https://open-meteo.com/" target="_blank" rel="noopener noreferrer">Open-Meteo.com</a> (CC BY 4.0), used for non-commercial academic prototyping.</p>
    </article>
  );
}
