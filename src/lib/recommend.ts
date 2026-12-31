import { CITIES, type City } from '../data/cities';
import { CITY_COST_FACTOR, DAILY_COST, DEFAULT_DAILY_COST } from '../data/costs';
import { guideFor } from '../data/guides';
import { climateFor, monthScore } from './climate';
import type { VisaEntry } from './visa';

/**
 * The trip finder: given a budget and a few preferences, rank the featured
 * cities by how well they fit. Costs are estimates (src/data/costs.ts plus a
 * distance-based flight fare), good for comparing places, not for quoting.
 */

export type Interest = 'beach' | 'culture' | 'nature' | 'food' | 'nightlife';
export type Weather = 'any' | 'warm' | 'mild' | 'cool';
export type Style = 'budget' | 'mid' | 'comfort';

export const INTERESTS: { id: Interest; label: string }[] = [
  { id: 'beach', label: 'Beaches' },
  { id: 'culture', label: 'Culture & history' },
  { id: 'nature', label: 'Nature & hiking' },
  { id: 'food', label: 'Food & wine' },
  { id: 'nightlife', label: 'Nightlife' },
];

export const WEATHER: { id: Weather; label: string }[] = [
  { id: 'any', label: 'Any' },
  { id: 'warm', label: 'Hot' },
  { id: 'mild', label: 'Mild' },
  { id: 'cool', label: 'Cool' },
];

export const STYLES: { id: Style; label: string; factor: number }[] = [
  { id: 'budget', label: 'Budget', factor: 0.55 },
  { id: 'mid', label: 'Mid-range', factor: 1 },
  { id: 'comfort', label: 'Comfort', factor: 1.9 },
];

export interface FinderInput {
  /** Total budget per person, USD, flights included. */
  budget: number;
  days: number;
  /** 0–11. */
  month: number;
  style: Style;
  interests: Interest[];
  weather: Weather;
  /** Where the trip starts; without it flights are left out of the estimate. */
  origin: { lat: number; lng: number } | null;
  /** Leave out destinations that need a visa arranged in advance. */
  easyVisaOnly: boolean;
  /** What the visitor's passport needs for a country; undefined when unknown. */
  visa?: (iso2: string) => VisaEntry | undefined;
}

export interface Pick {
  city: City;
  /** 0–100. */
  score: number;
  total: number;
  flight: number;
  daily: number;
  /** Average daytime high that month, °C. */
  high?: number;
  rain?: number;
  visa?: VisaEntry;
  matched: Interest[];
  /** Over budget by at most 10%: shown, but flagged. */
  stretch: boolean;
}

/* ── Interests, read from each city's guide text ── */

const KEYWORDS: Record<Interest, RegExp> = {
  beach: /\b(beach|beaches|coast|coastal|cove|coves|island|islands|snorkel\w*|div(e|ing)|lagoon|surf\w*|reef|seaside|bay|turquoise)\b/gi,
  culture: /\b(museum|museums|cathedral|palace|temple|temples|ancient|ruins|histor\w*|gallery|galleries|old town|medieval|unesco|basilica|mosque|castle|fortress|monaster\w*|art)\b/gi,
  nature: /\b(hik\w*|national park|mountain\w*|volcan\w*|waterfall\w*|forest\w*|glacier\w*|safari|wildlife|lakes?|canyon|fjords?|trek\w*|peaks?|valley|desert|whales?|jungle|rainforest)\b/gi,
  food: /\b(food|foodie|wine\w*|tapas|markets?|cooking|street food|cuisine|gastronom\w*|restaurants?|seafood|tasting|vineyards?|cafés?|pasta|paella|sushi)\b/gi,
  nightlife: /\b(nightlife|clubs?|clubbing|bars?|party|parties|live music|nights|cocktails?|casinos?|jazz|pubs?)\b/gi,
};

const tagCache = new Map<string, Record<Interest, number>>();

/** How strongly a city fits each interest, 0–1. */
export function cityTags(city: City): Record<Interest, number> {
  const cached = tagCache.get(city.id);
  if (cached) return cached;
  const g = guideFor(city.id);
  const text = g ? `${g.blurb} ${g.sights.join('. ')} ${g.summary ?? ''}` : '';
  const tags = {} as Record<Interest, number>;
  for (const k of Object.keys(KEYWORDS) as Interest[]) {
    const hits = text.match(KEYWORDS[k])?.length ?? 0;
    tags[k] = Math.min(1, hits / 3);
  }
  tagCache.set(city.id, tags);
  return tags;
}

/* ── Costs ── */

