import './styles.css';
import { config } from './config';
import { cityById, CITIES } from './data/cities';
import { CONTINENTS } from './data/continents';
import { h, svgIcon } from './lib/dom';
import { DIRECTORY_PATH } from './lib/pages';
import { cityPlace, continentPlace, countryOfCity, countryPlace, flagUrl, placeFromRoute, type Place } from './lib/places';
import type { City } from './data/cities';
import type { GlobeController, GlobeStyle, Highlight, PickMode } from './ui/globe';
import { createLenses, parseSharedMap } from './ui/lenses';
import { createPanel, type TabId } from './ui/panel';
import { warnMissingIds } from './ui/devBanner';
import { createSearch } from './ui/search';

const $ = <T extends HTMLElement = HTMLElement>(sel: string) => document.querySelector<T>(sel)!;
const DEFAULT_TITLE = document.title;

const globeEl = $('#globe');
const panelEl = $('#panel');
const hintEl = $('#hint');

/* ── Globe ────────────────────────────────────────────────────────────────── */
// The 3D engine is most of the page weight, so it loads in its own chunk:
// search, menus and the panel work straight away while it downloads.

let globe: GlobeController | null = null;
const pending: ((g: GlobeController) => void)[] = [];
const withGlobe = (fn: (g: GlobeController) => void) => (globe ? fn(globe) : pending.push(fn));

let mode: PickMode = 'country';
let style: GlobeStyle = 'minimal';
let rotating = true;

import('./ui/globe')
  .then(({ createGlobe }) => {
    globe = createGlobe(globeEl, {
      // In recording mode a click on the globe spins again instead (see below).
      onCountry: (c) => !clean && !lenses.handleCountry(c) && go(countryPlace(c)),
      onContinent: (c) => !clean && go(continentPlace(c)),
      onCity: (c) => !clean && go(cityPlace(c)),
      onUserInteract: () => {
        hideHint();
        setRotate(false);
      },
    });
    globe.setAutoRotate(rotating);
    globeEl.classList.add('is-ready');
    pending.splice(0).forEach((fn) => fn(globe!));
  })
  .catch((err) => {
    console.error(err);
    globeEl.classList.add('is-failed');
    hintEl.textContent = 'The 3D globe needs WebGL. Use the search box or the continent buttons instead.';
    hintEl.classList.remove('is-hidden');
  });

/* ── Panel & search ───────────────────────────────────────────────────────── */

const panel = createPanel(panelEl, {
  onClose: () => go(null),
  onPlace: (p) => go(p),
  onRoute: (a, b) => withGlobe((g) => g.setRoute(a, b)),
  onShare: share,
  onVisaMap: (p) => (location.hash = `#/visa/${p}`),
});

/* ── Lenses: the visa map and the travel map recolour the globe ───────────── */

const lensBtns = document.querySelectorAll<HTMLButtonElement>('[data-lens-btn]');
const lenses = createLenses({
  withGlobe,
  toast: (m) => toast(m),
  onChange: (lens) => {
    document.body.dataset.lens = lens ?? '';
    lensBtns.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.lensBtn === lens)));
    // Lenses colour countries, so clicks pick countries rather than continents.
    if (lens && mode !== 'country') document.querySelector<HTMLButtonElement>('[data-mode-btn="country"]')?.click();
  },
  onCity: (city) => go(cityPlace(city)),
});
lensBtns.forEach((btn) =>
  btn.addEventListener('click', () => {
    if (lenses.current() === btn.dataset.lensBtn) {
      lenses.close();
      if (panel.isOpen()) return;
      go(null);
    } else location.hash = { visa: '#/visa', mymap: '#/my-map', finder: '#/finder' }[btn.dataset.lensBtn ?? ''] ?? '#/';
  }),
);

createSearch($('#search-root'), { onPlace: (p) => go(p) });

/* ── Routing: every place has a shareable URL like #/city/paris ───────────── */

