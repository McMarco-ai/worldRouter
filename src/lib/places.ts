import countriesGeo from '../data/countries.geo.json';
import { CITIES, EXTRA_COUNTRIES, cityById, type City } from '../data/cities';
import { CONTINENTS, continentById, continentByName, type Continent } from '../data/continents';
import { slugify } from './affiliates';

export interface CountryFeature {
  type: 'Feature';
  properties: { id: string; iso2: string; name: string; continent: string };
  geometry: { type: 'Polygon' | 'MultiPolygon'; coordinates: number[][][] | number[][][][] };
}

export interface CountryInfo {
  id: string;
  iso2: string;
  name: string;
  continent: Continent;
  lat: number;
  lng: number;
  altitude: number;
  feature?: CountryFeature;
}

export type PlaceKind = 'city' | 'country' | 'continent';

/** Anything the visitor can select: a city, a country or a continent. */
export interface Place {
  kind: PlaceKind;
  /** Hash route for this place, e.g. "city/paris". */
  route: string;
  name: string;
  /** Text sent to activity and hotel partners. */
  query: string;
  country?: CountryInfo;
  continent?: Continent;
  lat: number;
  lng: number;
  altitude: number;
  /** IATA code for flights, when the place has one. */
  iata?: string;
  /** Featured cities inside this place (or nearby, for a city). */
  cities: City[];
}

export const COUNTRY_FEATURES = (countriesGeo as { features: CountryFeature[] }).features;

/* ── Countries ────────────────────────────────────────────────────────────── */

const countries = new Map<string, CountryInfo>();

for (const f of COUNTRY_FEATURES) {
  const continent = continentByName.get(f.properties.continent) ?? CONTINENTS[0];
  const { lat, lng, span } = mainRingCenter(f);
  countries.set(f.properties.id, {
    id: f.properties.id,
    iso2: f.properties.iso2,
    name: f.properties.name,
    continent,
    lat,
    lng,
    altitude: clamp(0.35 + span / 30, 0.75, 2.3),
    feature: f,
  });
}

for (const [iso2, extra] of Object.entries(EXTRA_COUNTRIES)) {
  if (countries.has(iso2)) continue;
  const city = CITIES.find((c) => c.country === iso2);
  countries.set(iso2, {
    id: iso2,
    iso2,
    name: extra.name,
    continent: continentByName.get(extra.continent) ?? CONTINENTS[0],
    lat: city?.lat ?? 0,
    lng: city?.lng ?? 0,
    altitude: 0.7,
  });
}

/** Center and size of the country's largest landmass, used to aim the camera. */
function mainRingCenter(f: CountryFeature) {
  const polys = (f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates) as number[][][][];
  let best: number[][] = polys[0][0];
  let bestArea = -1;
  for (const poly of polys) {
    const ring = poly[0];
    const xs = ring.map((p) => p[0]);
    const ys = ring.map((p) => p[1]);
    const area = (Math.max(...xs) - Math.min(...xs)) * (Math.max(...ys) - Math.min(...ys));
    if (area > bestArea) {
      bestArea = area;
      best = ring;
    }
  }
  const xs = best.map((p) => p[0]);
  const ys = best.map((p) => p[1]);
  const minX = Math.min(...xs), maxX = Math.max(...xs);
  const minY = Math.min(...ys), maxY = Math.max(...ys);
  return { lng: (minX + maxX) / 2, lat: (minY + maxY) / 2, span: Math.max(maxX - minX, maxY - minY) };
}

function clamp(n: number, min: number, max: number) {
  return Math.min(max, Math.max(min, n));
}

export function getCountry(id: string): CountryInfo | undefined {
  return countries.get(id) ?? countries.get(id.toUpperCase());
}

export function allCountries(): CountryInfo[] {
  return [...countries.values()];
}

export function countryOfCity(city: City): CountryInfo | undefined {
  return countries.get(city.country);
}

export function citiesInCountry(iso2: string): City[] {
  return CITIES.filter((c) => c.country === iso2).sort(byTier);
}

export function citiesInContinent(continentName: string): City[] {
  return CITIES.filter((c) => countryOfCity(c)?.continent.name === continentName).sort(byTier);
}

const byTier = (a: City, b: City) => a.tier - b.tier;

/* ── Places ───────────────────────────────────────────────────────────────── */

export function cityPlace(city: City): Place {
  const country = countryOfCity(city);
  return {
    kind: 'city',
    route: `city/${city.id}`,
    name: city.name,
    query: city.query ?? (country ? `${city.name}, ${country.name}` : city.name),
    country,
    continent: country?.continent,
    lat: city.lat,
    lng: city.lng,
    altitude: 0.55,
    iata: city.iata,
    cities: country ? citiesInCountry(country.iso2).filter((c) => c.id !== city.id) : [],
  };
}

export function countryPlace(country: CountryInfo): Place {
  const cities = country.iso2 ? citiesInCountry(country.iso2) : [];
  return {
    kind: 'country',
    route: `country/${country.id}`,
    name: country.name,
    query: country.name,
    country,
    continent: country.continent,
    lat: country.lat,
    lng: country.lng,
    altitude: country.altitude,
    iata: cities[0]?.iata,
    cities,
  };
}

