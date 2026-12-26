import { config } from '../config';

/**
 * Builders for every outbound partner link. Each one adds the affiliate
 * parameters from config.ts so the booking is credited to you.
 */

const tp = config.travelpayouts;

function withParams(base: string, params: Record<string, string | number | undefined>): string {
  const url = new URL(base);
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== '') url.searchParams.set(k, String(v));
  }
  return url.toString();
}

/** Routes any partner URL through Travelpayouts' redirect so the click is tracked to your marker. */
export function viaTravelpayouts(targetUrl: string, programId: string): string {
  if (!tp.marker || !programId) return targetUrl;
  return withParams('https://tp.media/r', {
    marker: tp.marker,
    trs: tp.trs,
    p: programId,
    u: targetUrl,
  });
}

/* ── GetYourGuide ─────────────────────────────────────────────────────────── */

export function gygSearchUrl(query: string): string {
  return withParams('https://www.getyourguide.com/s/', {
    q: query,
    partner_id: config.getYourGuide.partnerId,
    cmp: config.campaign,
    utm_medium: 'online_publisher',
  });
}

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

/** GetYourGuide's official activity widget for a search, with your partner ID. */
export function gygWidgetMarkup(query: string, items: number): string {
  const g = config.getYourGuide;
  return `<div data-gyg-href="https://widget.getyourguide.com/default/activites.frame"
  data-gyg-widget="activities"
  data-gyg-partner-id="${esc(g.partnerId)}"
  data-gyg-q="${esc(query)}"
  data-gyg-locale-code="${esc(g.locale)}"
  data-gyg-number-of-items="${Math.max(1, Math.round(items)) || 6}"
  data-gyg-cmp="${esc(config.campaign)}"></div>
<script async defer src="https://widget.getyourguide.com/dist/pa.umd.production.min.js"
  data-gyg-partner-id="${esc(g.partnerId)}"></script>`;
}

/**
 * Wraps a partner widget in its own small HTML document. It is loaded into an
 * iframe (srcdoc) so the partner's script runs fresh whenever the search
 * changes, and it reports its height so the iframe can grow to fit.
 */
export function widgetDocument(markup: string, frameId: string): string {
  return `<!DOCTYPE html><html><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<style>html,body{margin:0;padding:0;background:transparent;font-family:system-ui,sans-serif;overflow:hidden}</style>
</head><body>
${markup}
<script>
  (function () {
    var last = 0;
    function report() {
      var h = document.documentElement.scrollHeight;
      if (Math.abs(h - last) > 2) { last = h; parent.postMessage({ type: 'wr-widget-height', id: ${JSON.stringify(frameId)}, height: h }, '*'); }
    }
    new ResizeObserver(report).observe(document.body);
    setInterval(report, 800);
  })();
</script>
</body></html>`;
}

/* ── Booking.com ──────────────────────────────────────────────────────────── */

export interface HotelSearch {
  destination: string;
  checkin?: string; // YYYY-MM-DD, leave out to let the visitor pick dates on Booking.com
  checkout?: string; // YYYY-MM-DD
  adults?: number;
  children?: number;
  rooms?: number;
}

export function bookingSearchUrl(s: HotelSearch): string {
  const b = config.booking;
  const viaTp = Boolean(b.travelpayoutsProgramId && tp.marker);
  const url = withParams('https://www.booking.com/searchresults.html', {
    ss: s.destination,
    checkin: s.checkin,
    checkout: s.checkout,
    group_adults: s.adults,
    group_children: s.children,
    no_rooms: s.rooms,
    lang: b.lang,
    selected_currency: b.currency,
    aid: viaTp ? undefined : b.aid,
    label: viaTp ? undefined : `${config.campaign}-${slugify(s.destination)}`,
  });
  return viaTp ? viaTravelpayouts(url, b.travelpayoutsProgramId) : url;
}

/* ── Flights: Aviasales through Travelpayouts ─────────────────────────────── */

export interface FlightSearch {
  origin: string; // IATA city or airport code
  destination: string; // IATA city or airport code
  depart: string; // YYYY-MM-DD
  return?: string; // YYYY-MM-DD, omitted for one-way
  adults: number;
  children: number;
  infants: number;
}

/** Aviasales search path: ORIGIN + DDMM + DEST + [DDMM] + passengers, e.g. LON2512PAR30122. */
export function aviasalesSearchUrl(s: FlightSearch): string {
  const ddmm = (iso: string) => iso.slice(8, 10) + iso.slice(5, 7);
  let pax = String(s.adults);
  if (s.children || s.infants) pax += String(s.children);
  if (s.infants) pax += String(s.infants);
  const path =
    s.origin.toUpperCase() +
    ddmm(s.depart) +
    s.destination.toUpperCase() +
    (s.return ? ddmm(s.return) : '') +
    pax;
  const url = `https://${tp.aviasalesHost}/search/${path}`;
  return tp.marker ? viaTravelpayouts(url, tp.aviasalesProgramId) : url;
}

export function aviasalesHomeUrl(): string {
  const url = `https://${tp.aviasalesHost}/`;
  return tp.marker ? viaTravelpayouts(url, tp.aviasalesProgramId) : url;
}

/* ── eSIMs: Yesim (main) and Airalo, through Travelpayouts ────────────────── */

