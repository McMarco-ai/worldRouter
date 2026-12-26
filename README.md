# WorldRouter

A travel site built around a 3D globe. Visitors spin it, click a city, country or continent, and get:

- **Things to do**: live, bookable activities from GetYourGuide's official widget, plus a link to the full GetYourGuide search.
- **Stays**: a Booking.com hotel search with dates, guests and rooms filled in.
- **Flights**: an Aviasales flight search (through Travelpayouts), with the route drawn on the globe.
- **Taxis**: airport transfers and taxis from Kiwitaxi's search widget (Travelpayouts promo 2949), set to the city; a country offers its main cities to pick from. City and country pages have the same widget in an "Airport transfers & taxis" section.
- **Info**: entry rules for the visitor's passport, the weather month by month and the best time to visit, practical facts (plugs, money, emergency numbers, tipping) and an eSIM link (Yesim, with Airalo to compare).

Two buttons above the globe controls recolour the whole globe:

- **Visa map** (`/#/visa/PT`): pick a passport and every country turns green (visa-free), teal (online travel authorisation), amber (e-visa or on arrival) or red (visa required). Each passport also has a static page, e.g. `/visa/portugal-passport/`, listed at `/visa/`.
- **My travel map** (`/#/my-map`): tap the countries you've been to or want to visit; the card shows your count, the share of the world and a bar per continent. It is saved in the visitor's browser (no account) and can be shared as a link (`/#/my-map?v=PT,ES&w=JP`) or a square image. `/travel-map/` is its landing page for search engines.

Every outbound link and widget carries your affiliate ID, so bookings are credited to you.

Each destination also has its own full page, e.g. `/things-to-do/rome/`, `/things-to-do/japan/` or `/things-to-do/europe/`, plus a directory at `/destinations/`. These pages are plain HTML generated at build time, so search engines can read and index them. Each page has the top sights, the GetYourGuide widget with category filters ("Food & drink", "Day trips"…), hotel and flight search, and links to nearby places. The globe panel links to them with **Full guide**.

Pressing **Enter** in the search box on something that isn't a destination (e.g. "food tour rome") sends the visitor to GetYourGuide's search with your partner ID. The orange search button always does that.

## Quick start

```bash
npm install
npm run dev        # http://localhost:5173
```

## 1. Add your affiliate IDs

Open [`src/config.ts`](src/config.ts) and fill in:

| Setting | Where to find it |
|---|---|
| `getYourGuide.partnerId` | GetYourGuide Partner Portal → account details |
| `booking.aid` | Booking.com Affiliate Partner Centre (your `aid` number) |
| `travelpayouts.marker` | Travelpayouts → profile → Partner ID |
| `travelpayouts.trs` *(optional)* | The project ID of this site in Travelpayouts |
| `travelpayouts.yesimProgramId` | Yesim's program ID in Travelpayouts (5998): the main eSIM button |
| `travelpayouts.airaloProgramId` | Airalo's program ID in Travelpayouts (8310): the "compare on Airalo" link |
| `travelpayouts.kiwitaxiProgramId` | Kiwitaxi's program ID in Travelpayouts (647): airport transfer links |
| `travelpayouts.klookProgramId` | Klook's program ID in Travelpayouts (4110): "Tours on Klook" for Asia and Oceania |
| `travelpayouts.tiqetsProgramId` | Tiqets' program ID in Travelpayouts (2074): "Tickets on Tiqets" everywhere |
| `siteUrl` | Your live address, e.g. `https://worldrouter.com`. Adds the sitemap, `robots.txt` sitemap line, canonical links and breadcrumb data that search engines use. |

While any ID is empty, `npm run dev` shows a yellow reminder. The links still work, but they earn nothing.

**Booking.com through Travelpayouts:** if you joined Booking.com via Travelpayouts rather than directly, leave `booking.aid` empty and put the Booking.com program ID from your Travelpayouts dashboard in `booking.travelpayoutsProgramId`. Hotel links will then go through Travelpayouts with your marker.

