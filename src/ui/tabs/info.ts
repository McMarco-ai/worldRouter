import { cityById } from '../../data/cities';
import { airaloUrl, yesimUrl } from '../../lib/affiliates';
import { h, partnerLink, svgIcon } from '../../lib/dom';
import { citiesInCountry, type Place } from '../../lib/places';
import type { TabView } from './types';

/**
 * "Know before you go": entry rules for the visitor's passport, the weather
 * month by month, practical facts (plugs, money, emergency numbers…) and an
 * eSIM. The data files load on first use, so they cost nothing until opened.
 */
export function infoTab(place: Place, opts: { onVisaMap(passport: string): void }): TabView {
  const el = h('div', { class: 'tab-body info-tab' }, h('p', { class: 'muted' }, 'Loading…'));
  const country = place.country;
  let alive = true;

  Promise.all([import('../../lib/visa'), import('../../lib/climate'), import('../../data/essentials')]).then(
    ([visa, climate, ess]) => {
      if (!alive) return;
      el.replaceChildren();

      /* ── Entry requirements ── */
      if (country?.iso2) {
        let passport = visa.preferredPassport();
        const status = h('div', { class: 'visa-status' });
        const select = h(
          'select',
          {
            class: 'visa-select',
            'aria-label': 'Your passport',
            onchange: (e: Event) => {
              passport = (e.target as HTMLSelectElement).value;
              visa.savePassport(passport);
              renderStatus();
            },
          },
          [...visa.visaPassports]
            .sort((a, b) => visa.visaName(a).localeCompare(visa.visaName(b)))
            .map((p) => h('option', { value: p, selected: p === passport }, visa.visaName(p))),
        );
        const renderStatus = () => {
          const entry = visa.visaFor(passport, country.iso2);
          status.replaceChildren(
            entry
              ? h(
                  'span',
                  { class: 'visa-badge', style: `--c:${visa.visaColor(entry.group) ?? '#8a8fa8'}` },
                  visa.visaText(entry),
                )
              : h('span', { class: 'muted' }, `No visa data for ${country.name} yet.`),
          );
        };
        renderStatus();
        el.append(
          h(
            'section',
            { class: 'section' },
            h('div', { class: 'section-head' }, h('h3', { class: 'section-title' }, `Entry to ${country.name}`)),
            h('label', { class: 'visa-row' }, h('span', null, 'Passport'), select),
            status,
            h(
              'p',
              { class: 'fine' },
              `Community data from Wikipedia (CC BY-SA), checked ${visa.visaUpdated}. Always confirm with the embassy before you travel. `,
              h('button', { type: 'button', class: 'text-link', onclick: () => opts.onVisaMap(passport) }, 'See the visa map'),
            ),
          ),
        );
      }

      /* ── Weather ── */
      const cityId = place.kind === 'city' ? place.route.slice(5) : country ? citiesInCountry(country.iso2)[0]?.id : undefined;
      const c = cityId ? climate.climateFor(cityId) : undefined;
      if (c) {
        const name = cityById.get(cityId!)?.name ?? place.name;
        const best = climate.monthRanges(climate.bestMonths(c));
        const max = Math.max(...c.hi, 1);
        const maxRain = Math.max(...c.rain, 1);
        el.append(
          h(
            'section',
            { class: 'section' },
            h('div', { class: 'section-head' }, h('h3', { class: 'section-title' }, `Weather in ${name}`)),
            best && h('p', { class: 'best-time' }, svgIcon('sun', 16), h('span', null, 'Best time to visit: ', h('strong', null, best))),
            h(
              'div',
              { class: 'climate-chart', role: 'img', 'aria-label': `Average daily highs in ${name} by month` },
              c.hi.map((hi, i) =>
                h(
                  'div',
                  { class: 'cc-col', title: `${climate.MONTHS_SHORT[i]}: ${hi}° / ${c.lo[i]}°, ${c.rain[i]} mm rain` },
                  h('span', { class: 'cc-hi' }, `${hi}°`),
                  h('span', { class: 'cc-bar', style: `height:${Math.max(8, (Math.max(hi, 0) / max) * 64)}px;--t:${hi}` }),
                  h('span', { class: 'cc-rain', style: `opacity:${0.25 + (0.75 * c.rain[i]) / maxRain}` }),
                  h('span', { class: 'cc-m' }, climate.MONTHS_SHORT[i][0]),
                ),
              ),
            ),
            h('p', { class: 'fine' }, 'Average daily highs; the blue dot is darker in rainier months. Climate averages from NASA POWER.'),
          ),
        );
      }

      /* ── Practical facts ── */
      const e = country?.iso2 ? ess.ESSENTIALS[country.iso2] : undefined;
      if (e) {
        const rows: [string, string][] = [
          ['Currency', e.currency.map((x) => `${x.name} (${x.code})`).join(', ')],
          ['Language', e.languages.join(', ')],
          ['Plugs', `Type ${e.plugs.join(', ')} · ${e.voltage}`],
          ['Driving', `On the ${e.drive}`],
          ['Emergency', e.emergency],
          ['Calling code', e.calling],
          ['Tipping', e.tipping],
        ];
        el.append(
          h(
            'section',
            { class: 'section' },
            h('div', { class: 'section-head' }, h('h3', { class: 'section-title' }, 'Know before you go')),
            h('dl', { class: 'facts' }, rows.filter(([, v]) => v).flatMap(([k, v]) => [h('dt', null, k), h('dd', null, v)])),
          ),
        );
      }

      /* ── eSIM ── */
      if (country?.iso2) {
        el.append(
          h(
            'section',
            { class: 'section esim-box' },
            h('div', { class: 'section-head' }, h('h3', { class: 'section-title' }, 'Mobile data'), h('span', { class: 'source' }, 'by Yesim')),
            h('p', { class: 'muted' }, `Skip roaming fees: install an eSIM for ${country.name} before you fly and get online as you land.`),
            partnerLink(yesimUrl(country), { class: 'btn btn-primary btn-block' }, svgIcon('sim'), h('span', null, `Get an eSIM for ${country.name}`), svgIcon('external', 15)),
            h('div', { class: 'center' }, partnerLink(airaloUrl(country), { class: 'text-link' }, 'Compare plans on Airalo', svgIcon('external', 14))),
          ),
        );
      }

      if (!el.children.length) el.append(h('p', { class: 'muted' }, 'No travel info for this place yet.'));
    },
  );

  return {
    el,
    destroy: () => {
      alive = false;
    },
  };
}