/** Yesim's page names that differ from the country name (checked against yesim.tech, December 2026). */
const YESIM_SLUGS: Record<string, string> = {
  CZ: 'czech-republic',
  MK: 'macedonia',
  MO: 'macao',
  TC: 'turks-and-caicos-islands',
  VI: 'us-virgin-islands',
  // No Yesim page of their own: link the home page.
  CK: '',
  NA: '',
  NC: '',
  SX: '',
};

/** The Yesim eSIM page for a country (its home page when there is none). */
export function yesimUrl(country?: { iso2: string; name: string }): string {
  const slug = country ? (YESIM_SLUGS[country.iso2] ?? slugify(country.name)) : '';
  const url = slug ? `https://yesim.tech/country/${slug}/` : 'https://yesim.tech/';
  return tp.marker ? viaTravelpayouts(url, tp.yesimProgramId) : url;
}

/** Airalo's page names that differ from the plain country name. */
const AIRALO_SLUGS: Record<string, string> = {
  US: 'united-states',
  GB: 'united-kingdom',
  AE: 'united-arab-emirates',
  KR: 'south-korea',
  CZ: 'czech-republic',
  HK: 'hong-kong',
  MO: 'macao',
  MK: 'macedonia',
  TR: 'turkey',
  CI: 'cote-divoire',
  BA: 'bosnia-and-herzegovina',
  DO: 'dominican-republic',
  VI: 'virgin-islands',
  PR: 'puerto-rico-us',
  SX: 'sint-maartendutch-part',
  KY: 'cayman-islands',
  TC: 'turks-and-caicos-islands',
  CW: 'curacao',
  FO: 'faroe-islands',
  AG: 'antigua-and-barbuda',
  LC: 'saint-lucia',
  // No Airalo page of their own (checked against airalo.com's sitemap, December 2026): link the home page.
  CU: '',
  CK: '',
  NC: '',
  PF: '',
};

/** The Airalo eSIM page for a country (its home page when no country is given). */
export function airaloUrl(country?: { iso2: string; name: string }): string {
  const slug = country ? (AIRALO_SLUGS[country.iso2] ?? slugify(country.name)) : '';
  // (an empty slug means Airalo has no page for that country)
  const url = slug ? `https://www.airalo.com/${slug}-esim` : 'https://www.airalo.com/';
  return tp.marker ? viaTravelpayouts(url, tp.airaloProgramId) : url;
}

/* ── More partners: attraction tickets, Asia activities, airport transfers ── */

/** Tiqets search; it lands on the city's attractions page when it knows the city. */
export function tiqetsSearchUrl(query: string): string {
  const url = `https://www.tiqets.com/en/search?q=${encodeURIComponent(query)}`;
  return tp.marker ? viaTravelpayouts(url, tp.tiqetsProgramId) : url;
}

/** Klook search: strongest in Asia and Oceania. */
export function klookSearchUrl(query: string): string {
  const url = `https://www.klook.com/search/result/?query=${encodeURIComponent(query)}`;
  return tp.marker ? viaTravelpayouts(url, tp.klookProgramId) : url;
}

/** Continents where Klook is worth showing next to GetYourGuide. */
const KLOOK_CONTINENTS = new Set(['asia', 'oceania']);

/** Extra activity partners for a place: Tiqets everywhere, Klook in Asia and Oceania. */
export function moreActivityLinks(name: string, continentId?: string): { label: string; href: string }[] {
  const links = [{ label: 'Tickets on Tiqets', href: tiqetsSearchUrl(name) }];
  if (continentId && KLOOK_CONTINENTS.has(continentId)) links.push({ label: 'Tours on Klook', href: klookSearchUrl(name) });
  return links;
}

/**
 * Kiwitaxi country pages that were checked to exist (kiwitaxi.com/en/<slug>).
 * A country not listed here links to Kiwitaxi's home page, which has its own search.
 */
const KIWITAXI_SLUGS: Record<string, string> = {
  PT: 'portugal',
};

/**
 * Kiwitaxi's transfer search widget from Travelpayouts (promo 2949), set to a
 * destination city: it lists the popular rides into that city with prices.
 */
export function kiwitaxiWidgetMarkup(destination: string): string {
  const params = new URLSearchParams({
    currency: 'EUR',
    trs: tp.trs,
    shmarker: tp.marker,
    locale: 'en',
    from: '',
    to: destination,
    country: '',
    powered_by: 'false',
    height: '',
    wtype: 'true',
    transfers_limit: '8',
    button_color: '#ff6a3d',
    campaign_id: '1',
    promo_id: '2949',
  });
  return `<script async src="https://tpwgts.com/content?${esc(params.toString())}" charset="utf-8"></script>`;
}

/** Kiwitaxi airport transfers for a country (its home page when the country is unknown). */
export function kiwitaxiUrl(country?: { iso2: string }): string {
  const slug = country ? KIWITAXI_SLUGS[country.iso2] : undefined;
  const url = slug ? `https://kiwitaxi.com/en/${slug}` : 'https://kiwitaxi.com/en';
  return tp.marker ? viaTravelpayouts(url, tp.kiwitaxiProgramId) : url;
}

/* ── Helpers ──────────────────────────────────────────────────────────────── */

export function slugify(s: string): string {
  return s
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

/** IDs still empty in config.ts, so the owner can be warned during development. */
export function missingAffiliateIds(): string[] {
  const missing: string[] = [];
  if (!config.getYourGuide.partnerId) missing.push('GetYourGuide partnerId');
  if (!config.booking.aid && !config.booking.travelpayoutsProgramId) missing.push('Booking.com aid');
  if (!tp.marker) missing.push('Travelpayouts marker');
  return missing;
}
