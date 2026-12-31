import { config } from '../config';
import { CONTINENTS } from '../data/continents';
import { h, svgIcon } from '../lib/dom';
import { visaPagePath } from '../lib/pages';
import { COUNTRY_FEATURES, allCountries, type CountryInfo } from '../lib/places';
import type { City } from '../data/cities';
import { createFinder, type FinderController } from './finder';
import type { GlobeController } from './globe';

/**
 * Lenses recolour the whole globe:
 *  - Visa map (#/visa/PT): every country by what your passport needs to enter it.
 *  - My travel map (#/my-map): tap the countries you've been to, or want to visit;
 *    kept in this browser, shareable as a link and as an image.
 *  - Trip finder (#/finder?b=1500&d=7…): destinations that fit a budget and
 *    preferences, highlighted on the globe (see finder.ts).
 */

export type LensId = 'visa' | 'mymap' | 'finder';

interface Deps {
  withGlobe(fn: (g: GlobeController) => void): void;
  toast(msg: string): void;
  /** Lens opened or closed, so the page can adjust (e.g. back to country picking). */
  onChange(lens: LensId | null): void;
  /** A destination was picked from the trip finder. */
  onCity(city: City): void;
}

interface TravelMap {
  visited: string[];
  wish: string[];
}

const STORE = 'wr-mymap';
const VISITED = '#ff8a5c';
const WISH = '#7aa2ff';
/** UN members and observers: the usual "countries of the world". */
const WORLD = 195;

