import { CITIES } from '../data/cities';
import { CONTINENTS } from '../data/continents';
import { slugify } from './affiliates';
import {
  allCountries,
  cityPlace,
  citiesInContinent,
  citiesInCountry,
  continentPlace,
  countryPlace,
  type Place,
  type PlaceKind,
} from './places';

/**
 * Every destination with its own page, e.g. /things-to-do/rome/.
 * Shared by the build (which writes the pages) and the browser (which links to them).
 */

export const PAGE_DIR = 'things-to-do';
export const DIRECTORY_PATH = 'destinations/';
export const VISA_DIR = 'visa/';
export const MY_MAP_PATH = 'travel-map/';
export const WHERE_DIR = 'where-to-go/';
export const MONTH_SLUGS = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december'];
/** where-to-go/march/ for month index 2. */
export const monthPagePath = (m: number) => `${WHERE_DIR}${MONTH_SLUGS[m]}/`;

/** Every passport has a static visa page: visa/portugal-passport/. */
export const visaPagePath = (passportName: string) => `${VISA_DIR}${slugify(passportName)}-passport/`;

export interface PageDef {
  /** Path from the site root, with a trailing slash: "things-to-do/rome/". */
  path: string;
  /** The globe route for the same place: "city/rome". */
  route: string;
  kind: PlaceKind;
  place(): Place;
}

let pages: PageDef[] | null = null;
let byRoute: Map<string, PageDef> | null = null;

function build() {
  const bySlug = new Map<string, PageDef>();
  const routes = new Map<string, PageDef>();
  const add = (slug: string, route: string, kind: PlaceKind, place: () => Place) => {
    const existing = bySlug.get(slug);
    if (existing) return existing;
    const def: PageDef = { path: `${PAGE_DIR}/${slug}/`, route, kind, place };
    bySlug.set(slug, def);
    routes.set(route, def);
    return def;
  };

  for (const city of CITIES) add(city.id, `city/${city.id}`, 'city', () => cityPlace(city));

  for (const c of CONTINENTS) {
    if (citiesInContinent(c.name).length) add(c.id, `continent/${c.id}`, 'continent', () => continentPlace(c));
  }

  // Countries with at least one featured city. When a country shares its name
  // with one of its cities (Singapore, Malta, Fiji…), both use the city page.
  for (const country of allCountries()) {
    if (!country.iso2) continue;
    const cities = citiesInCountry(country.iso2);
    if (!cities.length) continue;
    const route = `country/${country.id}`;
    const def = add(slugify(country.name), route, 'country', () => countryPlace(country));
    if (def.route !== route && cities.some((c) => `city/${c.id}` === def.route)) routes.set(route, def);
  }

  pages = [...bySlug.values()];
  byRoute = routes;
}

export function allPages(): PageDef[] {
  if (!pages) build();
  return pages!;
}

/** The page for a globe route ("city/rome", "country/JP"), if that place has one. */
export function pageForRoute(route: string): PageDef | undefined {
  if (!byRoute) build();
  return byRoute!.get(route.split('?')[0]);
}

export function pageByPath(path: string): PageDef | undefined {
  return allPages().find((p) => p.path === path);
}

/**
 * Where to send someone who picked a place: its page when it has one,
 * otherwise the globe focused on it. `root` is the relative path to the site root.
 */
export function placeHref(place: Place, root: string): string {
  const page = pageForRoute(place.route);
  return page ? root + page.path : `${root}#/${place.route}`;
}
