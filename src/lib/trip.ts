/**
 * The visitor's trip details: dates, travellers and home airport. They are
 * shared by the hotel and flight forms and remembered between visits, so
 * clicking around the globe never makes anyone re-enter them.
 */

export interface Airport {
  code: string;
  label: string;
  lat?: number;
  lng?: number;
}

export interface Trip {
  start: string; // YYYY-MM-DD
  end: string; // YYYY-MM-DD
  oneWay: boolean;
  adults: number;
  children: number;
  infants: number;
  rooms: number;
  origin: Airport | null;
}

const KEY = 'worldrouter.trip.v1';

export function isoDate(d: Date): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

export function addDays(iso: string, days: number): string {
  const [y, m, d] = iso.split('-').map(Number);
  return isoDate(new Date(y, m - 1, d + days));
}

export function today(): string {
  return isoDate(new Date());
}

export function nightsBetween(a: string, b: string): number {
  const [y1, m1, d1] = a.split('-').map(Number);
  const [y2, m2, d2] = b.split('-').map(Number);
  return Math.round((Date.UTC(y2, m2 - 1, d2) - Date.UTC(y1, m1 - 1, d1)) / 86_400_000);
}

function defaults(): Trip {
  const start = addDays(today(), 30);
  return { start, end: addDays(start, 5), oneWay: false, adults: 2, children: 0, infants: 0, rooms: 1, origin: null };
}

function load(): Trip {
  const base = defaults();
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Partial<Trip> | null;
    if (!saved) return base;
    const trip = { ...base, ...saved };
    // Dates in the past are useless: fall back to the default window.
    if (!trip.start || trip.start < today()) {
      trip.start = base.start;
      trip.end = base.end;
    }
    if (!trip.end || trip.end <= trip.start) trip.end = addDays(trip.start, 5);
    return trip;
  } catch {
    return base;
  }
}

let trip = load();
const listeners = new Set<(t: Trip) => void>();

export function getTrip(): Trip {
  return trip;
}

export function updateTrip(patch: Partial<Trip>) {
  trip = { ...trip, ...patch };
  if (trip.end <= trip.start) trip.end = addDays(trip.start, 1);
  trip.adults = Math.max(1, trip.adults);
  trip.infants = Math.min(trip.infants, trip.adults);
  trip.rooms = Math.max(1, Math.min(trip.rooms, trip.adults));
  try {
    localStorage.setItem(KEY, JSON.stringify(trip));
  } catch {
    /* private mode: keep it in memory only */
  }
  listeners.forEach((fn) => fn(trip));
}

export function onTripChange(fn: (t: Trip) => void): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}