export function dailyCost(city: City, style: Style): number {
  const base = (DAILY_COST[city.country] ?? DEFAULT_DAILY_COST) * (CITY_COST_FACTOR[city.id] ?? 1);
  return base * (STYLES.find((s) => s.id === style)?.factor ?? 1);
}

export function distanceKm(a: { lat: number; lng: number }, b: { lat: number; lng: number }): number {
  const rad = Math.PI / 180;
  const dLat = (b.lat - a.lat) * rad;
  const dLng = (b.lng - a.lng) * rad;
  const s = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLng / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.sqrt(s));
}

/**
 * A typical economy return fare per person, from distance alone. Short hops
 * cost more per km than long-haul; under ~150 km people go overland.
 */
export function flightEstimate(km: number, style: Style): number {
  if (km < 150) return 0;
  const fare = km < 3000 ? 80 + 0.11 * km : 250 + 0.055 * km;
  return fare * (style === 'comfort' ? 1.3 : style === 'budget' ? 0.85 : 1);
}

/* ── Weather ── */

function weatherFit(hi: number, rain: number, pref: Weather): number {
  const pleasant = monthScore(hi, rain);
  if (pref === 'any') return pleasant;
  const wet = rain < 80 ? 1 : rain < 150 ? 0.75 : 0.45;
  const temp =
    pref === 'warm'
      ? hi >= 26 ? 1 : hi >= 23 ? 0.7 : hi >= 20 ? 0.35 : 0.05
      : pref === 'mild'
        ? hi >= 17 && hi <= 25 ? 1 : hi >= 13 && hi <= 28 ? 0.55 : 0.15
        : hi <= 14 ? 1 : hi <= 18 ? 0.6 : 0.15;
  return temp * wet;
}

/* ── Ranking ── */

function visaFit(v: VisaEntry | undefined): number {
  if (!v) return 0.6;
  return v.group === 'home' || v.group === 'free' ? 1 : v.group === 'eta' ? 0.9 : v.group === 'easy' ? 0.65 : 0.2;
}

export function recommend(input: FinderInput, limit = 12): { picks: Pick[]; cheapest: number } {
  const picks: Pick[] = [];
  let cheapest = Infinity;

  for (const city of CITIES) {
    const visa = input.visa?.(city.country);
    if (visa?.group === 'blocked') continue;
    if (input.easyVisaOnly && visa?.group === 'required') continue;

    const daily = dailyCost(city, input.style);
    const flight = input.origin ? flightEstimate(distanceKm(input.origin, city), input.style) : 0;
    const total = flight + daily * input.days;
    cheapest = Math.min(cheapest, total);
    if (total > input.budget * 1.1) continue;

    const c = climateFor(city.id);
    const high = c?.hi[input.month];
    const rain = c?.rain[input.month];
    const weather = high !== undefined && rain !== undefined ? weatherFit(high, rain, input.weather) : 0.5;
    if (input.weather !== 'any' && weather < 0.2) continue;

    const tags = cityTags(city);
    const matched = input.interests.filter((i) => tags[i] >= 0.34);
    const interest = input.interests.length
      ? input.interests.reduce((sum, i) => sum + tags[i], 0) / input.interests.length
      : 0.5;
    if (input.interests.length && !matched.length) continue;

    // Some money left over is good; far under budget means the trip could be better elsewhere.
    const share = total / input.budget;
    const value = share > 1 ? 0.2 : share > 0.55 ? 1 : 0.6 + share * 0.7;
    const fame = city.tier === 1 ? 1 : city.tier === 2 ? 0.75 : 0.55;

    const score = 0.38 * interest + 0.27 * weather + 0.13 * visaFit(visa) + 0.14 * value + 0.08 * fame;
    picks.push({
      city,
      score: Math.round(score * 100),
      total,
      flight,
      daily,
      high,
      rain,
      visa,
      matched,
      stretch: total > input.budget,
    });
  }

  picks.sort((a, b) => Number(a.stretch) - Number(b.stretch) || b.score - a.score);

  // Variety: at most two picks per country near the top.
  const perCountry = new Map<string, number>();
  const varied: Pick[] = [];
  const rest: Pick[] = [];
  for (const p of picks) {
    const n = perCountry.get(p.city.country) ?? 0;
    if (n < 2) {
      varied.push(p);
      perCountry.set(p.city.country, n + 1);
    } else rest.push(p);
  }
  return { picks: [...varied, ...rest].slice(0, limit), cheapest: Number.isFinite(cheapest) ? cheapest : 0 };
}
