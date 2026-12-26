import Globe from 'globe.gl';
import { Color, MeshPhongMaterial, SRGBColorSpace, TextureLoader, type Texture } from 'three';
import { CITIES, type City } from '../data/cities';
import { continentByName, type Continent } from '../data/continents';
import { COUNTRY_FEATURES, flagUrl, getCountry, type CountryFeature, type CountryInfo } from '../lib/places';
import { h } from '../lib/dom';

export type PickMode = 'country' | 'continent';
export type GlobeStyle = 'minimal' | 'satellite';

export interface GlobeCallbacks {
  onCountry(country: CountryInfo): void;
  onContinent(continent: Continent): void;
  onCity(city: City): void;
  /** The visitor grabbed, dragged or zoomed the globe. */
  onUserInteract(): void;
}

export interface Highlight {
  /** Countries drawn in the accent color. */
  countryIds?: Set<string>;
  /** A continent drawn with a soft tint. */
  continentName?: string;
  /** Featured city whose marker is emphasised. */
  cityId?: string;
  /** Where the pulsing ring goes. */
  point?: { lat: number; lng: number };
  /** Marker for a city that is not featured (found through search). */
  extraMarker?: { name: string; lat: number; lng: number };
}

interface MarkerDatum {
  id: string;
  name: string;
  lat: number;
  lng: number;
  tier: number;
  city?: City;
}

const OCEAN = '#0b1a3f';
const OCEAN_EMISSIVE = '#06102c';
const LAND = 'rgba(132, 160, 240, 0.22)';
const LAND_SIDE = 'rgba(90, 120, 210, 0.18)';
const BORDER = 'rgba(175, 198, 255, 0.38)';
const ACCENT = [255, 138, 92] as const;
const accent = (a: number) => `rgba(${ACCENT[0]}, ${ACCENT[1]}, ${ACCENT[2]}, ${a})`;

const BASE_MARKERS: MarkerDatum[] = CITIES.map((c) => ({
  id: c.id,
  name: c.name,
  lat: c.lat,
  lng: c.lng,
  tier: c.tier,
  city: c,
}));

