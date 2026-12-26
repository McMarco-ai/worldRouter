/**
 * Builds the HTML of every destination page at build time (and on request in
 * `npm run dev`). The output is plain HTML that search engines can read; the
 * interactive parts (activity widgets, hotel and flight forms, search) are
 * added in the browser by src/destination.ts.
 *
 * Pure string building: no DOM, no Node APIs.
 */
import { config } from '../config';
import { CITIES, cityById, type City } from '../data/cities';
import { CONTINENTS, type Continent } from '../data/continents';
import { CONTINENT_BLURBS, guideFor } from '../data/guides';
import { CITY_GUIDES, cityGuideFor, type CityGuide } from '../data/cityGuides';
import { ESSENTIALS } from '../data/essentials';
import { airaloUrl, aviasalesHomeUrl, bookingSearchUrl, gygSearchUrl, kiwitaxiUrl, moreActivityLinks, yesimUrl } from '../lib/affiliates';
import { MONTHS_SHORT, bestMonths, climateFor, monthRanges, monthScore } from '../lib/climate';
import { VISA_GROUPS, visaFor, visaName, visaPassports, visaSource, visaSummary, visaText, visaUpdated, type VisaGroup } from '../lib/visa';
import { DIRECTORY_PATH, MONTH_SLUGS, MY_MAP_PATH, VISA_DIR, WHERE_DIR, allPages, monthPagePath, pageByPath, pageForRoute, visaPagePath, type PageDef } from '../lib/pages';
import { allCountries, citiesInContinent, citiesInCountry, countryOfCity, flagUrl, getCountry, normalize, type CountryInfo, type Place } from '../lib/places';
import type { OgCard } from './og';

export interface RenderedPage {
  path: string;
  head: string;
  body: string;
}

/* ── Helpers ──────────────────────────────────────────────────────────────── */

const esc = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

const rootFor = (path: string) => '../'.repeat(path.split('/').filter(Boolean).length);
const absolute = (path: string) => (config.siteUrl ? `${config.siteUrl.replace(/\/$/, '')}/${path}` : '');
const hrefOf = (route: string, root: string) => {
  const page = pageForRoute(route);
  return page ? root + page.path : undefined;
};
const sponsored = (href: string, cls: string, inner: string) =>
  `<a class="${cls}" href="${esc(href)}" target="_blank" rel="sponsored noopener">${inner}</a>`;
const ext = `<svg class="ext" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 4h6v6"/><path d="M20 4 10 14"/><path d="M19 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1h5"/></svg>`;
const flagImg = (iso2: string | undefined, w = 36, hgt = 26) => {
  const src = flagUrl(iso2);
  return src ? `<img class="flag" src="${src}" alt="" width="${w}" height="${hgt}" loading="lazy">` : '';
};
const clip = (s: string, n: number) => (s.length <= n ? s : `${s.slice(0, n - 1).replace(/[\s,;:]+\S*$/, '')}…`);
/** A meta description: the main sentence, plus the extra one only when it still fits. */
const fit = (main: string, extra: string, max = 160) => (main.length + extra.length <= max ? main + extra : clip(main, max));
const list = (items: string[]) =>
  items.length <= 1 ? items.join('') : `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`;

function distanceKm(a: { lat: number; lng: number }, b: { lat: number; lng: number }) {
  const r = Math.PI / 180;
  const dLat = (b.lat - a.lat) * r;
  const dLng = (b.lng - a.lng) * r;
  const x = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(dLng / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(x));
}

/* ── Shared page parts ────────────────────────────────────────────────────── */

const LOGO = `<svg class="brand-mark" width="28" height="28" viewBox="0 0 32 32" aria-hidden="true"><defs><linearGradient id="bmp" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffb08a"/><stop offset="1" stop-color="#ff6a3d"/></linearGradient></defs><circle cx="16" cy="16" r="13" fill="none" stroke="url(#bmp)" stroke-width="2.4"/><ellipse cx="16" cy="16" rx="5.5" ry="13" fill="none" stroke="url(#bmp)" stroke-width="2" opacity=".75"/><path d="M3.5 12.5h25M3.5 19.5h25" stroke="url(#bmp)" stroke-width="1.6" opacity=".55"/><circle cx="22.5" cy="9.5" r="3" fill="#ff6a3d"/></svg>`;

function header(root: string, globeHash: string) {
  return `<header class="site-header"><div class="wrap header-inner">
<a class="page-brand" href="${root}">${LOGO}<span>${esc(config.siteName)}</span></a>
<div id="search-root" class="search-root"></div>
<nav class="header-nav" aria-label="Site">
<a href="${root}${DIRECTORY_PATH}">Destinations</a>
<a class="globe-btn" href="${root}${globeHash}"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M3 12h18"/><path d="M12 3a14 14 0 0 1 0 18a14 14 0 0 1 0-18z"/></svg><span>Globe</span></a>
</nav>
</div></header>`;
}

function footer(root: string) {
  return `<footer class="page-foot"><div class="wrap">
<p>${esc(config.siteName)} may earn a commission when you book through partner links, at no extra cost to you. Prices and availability are set by our partners.</p>
<p><a href="${root}">Explore the globe</a> · <a href="${root}${DIRECTORY_PATH}">All destinations</a> · <a href="${root}${WHERE_DIR}">Where to go when</a> · <a href="${root}${VISA_DIR}">Visa requirements</a> · <a href="${root}${MY_MAP_PATH}">Travel map</a></p>
</div></footer>`;
}

type Crumb = [label: string, href?: string];

function breadcrumbs(crumbs: Crumb[]) {
  return `<nav class="breadcrumbs" aria-label="Breadcrumb"><ol>${crumbs
    .map(([label, href], i) =>
      i === crumbs.length - 1
        ? `<li><span aria-current="page">${esc(label)}</span></li>`
        : `<li>${href ? `<a href="${href}">${esc(label)}</a>` : esc(label)}</li>`,
    )
    .join('')}</ol></nav>`;
}

/** The site's address without "https://", for preview images: "worldrouter.pt". */
const brandHost = () => (config.siteUrl ? new URL(config.siteUrl).host : config.siteName);

/** Each page's preview image sits next to it: things-to-do/rome/og.png. */
export const ogFileFor = (path: string) => `${path}og.png`;

/** Link-preview tags (Open Graph and X/Twitter). Images need an absolute address, so they need siteUrl. */
export function shareTags(opts: { path: string; title: string; description: string; imageAlt: string; type?: string }) {
  const url = absolute(opts.path);
  const image = absolute(ogFileFor(opts.path));
  const lines = [
    `<meta property="og:type" content="${opts.type ?? 'website'}">`,
    `<meta property="og:site_name" content="${esc(config.siteName)}">`,
    `<meta property="og:title" content="${esc(opts.title)}">`,
    `<meta property="og:description" content="${esc(opts.description)}">`,
    `<meta name="twitter:card" content="summary_large_image">`,
    `<meta name="twitter:title" content="${esc(opts.title)}">`,
    `<meta name="twitter:description" content="${esc(opts.description)}">`,
  ];
  if (url) lines.push(`<meta property="og:url" content="${esc(url)}">`);
  if (image) {
    lines.push(
      `<meta property="og:image" content="${esc(image)}">`,
      `<meta property="og:image:width" content="1200">`,
      `<meta property="og:image:height" content="630">`,
      `<meta property="og:image:alt" content="${esc(opts.imageAlt)}">`,
      `<meta name="twitter:image" content="${esc(image)}">`,
    );
  }
  return lines.join('\n');
}

