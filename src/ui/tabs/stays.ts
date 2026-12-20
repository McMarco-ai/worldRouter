import { bookingSearchUrl } from '../../lib/affiliates';
import { h, partnerLink, svgIcon } from '../../lib/dom';
import type { Place } from '../../lib/places';
import { addDays, getTrip, nightsBetween, onTripChange, today, updateTrip, type Trip } from '../../lib/trip';
import { dateField, stepper } from '../controls';
import type { TabView } from './types';

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

export function staysTab(place: Place): TabView {
  const t = getTrip();

  const checkin = dateField({
    label: 'Check-in',
    value: t.start,
    min: today(),
    onChange: (v) => {
      const cur = getTrip();
      const nights = Math.max(1, nightsBetween(cur.start, cur.end));
      updateTrip({ start: v, end: v >= cur.end ? addDays(v, nights) : cur.end });
    },
  });
  const checkout = dateField({
    label: 'Check-out',
    value: t.end,
    min: addDays(t.start, 1),
    onChange: (v) => updateTrip({ end: v }),
  });

  const adults = stepper({ label: 'Adults', value: t.adults, min: 1, max: 16, onChange: (n) => updateTrip({ adults: n }) });
  const children = stepper({ label: 'Children', hint: 'Ages 0–17', value: t.children, min: 0, max: 10, onChange: (n) => updateTrip({ children: n }) });
  const rooms = stepper({ label: 'Rooms', value: t.rooms, min: 1, max: 8, onChange: (n) => updateTrip({ rooms: n }) });

  const summary = h('p', { class: 'summary' });
  const cta = partnerLink(
    '#',
    { class: 'btn btn-primary btn-block' },
    svgIcon('bed'),
    h('span', null, `Search stays in ${place.name}`),
    svgIcon('external', 15),
  );
  const flexible = partnerLink('#', { class: 'text-link' }, 'Not sure about dates? Browse all stays', svgIcon('external', 14));

  function sync(trip: Trip) {
    checkin.input.value = trip.start;
    checkout.input.value = trip.end;
    checkout.input.min = addDays(trip.start, 1);
    adults.set(trip.adults);
    children.set(trip.children);
    rooms.set(trip.rooms);
    const nights = nightsBetween(trip.start, trip.end);
    summary.textContent = [
      plural(nights, 'night'),
      plural(trip.adults, 'adult'),
      trip.children ? plural(trip.children, 'child', 'children') : '',
      plural(trip.rooms, 'room'),
    ]
      .filter(Boolean)
      .join(' · ');
    cta.href = bookingSearchUrl({
      destination: place.query,
      checkin: trip.start,
      checkout: trip.end,
      adults: trip.adults,
      children: trip.children,
      rooms: trip.rooms,
    });
    flexible.href = bookingSearchUrl({ destination: place.query });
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
        h('h3', { class: 'section-title' }, `Where to stay in ${place.name}`),
        h('span', { class: 'source' }, 'by Booking.com'),
      ),
      h('div', { class: 'form-grid two' }, checkin.el, checkout.el),
      h('div', { class: 'steppers' }, adults.el, children.el, rooms.el),
      summary,
      cta,
      h('div', { class: 'center' }, flexible),
    ),
  );

  return { el, destroy: off };
}
