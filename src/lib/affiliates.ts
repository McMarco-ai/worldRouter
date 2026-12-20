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

export function hasViatorWidget(): boolean {
  return Boolean(config.viator.widgetRef && (config.viator.widgetPartnerId || config.viator.pid));
}

/** Viator's dynamic product widget: one widget from your dashboard, any search term. */
export function viatorWidgetMarkup(query: string): string {
  const v = config.viator;
  return `<div data-vi-partner-id="${esc(v.widgetPartnerId || v.pid)}"
  data-vi-widget-ref="${esc(v.widgetRef)}"
  data-vi-search-term="${esc(query)}"></div>
<script async src="https://www.viator.com/orion/partner/widget.js"></script>`;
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

/* ── Viator ───────────────────────────────────────────────────────────────── */

export function viatorSearchUrl(query: string): string {
  return withParams('https://www.viator.com/searchResults/all', {
    text: query,
    pid: config.viator.pid,
    mcid: config.viator.mcid,
    medium: 'link',
    campaign: config.campaign,
  });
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
  if (!config.viator.pid) missing.push('Viator pid');
  if (!config.booking.aid && !config.booking.travelpayoutsProgramId) missing.push('Booking.com aid');
  if (!tp.marker) missing.push('Travelpayouts marker');
  return missing;
}