function head(opts: {
  path: string;
  title: string;
  description: string;
  imageAlt: string;
  crumbs?: { label: string; path: string }[];
  extraLd?: object;
}) {
  const url = absolute(opts.path);
  const lines = [
    `<title>${esc(opts.title)}</title>`,
    `<meta name="description" content="${esc(opts.description)}">`,
    shareTags({ path: opts.path, title: opts.title, description: opts.description, imageAlt: opts.imageAlt, type: opts.extraLd ? 'article' : 'website' }),
  ];
  if (opts.extraLd) lines.push(`<script type="application/ld+json">${JSON.stringify(opts.extraLd).replace(/</g, '\\u003c')}</script>`);
  if (url) {
    lines.push(`<link rel="canonical" href="${esc(url)}">`);
    if (opts.crumbs?.length) {
      const ld = {
        '@context': 'https://schema.org',
        '@type': 'BreadcrumbList',
        itemListElement: opts.crumbs.map((c, i) => ({
          '@type': 'ListItem',
          position: i + 1,
          name: c.label,
          item: absolute(c.path),
        })),
      };
      lines.push(`<script type="application/ld+json">${JSON.stringify(ld).replace(/</g, '\\u003c')}</script>`);
    }
  }
  return lines.join('\n');
}

/** Breadcrumb trail for a place: Home › continent › country › city. */
function trail(place: Place, root: string): { crumbs: Crumb[]; ld: { label: string; path: string }[] } {
  const crumbs: Crumb[] = [['Home', root]];
  const ld = [{ label: 'Home', path: '' }];
  const push = (label: string, route: string) => {
    const page = pageForRoute(route);
    crumbs.push([label, page ? root + page.path : undefined]);
    if (page) ld.push({ label, path: page.path });
  };
  if (place.continent && place.kind !== 'continent') push(place.continent.name, `continent/${place.continent.id}`);
  if (place.kind === 'city' && place.country) {
    // Skip it when the country and the city share one page (Malta, Singapore…).
    const countryRoute = `country/${place.country.id}`;
    if (pageForRoute(countryRoute)?.route !== place.route) push(place.country.name, countryRoute);
  }
  crumbs.push([place.name]);
  const self = pageForRoute(place.route);
  if (self) ld.push({ label: place.name, path: self.path });
  return { crumbs, ld };
}

function hero(opts: { place: Place; root: string; crumbs: Crumb[]; title: string; lede: string; actions: string }) {
  const { place } = opts;
  const flag = place.kind !== 'continent' ? flagImg(place.country?.iso2, 44, 32) : '';
  return `<section class="dest-hero" style="--tint:${place.continent?.color ?? '#7aa2ff'}"><div class="wrap">
${breadcrumbs(opts.crumbs)}
<div class="hero-title">${flag}<h1>${esc(opts.title)}</h1></div>
<p class="lede">${esc(opts.lede)}</p>
<div class="dest-actions">${opts.actions}</div>
</div></section>`;
}

function experiences(place: Place, heading: string) {
  return `<section class="block" id="experiences">
<div class="block-head"><h2>${esc(heading)}</h2><span class="source">by GetYourGuide</span></div>
<div class="filter-bar" data-mount="filters"></div>
<div data-mount="gyg" class="widget-mount"><noscript>${sponsored(gygSearchUrl(place.name), 'text-link', `See activities in ${esc(place.name)} on GetYourGuide ${ext}`)}</noscript></div>
<div class="cta-row page-cta">
${sponsored(gygSearchUrl(place.name), 'btn btn-primary', `<span>All activities in ${esc(place.name)} on GetYourGuide</span>${ext}`)}
</div>
${place.kind === 'continent' ? '' : `<p class="more-partners">Also compare: ${moreActivityLinks(place.name, (place.country?.continent ?? place.continent)?.id)
  .map((l) => sponsored(l.href, 'text-link', `${esc(l.label)} ${ext}`))
  .join(' ')}</p>`}
</section>`;
}

function transfersBlock(place: Place, to: string) {
  return `<section class="block" id="transfers">
<div class="block-head"><h2>Airport transfers &amp; taxis to ${esc(to)}</h2><span class="source">by Kiwitaxi</span></div>
<p class="fine">Fixed-price rides booked ahead: the driver meets you at arrivals and waits if the flight is late.</p>
<div data-mount="transfers" data-to="${esc(to)}" class="widget-mount"><noscript>${sponsored(kiwitaxiUrl(place.country), 'text-link', `Book a transfer on Kiwitaxi ${ext}`)}</noscript></div>
</section>`;
}

function planAside(place: Place) {
  return `<aside class="dest-aside" id="plan"><div class="plan-card">
<h2>Plan your trip to ${esc(place.name)}</h2>
<div data-mount="plan">
<p>${sponsored(bookingSearchUrl({ destination: place.query }), 'text-link', `Hotels in ${esc(place.name)} on Booking.com ${ext}`)}</p>
<p>${sponsored(aviasalesHomeUrl(), 'text-link', `Search flights on Aviasales ${ext}`)}</p>
</div>
${place.kind === 'continent' ? '' : `<p class="transfer-line">${sponsored(kiwitaxiUrl(place.country), 'text-link', `Airport transfer on Kiwitaxi ${ext}`)}</p>`}
${place.country?.iso2 ? `<p class="esim-line">${sponsored(yesimUrl(place.country), 'text-link', `eSIM for ${esc(place.country.name)} on Yesim ${ext}`)}</p>` : ''}
</div></aside>`;
}

/* ── Know before you go: weather, practical facts, entry rules ────────────── */

function weatherBlock(cityId: string, name: string, root: string) {
  const c = climateFor(cityId);
  if (!c) return '';
  const best = monthRanges(bestMonths(c));
  const max = Math.max(...c.hi, 1);
  const maxRain = Math.max(...c.rain, 1);
  const cols = c.hi
    .map(
      (hi, i) => `<div class="cc-col" title="${MONTHS_SHORT[i]}: ${hi}° / ${c.lo[i]}°, ${c.rain[i]} mm"><span class="cc-hi">${hi}°</span><span class="cc-bar" style="height:${Math.round(
        Math.max(8, (Math.max(hi, 0) / max) * 80),
      )}px;--t:${hi}"></span><span class="cc-lo">${c.lo[i]}°</span><span class="cc-rain" style="height:${Math.round(4 + (c.rain[i] / maxRain) * 26)}px"></span><span class="cc-m">${MONTHS_SHORT[i]}</span></div>`,
    )
    .join('');
  const wettest = MONTHS_SHORT[c.rain.indexOf(Math.max(...c.rain))];
  const hottest = MONTHS_SHORT[c.hi.indexOf(Math.max(...c.hi))];
  return `<section class="block" id="weather">
<h2>Weather in ${esc(name)} by month</h2>
${best ? `<p class="best-time"><strong>Best time to visit ${esc(name)}: ${esc(best)}</strong>, when days are pleasant and rain is light. ${esc(hottest)} is the warmest month (around ${Math.max(...c.hi)}°C) and ${esc(wettest)} the wettest.</p>` : ''}
<div class="climate-chart" role="img" aria-label="Average daily high and low temperatures and rainfall in ${esc(name)} by month">${cols}</div>
<p class="fine">Average daily high and low (°C) and rainfall (blue bars). Long-term climate averages from NASA POWER; a single year can differ.</p>
${bestMonths(c).length && bestMonths(c).length < 12 ? `<p class="month-links">Where else is great then? ${bestMonths(c)
    .slice(0, 4)
    .map((m) => `<a href="${root}${monthPagePath(m)}">${MONTHS[m]}</a>`)
    .join(' · ')}</p>` : ''}
</section>`;
}

