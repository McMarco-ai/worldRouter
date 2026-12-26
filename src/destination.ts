/**
 * Browser code for the destination pages (/things-to-do/<place>/). The page
 * text is already in the HTML; this adds the live parts: search, the activity
 * widgets with category filters, and the hotel and flight forms.
 */
import './styles.css';
import './destination.css';
import { config } from './config';
import { gygSearchUrl, gygWidgetMarkup, kiwitaxiUrl, kiwitaxiWidgetMarkup } from './lib/affiliates';
import { h } from './lib/dom';
import { placeHref } from './lib/pages';
import { placeFromRoute, type Place } from './lib/places';
import { segmented } from './ui/controls';
import { warnMissingIds } from './ui/devBanner';
import { createSearch } from './ui/search';
import { INTERESTS } from './ui/tabs/activities';
import { flightsTab } from './ui/tabs/flights';
import { staysTab } from './ui/tabs/stays';
import type { TabView } from './ui/tabs/types';
import { partnerWidget } from './ui/widgets';

const pageEl = document.getElementById('page');
const root = pageEl?.dataset.root ?? './';
const place = pageEl?.dataset.route ? placeFromRoute(pageEl.dataset.route) : undefined;

const go = (p: Place) => {
  location.href = placeHref(p, root);
};

const searchRoot = document.getElementById('search-root');
if (searchRoot) createSearch(searchRoot, { onPlace: go });

if (place) {
  mountExperiences(place);
  mountTransfers(place);
  mountPlan(place);
}

warnMissingIds();

/* ── GetYourGuide widget with category filters ────────────────────────────── */

function mountExperiences(p: Place) {
  const mount = document.querySelector<HTMLElement>('[data-mount="gyg"]');
  const filterBar = document.querySelector<HTMLElement>('[data-mount="filters"]');
  if (!mount) return;

  if (!config.getYourGuide.partnerId) {
    mount.replaceChildren(
      import.meta.env.DEV
        ? h('div', { class: 'notice' }, 'Add your GetYourGuide partner ID in ', h('code', null, 'src/config.ts'), ' to show bookable activities here.')
        : '',
    );
    return;
  }

  const options: [label: string, query: string][] = [['All', p.query], ...INTERESTS.map(([label, q]): [string, string] => [label, `${p.name} ${q}`])];

  const show = (label: string, query: string) => {
    mount.replaceChildren(
      partnerWidget({
        markup: gygWidgetMarkup(query, config.getYourGuide.pageWidgetItems),
        title: `${label === 'All' ? 'Things to do' : label} in ${p.name}, from GetYourGuide`,
        fallbackHref: gygSearchUrl(label === 'All' ? p.name : query),
        fallbackLabel: `See ${label === 'All' ? 'all activities' : label.toLowerCase()} in ${p.name} on GetYourGuide`,
        skeletonCards: 3,
      }),
    );
  };

  if (filterBar) {
    const buttons = options.map(([label, query], i) =>
      h(
        'button',
        {
          type: 'button',
          class: 'chip filter-chip',
          'aria-pressed': String(i === 0),
          onclick: () => {
            buttons.forEach((b) => b.setAttribute('aria-pressed', String(b === buttons[i])));
            show(label, query);
          },
        },
        label,
      ),
    );
    filterBar.replaceChildren(...buttons);
    filterBar.setAttribute('role', 'group');
    filterBar.setAttribute('aria-label', 'Filter experiences');
  }

  show('All', p.query);
}

/* ── Kiwitaxi airport transfers ────────────────────────────────────────────── */

function mountTransfers(p: Place) {
  const mount = document.querySelector<HTMLElement>('[data-mount="transfers"]');
  const to = mount?.dataset.to;
  if (!mount || !to) return;
  mount.replaceChildren(
    partnerWidget({
      markup: kiwitaxiWidgetMarkup(to),
      title: `Airport transfers to ${to}, from Kiwitaxi`,
      fallbackHref: kiwitaxiUrl(p.country),
      fallbackLabel: `Book a transfer to ${to} on Kiwitaxi`,
      skeletonCards: 2,
    }),
  );
}

/* ── Hotels & flights card ────────────────────────────────────────────────── */

function mountPlan(p: Place) {
  const mount = document.querySelector<HTMLElement>('[data-mount="plan"]');
  if (!mount) return;
  let view: TabView | null = null;
  const body = h('div', { class: 'plan-body' });
  const render = (tab: 'stays' | 'flights') => {
    view?.destroy?.();
    view = tab === 'stays' ? staysTab(p) : flightsTab(p, { onPlace: go, onRoute: () => {} });
    body.replaceChildren(view.el);
  };
  const switcher = segmented({
    label: 'Plan your trip',
    value: 'stays',
    options: [
      { value: 'stays', label: 'Hotels' },
      { value: 'flights', label: 'Flights' },
    ],
    onChange: render,
  });
  switcher.classList.add('plan-switch');
  mount.replaceChildren(switcher, body);
  render('stays');
}