export function createLenses(deps: Deps) {
  const root = h('section', { class: 'lens glass', 'aria-live': 'polite' });
  root.hidden = true;
  document.body.append(root);

  let lens: LensId | null = null;
  let passport = 'US';
  let visaLib: typeof import('../lib/visa') | null = null;
  let mine: TravelMap = load();
  let shared: TravelMap | null = null;
  let markAs: 'visited' | 'wish' = 'visited';
  let finder: FinderController | null = null;

  function load(): TravelMap {
    try {
      const m = JSON.parse(localStorage.getItem(STORE) ?? '');
      if (Array.isArray(m.visited) && Array.isArray(m.wish)) return m;
    } catch {
      /* nothing saved yet */
    }
    return { visited: [], wish: [] };
  }
  function save() {
    try {
      localStorage.setItem(STORE, JSON.stringify(mine));
    } catch {
      /* storage blocked: the map lasts for this visit only */
    }
  }

  const shown = () => shared ?? mine;
  const fill = (...children: (Node | null)[]) => root.replaceChildren(...children.filter((c): c is Node => c !== null));

  /* ── Opening and closing ── */

  async function openVisa(p?: string) {
    if (!visaLib) {
      root.hidden = false;
      fill(h('p', { class: 'muted' }, 'Loading visa data…'));
      visaLib = await import('../lib/visa');
    }
    passport = p && visaLib.visaName(p) !== p ? p : visaLib.preferredPassport();
    lens = 'visa';
    deps.onChange(lens);
    paint();
    render();
  }

  function openMyMap(share?: TravelMap) {
    shared = share && (share.visited.length || share.wish.length) ? share : null;
    lens = 'mymap';
    deps.onChange(lens);
    paint();
    render();
  }

  async function openFinder(query = '') {
    finder ??= createFinder({ withGlobe: deps.withGlobe, onCity: deps.onCity });
    const wasOpen = lens === 'finder';
    lens = 'finder';
    deps.onChange(lens);
    render();
    if (!wasOpen || query) await finder.open(query);
    else finder.paint();
  }

  function close() {
    lens = null;
    shared = null;
    root.hidden = true;
    deps.withGlobe((g) => g.setPaint(null));
    deps.onChange(null);
  }

  /* ── Globe colours ── */

  function paint() {
    if (lens === 'visa' && visaLib) {
      const v = visaLib;
      deps.withGlobe((g) =>
        g.setPaint(
          (iso2) => {
            const e = v.visaFor(passport, iso2);
            if (!e) return undefined;
            return e.group === 'home' ? '#ffffff' : v.visaColor(e.group);
          },
          (iso2) => {
            const e = v.visaFor(passport, iso2);
            return e ? v.visaText(e) : 'No data';
          },
        ),
      );
    } else if (lens === 'finder') {
      finder?.paint();
    } else if (lens === 'mymap') {
      const m = shown();
      const visited = new Set(m.visited);
      const wish = new Set(m.wish);
      deps.withGlobe((g) =>
        g.setPaint(
          (iso2) => (visited.has(iso2) ? VISITED : wish.has(iso2) ? WISH : undefined),
          (iso2) =>
            visited.has(iso2)
              ? 'Been there'
              : wish.has(iso2)
                ? 'Want to go'
                : shared
                  ? ''
                  : markAs === 'visited'
                    ? 'Tap to mark as visited'
                    : 'Tap to add to your wishlist',
        ),
      );
    }
  }

  /* ── The floating card ── */

  function head(title: string, ...extra: (HTMLElement | null)[]) {
    return h(
      'div',
      { class: 'lens-head' },
      h('h2', { class: 'lens-title' }, title),
      ...extra,
      h('button', { type: 'button', class: 'icon-btn', 'aria-label': 'Close', title: 'Close', onclick: () => { close(); location.hash = '#/'; } }, svgIcon('close', 16)),
    );
  }

  function render() {
    root.hidden = false;
    root.dataset.lens = lens ?? '';
    if (lens === 'visa') renderVisa();
    else if (lens === 'mymap') renderMyMap();
    else if (lens === 'finder' && finder) fill(head('Trip finder', shareBtn(() => `#/finder?${finder!.query()}`, 'Where should I go?')), finder.el);
  }

  function renderVisa() {
    const v = visaLib!;
    const groups = v.visaSummary(passport);
    const select = h(
      'select',
      {
        class: 'visa-select',
        'aria-label': 'Your passport',
        onchange: (e: Event) => {
          passport = (e.target as HTMLSelectElement).value;
          v.savePassport(passport);
          history.replaceState(null, '', `#/visa/${passport}`);
          paint();
          render();
        },
      },
      [...v.visaPassports]
        .sort((a, b) => v.visaName(a).localeCompare(v.visaName(b)))
        .map((p) => h('option', { value: p, selected: p === passport }, v.visaName(p))),
    );
    const easy = (groups.get('free')?.length ?? 0) + (groups.get('eta')?.length ?? 0);
    const page = visaPagePath(v.visaName(passport));
    fill(
      head('Visa map', shareBtn(() => `#/visa/${passport}`, `Where can a ${v.visaName(passport)} passport go?`)),
      h('label', { class: 'visa-row' }, h('span', null, 'My passport'), select),
      h('p', { class: 'lens-big' }, h('strong', null, String(easy)), ` destinations without a visa in advance`),
      h(
        'ul',
        { class: 'legend' },
        v.VISA_GROUPS.map((g) =>
          h('li', null, h('i', { style: `background:${g.color}` }), h('span', null, g.label), h('b', null, String(groups.get(g.id)?.length ?? 0))),
        ),
      ),
      h(
        'p',
        { class: 'fine' },
        `Tap a country for details. Data from Wikipedia (CC BY-SA), checked ${v.visaUpdated}; always confirm with the embassy. `,
        page ? h('a', { class: 'text-link', href: page }, 'Full list') : null,
      ),
    );
  }

  function renderMyMap() {
    const m = shown();
    const stats = travelStats(m.visited);
    const continentBars = h(
      'ul',
      { class: 'cont-bars' },
      stats.continents
        .filter((c) => c.total)
        .map((c) =>
          h(
            'li',
            null,
            h('span', null, c.name),
            h('span', { class: 'bar' }, h('i', { style: `width:${Math.round((c.visited / c.total) * 100)}%;background:${c.color}` })),
            h('b', null, `${c.visited}/${c.total}`),
          ),
        ),
    );

    if (shared) {
      fill(
        head('Shared travel map'),
        h('p', { class: 'lens-big' }, h('strong', null, String(m.visited.length)), ` countries visited · ${stats.percent}% of the world`),
        continentBars,
        m.wish.length ? h('p', { class: 'muted' }, `${m.wish.length} more on the wishlist.`) : null,
        h(
          'button',
          {
            type: 'button',
            class: 'btn btn-primary btn-block',
            onclick: () => {
              history.replaceState(null, '', '#/my-map');
              openMyMap();
            },
          },
          'Make your own map',
        ),
      );
      return;
    }

    const seg = h(
      'div',
      { class: 'segmented small', role: 'radiogroup', 'aria-label': 'What a tap marks' },
      (['visited', 'wish'] as const).map((k) =>
        h(
          'button',
          {
            type: 'button',
            class: 'seg-btn',
            role: 'radio',
            'aria-checked': String(markAs === k),
            onclick: () => {
              markAs = k;
              paint();
              render();
            },
          },
          h('i', { class: 'dot', style: `background:${k === 'visited' ? VISITED : WISH}` }),
          k === 'visited' ? 'Been there' : 'Want to go',
        ),
      ),
    );
    fill(
      head('My travel map'),
      h('p', { class: 'lens-hint' }, 'Tap countries on the globe to mark them.'),
      seg,
      h('p', { class: 'lens-big' }, h('strong', null, String(m.visited.length)), ` countries · ${stats.percent}% of the world`),
      continentBars,
      m.wish.length ? h('p', { class: 'muted' }, `${m.wish.length} on your wishlist.`) : null,
      h(
        'div',
        { class: 'lens-actions' },
        h(
          'button',
          { type: 'button', class: 'btn btn-primary', disabled: !m.visited.length && !m.wish.length, onclick: () => shareMap() },
          svgIcon('share', 16),
          'Share my map',
        ),
        m.visited.length || m.wish.length
          ? h(
              'button',
              {
                type: 'button',
                class: 'text-link',
                onclick: () => {
                  if (!confirmClear()) return;
                  mine = { visited: [], wish: [] };
                  save();
                  paint();
                  render();
                },
              },
              'Clear',
            )
          : null,
      ),
    );
  }

  let clearArmed = 0;
  /** Two taps within 3 s to clear, without a blocking dialog. */
  function confirmClear() {
    if (Date.now() - clearArmed < 3000) return true;
    clearArmed = Date.now();
    deps.toast('Tap Clear again to remove every country');
    return false;
  }

  function shareBtn(hash: () => string, title: string) {
    return h(
      'button',
      {
        type: 'button',
        class: 'icon-btn',
        'aria-label': 'Share',
        title: 'Share',
        onclick: async () => {
          const url = `${location.origin}${location.pathname}${hash()}`;
          if (navigator.share && matchMedia('(pointer: coarse)').matches) {
            try {
              await navigator.share({ title, url });
            } catch {
              /* dismissed */
            }
            return;
          }
          try {
            await navigator.clipboard.writeText(url);
            deps.toast('Link copied');
          } catch {
            deps.toast(url);
          }
        },
      },
      svgIcon('share', 16),
    );
  }

  /* ── Sharing the travel map: a link plus an image ── */

  async function shareMap() {
    const m = mine;
    const url = `${location.origin}${location.pathname}#/my-map?v=${m.visited.join(',')}${m.wish.length ? `&w=${m.wish.join(',')}` : ''}`;
    const blob = await mapImage(m);
    const file = blob ? new File([blob], 'my-travel-map.png', { type: 'image/png' }) : null;
    const text = `I've been to ${m.visited.length} countries (${travelStats(m.visited).percent}% of the world). Map yours:`;
    if (file && navigator.canShare?.({ files: [file] })) {
      try {
        await navigator.share({ files: [file], text: `${text} ${url}` });
        return;
      } catch {
        /* dismissed, or files not allowed: fall back below */
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      deps.toast('Link copied · image downloaded');
    } catch {
      deps.toast('Image downloaded');
    }
    if (blob) {
      const a = h('a', { href: URL.createObjectURL(blob), download: 'my-travel-map.png' });
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    }
  }

  /* ── Taps on the globe ── */

  /** Returns true when the lens used the tap (so no panel opens). */
  function handleCountry(c: CountryInfo): boolean {
    if (lens !== 'mymap') return false;
    if (shared) return true;
    const id = c.iso2;
    if (!id) return true;
    const list = markAs === 'visited' ? mine.visited : mine.wish;
    const other = markAs === 'visited' ? mine.wish : mine.visited;
    const i = list.indexOf(id);
    if (i >= 0) list.splice(i, 1);
    else {
      list.push(id);
      const j = other.indexOf(id);
      if (j >= 0) other.splice(j, 1);
    }
    save();
    paint();
    render();
    return true;
  }

  return {
    openVisa,
    openMyMap,
    openFinder,
    close,
    handleCountry,
    current: () => lens,
    /** The route that reopens this lens, e.g. "visa/PT". */
    route: () =>
      lens === 'visa' ? `visa/${passport}` : lens === 'mymap' ? 'my-map' : lens === 'finder' ? `finder?${finder?.query() ?? ''}` : null,
  };
}

export type LensController = ReturnType<typeof createLenses>;

/** Reads "v=PT,ES&w=JP" from a #/my-map?… route. */
export function parseSharedMap(query: string): TravelMap | undefined {
  const q = new URLSearchParams(query);
  const codes = (k: string) => (q.get(k) ?? '').split(',').map((s) => s.trim().toUpperCase()).filter((s) => /^[A-Z]{2}$/.test(s));
  const visited = codes('v');
  const wish = codes('w').filter((c) => !visited.includes(c));
  return visited.length || wish.length ? { visited, wish } : undefined;
}



function travelStats(visited: string[]) {
  const set = new Set(visited);
  const countries = allCountries().filter((c) => c.iso2 && c.feature);
  const continents = CONTINENTS.filter((c) => c.id !== 'antarctica').map((ct) => {
    const inside = countries.filter((c) => c.continent === ct);
    return { name: ct.name, color: ct.color, total: inside.length, visited: inside.filter((c) => set.has(c.iso2)).length };
  });
  return { percent: Math.min(100, Math.round((set.size / WORLD) * 100)), continents };
}

/** A square image of the travel map: flat world map, the numbers, and the site's name. */
async function mapImage(m: TravelMap): Promise<Blob | null> {
  const S = 1080;
  const canvas = document.createElement('canvas');
  canvas.width = S;
  canvas.height = S;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  const visited = new Set(m.visited);
  const wish = new Set(m.wish);
  const stats = travelStats(m.visited);

  ctx.fillStyle = '#070c26';
  ctx.fillRect(0, 0, S, S);

  // Equirectangular map, 1000 px wide, cropped to latitudes 84°N–58°S.
  const mapX = 40, mapY = 250, mapW = 1000;
  const k = mapW / 360;
  const px = (lng: number) => mapX + (lng + 180) * k;
  const py = (lat: number) => mapY + (84 - lat) * k;
  ctx.fillStyle = '#0d1a45';
  ctx.beginPath();
  ctx.roundRect(mapX - 10, mapY - 10, mapW + 20, 142 * k + 20, 18);
  ctx.fill();
  for (const f of COUNTRY_FEATURES) {
    const iso2 = f.properties.iso2;
    const polys = (f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates) as number[][][][];
    ctx.beginPath();
    for (const poly of polys) {
      for (const ring of poly) {
        ring.forEach(([lng, lat], i) => (i ? ctx.lineTo(px(lng), py(Math.max(-58, lat))) : ctx.moveTo(px(lng), py(Math.max(-58, lat)))));
        ctx.closePath();
      }
    }
    ctx.fillStyle = visited.has(iso2) ? VISITED : wish.has(iso2) ? WISH : 'rgba(132,160,240,0.22)';
    ctx.fill('evenodd');
    ctx.strokeStyle = 'rgba(7,12,38,0.9)';
    ctx.lineWidth = 0.8;
    ctx.stroke();
  }

  const font = (w: number, s: number) => `${w} ${s}px "Segoe UI", system-ui, -apple-system, sans-serif`;
  ctx.fillStyle = '#ffb08a';
  ctx.font = font(700, 30);
  ctx.fillText('MY TRAVEL MAP', 60, 96);
  ctx.fillStyle = '#ffffff';
  ctx.font = font(800, 92);
  ctx.fillText(`${m.visited.length} ${m.visited.length === 1 ? 'country' : 'countries'}`, 56, 196);
  ctx.fillStyle = '#a7b1d8';
  ctx.font = font(600, 34);
  const pct = `${stats.percent}% of the world`;
  ctx.fillText(pct, S - 60 - ctx.measureText(pct).width, 196);

  // Continent bars, two columns.
  const bars = stats.continents.filter((c) => c.total);
  bars.forEach((c, i) => {
    const col = i % 2, row = Math.floor(i / 2);
    const x = 60 + col * 500, y = 740 + row * 74;
    ctx.fillStyle = '#eef1ff';
    ctx.font = font(600, 26);
    ctx.fillText(c.name, x, y);
    ctx.fillStyle = 'rgba(255,255,255,0.12)';
    ctx.fillRect(x, y + 14, 330, 12);
    ctx.fillStyle = c.color;
    ctx.fillRect(x, y + 14, Math.max(4, (330 * c.visited) / c.total), 12);
    ctx.fillStyle = '#a7b1d8';
    ctx.font = font(600, 24);
    ctx.fillText(`${c.visited}/${c.total}`, x + 345, y + 26);
  });

  ctx.fillStyle = '#ff8a5c';
  ctx.font = font(700, 28);
  const host = config.siteUrl ? new URL(config.siteUrl).host : config.siteName;
  ctx.fillText(host, 60, S - 40);
  if (m.wish.length) {
    ctx.fillStyle = '#a7b1d8';
    ctx.font = font(600, 26);
    const w = `+${m.wish.length} on the wishlist`;
    ctx.fillText(w, S - 60 - ctx.measureText(w).width, S - 40);
  }
  return new Promise((resolve) => canvas.toBlob((b) => resolve(b), 'image/png'));
}