function essentialsBlock(country: CountryInfo, root: string) {
  const e = ESSENTIALS[country.iso2];
  if (!e) return '';
  const rows: [string, string][] = [
    ['Capital', e.capital ?? ''],
    ['Currency', e.currency.map((x) => `${x.name} (${x.code}${x.symbol ? `, ${x.symbol}` : ''})`).join(', ')],
    ['Languages', e.languages.join(', ')],
    ['Power plugs', `Type ${list(e.plugs)} · ${e.voltage}`],
    ['Driving', `On the ${e.drive}`],
    ['Emergency', e.emergency],
    ['Calling code', e.calling],
    ['Tipping', e.tipping],
  ];
  return `<section class="block" id="essentials">
<h2>Know before you go: ${esc(country.name)}</h2>
<dl class="facts">${rows
    .filter(([, v]) => v)
    .map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`)
    .join('')}</dl>
<div class="esim-cta"><div><strong>Stay connected in ${esc(country.name)}</strong><span>Install an eSIM before you fly and skip roaming fees. Or ${sponsored(
    airaloUrl(country),
    'text-link',
    'compare plans on Airalo',
  )}.</span></div>${sponsored(yesimUrl(country), 'btn btn-primary', `<span>Get an eSIM</span>${ext}`)}</div>
<p class="fine">Checked December 2026. Currency, language and calling-code data from <a href="https://github.com/mledoze/countries" rel="nofollow noopener" target="_blank">mledoze/countries</a> (ODbL). Visa rules for ${esc(country.name)}: <a href="#visa">see below</a> or <a href="${root}#/visa">the visa map</a>.</p>
</section>`;
}

/** Passports most visitors hold, for the entry table on country pages. */
const COMMON_PASSPORTS = ['US', 'GB', 'CA', 'AU', 'DE', 'FR', 'ES', 'IT', 'PT', 'BR', 'MX', 'IN', 'CN', 'ZA'];

function entryBlock(country: CountryInfo, root: string) {
  const rows = COMMON_PASSPORTS.filter((p) => p !== country.iso2)
    .map((p) => ({ p, e: visaFor(p, country.iso2) }))
    .filter((x) => x.e && x.e.group !== 'unknown');
  if (!rows.length) return '';
  const free = visaPassports.filter((p) => {
    const g = visaFor(p, country.iso2)?.group;
    return g === 'free' || g === 'eta';
  }).length;
  return `<section class="block" id="visa">
<h2>Do I need a visa for ${esc(country.name)}?</h2>
<p>Holders of ${free} passports can visit ${esc(country.name)} without applying for a visa in advance (some need an online travel authorisation). Here is what the most common passports need:</p>
<table class="visa-table"><thead><tr><th>Passport</th><th>Entry to ${esc(country.name)}</th></tr></thead><tbody>${rows
    .map(
      ({ p, e }) =>
        `<tr><td><a href="${root}${visaPagePath(visaName(p))}">${flagImg(p, 20, 14)}${esc(visaName(p))}</a></td><td><span class="visa-pill g-${e!.group}">${esc(visaText(e!))}</span></td></tr>`,
    )
    .join('')}</tbody></table>
<p class="fine">Community data from Wikipedia (CC BY-SA 4.0), checked ${visaUpdated}. Rules change: always confirm with the embassy before you travel. <a href="${root}#/visa">Check any passport on the visa map</a>.</p>
</section>`;
}

function heroActions(place: Place, root: string, withPlan: boolean) {
  return [
    sponsored(gygSearchUrl(place.name), 'btn btn-primary', `<span>Browse all activities</span>${ext}`),
    withPlan ? `<a class="btn btn-glass" href="#plan">Hotels &amp; flights</a>` : '',
    `<a class="btn btn-glass" href="${root}#/${place.route}">See it on the globe</a>`,
  ].join('');
}

function cityCards(cities: City[], root: string) {
  return `<ul class="city-cards">${cities
    .map((c) => {
      const g = guideFor(c.id);
      const href = hrefOf(`city/${c.id}`, root)!;
      const tag = cityGuideFor(c.id) ? '<span class="cc-tag">Travel guide</span>' : '';
      return `<li><a class="city-card" href="${href}">${tag}<span class="cc-name">${esc(c.name)}</span>${
        g ? `<span class="cc-blurb">${esc(g.blurb)}</span><span class="cc-sights">${esc(g.sights.slice(0, 3).join(' · '))}</span>` : ''
      }</a></li>`;
    })
    .join('')}</ul>`;
}

function linkList(items: { label: string; href: string; iso2?: string }[]) {
  return `<ul class="link-list">${items
    .map((i) => `<li><a href="${i.href}">${i.iso2 ? flagImg(i.iso2, 20, 14) : ''}<span>${esc(i.label)}</span></a></li>`)
    .join('')}</ul>`;
}

/* ── City pages ───────────────────────────────────────────────────────────── */

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const monthYear = (ym: string) => `${MONTHS[Number(ym.slice(5, 7)) - 1]} ${ym.slice(0, 4)}`;

/** The long-form guide sections, for cities that have one in cityGuides.ts. */
function guideSections(city: City, g: CityGuide) {
  const overview = `<section class="block guide-block" id="overview">
<p class="guide-updated">Travel guide · Updated ${monthYear(g.updated)}</p>
${g.overview.map((p) => `<p class="guide-lead">${esc(p)}</p>`).join('')}
</section>`;

  const bestTime = `<section class="block guide-block" id="best-time">
<h2>Best time to visit ${esc(city.name)}</h2>
<p class="guide-summary">${esc(g.bestTime.summary)}</p>
<dl class="season-grid">${g.bestTime.seasons.map(([label, text]) => `<div class="season"><dt>${esc(label)}</dt><dd>${esc(text)}</dd></div>`).join('')}</dl>
</section>`;

  const stay = `<section class="block guide-block" id="where-to-stay">
