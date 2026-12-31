import { CITIES } from '../data/cities';
import { h } from '../lib/dom';
import { MONTHS_SHORT } from '../lib/climate';
import { countryOfCity, flagUrl } from '../lib/places';
import {
  INTERESTS,
  STYLES,
  WEATHER,
  recommend,
  type FinderInput,
  type Interest,
  type Pick,
  type Style,
  type Weather,
} from '../lib/recommend';
import { getTrip, nightsBetween, updateTrip } from '../lib/trip';
import type { City } from '../data/cities';
import type { GlobeController } from './globe';
import { placeInput } from './placeInput';

/**
 * Trip finder (#/finder): budget, trip length, month, home airport, passport
 * and interests in; a ranked list of destinations out, also shown on the globe.
 * The form is built once; only the results are redrawn as the visitor types.
 */

interface Prefs {
  budget: number;
  days: number;
  month: number;
  style: Style;
  weather: Weather;
  interests: Interest[];
  easyVisaOnly: boolean;
}

interface Deps {
  withGlobe(fn: (g: GlobeController) => void): void;
  onCity(city: City): void;
}

const STORE = 'wr-finder';
const PICK_COLOR = '#ff8a5c';
const MONTHS_LONG = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const money = (n: number) => `$${Math.round(n / 10) * 10 >= 1000 ? (Math.round(n / 10) * 10).toLocaleString('en-US') : Math.round(n / 10) * 10}`;

function defaults(): Prefs {
  const t = getTrip();
  const nights = nightsBetween(t.start, t.end);
  return {
    budget: 1500,
    days: Math.max(2, Math.min(30, nights || 7)),
    month: Number(t.start.slice(5, 7)) - 1,
    style: 'mid',
    weather: 'any',
    interests: [],
    easyVisaOnly: false,
  };
}

function load(): Prefs {
  const base = defaults();
  try {
    const saved = JSON.parse(localStorage.getItem(STORE) ?? 'null') as Partial<Prefs> | null;
    return saved ? { ...base, ...saved } : base;
  } catch {
    return base;
  }
}

const cityByIata = (code: string) => CITIES.find((c) => c.iata === code);
const clamp = (n: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, n));

