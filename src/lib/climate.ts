import { CLIMATE } from '../data/climate';

/**
 * Monthly climate averages per city (src/data/climate.ts) and a simple
 * "best time to visit" reading of them: pleasant daytime highs and little rain.
 */

export const MONTHS_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export interface Climate {
  /** Average daily high per month, °C. */
  hi: number[];
  /** Average daily low per month, °C. */
  lo: number[];
  /** Average rainfall per month, mm. */
  rain: number[];
}

export function climateFor(cityId: string): Climate | undefined {
  const c = CLIMATE[cityId];
  return c ? { hi: c[0], lo: c[1], rain: c[2] } : undefined;
}

/** How pleasant a month is for sightseeing, 0–1: comfortable daytime highs and little rain. */
export function monthScore(hi: number, rain: number) {
  const temp = hi >= 18 && hi <= 29.5 ? 1 : hi >= 14 && hi <= 32 ? 0.65 : hi >= 10 && hi <= 35 ? 0.3 : 0.05;
  const wet = rain < 60 ? 1 : rain < 120 ? 0.85 : rain < 200 ? 0.6 : 0.35;
  return temp * wet;
}

/** Month indexes (0–11) that are the most pleasant for sightseeing. */
export function bestMonths(c: Climate): number[] {
  const scores = c.hi.map((hi, i) => monthScore(hi, c.rain[i]));
  const top = Math.max(...scores);
  return scores.map((s, i) => (s >= top * 0.8 ? i : -1)).filter((i) => i >= 0);
}

/** [4,5,6,7,8] → "May–Sep"; wraps over the new year ("Nov–Mar"). */
export function monthRanges(months: number[]): string {
  if (!months.length) return '';
  if (months.length === 12) return 'all year';
  const set = new Set(months);
  // Start each run at a month whose previous month is not included.
  const runs: [number, number][] = [];
  for (const m of months) {
    if (set.has((m + 11) % 12)) continue;
    let end = m;
    while (set.has((end + 1) % 12)) end = (end + 1) % 12;
    runs.push([m, end]);
  }
  const text = runs.map(([a, b]) => (a === b ? MONTHS_SHORT[a] : `${MONTHS_SHORT[a]}–${MONTHS_SHORT[b]}`));
  return text.length <= 1 ? text.join('') : `${text.slice(0, -1).join(', ')} and ${text[text.length - 1]}`;
}
