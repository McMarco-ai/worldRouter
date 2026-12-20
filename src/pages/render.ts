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
import { aviasalesHomeUrl, bookingSearchUrl, gygSearchUrl, hasViatorWidget, viatorSearchUrl } from '../lib/affiliates';
import { DIRECTORY_PATH, allPages, pageByPath, pageForRoute, type PageDef } from '../lib/pages';
import { allCountries, citiesInContinent, citiesInCountry, countryOfCity, flagUrl, normalize, type CountryInfo, type Place } from '../lib/places';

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
<p><a href="${root}">Explore the globe</a> · <a href="${root}${DIRECTORY_PATH}">All destinations</a></p>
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

function head(opts: { path: string; title: string; description: string; crumbs?: { label: string; path: string }[] }) {
  const url = absolute(opts.path);
  const lines = [
    `<title>${esc(opts.title)}</title>`,
    `<meta name="description" content="${esc(opts.description)}">`,
    `<meta property="og:type" content="website">`,
    `<meta property="og:title" content="${esc(opts.title)}">`,
    `<meta property="og:description" content="${esc(opts.description)}">`,
  ];
  if (url) {
    lines.push(`<link rel="canonical" href="${esc(url)}">`, `<meta property="og:url" content="${esc(url)}">`);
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
  const viator = hasViatorWidget()
    ? `<section class="block" id="viator"><div class="block-head"><h2>More tours from Viator</h2><span class="source">by Viator</span></div>
<div data-mount="viator" class="widget-mount"></div></section>`
    : '';
  return `<section class="block" id="experiences">
<div class="block-head"><h2>${esc(heading)}</h2><span class="source">by GetYourGuide</span></div>
<div class="filter-bar" data-mount="filters"></div>
<div data-mount="gyg" class="widget-mount"><noscript>${sponsored(gygSearchUrl(place.name), 'text-link', `See activities in ${esc(place.name)} on GetYourGuide ${ext}`)}</noscript></div>
<div class="cta-row page-cta">
${sponsored(gygSearchUrl(place.name), 'btn btn-primary', `<span>All activities in ${esc(place.name)} on GetYourGuide</span>${ext}`)}
${sponsored(viatorSearchUrl(place.name), 'btn btn-ghost', `<span>Compare on Viator</span>${ext}`)}
</div>
</section>${viator}`;
}

function planAside(place: Place) {
  return `<aside class="dest-aside" id="plan"><div class="plan-card">
<h2>Plan your trip to ${esc(place.name)}</h2>
<div data-mount="plan">
<p>${sponsored(bookingSearchUrl({ destination: place.query }), 'text-link', `Hotels in ${esc(place.name)} on Booking.com ${ext}`)}</p>
<p>${sponsored(aviasalesHomeUrl(), 'text-link', `Search flights on Aviasales ${ext}`)}</p>
</div>
</div></aside>`;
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
      return `<li><a class="city-card" href="${href}"><span class="cc-name">${esc(c.name)}</span>${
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

  const description = fit(
    sights.length
      ? `The best things to do in ${city.name}: ${list(sights.slice(0, 3))} tickets and tours, plus hotels and flights.`
      : `The best things to do in ${city.name}: tours, tickets and experiences, plus hotels and flights.`,
    ' Compare GetYourGuide and Viator in one place.',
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
${sights.length ? `<section class="block" id="sights"><h2>Top sights in ${esc(city.name)}</h2><ul class="sight-grid">${sightLinks}</ul></section>` : ''}
${experiences(place, `Top-rated experiences in ${city.name}`)}
<section class="block" id="more">${more}</section>
</div>
${planAside(place)}
</div>
</main>
${footer(root)}
</div>`;

  return {
    path: def.path,
    head: head({ path: def.path, title: `Things to Do in ${city.name}: Tours, Tickets & Hotels | ${config.siteName}`, description, crumbs: ld }),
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
      description: fit(lede, ' Compare GetYourGuide and Viator.'),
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
<div class="wrap page-grid no-aside"><div class="dest-main">${sections}</div></div>
</main>
${footer(root)}
</div>`;

  return {
    path,
    head: head({
      path,
      title: `All Destinations: Tours, Activities & Hotels | ${config.siteName}`,
      description: `Browse ${CITIES.length} destinations worldwide and find the best tours, tickets, hotels and flights for each.`,
    }),
    body,
  };
}

const sectionsCount = () => CONTINENTS.filter((c) => pageForRoute(`continent/${c.id}`)).length;

/* ── Public API ───────────────────────────────────────────────────────────── */

export function renderPath(path: string): RenderedPage | undefined {
  if (path === DIRECTORY_PATH) return directoryPage();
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
  return [DIRECTORY_PATH, ...allPages().map((p) => p.path)];
}

export function fillTemplate(template: string, page: RenderedPage): string {
  return template.replace('<!--wr:head-->', () => page.head).replace('<!--wr:body-->', () => page.body);
}

export function sitemapXml(): string | undefined {
  if (!config.siteUrl) return undefined;
  const urls = ['', ...allPaths()].map((p) => `  <url><loc>${esc(absolute(p))}</loc></url>`).join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`;
}

export function robotsTxt(): string {
  return `User-agent: *\nAllow: /\n${config.siteUrl ? `Sitemap: ${absolute('sitemap.xml')}\n` : ''}`;
}