<h2>Where to stay in ${esc(city.name)}</h2>
<ul class="area-grid">${g.stay
    .map(
      (a) => `<li class="area"><span class="area-for">${esc(a.bestFor)}</span><h3>${esc(a.area)}</h3><p>${esc(a.text)}</p>${sponsored(
        bookingSearchUrl({ destination: `${a.area}, ${city.name}` }),
        'area-link',
        `Hotels in ${esc(a.area)} ${ext}`,
      )}</li>`,
    )
    .join('')}</ul>
</section>`;

  const itinerary = `<section class="block guide-block" id="itinerary">
<h2>${esc(city.name)} in ${g.itinerary.length} days: itinerary</h2>
<ol class="itinerary">${g.itinerary
    .map(
      (day, i) => `<li class="day"><h3><span class="day-num">Day ${i + 1}</span>${esc(day.title)}</h3><ul class="stops">${day.stops
        .map(
          (stop) =>
            `<li>${esc(stop.text)}${stop.book ? ` ${sponsored(gygSearchUrl(stop.book), 'stop-book', `Book ${ext}`)}` : ''}</li>`,
        )
        .join('')}</ul></li>`,
    )
    .join('')}</ol>
</section>`;

  const practical = `<section class="block guide-block" id="getting-around">
<h2>Getting around ${esc(city.name)}</h2>
<ul class="guide-list">${g.gettingAround.map((t) => `<li>${esc(t)}</li>`).join('')}</ul>
</section>
<section class="block guide-block" id="tips">
<h2>Tips for visiting ${esc(city.name)}</h2>
<ul class="guide-list tips">${g.tips.map((t) => `<li>${esc(t)}</li>`).join('')}</ul>
</section>`;

  const toc = `<nav class="guide-toc" aria-label="In this guide"><span>In this guide</span>${[
    ['best-time', 'Best time to visit'],
    ['where-to-stay', 'Where to stay'],
    ['itinerary', `${g.itinerary.length}-day itinerary`],
    ['experiences', 'Tours'],
    ['getting-around', 'Getting around'],
    ['tips', 'Tips'],
  ]
    .map(([id, label]) => `<a href="#${id}">${esc(label)}</a>`)
    .join('')}</nav>`;

  return { toc, overview, bestTime, stay, itinerary, practical };
}

function cityPage(def: PageDef, city: City): RenderedPage {
  const place = def.place();
  const root = rootFor(def.path);
  const guide = guideFor(city.id);
  const country = place.country;
  const { crumbs, ld } = trail(place, root);
  const sights = guide?.sights ?? [];

  const sightLinks = sights
    .map((s) => {
      const q = normalize(s).includes(normalize(city.name)) ? s : `${s} ${city.name}`;
      return `<li>${sponsored(gygSearchUrl(q), 'sight', `<span class="sight-name">${esc(s)}</span><span class="sight-cta">Tickets &amp; tours ${ext}</span>`)}</li>`;
    })
    .join('');

  const sameCountry = country ? citiesInCountry(country.iso2).filter((c) => c.id !== city.id) : [];
  const nearby = CITIES.filter((c) => c.country !== city.country)
    .map((c) => ({ c, d: distanceKm(city, c) }))
    .sort((a, b) => a.d - b.d)
    .slice(0, 8)
    .map(({ c }) => c);

  const more = [
    sameCountry.length && country
      ? `<h2>More in ${esc(country.name)}</h2>${linkList(sameCountry.map((c) => ({ label: c.name, href: hrefOf(`city/${c.id}`, root)! })))}`
      : '',
    `<h2>Nearby destinations</h2>${linkList(
      nearby.map((c) => ({ label: `${c.name}, ${countryOfCity(c)?.name ?? ''}`, href: hrefOf(`city/${c.id}`, root)!, iso2: c.country })),
    )}`,
  ].join('');

  const cg = cityGuideFor(city.id);
  const gs = cg && guideSections(city, cg);

  const description = cg
    ? fit(
        `Plan your trip to ${city.name}: the best time to visit, where to stay, a ${cg.itinerary.length}-day itinerary and the top tours and sights.`,
        ' Book with GetYourGuide.',
      )
    : fit(
    sights.length
      ? `The best things to do in ${city.name}: ${list(sights.slice(0, 3))} tickets and tours, plus hotels and flights.`
      : `The best things to do in ${city.name}: tours, tickets and experiences, plus hotels and flights.`,
    ' Book with GetYourGuide.',
  );

  const body = `<div id="page" data-route="${esc(place.route)}" data-root="${root}">
${header(root, `#/${place.route}`)}
<main>
${hero({
  place,
  root,
  crumbs,
  title: `Things to do in ${city.name}`,
  lede: guide?.blurb ?? `Tours, tickets and experiences in ${city.name}.`,
  actions: heroActions(place, root, true),
})}
<div class="wrap page-grid">
<div class="dest-main">
${gs ? gs.toc + gs.overview : guide?.summary ? `<section class="block guide-block" id="what-to-do"><h2>What to do in ${esc(city.name)}</h2><p class="guide-lead">${esc(guide.summary)}</p></section>` : ''}
${sights.length ? `<section class="block" id="sights"><h2>Top sights in ${esc(city.name)}</h2><ul class="sight-grid">${sightLinks}</ul></section>` : ''}
${gs ? gs.bestTime + gs.stay + gs.itinerary : ''}
${experiences(place, `Top-rated experiences in ${city.name}`)}
${transfersBlock(place, city.name)}
${weatherBlock(city.id, city.name, root)}
${gs ? gs.practical : ''}
${country && pageForRoute(`country/${country.id}`)?.route === place.route ? essentialsBlock(country, root) + entryBlock(country, root) : country && pageForRoute(`country/${country.id}`) ? `<p class="practical-link">Plugs, money, tipping and visa rules: <a href="${root}${pageForRoute(`country/${country.id}`)!.path}#essentials">practical info for ${esc(country.name)}</a>.</p>` : ''}
<section class="block" id="more">${more}</section>
</div>
${planAside(place)}
</div>
</main>
${footer(root)}
</div>`;

  return {
    path: def.path,
    head: head({
      path: def.path,
      title: cg
        ? `${city.name} Travel Guide: Things to Do, Where to Stay & ${cg.itinerary.length}-Day Itinerary | ${config.siteName}`
        : `Things to Do in ${city.name}: Tours, Tickets & Hotels | ${config.siteName}`,
      description,
      imageAlt: `A globe turned to ${city.name}`,
      crumbs: ld,
      extraLd: cg && {
        '@context': 'https://schema.org',
        '@type': 'Article',
        headline: `${city.name} travel guide: things to do, where to stay and a ${cg.itinerary.length}-day itinerary`,
        description,
        dateModified: `${cg.updated}-01`,
        image: absolute(ogFileFor(def.path)) || undefined,
        mainEntityOfPage: absolute(def.path) || undefined,
        publisher: { '@type': 'Organization', name: config.siteName },
      },
    }),
    body,
  };
}

/* ── Country pages ────────────────────────────────────────────────────────── */

function countryPage(def: PageDef, country: CountryInfo): RenderedPage {
  const place = def.place();
  const root = rootFor(def.path);
  const { crumbs, ld } = trail(place, root);
  const cities = citiesInCountry(country.iso2);
  const names = cities.slice(0, 3).map((c) => c.name);
  const lede =
    cities.length > 1
      ? `From ${list(names)}, find the best tours, tickets and experiences in ${country.name}, with hotels and flights in one place.`
      : `Plan a trip to ${country.name}: tours and experiences in ${cities[0].name}, plus hotels and flights.`;

  const neighbours = allCountries()
    .filter((c) => c.continent === country.continent && c.id !== country.id)
    .map((c) => ({ c, page: pageForRoute(`country/${c.id}`) }))
    .filter((x): x is { c: CountryInfo; page: PageDef } => Boolean(x.page) && x.page!.kind === 'country')
    .sort((a, b) => citiesInCountry(b.c.iso2).length - citiesInCountry(a.c.iso2).length)
    .slice(0, 12);

  const body = `<div id="page" data-route="${esc(place.route)}" data-root="${root}">
