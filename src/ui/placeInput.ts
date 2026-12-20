import { CITIES } from '../data/cities';
import { autocompletePlaces, debounce } from '../lib/autocomplete';
import { clear, h } from '../lib/dom';
import { countryOfCity, normalize } from '../lib/places';
import type { Airport } from '../lib/trip';

let seq = 0;

/**
 * Text field that resolves to an airport or city code. Suggests featured
 * cities instantly and any city or airport in the world from Travelpayouts.
 * Typing a bare 3-letter code also works.
 */
export function placeInput(opts: {
  label: string;
  placeholder: string;
  value: Airport | null;
  onChange(v: Airport | null): void;
}) {
  const id = `pi${++seq}`;
  const listId = `${id}-list`;
  let value = opts.value;
  let items: Airport[] = [];
  let active = -1;
  let ctrl: AbortController | null = null;

  const input = h('input', {
    id,
    type: 'text',
    autocomplete: 'off',
    spellcheck: false,
    placeholder: opts.placeholder,
    role: 'combobox',
    'aria-expanded': 'false',
    'aria-controls': listId,
    'aria-autocomplete': 'list',
    value: value ? display(value) : '',
  });
  const list = h('ul', { class: 'pi-list', id: listId, role: 'listbox', hidden: true });
  const el = h('div', { class: 'field pi' }, h('label', { for: id }, opts.label), input, list);

  function display(a: Airport) {
    return `${a.label} (${a.code})`;
  }

  function render() {
    clear(list);
    list.hidden = items.length === 0;
    input.setAttribute('aria-expanded', String(!list.hidden));
    items.forEach((a, i) => {
      const li = h(
        'li',
        {
          role: 'option',
          id: `${id}-o${i}`,
          class: 'pi-item',
          'aria-selected': String(i === active),
          onmousedown: (e: Event) => {
            e.preventDefault();
            choose(a);
          },
        },
        h('span', { class: 'pi-code' }, a.code),
        h('span', { class: 'pi-label' }, a.label),
      );
      list.appendChild(li);
    });
    if (active >= 0) input.setAttribute('aria-activedescendant', `${id}-o${active}`);
    else input.removeAttribute('aria-activedescendant');
  }

  function choose(a: Airport) {
    value = a;
    input.value = display(a);
    items = [];
    active = -1;
    render();
    opts.onChange(a);
  }

  const lookup = debounce(async (term: string) => {
    ctrl?.abort();
    ctrl = new AbortController();
    const remote = await autocompletePlaces(term, { airports: true, signal: ctrl.signal });
    if (input.value.trim() !== term) return;
    const seen = new Set(items.map((i) => i.code));
    const extra = remote
      .filter((r) => !seen.has(r.code))
      .slice(0, 6)
      .map<Airport>((r) => ({
        code: r.code,
        label: r.type === 'airport' ? `${r.name}, ${r.cityName ?? r.countryName}` : `${r.name}, ${r.countryName}`,
        lat: r.lat,
        lng: r.lng,
      }));
    items = [...items, ...extra].slice(0, 8);
    render();
  }, 200);

  input.addEventListener('input', () => {
    const term = input.value.trim();
    const q = normalize(term);
    active = -1;
    items = q
      ? CITIES.filter((c) => normalize(c.name).startsWith(q) || c.iata.toLowerCase() === q)
          .slice(0, 4)
          .map((c) => ({ code: c.iata, label: `${c.name}, ${countryOfCity(c)?.name ?? c.country}`, lat: c.lat, lng: c.lng }))
      : [];
    render();
    if (term.length >= 2) lookup(term);
  });

  input.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      if (!items.length) return;
      e.preventDefault();
      active = (active + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length;
      render();
    } else if (e.key === 'Enter') {
      if (active >= 0 && items[active]) {
        e.preventDefault();
        choose(items[active]);
      } else if (items[0]) {
        e.preventDefault();
        choose(items[0]);
      }
    } else if (e.key === 'Escape' && !list.hidden) {
      e.stopPropagation();
      items = [];
      render();
    }
  });

  input.addEventListener('blur', () => {
    const raw = input.value.trim();
    items = [];
    render();
    if (value && raw === display(value)) return;
    if (/^[a-z]{3}$/i.test(raw)) {
      choose({ code: raw.toUpperCase(), label: raw.toUpperCase() });
    } else if (!raw) {
      value = null;
      opts.onChange(null);
    } else if (value) {
      input.value = display(value);
    }
  });

  return {
    el,
    input,
    set(v: Airport | null) {
      value = v;
      input.value = v ? display(v) : '';
    },
    get: () => value,
  };
}
