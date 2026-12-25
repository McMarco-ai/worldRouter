/**
 * Link-preview images ("og:image"): the 1200×630 picture WhatsApp, Facebook,
 * X, LinkedIn, Slack… show when someone shares a page. Each one is a globe
 * turned to the destination, its country lit up, with the page's title.
 *
 * This file only builds SVG text; the build (vite.config.ts) turns it into PNG.
 */
import { COUNTRY_FEATURES } from '../lib/places';

export interface OgCard {
  /** Where the PNG goes, relative to the site root, e.g. "things-to-do/rome/og.png". */
  file: string;
  kicker: string;
  title: string;
  subtitle: string;
  /** Centre of the globe. */
  lat: number;
  lng: number;
  /** Countries to light up (ISO alpha-2), and where to put the pin, if anywhere. */
  highlight: string[];
  pin?: { lat: number; lng: number };
  /** Text in the bottom corner, e.g. "worldrouter.pt". */
  brand: string;
}

export const OG_WIDTH = 1200;
export const OG_HEIGHT = 630;

const FONT = "'Segoe UI', 'Helvetica Neue', Helvetica, Arial, sans-serif";
const CX = 880;
const CY = 345;
const R = 300;

const xml = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' })[c]!);

/** Orthographic projection onto the globe disc; points behind the globe are pushed to its edge. */
function projector(lat0: number, lng0: number) {
  const r = Math.PI / 180;
  const sin0 = Math.sin(lat0 * r);
  const cos0 = Math.cos(lat0 * r);
  return (lng: number, lat: number): [x: number, y: number, front: boolean] => {
    const phi = lat * r;
    const dl = (lng - lng0) * r;
    const cosc = sin0 * Math.sin(phi) + cos0 * Math.cos(phi) * Math.cos(dl);
    let x = Math.cos(phi) * Math.sin(dl);
    let y = cos0 * Math.sin(phi) - sin0 * Math.cos(phi) * Math.cos(dl);
    if (cosc < 0) {
      const len = Math.hypot(x, y) || 1;
      x /= len;
      y /= len;
    }
    return [CX + x * R, CY - y * R, cosc >= 0];
  };
}

type Project = ReturnType<typeof projector>;

function ringPath(ring: number[][], project: Project): string {
  let front = 0;
  const pts = ring.map(([lng, lat]) => {
    const [x, y, f] = project(lng, lat);
    if (f) front++;
    return `${x.toFixed(1)} ${y.toFixed(1)}`;
  });
  return front ? `M${pts.join('L')}Z` : '';
}

function countryPaths(project: Project, highlight: Set<string>) {
  let land = '';
  let lit = '';
  for (const f of COUNTRY_FEATURES) {
    const polys = (f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates) as number[][][][];
    const d = polys.map((rings) => ringPath(rings[0], project)).join('');
    if (!d) continue;
    if (highlight.has(f.properties.iso2)) lit += d;
    else land += d;
  }
  return { land, lit };
}

/** Meridians and parallels every 30°, front side only. */
function graticule(project: Project) {
  const lines: string[] = [];
  const line = (pts: [number, number][]) => {
    let d = '';
    let pen = false;
    for (const [lng, lat] of pts) {
      const [x, y, f] = project(lng, lat);
      if (!f) {
        pen = false;
        continue;
      }
      d += `${pen ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`;
      pen = true;
    }
    if (d) lines.push(d);
  };
  for (let lng = -180; lng < 180; lng += 30) line(Array.from({ length: 37 }, (_, i) => [lng, -90 + i * 5] as [number, number]));
  for (let lat = -60; lat <= 60; lat += 30) line(Array.from({ length: 73 }, (_, i) => [-180 + i * 5, lat] as [number, number]));
  return lines.join('');
}

