export interface Continent {
  id: string;
  /** Must match the continent names in countries.geo.json (Natural Earth). */
  name: string;
  lat: number;
  lng: number;
  altitude: number;
  /** Tint used when the globe is in "continents" mode. */
  color: string;
}

export const CONTINENTS: Continent[] = [
  { id: 'europe', name: 'Europe', lat: 50, lng: 14, altitude: 1.5, color: '#7aa2ff' },
  { id: 'asia', name: 'Asia', lat: 32, lng: 92, altitude: 2.2, color: '#f6b35e' },
  { id: 'africa', name: 'Africa', lat: 4, lng: 19, altitude: 2.0, color: '#ef7f5b' },
  { id: 'north-america', name: 'North America', lat: 40, lng: -98, altitude: 2.0, color: '#5fd4b0' },
  { id: 'south-america', name: 'South America', lat: -17, lng: -60, altitude: 2.0, color: '#b38cff' },
  { id: 'oceania', name: 'Oceania', lat: -24, lng: 148, altitude: 1.9, color: '#5ec8ef' },
  { id: 'antarctica', name: 'Antarctica', lat: -78, lng: 10, altitude: 2.2, color: '#c9d6ea' },
];

export const continentByName = new Map(CONTINENTS.map((c) => [c.name, c]));
export const continentById = new Map(CONTINENTS.map((c) => [c.id, c]));