After you deploy, click one link per partner and check that the click shows up in that partner's dashboard.

## 2. Customise

- **Featured cities (451 today):** add a row to [`src/data/cities.ts`](src/data/cities.ts): id, name, country code, latitude, longitude, IATA code, and tier (1 is always visible, 3 appears only when zoomed in). Then add its one-line description and top sights to [`src/data/guides.ts`](src/data/guides.ts) under the same id. The next build creates its page, and its country's page if that country had none. Any other city in the world is still reachable through search.
- **In-depth travel guides (8 today: Lisbon, Porto, Rome, Paris, Barcelona, London, Madrid, Amsterdam):** add an entry to [`src/data/cityGuides.ts`](src/data/cityGuides.ts) under the city's id: overview, best time to visit, areas to stay, a day-by-day itinerary, getting around and tips. Each area gets a Booking.com hotel link and each itinerary stop with `book` gets a GetYourGuide link automatically. The city page then becomes a full guide, with its own title, a "Travel guide" tag, and a place in the guides list on `/destinations/`. Review the facts and update `updated` from time to time.
- **Spin the globe:** the orange button picks a random destination (best-known cities come up more often). Share `/#/spin` to spin on arrival. For videos, open **`/?clean#/spin`**: recording mode hides the interface, keeps the result on screen with your site name, and Space (or a click on the globe) spins again. The caption is in [`index.html`](index.html) (`clean-caption`).
- **Widget language and size:** `getYourGuide.locale`, `getYourGuide.widgetItems` (globe panel) and `getYourGuide.pageWidgetItems` (destination pages) in `config.ts`.
- **Interest shortcuts and page filters** ("Food & drink", "Day trips"…): `INTERESTS` in [`src/ui/tabs/activities.ts`](src/ui/tabs/activities.ts).
- **Destination page layout and text:** [`src/pages/render.ts`](src/pages/render.ts) (HTML) and [`src/destination.css`](src/destination.css) (styles). Continent descriptions are in `guides.ts`.
- **Visa data:** run `node scripts/update-visa.mjs` every month or so, then rebuild. It downloads the latest weekly release of the open [Visa-requirements](https://github.com/Riedel-David/Visa-requirements) dataset (built from Wikipedia, CC BY-SA 4.0) into [`src/data/visa.ts`](src/data/visa.ts). The attribution and "confirm with the embassy" notes on the visa pages are required by that licence: keep them.
- **Practical facts per country:** [`src/data/essentials.ts`](src/data/essentials.ts) (plugs, voltage, driving side, emergency numbers, tipping researched in December 2026; currency, languages and calling codes from mledoze/countries). Edit by hand when something changes.
- **Weather:** [`src/data/climate.ts`](src/data/climate.ts) has monthly averages per city from NASA POWER. New cities need a row there for their weather chart. The "best time to visit" rule is `bestMonths()` in [`src/lib/climate.ts`](src/lib/climate.ts).
- **Airport transfers:** Kiwitaxi links go to Kiwitaxi's home page (it has its own search) unless the country is in `KIWITAXI_SLUGS` in [`src/lib/affiliates.ts`](src/lib/affiliates.ts). Add a country there only after opening `kiwitaxi.com/en/<slug>` and seeing its page.
- **Where to go in [month]:** the `/where-to-go/<month>/` pages pick every city whose weather score that month is high, from the same climate data as the weather charts.
- **eSIM country pages:** Yesim and Airalo page names that don't match the country name are in `YESIM_SLUGS` and `AIRALO_SLUGS` in [`src/lib/affiliates.ts`](src/lib/affiliates.ts).
- **Colours:** the CSS variables at the top of [`src/styles.css`](src/styles.css), and the continent tints in [`src/data/continents.ts`](src/data/continents.ts).
- **Site name and texts:** `siteName` in `config.ts`, and the title and description in [`index.html`](index.html).

## 3. Deploy

```bash
npm run build      # outputs a static site in dist/
```

`dist/` is plain static files with relative paths, so any static host works. It holds the globe page, a folder per destination page (`things-to-do/rome/index.html`…), `robots.txt`, and `sitemap.xml` once `siteUrl` is set:

- **Netlify / Vercel / Cloudflare Pages:** build command `npm run build`, output directory `dist`.
- **GitHub Pages:** publish the `dist/` folder (a sub-path like `/worldRouter/` works as-is).

Every place has its own shareable link on the globe, e.g. `/#/city/paris`, `/#/country/JP` or `/#/continent/europe`, and featured places also have their page under `/things-to-do/`.

**Link previews:** every page gets a 1200×630 preview image (`og.png` next to it, a globe turned to the destination) and Open Graph / X tags, so links shared on WhatsApp, Facebook, X, LinkedIn or Slack show a card. They need `siteUrl`. The first build draws all images (about a minute and a half); later builds reuse them from `node_modules/.cache/og-images` and only redraw the ones that changed. The design is in [`src/pages/og.ts`](src/pages/og.ts).

**Cloudflare:** this project deploys with `npm run deploy` (build, then upload `dist/` with Wrangler, configured in [`wrangler.jsonc`](wrangler.jsonc)).

After the first deploy with `siteUrl` set, submit `https://your-site/sitemap.xml` in Google Search Console so the destination pages get indexed sooner.

## How it works

| Piece | File |
|---|---|
| Affiliate link builders (one function per partner) | [`src/lib/affiliates.ts`](src/lib/affiliates.ts) |
| Globe: countries, city markers, hover, selection, route arc | [`src/ui/globe.ts`](src/ui/globe.ts) |
| Side panel and its three tabs | [`src/ui/panel.ts`](src/ui/panel.ts), [`src/ui/tabs/`](src/ui/tabs/) |
| Search box | [`src/ui/search.ts`](src/ui/search.ts) |
| Places, routes and local search | [`src/lib/places.ts`](src/lib/places.ts) |
| Trip dates and travellers, kept across places and visits | [`src/lib/trip.ts`](src/lib/trip.ts) |
| Destination pages: which exist, and their URLs | [`src/lib/pages.ts`](src/lib/pages.ts) |
| Destination pages: HTML, sitemap, robots.txt | [`src/pages/render.ts`](src/pages/render.ts) |
| Destination pages: widgets, filters and forms in the browser | [`src/destination.ts`](src/destination.ts) |
| Page generation (on request in dev, to files in the build) | [`vite.config.ts`](vite.config.ts) |

The 3D engine ([globe.gl](https://globe.gl) / three.js) loads in its own chunk, so search and menus work before the globe appears.

### Services the page calls from the visitor's browser

- **GetYourGuide widget** (`widget.getyourguide.com`) shows activities. Ad blockers sometimes hide it; the panel and pages then fall back to a plain GetYourGuide link.
- **Travelpayouts place autocomplete** (`autocomplete.travelpayouts.com`, no key needed) finds any city or airport in the world for search and the flights form. Visitors' search terms are sent there.
- **flagcdn.com** serves country flags.

### Data

- Country shapes: [Natural Earth](https://www.naturalearthdata.com/) 1:110m (public domain), slimmed by `npm run data:countries`.
- Satellite texture: NASA Blue Marble (public domain), loaded only when a visitor turns on satellite view.
- Visa requirements: Wikipedia contributors via [Riedel-David/Visa-requirements](https://github.com/Riedel-David/Visa-requirements) (CC BY-SA 4.0). Loaded only when someone opens the visa map or Info tab.
- Climate: [NASA POWER](https://power.larc.nasa.gov/) climatology. Country facts: web research plus [mledoze/countries](https://github.com/mledoze/countries) (ODbL).

## Disclosure

The panel, the globe page footer and every destination page footer say that the site may earn a commission. Keep that text (or your own version of it): affiliate programs and consumer-protection rules such as the FTC's require it.