function go(place: Place | null) {
  // Closing a place while a lens is open goes back to the lens.
  const target = place ? `#/${place.route}` : lenses.route() ? `#/${lenses.route()}` : '#/';
  if (location.hash === target || (!place && !location.hash)) applyRoute();
  else location.hash = target;
}

function applyRoute() {
  const route = location.hash.replace(/^#\/?/, '');
  if (route === SPIN_ROUTE) {
    hide();
    spin();
    return;
  }
  if (route === 'visa' || route.startsWith('visa/')) {
    hide();
    lenses.openVisa(route.slice(5).toUpperCase() || undefined);
    return;
  }
  if (route === 'my-map' || route.startsWith('my-map?')) {
    hide();
    lenses.openMyMap(parseSharedMap(route.split('?')[1] ?? ''));
    return;
  }
  if (route === 'finder' || route.startsWith('finder?')) {
    hide();
    lenses.openFinder(route.split('?')[1] ?? '');
    return;
  }
  const place = route ? placeFromRoute(route) : undefined;
  if (place) show(place);
  else hide();
}

window.addEventListener('hashchange', applyRoute);

function show(place: Place) {
  hideReveal();
  hideHint();
  setRotate(false);
  // On the visa map, a country opens on its entry requirements.
  const tab: TabId | undefined = lenses.current() === 'visa' && place.kind !== 'continent' ? 'info' : undefined;
  panel.open(place, tab);
  const highlight = highlightFor(place);
  withGlobe((g) => g.setHighlight(highlight));
  layoutOffset();
  withGlobe((g) => g.flyTo(place.lat, place.lng, window.innerWidth < 900 ? place.altitude * 1.25 : place.altitude));
  document.title = `${place.name} · ${config.siteName}`;
  markContinent(place.kind === 'continent' ? place.continent?.id : undefined);
}

function hide() {
  panel.close();
  withGlobe((g) => {
    g.setHighlight({});
    g.setRoute();
  });
  layoutOffset();
  document.title = DEFAULT_TITLE;
  markContinent(undefined);
}

function highlightFor(place: Place): Highlight {
  if (place.kind === 'continent') return { continentName: place.continent?.name };
  if (place.kind === 'country') {
    return place.country?.feature
      ? { countryIds: new Set([place.country.id]) }
      : { point: { lat: place.lat, lng: place.lng } };
  }
  const featured = place.route.startsWith('city/') ? cityById.get(place.route.slice(5)) : undefined;
  return {
    cityId: featured?.id,
    point: { lat: place.lat, lng: place.lng },
    extraMarker: featured ? undefined : { name: place.name, lat: place.lat, lng: place.lng },
  };
}

/** Keeps the globe centred in the space the panel leaves free. */
function layoutOffset() {
  const [x, y] = !panel.isOpen()
    ? [0, 0]
    : window.innerWidth >= 900
      ? [-panelEl.offsetWidth / 2, 0]
      : [0, -panelEl.offsetHeight / 2];
  withGlobe((g) => g.setOffset(x, y));
}
window.addEventListener('resize', layoutOffset);

document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && panel.isOpen()) go(null);
});

/* ── Continent chips ──────────────────────────────────────────────────────── */

const continentNav = $('#continents');
for (const c of CONTINENTS.filter((c) => c.id !== 'antarctica')) {
  continentNav.append(
    h(
      'button',
      {
        type: 'button',
        class: 'continent-chip',
        dataset: { id: c.id },
        style: `--tint:${c.color}`,
        'aria-pressed': 'false',
        onclick: () => go(continentPlace(c)),
      },
      h('span', { class: 'chip-dot', 'aria-hidden': 'true' }),
      c.name,
    ),
  );
}

function markContinent(id: string | undefined) {
  continentNav.querySelectorAll<HTMLElement>('.continent-chip').forEach((el) => {
    el.setAttribute('aria-pressed', String(el.dataset.id === id));
  });
}

/* ── Globe tools ──────────────────────────────────────────────────────────── */

const modeBtns = document.querySelectorAll<HTMLButtonElement>('[data-mode-btn]');
modeBtns.forEach((btn) =>
  btn.addEventListener('click', () => {
    mode = btn.dataset.modeBtn as PickMode;
    withGlobe((g) => g.setMode(mode));
    modeBtns.forEach((b) => b.setAttribute('aria-checked', String(b === btn)));
  }),
);

