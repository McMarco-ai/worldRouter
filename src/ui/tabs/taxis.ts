import { kiwitaxiUrl, kiwitaxiWidgetMarkup } from '../../lib/affiliates';
import { h, partnerLink, svgIcon } from '../../lib/dom';
import type { Place } from '../../lib/places';
import { partnerWidget } from '../widgets';
import type { TabView } from './types';

const PERKS: [icon: 'car' | 'plane' | 'ticket', text: string][] = [
  ['car', 'Fixed price, agreed before you fly: no meter, no haggling'],
  ['plane', 'Up to 90 minutes of free waiting at the airport'],
  ['ticket', 'Free cancellation and 24/7 support'],
];

function transferWidget(destination: string, place: Place): HTMLElement {
  return partnerWidget({
    markup: kiwitaxiWidgetMarkup(destination),
    title: `Airport transfers to ${destination}, from Kiwitaxi`,
    fallbackHref: kiwitaxiUrl(place.country),
    fallbackLabel: `Book a transfer to ${destination} on Kiwitaxi`,
    skeletonCards: 2,
  });
}

/** Airport transfers and taxis into a city, from Kiwitaxi. */
export function taxisTab(place: Place): TabView {
  // Kiwitaxi needs a city: a country uses its main cities.
  const options = place.kind === 'city' ? [place.name] : place.cities.slice(0, 8).map((c) => c.name);
  const mount = h('div', { class: 'transfer-mount' });
  const show = (name: string) => mount.replaceChildren(transferWidget(name, place));

  const picker =
    options.length > 1
      ? h(
          'div',
          { class: 'chips', role: 'group', 'aria-label': 'Transfers to which city' },
          options.map((name, i) => {
            const b = h(
              'button',
              {
                type: 'button',
                class: 'chip filter-chip',
                'aria-pressed': String(i === 0),
                onclick: () => {
                  picker?.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
                  show(name);
                },
              },
              name,
            );
            return b;
          }),
        )
      : null;

  if (options[0]) show(options[0]);

  const el = h(
    'div',
    { class: 'tab-body' },
    h(
      'section',
      { class: 'section' },
      h(
        'div',
        { class: 'section-head' },
        h('h3', { class: 'section-title' }, `Airport transfers & taxis in ${place.name}`),
        h('span', { class: 'source' }, 'by Kiwitaxi'),
      ),
      h('p', { class: 'fine' }, 'Pick a ride below or search any airport, station or hotel. You book and pay on Kiwitaxi.'),
      picker,
      options[0] ? mount : null,
      h(
        'div',
        { class: 'cta-row' },
        partnerLink(
          kiwitaxiUrl(place.country),
          { class: 'btn btn-primary' },
          svgIcon('car'),
          h('span', null, 'Search all transfers on Kiwitaxi'),
          svgIcon('external', 15),
        ),
      ),
    ),
    h(
      'section',
      { class: 'section' },
      h('h3', { class: 'section-title' }, 'Why book a transfer'),
      h(
        'ul',
        { class: 'perks' },
        PERKS.map(([icon, text]) => h('li', null, svgIcon(icon, 16), h('span', null, text))),
      ),
    ),
  );

  return { el };
}
