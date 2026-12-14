// Types shared by the browser app and the Netlify Functions.
export type Category = 'pizza' | 'sides' | 'salads' | 'desserts' | 'drinks';
export type Mood = 'cozy' | 'hot' | 'cool' | 'mild';
export type WeatherCondition = 'normal' | 'wet' | 'severe' | 'hazard' | 'unknown';

export interface MenuItem {
  id: string;
  name: string;
  description: string;
  category: Category;
  priceCents: number;
  tags: string[];
  allergens: string[];
  moods: Mood[];
  available?: boolean;
}

export interface Menu {
  version: string;
  currency: 'USD';
  store: { name: string; city: string; prototype: boolean; note: string };
  categories: { id: Category; name: string }[];
  items: MenuItem[];
}

export interface Attribution { text: string; href: string }

export const OPEN_METEO_ATTRIBUTION: Attribution = Object.freeze({
  text: 'Weather data by Open-Meteo.com',
  href: 'https://open-meteo.com/',
});

export interface WeatherHour {
  time: string;            // local "YYYY-MM-DDTHH:MM"
  code: number;
  precipProbability: number;
  gustMph: number;
  feelsLikeF: number;
  condition: WeatherCondition;
  bufferMin: number;
}

export interface WeatherSignal {
  store: { id: string; name: string; latitude: number; longitude: number; prototype: true };
  condition: WeatherCondition;
  etaBufferMin: number;
  windy: boolean;
  promoMood: Mood | null;
  feelsLikeF: number | null;
  summary: string;
  reasons: string[];
  hours: WeatherHour[];
  fetchedAt: string | null;
  stale: boolean;
  source: 'open-meteo' | 'none';
  attribution: Attribution;
}

export interface Recommendation { id: string; reason: string }
export interface RecommendResponse {
  items: Recommendation[];
  source: 'ai' | 'rules';
  mood: Mood | null;
  personalized: boolean;
  notice?: string;
}