${header(root, `#/${place.route}`)}
<main>
${hero({ place, root, crumbs, title: `Things to do in ${country.name}`, lede, actions: heroActions(place, root, true) })}
<div class="wrap page-grid">
<div class="dest-main">
<section class="block" id="destinations"><h2>Top destinations in ${esc(country.name)}</h2>${cityCards(cities, root)}</section>
${experiences(place, `Top-rated experiences in ${country.name}`)}
${cities[0] ? transfersBlock(place, cities[0].name) : ''}
${essentialsBlock(country, root)}
${cities[0] ? weatherBlock(cities[0].id, cities[0].name, root) : ''}
${entryBlock(country, root)}
${neighbours.length ? `<section class="block" id="more"><h2>More in ${esc(country.continent.name)}</h2>${linkList(neighbours.map(({ c, page }) => ({ label: c.name, href: root + page.path, iso2: c.iso2 })))}</section>` : ''}
</div>
${planAside(place)}
</div>
</main>
${footer(root)}
</div>`;

  return {
    path: def.path,
    head: head({
      path: def.path,
      title: `Things to Do in ${country.name}: Best Tours & Experiences | ${config.siteName}`,
      description: fit(lede, ' Book with GetYourGuide.'),
      imageAlt: `A globe turned to ${country.name}`,
      crumbs: ld,
    }),
    body,
  };
}

/* ── Continent pages ──────────────────────────────────────────────────────── */

function countryGroups(continent: Continent, root: string) {
  const countries = allCountries()
    .filter((c) => c.continent === continent && c.iso2 && citiesInCountry(c.iso2).length)
    .sort((a, b) => a.name.localeCompare(b.name));
  return `<ul class="country-groups">${countries
    .map((c) => {
      const href = hrefOf(`country/${c.id}`, root);
      const cities = citiesInCountry(c.iso2);
      const title = `${flagImg(c.iso2, 24, 17)}<span>${esc(c.name)}</span>`;
      // A country whose only destination shares its name (Malta, Singapore…) needs no list under it.
      const sole = cities.length === 1 && normalize(cities[0].name) === normalize(c.name);
      const cityList = sole
        ? ''
        : `<ul>${cities.map((city) => `<li><a href="${hrefOf(`city/${city.id}`, root)}">${esc(city.name)}</a></li>`).join('')}</ul>`;
      return `<li class="country-group"><h3>${href ? `<a href="${href}">${title}</a>` : title}</h3>${cityList}</li>`;
    })
    .join('')}</ul>`;
}

function continentPage(def: PageDef, continent: Continent): RenderedPage {
  const place = def.place();
  const root = rootFor(def.path);
  const { crumbs, ld } = trail(place, root);
  const lede = CONTINENT_BLURBS[continent.id] ?? `Tours, tickets and experiences across ${continent.name}.`;
  const top = citiesInContinent(continent.name).filter((c) => c.tier <= 2).slice(0, 8);
  const others = CONTINENTS.filter((c) => c !== continent)
    .map((c) => ({ c, page: pageForRoute(`continent/${c.id}`) }))
    .filter((x) => x.page)
    .map(({ c, page }) => ({ label: c.name, href: root + page!.path }));

  const body = `<div id="page" data-route="${esc(place.route)}" data-root="${root}">
${header(root, `#/${place.route}`)}
<main>
${hero({ place, root, crumbs, title: `Things to do in ${continent.name}`, lede, actions: heroActions(place, root, false) })}
<div class="wrap page-grid no-aside">
<div class="dest-main">
${top.length ? `<section class="block" id="top"><h2>Most popular in ${esc(continent.name)}</h2>${cityCards(top, root)}</section>` : ''}
<section class="block" id="countries"><h2>Destinations by country</h2>${countryGroups(continent, root)}</section>
${experiences(place, `Top-rated experiences in ${continent.name}`)}
<section class="block" id="more"><h2>Other continents</h2>${linkList(others)}</section>
</div>
</div>
</main>
${footer(root)}
</div>`;

  return {
    path: def.path,
    head: head({
      path: def.path,
      title: `Things to Do in ${continent.name}: Destinations, Tours & Hotels | ${config.siteName}`,
      description: fit(lede, ` Browse ${citiesInContinent(continent.name).length} destinations with tours, tickets, hotels and flights.`),
      imageAlt: `A globe turned to ${continent.name}`,
      crumbs: ld,
    }),
    body,
  };
}

/* ── Directory page: every destination, by continent ──────────────────────── */

function directoryPage(): RenderedPage {
  const path = DIRECTORY_PATH;
  const root = rootFor(path);
  const sections = CONTINENTS.map((c) => ({ c, page: pageForRoute(`continent/${c.id}`) }))
    .filter((x) => x.page)
    .map(
      ({ c, page }) => `<section class="block dir-section" id="${c.id}" style="--tint:${c.color}">
<h2><a href="${root}${page!.path}">${esc(c.name)}</a></h2>
${countryGroups(c, root)}
</section>`,
    )
    .join('');

  const body = `<div id="page" data-root="${root}">
${header(root, '#/')}
<main>
<section class="dest-hero" style="--tint:#7aa2ff"><div class="wrap">
${breadcrumbs([['Home', root], ['All destinations']])}
<div class="hero-title"><h1>All destinations</h1></div>
<p class="lede">${CITIES.length} places to explore across ${sectionsCount()} continents. Pick one for its top sights, bookable tours, hotels and flights.</p>
<div class="dest-actions"><a class="btn btn-glass" href="${root}">Explore on the globe</a></div>
</div></section>
<div class="wrap page-grid no-aside"><div class="dest-main">
<section class="block" id="guides"><h2>In-depth travel guides</h2>${cityCards(
    Object.keys(CITY_GUIDES).map((id) => cityById.get(id)!).filter(Boolean),
    root,
  )}</section>
