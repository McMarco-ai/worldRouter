import { aviasalesHomeUrl, aviasalesSearchUrl } from '../../lib/affiliates';
import { h, partnerLink, svgIcon } from '../../lib/dom';
import type { Place } from '../../lib/places';
import { addDays, getTrip, nightsBetween, onTripChange, today, updateTrip, type Airport, type Trip } from '../../lib/trip';
import { dateField, segmented, stepper } from '../controls';
import { placeInput } from '../placeInput';
import type { TabContext, TabView } from './types';

function defaultDestination(place: Place): Airport | null {
  if (place.kind === 'city' && place.iata) {
    return { code: place.iata, label: place.name, lat: place.lat, lng: place.lng };
  }
  const top = place.cities[0];
  if (top) return { code: top.iata, label: top.name, lat: top.lat, lng: top.lng };
  return null;
}

export function flightsTab(place: Place, ctx: TabContext): TabView {
  const t = getTrip();
  let destination = defaultDestination(place);

  const from = placeInput({
    label: 'From',
    placeholder: 'City or airport',
    value: t.origin,
    onChange: (v) => updateTrip({ origin: v }),
  });
  const to = placeInput({
    label: 'To',
    placeholder: place.kind === 'city' ? 'City or airport' : `City or airport in ${place.name}`,
    value: destination,
    onChange: (v) => {
      destination = v;
      sync(getTrip());
    },
  });

  const depart = dateField({
    label: 'Depart',
    value: t.start,
    min: today(),
    onChange: (v) => {
      const cur = getTrip();
      const nights = Math.max(1, nightsBetween(cur.start, cur.end));
      updateTrip({ start: v, end: v >= cur.end ? addDays(v, nights) : cur.end });
    },
  });
  const ret = dateField({ label: 'Return', value: t.end, min: addDays(t.start, 1), onChange: (v) => updateTrip({ end: v }) });

  const tripType = segmented({
    label: 'Trip type',
    value: t.oneWay ? 'oneway' : 'return',
    options: [
      { value: 'return', label: 'Round trip' },
      { value: 'oneway', label: 'One way' },
    ],
    onChange: (v) => updateTrip({ oneWay: v === 'oneway' }),
  });

  const adults = stepper({ label: 'Adults', value: t.adults, min: 1, max: 9, onChange: (n) => updateTrip({ adults: n }) });
  const children = stepper({ label: 'Children', hint: 'Ages 2–11', value: t.children, min: 0, max: 8, onChange: (n) => updateTrip({ children: n }) });
  const infants = stepper({ label: 'Infants', hint: 'Under 2', value: t.infants, min: 0, max: 4, onChange: (n) => updateTrip({ infants: n }) });

  const hint = h('p', { class: 'hint', 'aria-live': 'polite' });
  const cta = partnerLink(
    '#',
    { class: 'btn btn-primary btn-block' },
    svgIcon('plane'),
    h('span', null, `Find flights to ${place.name}`),
    svgIcon('external', 15),
  );
  cta.addEventListener('click', (e) => {
    if (cta.getAttribute('aria-disabled') === 'true') {
      e.preventDefault();
      (getTrip().origin ? to : from).input.focus();
    }
  });

  function sync(trip: Trip) {
    depart.input.value = trip.start;
    ret.input.value = trip.end;
    ret.input.min = addDays(trip.start, 1);
    ret.el.hidden = trip.oneWay;
    adults.set(trip.adults);
    children.set(trip.children);
    infants.set(trip.infants);

    const origin = trip.origin;
    let problem = '';
    if (!origin) problem = 'Choose where you are flying from.';
    else if (!destination) problem = 'Choose an airport to fly to.';
    else if (origin.code === destination.code) problem = 'Departure and arrival are the same place.';

    hint.textContent = problem;
    cta.setAttribute('aria-disabled', String(Boolean(problem)));
    cta.href =
      problem || !origin || !destination
        ? aviasalesHomeUrl()
        : aviasalesSearchUrl({
            origin: origin.code,
            destination: destination.code,
            depart: trip.start,
            return: trip.oneWay ? undefined : trip.end,
            adults: trip.adults,
            children: trip.children,
            infants: trip.infants,
          });

    const a = origin?.lat !== undefined && origin.lng !== undefined ? { lat: origin.lat, lng: origin.lng } : undefined;
    const b = destination?.lat !== undefined && destination.lng !== undefined ? { lat: destination.lat, lng: destination.lng } : undefined;
    ctx.onRoute(problem ? undefined : a, problem ? undefined : b);
  }

  sync(t);
  const off = onTripChange(sync);

  const el = h(
    'div',
    { class: 'tab-body' },
    h(
      'section',
      { class: 'section' },
      h(
        'div',
        { class: 'section-head' },
        h('h3', { class: 'section-title' }, `Fly to ${place.name}`),
        h('span', { class: 'source' }, 'by Aviasales'),
      ),
      tripType,
      h('div', { class: 'form-grid two' }, from.el, to.el),
      h('div', { class: 'form-grid two' }, depart.el, ret.el),
      h('div', { class: 'steppers' }, adults.el, children.el, infants.el),
      hint,
      cta,
      h('p', { class: 'fine' }, 'Compares hundreds of airlines and agencies. You book on the partner site.'),
    ),
  );

  return {
    el,
    destroy() {
      off();
      ctx.onRoute();
    },
  };
}