const styleBtn = $<HTMLButtonElement>('#style-btn');
styleBtn.addEventListener('click', () => {
  style = style === 'minimal' ? 'satellite' : 'minimal';
  withGlobe((g) => g.setStyle(style));
  styleBtn.setAttribute('aria-pressed', String(style === 'satellite'));
  styleBtn.title = style === 'satellite' ? 'Switch to minimal map' : 'Switch to satellite view';
});

const rotateBtn = $<HTMLButtonElement>('#rotate-btn');
function setRotate(on: boolean) {
  rotating = on;
  withGlobe((g) => g.setAutoRotate(on));
  rotateBtn.replaceChildren(svgIcon(on ? 'pause' : 'play', 16));
  rotateBtn.setAttribute('aria-label', on ? 'Stop spinning' : 'Spin the globe');
  rotateBtn.title = on ? 'Stop spinning' : 'Spin the globe';
}
rotateBtn.addEventListener('click', () => setRotate(!rotating));
setRotate(true);

$('#zoom-in').addEventListener('click', () => withGlobe((g) => g.zoomBy(0.7)));
$('#zoom-out').addEventListener('click', () => withGlobe((g) => g.zoomBy(1.4)));
$('#home-btn').addEventListener('click', () => {
  go(null);
  withGlobe((g) => g.home());
});

/* ── Popular destinations strip ───────────────────────────────────────────── */

const popular = $('#popular-list');
const popChips = CITIES.filter((c) => c.tier === 1).map((city) =>
  h('button', { type: 'button', class: 'pop-chip', onclick: () => go(cityPlace(city)) }, city.name),
);
const moreChip = h('a', { class: 'pop-chip pop-more', href: DIRECTORY_PATH }, 'More', svgIcon('chevron', 14));
popular.append(...popChips, moreChip);

/** Shows only the chips that fit whole, then "More": a half-hidden name looked like a bug. */
function fitPopular() {
  popChips.forEach((c) => (c.hidden = false));
  const limit = popular.clientWidth;
  for (let i = popChips.length - 1; i >= 0 && popular.scrollWidth > limit + 1; i--) popChips[i].hidden = true;
}
new ResizeObserver(fitPopular).observe(popular);
// The list shrinks to its chips, so a wider window must be checked from outside too.
window.addEventListener('resize', fitPopular);
document.fonts?.ready.then(fitPopular);

/* ── Hint, toast, share ───────────────────────────────────────────────────── */

let hintTimer = setTimeout(hideHint, 9000);
function hideHint() {
  clearTimeout(hintTimer);
  hintEl.classList.add('is-hidden');
}

const toastEl = $('#toast');
let toastTimer: ReturnType<typeof setTimeout> | undefined;
function toast(msg: string) {
  toastEl.textContent = msg;
  toastEl.classList.add('is-visible');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastEl.classList.remove('is-visible'), 2200);
}

async function share(place: Place) {
  const url = location.href;
  if (navigator.share && matchMedia('(pointer: coarse)').matches) {
    try {
      await navigator.share({ title: `${place.name} · ${config.siteName}`, url });
    } catch {
      /* dismissed */
    }
    return;
  }
  try {
    await navigator.clipboard.writeText(url);
    toast('Link copied');
  } catch {
    toast(url);
  }
}

/* ── Spin the globe ─────────────────────────────────────────────────────────
 * The globe whirls, slows down and lands on a random destination, which is
 * then revealed. Shareable as worldrouter.pt/#/spin (spins on arrival).
 * Recording mode, for screen-recorded videos: add ?clean to the address
 * (worldrouter.pt/?clean#/spin). It hides the interface, keeps the reveal on
 * screen, and Space or a click spins again.
 */

const SPIN_ROUTE = 'spin';
const clean = new URLSearchParams(location.search).has('clean');
document.body.classList.toggle('is-clean', clean);
const host = config.siteUrl ? new URL(config.siteUrl).host : config.siteName;
$('.clean-brand').textContent = host;