${sections}</div></div>
</main>
${footer(root)}
</div>`;

  return {
    path,
    head: head({
      path,
      title: `All Destinations: Tours, Activities & Hotels | ${config.siteName}`,
      description: `Browse ${CITIES.length} destinations worldwide and find the best tours, tickets, hotels and flights for each.`,
      imageAlt: 'A globe with destinations around the world',
    }),
    body,
  };
}

const sectionsCount = () => CONTINENTS.filter((c) => pageForRoute(`continent/${c.id}`)).length;

/* ── Visa pages: one per passport, plus an index ──────────────────────────── */

const GROUP_HEADINGS: Record<Exclude<VisaGroup, 'home' | 'unknown'>, string> = {
  free: 'Visa-free destinations',
  eta: 'Online travel authorisation (ETA) needed',
  easy: 'e-Visa or visa on arrival',
  required: 'Visa required in advance',
  blocked: 'Special permit or no admission',
};

const visaPaths = () => new Map(visaPassports.map((p) => [visaPagePath(visaName(p)), p]));
const freeCount = (p: string) => {
  const g = visaSummary(p);
  return (g.get('free')?.length ?? 0) + (g.get('eta')?.length ?? 0);
};

/** Link to our page for a destination when we have one, else plain text. */
function destLabel(iso2: string, root: string) {
  const page = pageForRoute(`country/${iso2}`);
  const name = getCountry(iso2)?.name ?? visaName(iso2);
  return `${flagImg(iso2, 20, 14)}${page ? `<a href="${root}${page.path}">${esc(name)}</a>` : `<span>${esc(name)}</span>`}`;
}

function attribution(source: string | undefined) {
  return `<p class="fine attribution">Visa data derived from Wikipedia${
    source ? ` (<a href="${esc(source)}" rel="nofollow noopener" target="_blank">source article</a>)` : ''
  } by Wikipedia contributors, licensed under <a href="https://creativecommons.org/licenses/by-sa/4.0/" rel="nofollow noopener" target="_blank">CC BY-SA 4.0</a>, via the open Visa-requirements dataset; transformed and summarised by ${esc(
    config.siteName,
  )}. Checked ${visaUpdated}. Community data can be incomplete or out of date: always confirm with the embassy or official government source before you travel.</p>`;
}

function passportPage(path: string, passport: string): RenderedPage {
  const root = rootFor(path);
  const name = visaName(passport);
  const groups = visaSummary(passport);
  const n = (g: VisaGroup) => groups.get(g)?.length ?? 0;
  const lede = `${name} passport holders can visit ${n('free')} destinations visa-free${n('eta') ? `, ${n('eta')} more with an online travel authorisation` : ''} and ${n('easy')} with an e-visa or visa on arrival. A visa is needed in advance for ${n('required')}.`;
  const sections = (Object.keys(GROUP_HEADINGS) as (keyof typeof GROUP_HEADINGS)[])
    .filter((g) => n(g))
    .map(
      (g) => `<section class="block" id="${g}">
<h2><i class="vdot g-${g}" aria-hidden="true"></i>${GROUP_HEADINGS[g]} (${n(g)})</h2>
<ul class="visa-list">${groups
        .get(g)!
        .map(({ iso2, entry }) => `<li>${destLabel(iso2, root)}${entry.days && g !== 'required' && g !== 'blocked' ? `<span class="days">${entry.days} days</span>` : g === 'easy' || g === 'blocked' ? `<span class="days">${esc(entry.label)}</span>` : ''}</li>`)
        .join('')}</ul>
</section>`,
    )
    .join('');
  const others = COMMON_PASSPORTS.filter((p) => p !== passport)
    .slice(0, 12)
    .map((p) => ({ label: `${visaName(p)} passport`, href: root + visaPagePath(visaName(p)), iso2: p }));
  const crumbs: Crumb[] = [['Home', root], ['Visa requirements', root + VISA_DIR], [`${name} passport`]];
  const title = `${name} passport: where can you travel visa-free?`;

  const body = `<div id="page" data-root="${root}">
${header(root, `#/visa/${passport}`)}
<main>
<section class="dest-hero" style="--tint:#3ecf8e"><div class="wrap">
${breadcrumbs(crumbs)}
<div class="hero-title">${flagImg(passport, 44, 32)}<h1>${esc(title)}</h1></div>
<p class="lede">${esc(lede)}</p>
<div class="dest-actions"><a class="btn btn-primary" href="${root}#/visa/${passport}">See it on the visa map</a><a class="btn btn-glass" href="${root}${VISA_DIR}">All passports</a></div>
</div></section>
<div class="wrap page-grid no-aside"><div class="dest-main">
<section class="block"><ul class="visa-stats">${VISA_GROUPS.map(
    (g) => `<li><b style="color:${g.color}">${n(g.id)}</b><span>${esc(g.label)}</span></li>`,
  ).join('')}</ul></section>
${sections}
<section class="block" id="more"><h2>Other passports</h2>${linkList(others)}</section>
${attribution(visaSource(passport))}
</div></div>
</main>
${footer(root)}
</div>`;

  return {
    path,
    head: head({
      path,
      title: `${name} Passport Visa-Free Countries & Visa Requirements (${monthYear(visaUpdated.slice(0, 7))}) | ${config.siteName}`,
      description: clip(lede, 160),
      imageAlt: `World map of where a ${name} passport can travel visa-free`,
      crumbs: [
        { label: 'Home', path: '' },
        { label: 'Visa requirements', path: VISA_DIR },
        { label: `${name} passport`, path },
      ],
    }),
    body,
  };
}

function visaIndexPage(): RenderedPage {
  const path = VISA_DIR;
  const root = rootFor(path);
  const ranked = [...visaPassports].map((p) => ({ p, n: freeCount(p) })).sort((a, b) => b.n - a.n);
  const byName = [...visaPassports].sort((a, b) => visaName(a).localeCompare(visaName(b)));
  const top = ranked.slice(0, 10);
  const body = `<div id="page" data-root="${root}">
${header(root, '#/visa')}
<main>
<section class="dest-hero" style="--tint:#3ecf8e"><div class="wrap">
${breadcrumbs([['Home', root], ['Visa requirements']])}
<div class="hero-title"><h1>Visa requirements by passport</h1></div>
<p class="lede">Where can you go without a visa? Pick your passport to see every destination that is visa-free, needs an online authorisation, an e-visa or a visa in advance, for ${visaPassports.length} passports.</p>
<div class="dest-actions"><a class="btn btn-primary" href="${root}#/visa">Open the visa map</a></div>
</div></section>
<div class="wrap page-grid no-aside"><div class="dest-main">
<section class="block" id="ranking"><h2>Most travel-friendly passports</h2>
<ol class="rank-list">${top
    .map(({ p, n }) => `<li><a href="${root}${visaPagePath(visaName(p))}">${flagImg(p, 20, 14)}<span>${esc(visaName(p))}</span></a><b>${n}</b></li>`)
    .join('')}</ol>
<p class="fine">Destinations reachable without applying for a visa in advance (visa-free or with an online travel authorisation).</p></section>
<section class="block" id="all"><h2>All passports</h2>${linkList(
    byName.map((p) => ({ label: visaName(p), href: root + visaPagePath(visaName(p)), iso2: p })),
  )}</section>
