// Builds src/data/countries.geo.json: a slim copy of Natural Earth's
// 1:110m country shapes with only the fields the site needs.
//
//   npm run data:countries                  (downloads the source file)
//   npm run data:countries -- ./local.geojson
//
// Natural Earth data is public domain: https://www.naturalearthdata.com/

import { readFile, writeFile } from 'node:fs/promises';

const SOURCE =
  'https://raw.githubusercontent.com/vasturiano/globe.gl/master/example/datasets/ne_110m_admin_0_countries.geojson';
const OUT = new URL('../src/data/countries.geo.json', import.meta.url);

// Natural Earth marks a few codes as -99, and some names are long or formal.
const ISO_FIX = { France: 'FR', Norway: 'NO' };
const NAME_FIX = {
  KR: 'South Korea',
  KP: 'North Korea',
  LA: 'Laos',
  RU: 'Russia',
  CZ: 'Czechia',
  CD: 'DR Congo',
  CG: 'Republic of the Congo',
  BN: 'Brunei',
  TF: 'French Southern Lands',
  MK: 'North Macedonia',
};

const round = (n) => Math.round(n * 100) / 100;
const roundCoords = (c) => (typeof c[0] === 'number' ? [round(c[0]), round(c[1])] : c.map(roundCoords));

const arg = process.argv[2];
const raw = arg ? await readFile(arg, 'utf8') : await (await fetch(SOURCE)).text();
const src = JSON.parse(raw);

const features = src.features.map((f) => {
  const p = f.properties;
  let iso2 = ISO_FIX[p.ADMIN] ?? (p.ISO_A2 === '-99' ? '' : p.ISO_A2);
  const name = NAME_FIX[iso2] ?? p.NAME_LONG ?? p.NAME;
  let continent = p.CONTINENT;
  if (continent.startsWith('Seven seas')) continent = 'Antarctica';
  return {
    type: 'Feature',
    properties: {
      id: iso2 || p.ADM0_A3 || name,
      iso2,
      name,
      continent,
    },
    geometry: { type: f.geometry.type, coordinates: roundCoords(f.geometry.coordinates) },
  };
});

features.sort((a, b) => a.properties.name.localeCompare(b.properties.name));
await writeFile(OUT, JSON.stringify({ type: 'FeatureCollection', features }));
console.log(`Wrote ${features.length} countries to ${OUT.pathname}`);