const spinBtn = $<HTMLButtonElement>('#spin-btn');
const spinLabel = spinBtn.querySelector('.spin-label')!;
const revealEl = $('#reveal');
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
let spinning = false;
const recent: string[] = [];
let revealTimer: ReturnType<typeof setTimeout> | undefined;

/** A random city; the best-known ones come up more often, and never one of the last few. */
function pickCity(): City {
  const weight = (c: City) => (c.tier === 1 ? 4 : c.tier === 2 ? 2 : 1);
  const pool = CITIES.filter((c) => !recent.includes(c.id));
  let r = Math.random() * pool.reduce((sum, c) => sum + weight(c), 0);
  const city = pool.find((c) => (r -= weight(c)) < 0) ?? pool[pool.length - 1];
  recent.push(city.id);
  if (recent.length > 12) recent.shift();
  return city;
}

function spin() {
  if (spinning) return;
  const city = pickCity();
  const place = cityPlace(city);
  if (panel.isOpen()) hide();
  hideReveal();
  hideHint();
  setSpinning(true);

  const land = () => {
    setSpinning(false);
    reveal(city, place);
  };
  if (!globe && globeEl.classList.contains('is-failed')) return land();

  withGlobe(async (g) => {
    g.setHighlight({});
    g.setOffset(0, 0);
    const alt = window.innerWidth < 900 ? place.altitude * 1.25 : place.altitude;
    const landed = reducedMotion
      ? (g.flyTo(place.lat, place.lng, alt, 900), await new Promise((r) => setTimeout(r, 900)), true)
      : await g.spinTo(place.lat, place.lng, alt);
    if (!landed) return setSpinning(false);
    g.setHighlight({ cityId: city.id, point: { lat: place.lat, lng: place.lng } });
    land();
  });
}

function setSpinning(on: boolean) {
  spinning = on;
  document.body.classList.toggle('is-spinning', on);
  spinBtn.disabled = on;
  spinLabel.textContent = on ? 'Spinning…' : 'Spin the globe';
  if (on) setRotate(false);
}

function reveal(city: City, place: Place) {
  const country = countryOfCity(city);
  const flag = flagUrl(city.country);
  revealEl.replaceChildren(
    h(
      'div',
      { class: 'reveal-card' },
      h('span', { class: 'reveal-kicker' }, 'Your next trip'),
      h(
        'span',
        { class: 'reveal-name' },
        flag ? h('img', { class: 'reveal-flag', src: flag, alt: '', width: 40, height: 30 }) : null,
        city.name,
      ),
      country ? h('span', { class: 'reveal-country' }, country.name) : null,
      clean ? h('span', { class: 'reveal-hint' }, 'Press Space to spin again') : null,
    ),
  );
  revealEl.classList.add('is-visible');
  document.title = `${city.name} · ${config.siteName}`;
  if (clean) return; // recording mode: keep the card up, no panel

  revealTimer = setTimeout(() => {
    // Arrived through #/spin: swap that entry for the city, so Back doesn't spin again.
    if (location.hash === `#/${SPIN_ROUTE}`) location.replace(`#/${place.route}`);
    else go(place);
  }, 1900);
}

function hideReveal() {
  clearTimeout(revealTimer);
  revealEl.classList.remove('is-visible');
}

spinBtn.addEventListener('click', spin);

if (clean) {
  document.addEventListener('keydown', (e) => {
    if (e.key === ' ' || e.key === 'Enter') {
      e.preventDefault();
      spin();
    }
  });
  // A click (not the end of a drag) on the globe spins again.
  let downAt: [number, number] | null = null;
  globeEl.addEventListener('pointerdown', (e) => (downAt = [e.clientX, e.clientY]));
  globeEl.addEventListener('pointerup', (e) => {
    if (downAt && Math.hypot(e.clientX - downAt[0], e.clientY - downAt[1]) < 6) spin();
    downAt = null;
  });
}

warnMissingIds();

applyRoute();