${attribution(undefined)}
</div></div>
</main>
${footer(root)}
</div>`;
  return {
    path,
    head: head({
      path,
      title: `Visa Requirements by Passport: Visa-Free Countries for Every Passport | ${config.siteName}`,
      description: `Where can you travel without a visa? Visa-free, eTA, e-visa and visa-required destinations for ${visaPassports.length} passports, on an interactive map.`,
      imageAlt: 'A world map coloured by visa requirements',
      crumbs: [
        { label: 'Home', path: '' },
        { label: 'Visa requirements', path },
      ],
    }),
    body,
  };
}

/* ── Where to go in each month ─────────────────────────────────────────────── */

/** Cities at their best in month m (0–11), most pleasant first. */
function monthPicks(m: number) {
  return CITIES.map((city) => ({ city, c: climateFor(city.id) }))
    .filter((x): x is { city: City; c: NonNullable<ReturnType<typeof climateFor>> } => Boolean(x.c))
    .map(({ city, c }) => ({ city, c, score: monthScore(c.hi[m], c.rain[m]), best: bestMonths(c).includes(m) }))
    .filter((x) => x.best && x.score >= 0.6)
    .sort((a, b) => b.score - a.score || a.city.tier - b.city.tier);
}

function monthNav(m: number | null, root: string) {
  return `<nav class="month-nav" aria-label="Months">${MONTHS.map((name, i) =>
    i === m ? `<span aria-current="page">${name.slice(0, 3)}</span>` : `<a href="${root}${monthPagePath(i)}">${name.slice(0, 3)}</a>`,
  ).join('')}</nav>`;
}

function monthPage(path: string, m: number): RenderedPage {
  const root = rootFor(path);
  const month = MONTHS[m];
  const picks = monthPicks(m);
  const byContinent = CONTINENTS.map((ct) => ({
    ct,
    list: picks.filter((p) => countryOfCity(p.city)?.continent === ct).slice(0, 12),
  })).filter((x) => x.list.length);
  const top = picks.slice(0, 3).map((p) => p.city.name);
  const lede = `${picks.length} destinations are at their best in ${month}: comfortable daytime temperatures and little rain. Top picks include ${list(top)}.`;
  const card = ({ city, c }: (typeof picks)[number]) => {
    const href = hrefOf(`city/${city.id}`, root)!;
    const country = countryOfCity(city);
    return `<li><a class="month-card" href="${href}">${flagImg(city.country, 24, 17)}<span class="mc-name">${esc(city.name)}</span><span class="mc-country">${esc(
      country?.name ?? '',
    )}</span><span class="mc-wx">${c.hi[m]}° / ${c.lo[m]}° · ${c.rain[m]} mm rain</span></a></li>`;
  };
  const sections = byContinent
    .map(({ ct, list: l }) => `<section class="block" id="${ct.id}" style="--tint:${ct.color}"><h2>${esc(ct.name)} in ${month}</h2><ul class="month-grid">${l.map(card).join('')}</ul></section>`)
    .join('');
  const crumbs: Crumb[] = [['Home', root], ['Where to go when', root + WHERE_DIR], [month]];
  const body = `<div id="page" data-root="${root}">
${header(root, '#/')}
<main>
<section class="dest-hero" style="--tint:#f5b942"><div class="wrap">
${breadcrumbs(crumbs)}
<div class="hero-title"><h1>Where to go in ${month}</h1></div>
<p class="lede">${esc(lede)}</p>
${monthNav(m, root)}
</div></section>
<div class="wrap page-grid no-aside"><div class="dest-main">
${sections}
<p class="fine attribution">Picked from long-term climate averages (NASA POWER): daytime highs between about 18 and 30°C and low rainfall. Holidays, festivals and crowds are not taken into account. Next: <a href="${root}${monthPagePath((m + 1) % 12)}">where to go in ${MONTHS[(m + 1) % 12]}</a>.</p>
</div></div>
</main>
${footer(root)}
</div>`;
  return {
    path,
    head: head({
      path,
      title: `Where to Go in ${month}: ${picks.length} Best Places to Travel | ${config.siteName}`,
      description: clip(lede, 160),
      imageAlt: `A globe with the best places to visit in ${month}`,
      crumbs: [
        { label: 'Home', path: '' },
        { label: 'Where to go when', path: WHERE_DIR },
        { label: month, path },
      ],
    }),
    body,
  };
}

function monthIndexPage(): RenderedPage {
  const path = WHERE_DIR;
  const root = rootFor(path);
  const items = MONTHS.map((name, m) => {
    const picks = monthPicks(m);
    return `<li><a class="month-card" href="${root}${monthPagePath(m)}"><span class="mc-name">${name}</span><span class="mc-country">${picks.length} destinations</span><span class="mc-wx">${esc(
      picks
        .slice(0, 3)
        .map((p) => p.city.name)
        .join(' · '),
    )}</span></a></li>`;
  }).join('');
  const body = `<div id="page" data-root="${root}">
${header(root, '#/')}
<main>
<section class="dest-hero" style="--tint:#f5b942"><div class="wrap">
${breadcrumbs([['Home', root], ['Where to go when']])}
<div class="hero-title"><h1>Where to go when: the best places to travel each month</h1></div>
<p class="lede">Pick a month to see which of our ${CITIES.length} destinations have pleasant weather then, continent by continent.</p>
</div></section>
<div class="wrap page-grid no-aside"><div class="dest-main">
<section class="block"><ul class="month-grid">${items}</ul></section>
</div></div>
</main>
${footer(root)}
</div>`;
  return {
    path,
    head: head({
      path,
      title: `Where to Go When: Best Places to Travel Each Month | ${config.siteName}`,
      description: `The best destinations for every month of the year, picked from climate data for ${CITIES.length} places: warm, dry and pleasant for sightseeing.`,
      imageAlt: 'A globe with the best places to visit each month',
      crumbs: [
        { label: 'Home', path: '' },
        { label: 'Where to go when', path },
      ],
    }),
    body,
  };
}

/* ── Travel map landing page (the map itself lives on the globe) ──────────── */

function travelMapPage(): RenderedPage {
  const path = MY_MAP_PATH;
  const root = rootFor(path);
  const body = `<div id="page" data-root="${root}">
${header(root, '#/my-map')}
<main>
<section class="dest-hero" style="--tint:#ff8a5c"><div class="wrap">
${breadcrumbs([['Home', root], ['Travel map']])}
<div class="hero-title"><h1>Your travel map: every country you've visited</h1></div>
<p class="lede">Tap the countries you've been to and the ones you're dreaming of on a 3D globe. See how much of the world you've seen, continent by continent, and share your map as a link or an image.</p>
<div class="dest-actions"><a class="btn btn-primary" href="${root}#/my-map">Make my travel map</a><a class="btn btn-glass" href="${root}${VISA_DIR}">Where can my passport go?</a></div>
</div></section>
<div class="wrap page-grid no-aside"><div class="dest-main">
<section class="block"><h2>How it works</h2>
<ul class="guide-list">
<li>Open the map and tap any country to mark it as visited. Switch to "Want to go" to build a wishlist.</li>
<li>Your count, the share of the world you've seen and a bar for every continent update as you tap.</li>
<li>Share a link that shows your map to friends, or download a square image for Instagram or TikTok.</li>
<li>No account needed: your map is saved in this browser only.</li>
</ul></section>
</div></div>
</main>
${footer(root)}
</div>`;
  return {
    path,
    head: head({
      path,
      title: `Travel Map: Mark the Countries You've Visited | ${config.siteName}`,
      description: 'Mark every country you have visited on a 3D globe, see your stats by continent and share your travel map as a link or an image. Free, no account.',
      imageAlt: 'A world map with visited countries highlighted',
      crumbs: [
        { label: 'Home', path: '' },
        { label: 'Travel map', path },
      ],
    }),
    body,
  };
}

