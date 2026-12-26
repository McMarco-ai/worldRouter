import { config } from '../../config';
import { gygSearchUrl, gygWidgetMarkup, moreActivityLinks } from '../../lib/affiliates';
import { h, partnerLink, svgIcon } from '../../lib/dom';
import { cityPlace, countryPlace, type Place } from '../../lib/places';
import { partnerWidget } from '../widgets';
import type { TabContext, TabView } from './types';

export const INTERESTS: [label: string, query: string][] = [
  ['Top attractions', 'top attractions'],
  ['Food & drink', 'food tour'],
  ['Day trips', 'day trip'],
  ['Museums', 'museum tickets'],
  ['Outdoors', 'outdoor activities'],
  ['On the water', 'boat tour'],
  ['Nightlife', 'nightlife'],
  ['With kids', 'family activities'],
];

function gygWidget(place: Place): HTMLElement {
  return partnerWidget({
    markup: gygWidgetMarkup(place.query, config.getYourGuide.widgetItems),
    title: `Things to do in ${place.name}, from GetYourGuide`,
    fallbackHref: gygSearchUrl(place.name),
    fallbackLabel: `Browse ${place.name} on GetYourGuide`,
  });
}

function destinationsList(title: string, place: Place, ctx: TabContext): HTMLElement | null {
  if (!place.cities.length) return null;
  return h(
    'section',
    { class: 'section' },
    h('h3', { class: 'section-title' }, title),
    h(
      'div',
      { class: 'dest-grid' },
      place.cities.slice(0, 12).map((c) =>
        h(
          'button',
          { type: 'button', class: 'dest-card', onclick: () => ctx.onPlace(cityPlace(c)) },
          svgIcon('pin', 15),
          h('span', null, c.name),
        ),
      ),
    ),
  );
}

export function activitiesTab(place: Place, ctx: TabContext): TabView {
  const parts: (HTMLElement | null)[] = [];

  if (place.kind !== 'city') {
    parts.push(destinationsList(`Popular in ${place.name}`, place, ctx));
  }

  const hasWidget = Boolean(config.getYourGuide.partnerId);
  parts.push(
    h(
      'section',
      { class: 'section' },
      h(
        'div',
        { class: 'section-head' },
        h('h3', { class: 'section-title' }, `Top experiences in ${place.name}`),
        h('span', { class: 'source' }, 'by GetYourGuide'),
      ),
      hasWidget
        ? gygWidget(place)
        : import.meta.env.DEV
          ? h(
              'div',
              { class: 'notice' },
              'Add your GetYourGuide partner ID in ',
              h('code', null, 'src/config.ts'),
              ' to show bookable activities here.',
            )
          : null,
      h(
        'div',
        { class: 'cta-row' },
        partnerLink(
          gygSearchUrl(place.name),
          { class: 'btn btn-primary' },
          svgIcon('ticket'),
          h('span', null, 'All activities on GetYourGuide'),
          svgIcon('external', 15),
        ),
      ),
      place.kind === 'continent'
        ? null
        : h(
            'div',
            { class: 'more-partners' },
            h('span', null, 'Also compare:'),
            moreActivityLinks(place.name, (place.country?.continent ?? place.continent)?.id).map((l) =>
              partnerLink(l.href, { class: 'text-link' }, l.label, svgIcon('external', 13)),
            ),
          ),
    ),
  );

  parts.push(
    h(
      'section',
      { class: 'section' },
      h('h3', { class: 'section-title' }, 'Browse by interest'),
      h(
        'div',
        { class: 'chips' },
        INTERESTS.map(([label, q]) =>
          partnerLink(gygSearchUrl(`${place.name} ${q}`), { class: 'chip' }, label),
        ),
      ),
    ),
  );

  if (place.kind === 'city' && place.country) {
    const country = place.country;
    parts.push(destinationsList(`More in ${country.name}`, place, ctx));
    parts.push(
      h(
        'button',
        { type: 'button', class: 'text-link explore-up', onclick: () => ctx.onPlace(countryPlace(country)) },
        `Explore all of ${country.name}`,
        svgIcon('chevron', 14),
      ),
    );
  }

  return { el: h('div', { class: 'tab-body' }, parts) };
}