export function continentPlace(continent: Continent): Place {
  return {
    kind: 'continent',
    route: `continent/${continent.id}`,
    name: continent.name,
    query: continent.name,
    continent,
    lat: continent.lat,
    lng: continent.lng,
    altitude: continent.altitude,
    cities: citiesInContinent(continent.name),
  };
}

/** Any city in the world, from place autocomplete, even if it is not featured. */
export interface RemoteCity {
  name: string;
  countryCode: string;
  countryName?: string;
  lat: number;
  lng: number;
  iata?: string;
}

export function remoteCityPlace(r: RemoteCity): Place {
  const featured = r.iata ? findFeaturedCity(r) : undefined;
  if (featured) return cityPlace(featured);
  const country = getCountry(r.countryCode);
  const countryName = country?.name ?? r.countryName;
  const params = new URLSearchParams({
    name: r.name,
    cc: r.countryCode,
    lat: r.lat.toFixed(4),
    lng: r.lng.toFixed(4),
  });
  if (r.iata) params.set('iata', r.iata);
  if (countryName) params.set('cn', countryName);
  return {
    kind: 'city',
    route: `place/${slugify(r.name)}?${params}`,
    name: r.name,
    query: countryName ? `${r.name}, ${countryName}` : r.name,
    country,
    continent: country?.continent,
    lat: r.lat,
    lng: r.lng,
    altitude: 0.55,
    iata: r.iata,
    cities: country?.iso2 ? citiesInCountry(country.iso2) : [],
  };
}

function findFeaturedCity(r: RemoteCity): City | undefined {
  return CITIES.find(
    (c) => c.iata === r.iata && c.country === r.countryCode && slugify(c.name) === slugify(r.name),
  );
}

/** Turns a hash route back into a place. */
export function placeFromRoute(route: string): Place | undefined {
  const [path, qs] = route.split('?');
  const [kind, id] = path.split('/');
  if (kind === 'city') {
    const city = cityById.get(id);
    return city && cityPlace(city);
  }
  if (kind === 'country') {
    const country = getCountry(id);
    return country && countryPlace(country);
  }
  if (kind === 'continent') {
    const continent = continentById.get(id);
    return continent && continentPlace(continent);
  }
  if (kind === 'place' && qs) {
    const p = new URLSearchParams(qs);
    const lat = Number(p.get('lat'));
    const lng = Number(p.get('lng'));
    const name = p.get('name');
    if (!name || !Number.isFinite(lat) || !Number.isFinite(lng)) return undefined;
    return remoteCityPlace({
      name,
      countryCode: p.get('cc') ?? '',
      countryName: p.get('cn') ?? undefined,
      lat,
      lng,
      iata: p.get('iata') ?? undefined,
    });
  }
  return undefined;
}

/* ── Local search ─────────────────────────────────────────────────────────── */

export interface LocalResult {
  place: () => Place;
  label: string;
  detail: string;
  kind: PlaceKind;
  iso2?: string;
  iata?: string;
  score: number;
}

export const normalize = (s: string) =>
  s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

interface IndexEntry extends Omit<LocalResult, 'score'> {
  terms: string[];
  boost: number;
}

let index: IndexEntry[] | null = null;

function buildIndex(): IndexEntry[] {
  const entries: IndexEntry[] = [];
  for (const c of CONTINENTS) {
    entries.push({
      kind: 'continent',
      label: c.name,
      detail: 'Continent',
      terms: [normalize(c.name)],
      boost: 3,
      place: () => continentPlace(c),
    });
  }
  for (const country of countries.values()) {
    entries.push({
      kind: 'country',
      label: country.name,
      detail: `Country · ${country.continent.name}`,
      iso2: country.iso2,
      terms: [normalize(country.name), normalize(country.id)],
      boost: 2,
      place: () => countryPlace(country),
    });
  }
  for (const city of CITIES) {
    const country = countryOfCity(city);
    entries.push({
      kind: 'city',
      label: city.name,
      detail: country ? `${country.name} · ${country.continent.name}` : '',
      iso2: city.country,
      iata: city.iata,
      terms: [normalize(city.name), ...(city.aliases ?? []).map(normalize)],
      boost: 4 - city.tier,
      place: () => cityPlace(city),
    });
  }
  return entries;
}

export function searchLocal(term: string, limit = 7): LocalResult[] {
  const q = normalize(term);
  if (!q) return [];
  index ??= buildIndex();
  const results: LocalResult[] = [];
  for (const e of index) {
    let best = 0;
    for (const t of e.terms) {
      if (t === q) best = Math.max(best, 100);
      else if (t.startsWith(q)) best = Math.max(best, 70);
      else if (t.split(' ').some((w) => w.startsWith(q))) best = Math.max(best, 50);
      else if (q.length >= 3 && t.includes(q)) best = Math.max(best, 25);
    }
    if (best > 0) results.push({ ...e, score: best + e.boost });
  }
  return results.sort((a, b) => b.score - a.score || a.label.localeCompare(b.label)).slice(0, limit);
}

export function flagUrl(iso2: string | undefined): string | undefined {
  return iso2 && /^[A-Z]{2}$/.test(iso2) ? `https://flagcdn.com/${iso2.toLowerCase()}.svg` : undefined;
}
