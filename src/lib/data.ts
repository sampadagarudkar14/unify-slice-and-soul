// Menu and weather loaders with small in-memory caches.
import { useEffect, useState } from 'react';
import type { Menu, WeatherSignal } from '../shared/types';

let menuPromise: Promise<Menu> | null = null;
export function loadMenu(): Promise<Menu> {
  menuPromise ??= fetch('/menu.json', { headers: { Accept: 'application/json' } }).then((r) => {
    if (!r.ok) throw new Error('menu_unavailable');
    return r.json() as Promise<Menu>;
  }).catch((e) => { menuPromise = null; throw e; });
  return menuPromise;
}

export function useMenu() {
  const [menu, setMenu] = useState<Menu | null>(null);
  const [error, setError] = useState(false);
  useEffect(() => { loadMenu().then(setMenu, () => setError(true)); }, []);
  return { menu, error };
}

let weatherPromise: Promise<WeatherSignal | null> | null = null;
let weatherAt = 0;
export function loadWeather(): Promise<WeatherSignal | null> {
  if (!weatherPromise || Date.now() - weatherAt > 5 * 60 * 1000) {
    weatherAt = Date.now();
    weatherPromise = fetch('/api/weather', { headers: { Accept: 'application/json' } })
      .then((r) => (r.ok ? (r.json() as Promise<WeatherSignal>) : null))
      .catch(() => null);
  }
  return weatherPromise;
}

export function useWeather() {
  const [weather, setWeather] = useState<WeatherSignal | null | undefined>(undefined);
  useEffect(() => { loadWeather().then(setWeather); }, []);
  return weather; // undefined = loading, null = unavailable
}

export function useOnline() {
  const [online, setOnline] = useState(() => navigator.onLine);
  useEffect(() => {
    const on = () => setOnline(true);
    const off = () => setOnline(false);
    window.addEventListener('online', on);
    window.addEventListener('offline', off);
    return () => { window.removeEventListener('online', on); window.removeEventListener('offline', off); };
  }, []);
  return online;
}
