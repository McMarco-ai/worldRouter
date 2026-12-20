import { config } from '../config';

/** A city or airport from Travelpayouts' public place autocomplete. */
export interface RemotePlace {
  type: 'city' | 'airport';
  code: string;
  name: string;
  countryCode: string;
  countryName: string;
  cityName?: string;
  lat: number;
  lng: number;
}

interface RawPlace {
  type: string;
  code: string;
  name: string;
  country_code: string;
  country_name: string;
  city_name?: string;
  coordinates?: { lat: number; lon: number };
}

const cache = new Map<string, RemotePlace[]>();

/**
 * Looks up cities (and optionally airports) anywhere in the world. Needs no
 * API key. Returns [] instead of throwing when offline or rate limited.
 */
export async function autocompletePlaces(
  term: string,
  { airports = false, signal }: { airports?: boolean; signal?: AbortSignal } = {},
): Promise<RemotePlace[]> {
  const q = term.trim();
  if (q.length < 2) return [];
  const key = `${airports}|${q.toLowerCase()}`;
  const hit = cache.get(key);
  if (hit) return hit;

  const url = new URL('https://autocomplete.travelpayouts.com/places2');
  url.searchParams.set('term', q);
  url.searchParams.set('locale', config.travelpayouts.locale);
  url.searchParams.append('types[]', 'city');
  if (airports) url.searchParams.append('types[]', 'airport');

  try {
    const res = await fetch(url, { signal });
    if (!res.ok) return [];
    const raw = (await res.json()) as RawPlace[];
    const places = raw
      .filter((p) => p.coordinates && p.code && (p.type === 'city' || p.type === 'airport'))
      .map<RemotePlace>((p) => ({
        type: p.type as RemotePlace['type'],
        code: p.code,
        name: p.name,
        countryCode: p.country_code,
        countryName: p.country_name,
        cityName: p.city_name,
        lat: p.coordinates!.lat,
        lng: p.coordinates!.lon,
      }));
    cache.set(key, places);
    return places;
  } catch {
    return [];
  }
}

export function debounce<A extends unknown[]>(fn: (...args: A) => void, ms: number) {
  let t: ReturnType<typeof setTimeout> | undefined;
  return (...args: A) => {
    clearTimeout(t);
    t = setTimeout(() => fn(...args), ms);
  };
}
