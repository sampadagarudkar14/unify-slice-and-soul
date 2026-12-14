import home from '../../content/home.json';
import { Link } from '../../lib/router';
import { useMenu, useWeather } from '../../lib/data';
import { TAGLINE } from '../../lib/config';
import { WeatherChip } from '../weather/WeatherChip';
import { Recommendations } from '../recommend/Recommendations';

export function HomePage() {
  const { menu } = useMenu();
  const weather = useWeather();
  return (
    <div className="stack">
      <section className="hero">
        <p className="eyebrow">Unify · {TAGLINE}</p>
        <h1 tabIndex={-1}>{home.heroTitle}</h1>
        <p>{home.heroSubtitle}</p>
        <div className="row">
          <Link to="/menu" className="btn btn-gold">{home.ctaLabel}</Link>
          <span className="prototype-pill">Boca Raton, FL · prototype location</span>
        </div>
      </section>
      <WeatherChip weather={weather} />
      <section className="card">
        <h2>{home.special.title}</h2>
        <p style={{ margin: 0 }}>{home.special.text}</p>
      </section>
      {menu && <Recommendations menu={menu} weather={weather} />}
      <p className="muted small">{home.pickupNote}</p>
    </div>
  );
}