/** Greedy word wrap to lines of at most `max` characters. */
function wrap(text: string, max: number): string[] {
  const lines: string[] = [];
  let current = '';
  for (const word of text.split(/\s+/)) {
    const next = current ? `${current} ${word}` : word;
    if (next.length <= max || !current) current = next;
    else {
      lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);
  return lines;
}

/** Splits a title into at most 3 lines that fit the text column, shrinking the font when needed. */
function titleLines(title: string): { lines: string[]; size: number } {
  const maxWidth = 560;
  for (const size of [92, 80, 68, 58, 50]) {
    const perLine = Math.floor(maxWidth / (size * 0.66));
    const lines: string[] = [];
    let current = '';
    for (const word of title.split(/\s+/)) {
      const next = current ? `${current} ${word}` : word;
      if (next.length <= perLine || !current) current = next;
      else {
        lines.push(current);
        current = word;
      }
    }
    if (current) lines.push(current);
    if (lines.length <= (size >= 80 ? 2 : 3) && lines.every((l) => l.length <= perLine)) return { lines, size };
  }
  return { lines: [title], size: 50 };
}

const LOGO = `<g transform="translate(72 548) scale(1.5)">
<circle cx="16" cy="16" r="13" fill="none" stroke="url(#brand)" stroke-width="2.4"/>
<ellipse cx="16" cy="16" rx="5.5" ry="13" fill="none" stroke="url(#brand)" stroke-width="2" opacity=".75"/>
<path d="M3.5 12.5h25M3.5 19.5h25" stroke="url(#brand)" stroke-width="1.6" opacity=".55"/>
<circle cx="22.5" cy="9.5" r="3" fill="#fff"/></g>`;

export function ogSvg(card: OgCard): string {
  const project = projector(card.lat, card.lng);
  const { land, lit } = countryPaths(project, new Set(card.highlight));
  const { lines, size } = titleLines(card.title);
  const lineHeight = Math.round(size * 1.04);
  const titleTop = 235 - ((lines.length - 1) * lineHeight) / 2;

  let pin = '';
  if (card.pin) {
    const [x, y, front] = project(card.pin.lng, card.pin.lat);
    if (front) {
      pin = `<circle cx="${x}" cy="${y}" r="34" fill="none" stroke="#ff8a5c" stroke-opacity=".35" stroke-width="3"/>
<circle cx="${x}" cy="${y}" r="20" fill="none" stroke="#ff8a5c" stroke-opacity=".6" stroke-width="3"/>
<circle cx="${x}" cy="${y}" r="10" fill="#ff6a3d" stroke="#fff" stroke-width="4"/>`;
    }
  }

  const title = lines
    .map((l, i) => `<tspan x="72" y="${Math.round(titleTop + i * lineHeight)}">${xml(l)}</tspan>`)
    .join('');
  const subtitleY = Math.round(titleTop + (lines.length - 1) * lineHeight + size * 0.62 + 34);
  const subtitle = wrap(card.subtitle, 34)
    .slice(0, 2)
    .map((l, i) => `<tspan x="72" y="${subtitleY + i * 40}">${xml(l)}</tspan>`)
    .join('');

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${OG_WIDTH}" height="${OG_HEIGHT}" viewBox="0 0 ${OG_WIDTH} ${OG_HEIGHT}">
<defs>
<linearGradient id="brand" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffb08a"/><stop offset="1" stop-color="#ff6a3d"/></linearGradient>
<clipPath id="disc"><circle cx="${CX}" cy="${CY}" r="${R}"/></clipPath>
</defs>
<rect width="100%" height="100%" fill="#070c26"/>
<circle cx="${CX}" cy="${CY}" r="${R + 46}" fill="#6f8dff" fill-opacity=".06"/>
<circle cx="${CX}" cy="${CY}" r="${R + 26}" fill="#6f8dff" fill-opacity=".09"/>
<circle cx="${CX}" cy="${CY}" r="${R + 10}" fill="#6f8dff" fill-opacity=".14"/>
<circle cx="${CX}" cy="${CY}" r="${R}" fill="#0d1a45"/>
<g clip-path="url(#disc)">
<path d="${graticule(project)}" fill="none" stroke="#9fb6ff" stroke-opacity=".12" stroke-width="1.2"/>
<path d="${land}" fill="#8ea6f0" fill-opacity=".3" stroke="#bfd0ff" stroke-opacity=".45" stroke-width="1"/>
<path d="${lit}" fill="#ff8a5c" fill-opacity=".9" stroke="#ffd2bd" stroke-width="1.4"/>
${pin}
</g>
<circle cx="${CX}" cy="${CY}" r="${R}" fill="none" stroke="#9fb6ff" stroke-opacity=".35" stroke-width="2"/>
<text x="72" y="${Math.round(titleTop - size * 0.95)}" font-family="${FONT}" font-size="24" font-weight="700" letter-spacing="4" fill="#ff9a6c">${xml(card.kicker.toUpperCase())}</text>
<text font-family="${FONT}" font-size="${size}" font-weight="800" fill="#ffffff" letter-spacing="-1">${title}</text>
<text font-family="${FONT}" font-size="30" fill="#b9c3ea">${subtitle}</text>
${LOGO}
<text x="128" y="584" font-family="${FONT}" font-size="28" font-weight="700" fill="#ffffff">${xml(card.brand)}</text>
</svg>`;
}
