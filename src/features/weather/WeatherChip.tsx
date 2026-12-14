// Weather chip with the required Open-Meteo credit next to every weather-derived item (DR-01).
import type { WeatherSignal } from '../../shared/types';
import { OPEN_METEO_ATTRIBUTION } from '../../shared/types';

const LABEL: Record<string, string> = { normal: 'Clear', wet: 'Rain likely', severe: 'Heavy rain', hazard: 'Storms or fog', unknown: 'Unavailable' };

export function Attribution() {
  return (
    <span className="attribution muted">
      <a href={OPEN_METEO_ATTRIBUTION.href} target="_blank" rel="noopener noreferrer">{OPEN_METEO_ATTRIBUTION.text}</a>
    </span>
  );
}

export function WeatherChip({ weather }: { weather: WeatherSignal | null | undefined }) {
  if (weather === undefined) return <div className="card weather-chip" aria-busy="true"><span className="muted">Checking pickup weather…</span></div>;
  if (weather === null || weather.condition === 'unknown') {
    return (
      <div className="card weather-chip">
        <span><strong>Pickup weather:</strong> unavailable right now. We use the standard pickup estimate.</span>
      </div>
    );
  }
  return (
    <div className="card weather-chip" aria-live="polite">
      <span>
        <strong>Pickup weather, Boca Raton </strong><span className="muted">(prototype location)</span>:{' '}
        <span className={`condition condition-${weather.condition}`}>{LABEL[weather.condition]}</span>
        {weather.feelsLikeF !== null ? `, feels like ${Math.round(weather.feelsLikeF)}°F` : ''}.
      </span>
      <span>{weather.summary}{weather.etaBufferMin > 0 ? ` Pickup estimate +${weather.etaBufferMin} min.` : ''}{weather.stale ? ' (last known forecast)' : ''}</span>
      <Attribution />
    </div>
  );
}
