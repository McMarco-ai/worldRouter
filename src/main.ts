import './styles.css';
import { config } from './config';
import { cityById, CITIES } from './data/cities';
import { CONTINENTS } from './data/continents';
import { h, svgIcon } from './lib/dom';
import { cityPlace, continentPlace, countryPlace, placeFromRoute, type Place } from './lib/places';
import type { GlobeController, GlobeStyle, Highlight, PickMode } from './ui/globe';
import { createPanel } from './ui/panel';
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
      onCountry: (c) => go(countryPlace(c)),
      onContinent: (c) => go(continentPlace(c)),
      onCity: (c) => go(cityPlace(c)),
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
});

createSearch($('#search-root'), { onPlace: (p) => go(p) });

/* ── Routing: every place has a shareable URL like #/city/paris ───────────── */

function go(place: Place | null) {
  const target = place ? `#/${place.route}` : '#/';
  if (location.hash === target || (!place && !location.hash)) applyRoute();
  else location.hash = target;
}

function applyRoute() {
  const route = location.hash.replace(/^#\/?/, '');
  const place = route ? placeFromRoute(route) : undefined;
  if (place) show(place);
  else hide();
}

window.addEventListener('hashchange', applyRoute);

function show(place: Place) {
  hideHint();
  setRotate(false);
  panel.open(place);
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
for (const city of CITIES.filter((c) => c.tier === 1)) {
  popular.append(
    h('button', { type: 'button', class: 'pop-chip', onclick: () => go(cityPlace(city)) }, city.name),
  );
}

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

warnMissingIds();

applyRoute();
