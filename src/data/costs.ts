/**
 * Rough daily travel costs, used by the trip finder to estimate what a trip
 * costs. USD per person per day at a mid-range level: half a double room in a
 * decent 3-star hotel, three meals, local transport and one paid sight or
 * activity. The finder scales it down for budget trips and up for comfort.
 *
 * These are editorial estimates (late 2026), meant to rank destinations
 * against each other, not to quote prices. Adjust them freely.
 */
export const COSTS_UPDATED = '2026-12';

/** Mid-range USD per person per day, by ISO 3166-1 alpha-2 country code. */
export const DAILY_COST: Record<string, number> = {
  // Europe
  GB: 170, IE: 165, FR: 150, IT: 135, ES: 115, PT: 100, NL: 160, BE: 140, DE: 135, AT: 140,
  CH: 230, DK: 185, NO: 200, SE: 160, FI: 155, IS: 230, FO: 200, CZ: 90, HU: 85, PL: 75,
  SK: 80, SI: 100, HR: 110, GR: 105, MT: 110, CY: 110, EE: 95, LV: 85, LT: 80, LU: 175,
  MC: 300, GI: 140, AL: 60, BA: 60, ME: 80, MK: 55, RS: 65, RO: 70, BG: 60, TR: 75,
  GE: 55, AM: 55, AZ: 70, KZ: 60, UZ: 50,
  // Americas
  US: 200, CA: 165, MX: 85, CR: 105, PA: 95, GT: 60, BZ: 100, HN: 65, CU: 75, DO: 95,
  JM: 120, PR: 160, BS: 230, BB: 200, AG: 210, LC: 200, AW: 210, CW: 160, SX: 200, TC: 280,
  KY: 260, BM: 300, VI: 220, CO: 60, EC: 60, PE: 65, BO: 45, CL: 95, AR: 70, UY: 100,
  BR: 80,
  // Asia and the Middle East
  JP: 130, KR: 105, CN: 85, HK: 160, MO: 150, TW: 95, TH: 55, VN: 45, KH: 45, LA: 40,
  MY: 55, SG: 190, ID: 55, PH: 55, IN: 45, NP: 40, BT: 280, LK: 55, MV: 300, MN: 60,
  AE: 170, QA: 180, OM: 130, SA: 140, JO: 100,
  // Africa
  EG: 55, MA: 65, TN: 55, KE: 130, TZ: 150, UG: 110, RW: 130, ZA: 85, NA: 120, BW: 220,
  ZM: 130, ZW: 120, ET: 60, GH: 75, NG: 90, SN: 75, MG: 70, MU: 150, SC: 260, CV: 90,
  // Oceania
  AU: 165, NZ: 155, FJ: 150, PF: 300, CK: 200, NC: 200, VU: 160,
};

/** Used when a country has no entry above. */
export const DEFAULT_DAILY_COST = 110;

/**
 * Cities that cost clearly more (or less) than their country's average:
 * a multiplier on the country figure. Keyed by the city id in cities.ts.
 */
export const CITY_COST_FACTOR: Record<string, number> = {
  // Europe
  london: 1.25, oxford: 1.1, bath: 1.1, 'isle-of-skye': 1.1,
  paris: 1.2, nice: 1.15, chamonix: 1.2, corsica: 1.1,
  venice: 1.3, florence: 1.15, 'amalfi-coast': 1.35, capri: 1.5, 'lake-como': 1.3, milan: 1.15, 'cinque-terre': 1.15,
  'puglia': 0.9, palermo: 0.85, catania: 0.85, naples: 0.9,
  ibiza: 1.35, 'san-sebastian': 1.25, mallorca: 1.1, menorca: 1.1, barcelona: 1.1, granada: 0.85, cordoba: 0.85,
  lisbon: 1.1, algarve: 1.05, azores: 0.95,
  amsterdam: 1.2, munich: 1.1, dresden: 0.85,
  zermatt: 1.35, geneva: 1.1, zurich: 1.1, interlaken: 1.05,
  santorini: 1.5, mykonos: 1.6, meteora: 0.8, thessaloniki: 0.85, naxos: 0.95,
  dubrovnik: 1.3, hvar: 1.25, zagreb: 0.85,
  istanbul: 1.15, bodrum: 1.2, cappadocia: 1.1, pamukkale: 0.8,
  lofoten: 1.1, tromso: 1.1,
  // Americas
  'new-york': 1.45, 'san-francisco': 1.3, boston: 1.25, 'washington-dc': 1.15, honolulu: 1.3, maui: 1.45,
  kauai: 1.4, 'big-island': 1.25, miami: 1.15, 'key-west': 1.35, 'napa-valley': 1.4, 'lake-tahoe': 1.1,
  'los-angeles': 1.15, seattle: 1.1, juneau: 1.15, 'las-vegas': 0.85, 'san-antonio': 0.8, houston: 0.85,
  atlanta: 0.9, orlando: 0.9, nashville: 1.05, 'new-orleans': 0.95,
  banff: 1.2, whistler: 1.3, toronto: 1.05, vancouver: 1.1,
  cancun: 1.4, tulum: 1.6, 'los-cabos': 1.7, cozumel: 1.3, 'playa-del-carmen': 1.25, oaxaca: 0.8, merida: 0.85,
  'fernando-de-noronha': 2.2, 'rio-de-janeiro': 1.1,
  // Asia and the Middle East
  tokyo: 1.1, kyoto: 1.15, hakone: 1.25,
  'koh-samui': 1.4, phuket: 1.3, krabi: 1.15, 'chiang-mai': 0.8, 'chiang-rai': 0.75,
  bali: 1.15, 'labuan-bajo': 1.3, jakarta: 0.9,
  goa: 1.1, leh: 1.1, mumbai: 1.15, varanasi: 0.8, rishikesh: 0.75,
  dubai: 1.1, 'abu-dhabi': 1.0,
  // Africa (safari areas include park fees and lodges)
  'maasai-mara': 2.3, serengeti: 2.6, kruger: 1.7, zanzibar: 0.8, nairobi: 0.8, arusha: 0.8, moshi: 0.7, mombasa: 0.75,
  'cape-town': 1.15, 'garden-route': 1.05, marrakech: 1.1, merzouga: 0.9, 'sharm-el-sheikh': 1.25, hurghada: 1.15,
  'marsa-alam': 1.2, dahab: 0.8,
  // Oceania
  sydney: 1.15, uluru: 1.6, whitsundays: 1.4, 'byron-bay': 1.2,
};