/* ── Public API ───────────────────────────────────────────────────────────── */

export function renderPath(path: string): RenderedPage | undefined {
  if (path === DIRECTORY_PATH) return directoryPage();
  if (path === VISA_DIR) return visaIndexPage();
  if (path === MY_MAP_PATH) return travelMapPage();
  if (path === WHERE_DIR) return monthIndexPage();
  const m = MONTH_SLUGS.findIndex((_, i) => monthPagePath(i) === path);
  if (m >= 0) return monthPage(path, m);
  const passport = visaPaths().get(path);
  if (passport) return passportPage(path, passport);
  const def = pageByPath(path);
  if (!def) return undefined;
  const [kind, id] = def.route.split('/');
  if (kind === 'city') {
    const city = cityById.get(id);
    return city && cityPage(def, city);
  }
  const place = def.place();
  if (kind === 'country' && place.country) return countryPage(def, place.country);
  if (kind === 'continent' && place.continent) return continentPage(def, place.continent);
  return undefined;
}

export function allPaths(): string[] {
  return [DIRECTORY_PATH, ...allPages().map((p) => p.path), VISA_DIR, ...visaPaths().keys(), MY_MAP_PATH, WHERE_DIR, ...MONTH_SLUGS.map((_, i) => monthPagePath(i))];
}

export function fillTemplate(template: string, page: RenderedPage): string {
  return template.replace('<!--wr:head-->', () => page.head).replace('<!--wr:body-->', () => page.body);
}

/** One preview image per page, plus the globe page's own (og.png at the root). */
export function ogCards(): OgCard[] {
  const brand = brandHost();
  const cards: OgCard[] = [
    {
      file: ogFileFor(''),
      kicker: 'Spin the globe',
      title: 'Plan your next trip',
      subtitle: `Tours, hotels & flights for ${CITIES.length} destinations`,
      lat: 28,
      lng: -12,
      highlight: [],
      brand,
    },
    {
      file: ogFileFor(DIRECTORY_PATH),
      kicker: 'Explore',
      title: 'All destinations',
      subtitle: `${CITIES.length} places across ${sectionsCount()} continents`,
      lat: 20,
      lng: 20,
      highlight: [],
      brand,
    },
  ];
  cards.push(
    {
      file: ogFileFor(VISA_DIR),
      kicker: 'Visa map',
      title: 'Where can your passport go?',
      subtitle: `Visa requirements for ${visaPassports.length} passports`,
      lat: 25,
      lng: 15,
      highlight: [],
      brand,
    },
    {
      file: ogFileFor(MY_MAP_PATH),
      kicker: 'Travel map',
      title: "Map every country you've visited",
      subtitle: 'Free, shareable, no account',
      lat: 30,
      lng: 0,
      highlight: ['PT', 'ES', 'FR', 'IT', 'GB', 'US', 'BR', 'JP', 'TH', 'MA'],
      brand,
    },
  );
  cards.push({
    file: ogFileFor(WHERE_DIR),
    kicker: 'Where to go when',
    title: 'The best places for every month',
    subtitle: `Picked from climate data for ${CITIES.length} destinations`,
    lat: 20,
    lng: 10,
    highlight: [],
    brand,
  });
  MONTHS.forEach((month, m) => {
    const picks = monthPicks(m);
    const lead = picks[0]?.city;
    cards.push({
      file: ogFileFor(monthPagePath(m)),
      kicker: 'Where to go in',
      title: month,
      subtitle: `${picks.length} destinations at their best`,
      lat: lead ? Math.max(-35, Math.min(45, lead.lat)) : 20,
      lng: lead?.lng ?? 0,
      highlight: [...new Set(picks.map((p) => p.city.country))],
      brand,
    });
  });
  for (const [path, p] of visaPaths()) {
    const c = getCountry(p);
    const g = visaSummary(p);
    cards.push({
      file: ogFileFor(path),
      kicker: 'Visa-free with a',
      title: `${visaName(p)} passport`,
      subtitle: `${freeCount(p)} destinations without a visa in advance`,
      lat: c?.lat ?? 20,
      lng: c?.lng ?? 0,
      highlight: [...(g.get('free') ?? []), ...(g.get('eta') ?? [])].map((x) => x.iso2),
      brand,
    });
  }
  for (const def of allPages()) {
    const place = def.place();
    const [kind, id] = def.route.split('/');
    const base = { file: ogFileFor(def.path), lat: place.lat, lng: place.lng, brand };
    if (kind === 'city') {
      const city = cityById.get(id)!;
      const country = countryOfCity(city);
      cards.push({
        ...base,
        kicker: cityGuideFor(city.id) ? 'Travel guide' : 'Things to do in',
        title: city.name,
        subtitle: `${country && normalize(country.name) !== normalize(city.name) ? `${country.name} · ` : ''}Tours, hotels & flights`,
        highlight: [city.country],
        pin: { lat: city.lat, lng: city.lng },
      });
    } else if (kind === 'country' && place.country) {
      const n = citiesInCountry(place.country.iso2).length;
      cards.push({
        ...base,
        kicker: 'Things to do in',
        title: place.country.name,
        subtitle: `${n} destination${n === 1 ? '' : 's'} · Tours, hotels & flights`,
        highlight: [place.country.iso2],
      });
    } else if (kind === 'continent' && place.continent) {
      const continent = place.continent;
      cards.push({
        ...base,
        kicker: 'Things to do in',
        title: continent.name,
        subtitle: `${citiesInContinent(continent.name).length} destinations · Tours, hotels & flights`,
        highlight: allCountries()
          .filter((c) => c.continent === continent && c.iso2)
          .map((c) => c.iso2),
      });
    }
  }
  return cards;
}

/** Tags for the globe page (index.html), which is not built from this file. */
export function homeShareTags(): string {
  return shareTags({
    path: '',
    title: `${config.siteName} · Spin the globe, plan your next trip`,
    description: 'Tours, activities, hotels and flights for anywhere on Earth: just spin the globe and click.',
    imageAlt: 'A 3D globe with WorldRouter destinations',
  });
}

export function sitemapXml(): string | undefined {
  if (!config.siteUrl) return undefined;
  const urls = ['', ...allPaths()].map((p) => `  <url><loc>${esc(absolute(p))}</loc></url>`).join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`;
}

export function robotsTxt(): string {
  return `User-agent: *\nAllow: /\n${config.siteUrl ? `Sitemap: ${absolute('sitemap.xml')}\n` : ''}`;
}