export function createGlobe(container: HTMLElement, cb: GlobeCallbacks) {
  let mode: PickMode = 'country';
  let style: GlobeStyle = 'minimal';
  let hover: CountryFeature | null = null;
  let hl: Highlight = {};
  let zoomLevel: 'far' | 'mid' | 'near' = 'far';
  const markerEls = new Map<string, HTMLElement>();
  /** Markers whose label is hidden because it would overlap a more important one. */
  let crowded = new Set<string>();
  const labelWidths = new Map<string, number>();
  let declutterTimer = 0;
  let lastDeclutter = 0;
  /** A lens (visa map, travel map) colours every country itself. */
  let paint: ((iso2: string) => string | undefined) | null = null;
  let paintNote: ((iso2: string) => string | undefined) | null = null;

  const material = new MeshPhongMaterial({
    color: new Color(OCEAN),
    emissive: new Color(OCEAN_EMISSIVE),
    specular: new Color('#3550a8'),
    shininess: 12,
  });

  // Rough longitude of the visitor's time zone, so the globe starts on their side of the world.
  const startLng = Math.max(-170, Math.min(170, -new Date().getTimezoneOffset() / 4));
  const startAlt = () => (window.innerWidth < 600 ? 3.1 : 2.2);

  // Phones and tablets: fewer pixels, no antialiasing, coarser country shapes, no tweens.
  const lowPower = matchMedia('(pointer: coarse)').matches || window.innerWidth < 900;

  const globe = new Globe(container, { rendererConfig: { antialias: !lowPower, alpha: true, powerPreference: 'high-performance' } })
    .backgroundColor('rgba(0,0,0,0)')
    .globeMaterial(material)
    .showAtmosphere(true)
    .atmosphereColor('#6f8dff')
    .atmosphereAltitude(0.2)
    .width(container.clientWidth)
    .height(container.clientHeight)
    // Countries
    .polygonsData(COUNTRY_FEATURES)
    .polygonsTransitionDuration(lowPower ? 0 : 250)
    .polygonCapCurvatureResolution(lowPower ? 10 : 5)
    .polygonLabel((d) => tooltip(d as CountryFeature))
    .onPolygonHover((d) => {
      hover = (d as CountryFeature) ?? null;
      refreshPolygons();
    })
    .onPolygonClick((d) => {
      const f = d as CountryFeature;
      if (mode === 'continent') {
        const continent = continentByName.get(f.properties.continent);
        if (continent) cb.onContinent(continent);
      } else {
        const country = getCountry(f.properties.id);
        if (country) cb.onCountry(country);
      }
    })
    // City markers
    .htmlElementsData(BASE_MARKERS.filter((d) => d.tier === 1))
    .htmlLat('lat')
    .htmlLng('lng')
    .htmlAltitude(0.01)
    .htmlElement((d) => markerElement(d as MarkerDatum))
    // Selection ring
    .ringsData([])
    .ringColor(() => (t: number) => accent(1 - t))
    .ringMaxRadius(3.2)
    .ringPropagationSpeed(2.2)
    .ringRepeatPeriod(1100)
    .ringAltitude(0.012)
    // Flight route
    .arcsData([])
    .arcColor(() => ['rgba(255,255,255,0.35)', accent(1)])
    .arcStroke(0.55)
    .arcDashLength(0.45)
    .arcDashGap(0.12)
    .arcDashAnimateTime(2200)
    .arcAltitudeAutoScale(0.32)
    .onZoom(({ altitude }) => {
      setZoomClass(altitude);
      scheduleDeclutter();
    })
    .pointOfView({ lat: 22, lng: startLng, altitude: startAlt() });

  refreshPolygons();
  setZoomClass(startAlt());

  if (lowPower) globe.renderer().setPixelRatio(Math.min(1.5, window.devicePixelRatio));

  // Nothing to draw while the globe is scrolled away or the tab is hidden.
  let onScreen = true;
  const syncPaused = () => {
    if (onScreen && !document.hidden) globe.resumeAnimation();
    else globe.pauseAnimation();
  };
  new IntersectionObserver(([entry]) => {
    onScreen = entry.isIntersecting;
    syncPaused();
  }).observe(container);
  document.addEventListener('visibilitychange', syncPaused);

  const controls = globe.controls();
  controls.autoRotate = true;
  controls.autoRotateSpeed = 0.45;
  controls.minDistance = 100 * 1.22;
  controls.maxDistance = 100 * 5;
  controls.addEventListener('start', () => cb.onUserInteract());

  const canvas = container.querySelector('canvas');

  function markerElement(d: MarkerDatum): HTMLElement {
    const el = h(
      'button',
      {
        type: 'button',
        class: `marker t${d.tier}${d.city ? '' : ' extra'}`,
        'aria-label': `Explore ${d.name}`,
        // 120+ moving targets make a poor tab order; search, the continent
        // buttons and the popular list reach every place from the keyboard.
        tabindex: '-1',
      },
      h('span', { class: 'marker-dot' }),
      h('span', { class: 'marker-label' }, d.name),
    );
    el.style.pointerEvents = 'auto';
    el.addEventListener('click', (e) => {
      e.stopPropagation();
      if (d.city) cb.onCity(d.city);
    });
    // Let the mouse wheel keep zooming the globe while hovering a marker.
    el.addEventListener('wheel', (e) => canvas?.dispatchEvent(new WheelEvent('wheel', e)), { passive: true });
    if (d.id === hl.cityId || !d.city) el.classList.add('is-selected');
    if (crowded.has(d.id)) el.classList.add('is-crowded');
    markerEls.set(d.id, el);
    return el;
  }

  function hoverMatches(f: CountryFeature) {
    if (!hover) return false;
    return mode === 'continent' ? hover.properties.continent === f.properties.continent : hover === f;
  }

  function capColor(f: CountryFeature): string {
    const selected = hl.countryIds?.has(f.properties.id) ?? false;
    const inContinent = hl.continentName === f.properties.continent;
    const hovered = hoverMatches(f);
    if (paint) {
      if (selected) return accent(0.9);
      const c = paint(f.properties.iso2);
      if (!c) return hovered ? 'rgba(255,255,255,0.22)' : 'rgba(132, 160, 240, 0.12)';
      return withAlpha(c, hovered ? 0.95 : 0.72);
    }
    if (style === 'satellite') {
      if (selected) return accent(0.42);
      if (hovered) return 'rgba(255,255,255,0.2)';
      if (inContinent) return accent(0.22);
      return 'rgba(0,0,0,0)';
    }
    if (mode === 'continent') {
      const tint = continentByName.get(f.properties.continent)?.color ?? '#8aa0ff';
      if (selected || inContinent) return withAlpha(tint, 0.78);
      if (hovered) return withAlpha(tint, 0.62);
      return withAlpha(tint, 0.3);
    }
    if (selected) return accent(0.82);
    if (hovered) return accent(0.5);
    if (inContinent) return withAlpha(continentByName.get(f.properties.continent)?.color ?? '#8aa0ff', 0.5);
    return LAND;
  }

  function altitude(f: CountryFeature): number {
    if (hl.countryIds?.has(f.properties.id)) return 0.028;
    if (hoverMatches(f)) return 0.02;
    if (hl.continentName === f.properties.continent) return 0.011;
    return 0.006;
  }

  function refreshPolygons() {
    globe
      .polygonCapColor((d) => capColor(d as CountryFeature))
      .polygonSideColor(() => (style === 'satellite' ? 'rgba(0,0,0,0)' : LAND_SIDE))
      .polygonStrokeColor(() => (style === 'satellite' ? 'rgba(255,255,255,0.32)' : BORDER))
      .polygonAltitude((d) => altitude(d as CountryFeature));
  }

  function tooltip(f: CountryFeature): string {
    const p = f.properties;
    const note = paintNote?.(p.iso2);
    if (paint && note !== undefined) {
      const flag = flagUrl(p.iso2);
      return `<div class="tt">${flag ? `<img src="${flag}" alt="" width="20" height="14">` : ''}<strong>${esc(p.name)}</strong><span>${esc(note)}</span></div>`;
    }
    if (mode === 'continent') {
      return `<div class="tt"><strong>${esc(p.continent)}</strong><span>Click to explore the continent</span></div>`;
    }
    const flag = flagUrl(p.iso2);
    return `<div class="tt">${flag ? `<img src="${flag}" alt="" width="20" height="14">` : ''}<strong>${esc(
      p.name,
    )}</strong><span>${esc(p.continent)}</span></div>`;
  }

  function setZoomClass(alt: number) {
    zoomLevel = alt > 1.8 ? 'far' : alt > 0.95 ? 'mid' : 'near';
    container.dataset.zoom = zoomLevel;
  }

  /* ── Labels: where two would overlap, the more important place keeps its own ── */

  /** Runs at most every 120 ms while the globe moves, plus once after it stops. */
  function scheduleDeclutter() {
    if (declutterTimer) return;
    const wait = Math.max(0, 120 - (performance.now() - lastDeclutter));
    declutterTimer = window.setTimeout(() => {
      declutterTimer = 0;
      lastDeclutter = performance.now();
      syncMarkers();
      declutter();
    }, wait);
  }

  /* ── Markers: only the ones this view can show exist as page elements ──
     globe.gl repositions every marker element on every frame, so 451 of them
     made phones stutter. Far away only the top cities show, mid-zoom the top
     two tiers, and close up only cities near the middle of the view. */

  let extraDatum: MarkerDatum | null = null;
  let markerKey = '';

  function markerVisibleNow(d: MarkerDatum, pov: { lat: number; lng: number; altitude: number }, horizon: number) {
    if (d.id === hl.cityId) return true;
    if (zoomLevel === 'far') return d.tier === 1;
    if (zoomLevel === 'mid') return d.tier <= 2;
    // Close up: on the near side of the globe and inside the screen, with a margin for labels.
    if (angularDistance(pov.lat, pov.lng, d.lat, d.lng) > horizon) return false;
    const { x, y } = globe.getScreenCoords(d.lat, d.lng, 0.01);
    return x > -160 && x < container.clientWidth + 40 && y > -40 && y < container.clientHeight + 40;
  }

  function syncMarkers() {
    const pov = globe.pointOfView();
    // Points farther than this from the view's centre are behind the globe's edge.
    const horizon = Math.acos(1 / (1 + pov.altitude)) * (180 / Math.PI);
    const next = BASE_MARKERS.filter((d) => markerVisibleNow(d, pov, horizon));
    if (extraDatum) next.push(extraDatum);
    const key = next.map((d) => d.id).join(',');
    if (key === markerKey) return;
    markerKey = key;
    const keep = new Set(next.map((d) => d.id));
    for (const id of [...markerEls.keys()]) if (!keep.has(id)) markerEls.delete(id);
    globe.htmlElementsData(next);
  }

  /** Whether the zoom level shows this marker's label (styles.css has the same rules). */
  function labelWanted(d: MarkerDatum) {
    if (d.id === hl.cityId || !d.city) return true;
    return zoomLevel === 'near' || (zoomLevel === 'mid' && d.tier === 1);
  }

  function labelWidth(d: MarkerDatum, el: HTMLElement) {
    let w = labelWidths.get(d.id);
    if (!w) {
      const measured = (el.lastElementChild as HTMLElement | null)?.offsetWidth ?? 0;
      if (measured > 0) labelWidths.set(d.id, measured);
      w = measured || d.name.length * 7 + 18;
    }
    return w;
  }

  function declutter() {
    const candidates: { d: MarkerDatum; el: HTMLElement; rank: number }[] = [];
    for (const d of globe.htmlElementsData() as MarkerDatum[]) {
      const el = markerEls.get(d.id);
      // globe.gl hides markers on the far side of the globe with display: none.
      if (!el || el.style.display === 'none' || !labelWanted(d)) continue;
      candidates.push({ d, el, rank: d.id === hl.cityId || !d.city ? 0 : d.tier });
    }
    // Stable sort: within a tier, cities keep their order in cities.ts.
    candidates.sort((a, b) => a.rank - b.rank);

    const placed: number[][] = [];
    const next = new Set<string>();
    for (const { d, el } of candidates) {
      const { x, y } = globe.getScreenCoords(d.lat, d.lng, 0.01);
      // The dot plus the label to its right (see .marker-label in styles.css), with a little air.
      const box = [x - 8, y - 12, x + 13 + labelWidth(d, el), y + 12];
      if (placed.some((p) => box[0] < p[2] && box[2] > p[0] && box[1] < p[3] && box[3] > p[1])) next.add(d.id);
      else placed.push(box);
    }
    for (const [id, el] of markerEls) {
      const on = next.has(id);
      if (on !== crowded.has(id) || on !== el.classList.contains('is-crowded')) el.classList.toggle('is-crowded', on);
    }
    crowded = next;
  }

  /* ── Satellite textures, loaded only when first needed ─────────────────── */

  const loader = new TextureLoader();
  let satellite: { map: Texture; bump: Texture } | null = null;

  function applyStyle() {
    if (style === 'satellite' && satellite) {
      material.map = satellite.map;
      material.bumpMap = satellite.bump;
      material.bumpScale = 4;
      material.color.set('#ffffff');
      material.emissive.set('#000000');
      material.shininess = 6;
    } else {
      material.map = null;
      material.bumpMap = null;
      material.color.set(OCEAN);
      material.emissive.set(OCEAN_EMISSIVE);
      material.shininess = 12;
    }
    material.needsUpdate = true;
    refreshPolygons();
  }

  /* ── Offset animation, to keep the globe centred beside the panel ──────── */

  let offsetFrame = 0;
  function animateOffset(x: number, y: number) {
    cancelAnimationFrame(offsetFrame);
    const [sx, sy] = globe.globeOffset();
    if (Math.abs(sx - x) < 1 && Math.abs(sy - y) < 1) return;
    const start = performance.now();
    const step = (now: number) => {
      const k = Math.min(1, (now - start) / 480);
      const e = 1 - Math.pow(1 - k, 3);
      globe.globeOffset([sx + (x - sx) * e, sy + (y - sy) * e]);
      scheduleDeclutter();
      if (k < 1) offsetFrame = requestAnimationFrame(step);
    };
    offsetFrame = requestAnimationFrame(step);
  }

  let spinFrame = 0;
  let spinDone: ((landed: boolean) => void) | null = null;
  function finishSpin(landed: boolean) {
    spinFrame = 0;
    const done = spinDone;
    spinDone = null;
    done?.(landed);
  }
  function cancelSpin() {
    if (spinFrame) cancelAnimationFrame(spinFrame);
    finishSpin(false);
  }
  // Grabbing the globe mid-spin stops it where it is.
  controls.addEventListener('start', cancelSpin);

  const onResize = () => {
    globe.width(container.clientWidth).height(container.clientHeight);
    scheduleDeclutter();
  };
  window.addEventListener('resize', onResize);

  return {
    flyTo(lat: number, lng: number, alt: number, ms = 1400) {
      cancelSpin();
      globe.pointOfView({ lat, lng, altitude: alt }, ms);
    },
    /**
     * "Spin the globe": whirls several full turns, slows down and lands on the
     * given point, zooming in at the end. Resolves true when it landed, false
     * when it was interrupted (the visitor grabbed the globe, or another move).
     */
    spinTo(lat: number, lng: number, alt: number, ms = 5200, turns = 3) {
      cancelSpin();
      controls.autoRotate = false;
      const from = globe.pointOfView();
      // Always spin eastwards (like the auto-rotation), several full turns past the target.
      const delta = ((((lng - from.lng) % 360) + 360) % 360) + 360 * turns;
      const peak = Math.max(from.altitude, startAlt() * 1.15);
      const start = performance.now();
      return new Promise<boolean>((resolve) => {
        spinDone = resolve;
        const step = (now: number) => {
          const k = Math.min(1, (now - start) / ms);
          const turn = 1 - Math.pow(1 - k, 4); // fast start, long slow finish
          const settle = k < 0.55 ? 0 : (k - 0.55) / 0.45;
          const s = settle * settle * (3 - 2 * settle);
          globe.pointOfView({
            lng: from.lng + delta * turn,
            lat: from.lat + (lat - from.lat) * s,
            altitude: k < 0.55 ? from.altitude + (peak - from.altitude) * Math.min(1, k / 0.25) : peak + (alt - peak) * s,
          });
          if (k < 1) spinFrame = requestAnimationFrame(step);
          else finishSpin(true);
        };
        spinFrame = requestAnimationFrame(step);
      });
    },
    isSpinning: () => spinFrame !== 0,
    /** Back to the starting view of the whole globe. */
    home() {
      cancelSpin();
      globe.pointOfView({ lat: 22, lng: globe.pointOfView().lng, altitude: startAlt() }, 1200);
    },
    zoomBy(factor: number) {
      const pov = globe.pointOfView();
      globe.pointOfView({ altitude: Math.max(0.25, Math.min(4, pov.altitude * factor)) }, 400);
    },
    setMode(next: PickMode) {
      mode = next;
      container.dataset.mode = next;
      refreshPolygons();
      globe.polygonLabel((d) => tooltip(d as CountryFeature));
    },
    getMode: () => mode,
    setStyle(next: GlobeStyle) {
      style = next;
      container.dataset.style = next;
      if (next === 'satellite' && !satellite) {
        const base = import.meta.env.BASE_URL;
        const map = loader.load(`${base}textures/earth-blue-marble.jpg`, () => applyStyle());
        map.colorSpace = SRGBColorSpace;
        const bump = loader.load(`${base}textures/earth-topology.png`);
        satellite = { map, bump };
        return;
      }
      applyStyle();
    },
    getStyle: () => style,
    setAutoRotate(on: boolean) {
      controls.autoRotate = on;
    },
    isAutoRotating: () => controls.autoRotate,
    setOffset(x: number, y: number) {
      animateOffset(x, y);
    },
    setHighlight(next: Highlight) {
      const extraChanged =
        (hl.extraMarker?.name ?? '') !== (next.extraMarker?.name ?? '') ||
        hl.extraMarker?.lat !== next.extraMarker?.lat;
      hl = next;
      for (const [id, el] of markerEls) el.classList.toggle('is-selected', id === next.cityId);
      if (extraChanged) {
        extraDatum = next.extraMarker
          ? { id: '__extra', name: next.extraMarker.name, lat: next.extraMarker.lat, lng: next.extraMarker.lng, tier: 1 }
          : null;
        markerEls.delete('__extra');
        markerKey = ''; // a new extra marker must be rebuilt even if the id list matches
      }
      syncMarkers();
      globe.ringsData(next.point ? [next.point] : []);
      refreshPolygons();
      scheduleDeclutter();
    },
    /** Colour every country with `fn` (hex colours), or go back to the normal look with null. */
    setPaint(fn: ((iso2: string) => string | undefined) | null, note?: (iso2: string) => string | undefined) {
      paint = fn;
      paintNote = note ?? null;
      refreshPolygons();
      globe.polygonLabel((d) => tooltip(d as CountryFeature));
    },
    setRoute(from?: { lat: number; lng: number }, to?: { lat: number; lng: number }) {
      globe.arcsData(
        from && to ? [{ startLat: from.lat, startLng: from.lng, endLat: to.lat, endLng: to.lng }] : [],
      );
    },
  };
}

export type GlobeController = ReturnType<typeof createGlobe>;

/** Great-circle distance in degrees. */
function angularDistance(lat1: number, lng1: number, lat2: number, lng2: number) {
  const r = Math.PI / 180;
  const cos =
    Math.sin(lat1 * r) * Math.sin(lat2 * r) + Math.cos(lat1 * r) * Math.cos(lat2 * r) * Math.cos((lng2 - lng1) * r);
  return Math.acos(Math.max(-1, Math.min(1, cos))) / r;
}

function withAlpha(hex: string, a: number) {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${a})`;
}

function esc(s: string) {
  return s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
}
