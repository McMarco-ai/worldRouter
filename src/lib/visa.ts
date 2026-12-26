import { VISA_DESTINATIONS, VISA_NAMES, VISA_PASSPORTS, VISA_SOURCES, VISA_TABLE, VISA_UPDATED } from '../data/visa';

/**
 * Reading the visa table (src/data/visa.ts). Kept apart from the rest of the
 * app so the browser only downloads the table when someone opens the visa map.
 */

export type VisaGroup = 'free' | 'eta' | 'easy' | 'required' | 'blocked' | 'home' | 'unknown';

export interface VisaEntry {
  group: VisaGroup;
  /** Short label, e.g. "Visa-free" or "e-Visa". */
  label: string;
  /** Allowed stay in days, when known. */
  days?: number;
}

export const VISA_GROUPS: { id: VisaGroup; label: string; color: string }[] = [
  { id: 'free', label: 'Visa-free', color: '#3ecf8e' },
  { id: 'eta', label: 'Travel authorisation', color: '#7fd6c2' },
  { id: 'easy', label: 'e-Visa or on arrival', color: '#f5b942' },
  { id: 'required', label: 'Visa required', color: '#ff6b6b' },
  { id: 'blocked', label: 'Permit or no entry', color: '#8a8fa8' },
];

export const visaColor = (g: VisaGroup) => VISA_GROUPS.find((x) => x.id === g)?.color;

const LETTERS: Record<string, { group: VisaGroup; label: string }> = {
  F: { group: 'free', label: 'Visa-free' },
  T: { group: 'eta', label: 'Travel authorisation (ETA)' },
  E: { group: 'easy', label: 'e-Visa' },
  A: { group: 'easy', label: 'Visa on arrival' },
  a: { group: 'easy', label: 'Visa on arrival or e-Visa' },
  R: { group: 'required', label: 'Visa required' },
  P: { group: 'blocked', label: 'Special permit' },
  N: { group: 'blocked', label: 'No admission' },
  '-': { group: 'home', label: 'Your passport' },
  '?': { group: 'unknown', label: 'No data' },
};

const destIndex = new Map(VISA_DESTINATIONS.map((d, i) => [d, i]));

export const visaUpdated = VISA_UPDATED;
export const visaPassports = VISA_PASSPORTS;
export const visaName = (iso2: string) => VISA_NAMES[iso2] ?? iso2;
export const visaSource = (passport: string) => VISA_SOURCES[passport];

/** What a holder of `passport` needs to visit `destination` (both ISO 3166 alpha-2). */
export function visaFor(passport: string, destination: string): VisaEntry | undefined {
  const row = VISA_TABLE[passport];
  const i = destIndex.get(destination);
  if (!row || i === undefined) return undefined;
  const code = row.slice(i * 3, i * 3 + 3);
  const meta = LETTERS[code[0]] ?? LETTERS['?'];
  const days = parseInt(code.slice(1), 36) || undefined;
  return { ...meta, days };
}

/** Every destination for a passport, grouped. */
export function visaSummary(passport: string) {
  const groups = new Map<VisaGroup, { iso2: string; entry: VisaEntry }[]>();
  for (const d of VISA_DESTINATIONS) {
    const entry = visaFor(passport, d);
    if (!entry || entry.group === 'home' || entry.group === 'unknown') continue;
    if (!groups.has(entry.group)) groups.set(entry.group, []);
    groups.get(entry.group)!.push({ iso2: d, entry });
  }
  for (const list of groups.values()) list.sort((a, b) => visaName(a.iso2).localeCompare(visaName(b.iso2)));
  return groups;
}

/** "Visa-free · 90 days" */
export function visaText(e: VisaEntry) {
  return e.days && e.group !== 'required' && e.group !== 'blocked' ? `${e.label} · ${e.days} days` : e.label;
}

/** The passport the visitor picked last time, else a guess from the browser language. */
export function preferredPassport(): string {
  try {
    const saved = localStorage.getItem('wr-passport');
    if (saved && VISA_TABLE[saved]) return saved;
  } catch {
    /* storage blocked */
  }
  for (const lang of navigator.languages ?? [navigator.language]) {
    const region = lang.split('-')[1]?.toUpperCase();
    if (region && VISA_TABLE[region]) return region;
  }
  return 'US';
}

export function savePassport(iso2: string) {
  try {
    localStorage.setItem('wr-passport', iso2);
  } catch {
    /* storage blocked */
  }
}