export function createFinder(deps: Deps) {
  let prefs = load();
  let visaLib: typeof import('../lib/visa') | null = null;
  let passport = 'US';
  let picks: Pick[] = [];

  function save() {
    try {
      localStorage.setItem(STORE, JSON.stringify(prefs));
    } catch {
      /* storage blocked */
    }
  }

  /** Reads a shared link: #/finder?b=1200&d=7&m=4&s=budget&w=warm&i=beach,food&v=1&p=PT&o=LIS */
  function applyQuery(query: string) {
    const q = new URLSearchParams(query);
    if (![...q.keys()].length) return;
    const num = (k: string) => (q.has(k) ? Number(q.get(k)) : NaN);
    if (num('b') > 0) prefs.budget = clamp(num('b'), 100, 100000);
    if (num('d') > 0) prefs.days = clamp(Math.round(num('d')), 1, 60);
    if (num('m') >= 1 && num('m') <= 12) prefs.month = Math.round(num('m')) - 1;
    const s = q.get('s');
    if (STYLES.some((x) => x.id === s)) prefs.style = s as Style;
    const w = q.get('w');
    if (WEATHER.some((x) => x.id === w)) prefs.weather = w as Weather;
    if (q.has('i')) prefs.interests = (q.get('i') ?? '').split(',').filter((i): i is Interest => INTERESTS.some((x) => x.id === i));
    if (q.has('v')) prefs.easyVisaOnly = q.get('v') === '1';
    const p = q.get('p')?.toUpperCase();
    if (p && visaLib?.visaName(p) !== p) passport = p;
    const o = q.get('o')?.toUpperCase();
    const city = o ? cityByIata(o) : undefined;
    if (city) updateTrip({ origin: { code: city.iata, label: city.name, lat: city.lat, lng: city.lng } });
    save();
  }

  function query(): string {
    const q = new URLSearchParams({ b: String(prefs.budget), d: String(prefs.days), m: String(prefs.month + 1), s: prefs.style, w: prefs.weather });
    if (prefs.interests.length) q.set('i', prefs.interests.join(','));
    if (prefs.easyVisaOnly) q.set('v', '1');
    q.set('p', passport);
    const o = getTrip().origin;
    if (o && cityByIata(o.code)) q.set('o', o.code);
    return q.toString();
  }

  /* ── Form ── */

  const results = h('div', { class: 'finder-results', 'aria-live': 'polite' });

  const budgetInput = h('input', {
    type: 'number',
    inputmode: 'numeric',
    min: 100,
    step: 50,
    value: String(prefs.budget),
    'aria-label': 'Budget per person in US dollars',
    oninput: () => {
      const v = Number(budgetInput.value);
      if (v >= 100) set({ budget: v });
    },
  });
  const daysInput = h('input', {
    type: 'number',
    inputmode: 'numeric',
    min: 1,
    max: 60,
    value: String(prefs.days),
    'aria-label': 'Trip length in days',
    oninput: () => {
      const v = Math.round(Number(daysInput.value));
      if (v >= 1 && v <= 60) set({ days: v });
    },
  });
  const monthSelect = h(
    'select',
    { 'aria-label': 'Month of travel', onchange: () => set({ month: Number(monthSelect.value) }) },
    MONTHS_LONG.map((m, i) => h('option', { value: String(i), selected: i === prefs.month }, m)),
  );

  const origin = placeInput({
    label: 'Flying from',
    placeholder: 'City or airport',
    value: getTrip().origin,
    onChange: (v) => {
      updateTrip({ origin: v });
      update();
    },
  });

  const passportSelect = h('select', {
    class: 'visa-select',
    'aria-label': 'Your passport',
    onchange: () => {
      passport = passportSelect.value;
      visaLib?.savePassport(passport);
      update();
    },
  });

  /** Redraws the toggle groups after the preferences change from outside (a shared link). */
  const redraws: (() => void)[] = [];
  function segmented<T extends string>(label: string, options: { id: T; label: string }[], get: () => T, onPick: (v: T) => void) {
    const wrap = h('div', { class: 'segmented small', role: 'radiogroup', 'aria-label': label });
    const draw = () =>
      wrap.replaceChildren(
        ...options.map((o) =>
          h(
            'button',
            {
              type: 'button',
              class: 'seg-btn',
              role: 'radio',
              'aria-checked': String(get() === o.id),
              onclick: () => {
                onPick(o.id);
                draw();
              },
            },
            o.label,
          ),
        ),
      );
    draw();
    redraws.push(draw);
    return wrap;
  }

  const interestWrap = h('div', { class: 'finder-chips', role: 'group', 'aria-label': 'Interests' });
  function drawInterests() {
    interestWrap.replaceChildren(
      ...INTERESTS.map((it) =>
        h(
          'button',
          {
            type: 'button',
            class: 'finder-chip',
            'aria-pressed': String(prefs.interests.includes(it.id)),
            onclick: () => {
              const on = prefs.interests.includes(it.id);
              set({ interests: on ? prefs.interests.filter((x) => x !== it.id) : [...prefs.interests, it.id] });
              drawInterests();
            },
          },
          it.label,
        ),
      ),
    );
  }
  drawInterests();

  const visaCheck = h('input', {
    type: 'checkbox',
    checked: prefs.easyVisaOnly,
    onchange: () => set({ easyVisaOnly: visaCheck.checked }),
  });

  const field = (label: string, control: HTMLElement, cls = '') =>
    h('label', { class: `finder-field ${cls}` }, h('span', null, label), control);

  const el = h(
    'div',
    { class: 'finder' },
    h(
      'div',
      { class: 'finder-grid' },
      field('Budget per person', h('span', { class: 'finder-money' }, h('b', null, '$'), budgetInput), 'wide'),
      field('Days', daysInput),
      field('Month', monthSelect),
    ),
    origin.el,
    field('Passport', passportSelect, 'finder-passport'),
    h('p', { class: 'finder-label' }, 'Travel style'),
    segmented('Travel style', STYLES, () => prefs.style, (v) => set({ style: v })),
    h('p', { class: 'finder-label' }, 'Weather'),
    segmented('Weather', WEATHER, () => prefs.weather, (v) => set({ weather: v })),
    h('p', { class: 'finder-label' }, 'I like'),
    interestWrap,
    h('label', { class: 'finder-check' }, visaCheck, h('span', null, 'Only places I can enter without arranging a visa')),
    results,
  );

  function set(patch: Partial<Prefs>) {
    prefs = { ...prefs, ...patch };
    save();
    update();
  }

  /* ── Results ── */

  let timer: ReturnType<typeof setTimeout> | undefined;
  function update() {
    clearTimeout(timer);
    timer = setTimeout(run, 120);
    // Keep the address shareable, but not while a destination is open over the finder.
    if (location.hash.startsWith('#/finder')) history.replaceState(null, '', `#/finder?${query()}`);
  }

  function run() {
    const o = getTrip().origin;
    const input: FinderInput = {
      ...prefs,
      origin: o && o.lat !== undefined && o.lng !== undefined ? { lat: o.lat, lng: o.lng } : null,
      visa: visaLib ? (iso2) => visaLib!.visaFor(passport, iso2) : undefined,
    };
    const out = recommend(input);
    picks = out.picks;
    paint();
    drawResults(input, out.cheapest);
  }

  function drawResults(input: FinderInput, cheapest: number) {
    const notes: (HTMLElement | null)[] = [];
    if (!input.origin) {
      const o = getTrip().origin;
      notes.push(h('p', { class: 'finder-note' }, o ? `We can't place ${o.code} on the map, so flights aren't included. Pick it from the suggestions.` : 'Add where you fly from to include flights in the cost.'));
    }
    if (!picks.length) {
      results.replaceChildren(
        ...notes.filter((n): n is HTMLElement => !!n),
        h(
          'p',
          { class: 'finder-empty' },
          cheapest > input.budget * 1.1
            ? `Nothing fits ${money(input.budget)} for ${input.days} days. The cheapest trip we found is about ${money(cheapest)}: try fewer days, a lower travel style or a bigger budget.`
            : 'No destination matches all of that. Try fewer interests or a different weather setting.',
        ),
      );
      return;
    }
    const list = h(
      'ol',
      { class: 'finder-list' },
      picks.map((p) => {
        const country = countryOfCity(p.city);
        const flag = flagUrl(p.city.country);
        const facts = [
          p.high !== undefined ? `${Math.round(p.high)}°C in ${MONTHS_SHORT[input.month]}` : null,
          p.visa && p.visa.group !== 'unknown' ? (p.visa.group === 'home' ? 'Home country' : p.visa.label) : null,
        ].filter(Boolean);
        return h(
          'li',
          null,
          h(
            'button',
            { type: 'button', class: 'finder-pick', onclick: () => deps.onCity(p.city) },
            h(
              'span',
              { class: 'finder-pick-top' },
              flag ? h('img', { src: flag, alt: '', width: 20, height: 15, loading: 'lazy' }) : null,
              h('strong', null, p.city.name),
              h('span', { class: 'finder-country' }, country?.name ?? p.city.country),
              h('b', { class: `finder-price${p.stretch ? ' is-stretch' : ''}`, title: p.stretch ? 'A little over your budget' : undefined }, `≈ ${money(p.total)}`),
            ),
            h(
              'span',
              { class: 'finder-pick-meta' },
              `${p.flight ? `Flights ${money(p.flight)} + ` : ''}${money(p.daily)}/day`,
              facts.length ? ` · ${facts.join(' · ')}` : '',
            ),
            p.matched.length
              ? h('span', { class: 'finder-tags' }, p.matched.map((m) => h('i', null, INTERESTS.find((x) => x.id === m)?.label ?? m)))
              : null,
          ),
        );
      }),
    );
    results.replaceChildren(
      ...notes.filter((n): n is HTMLElement => !!n),
      h('p', { class: 'finder-count' }, `Best matches for ${money(input.budget)} · ${input.days} days · ${MONTHS_LONG[input.month]}`),
      list,
      h('p', { class: 'fine' }, 'Prices are rough estimates per person (hotel, food, local transport and flights) to compare places. Check real prices before you book.'),
    );
  }

  /* ── Globe ── */

  function paint() {
    const byCountry = new Map<string, Pick[]>();
    for (const p of picks) {
      const list = byCountry.get(p.city.country) ?? [];
      list.push(p);
      byCountry.set(p.city.country, list);
    }
    deps.withGlobe((g) =>
      g.setPaint(
        (iso2) => (byCountry.has(iso2) ? PICK_COLOR : undefined),
        (iso2) => {
          const list = byCountry.get(iso2);
          return list ? list.map((p) => `${p.city.name} ≈ ${money(p.total)}`).join(' · ') : '';
        },
      ),
    );
  }

  /* ── Opening ── */

  async function open(q: string) {
    if (!visaLib) {
      results.replaceChildren(h('p', { class: 'finder-empty' }, 'Loading…'));
      visaLib = await import('../lib/visa');
      passport = visaLib.preferredPassport();
      const v = visaLib;
      passportSelect.replaceChildren(
        ...[...v.visaPassports]
          .sort((a, b) => v.visaName(a).localeCompare(v.visaName(b)))
          .map((p) => h('option', { value: p }, v.visaName(p))),
      );
    }
    applyQuery(q);
    passportSelect.value = passport;
    budgetInput.value = String(prefs.budget);
    daysInput.value = String(prefs.days);
    monthSelect.value = String(prefs.month);
    visaCheck.checked = prefs.easyVisaOnly;
    origin.set(getTrip().origin);
    drawInterests();
    redraws.forEach((fn) => fn());
    run();
  }

  return { el, open, paint, query, title: () => 'Trip finder' };
}

export type FinderController = ReturnType<typeof createFinder>;
