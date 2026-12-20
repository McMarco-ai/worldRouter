import type { Place } from '../../lib/places';

export interface TabContext {
  /** Open another place (e.g. a city chosen from a country's list). */
  onPlace(place: Place): void;
  /** Draw (or clear) the flight route on the globe. */
  onRoute(from?: { lat: number; lng: number }, to?: { lat: number; lng: number }): void;
}

export interface TabView {
  el: HTMLElement;
  /** Called when the tab is replaced, to drop listeners. */
  destroy?(): void;
}
