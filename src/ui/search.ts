import { gygSearchUrl, viatorSearchUrl } from '../lib/affiliates';
import { autocompletePlaces, debounce, type RemotePlace } from '../lib/autocomplete';
import { clear, h, svgIcon } from '../lib/dom';
import { flagUrl, normalize, remoteCityPlace, searchLocal, type LocalResult, type Place } from '../lib/places';

interface Option {
  el: HTMLElement;
  run(): void;
}

/**
 * The main search box. Suggests featured places instantly, any city in the
 * world as you type, and always offers to search the partners directly, so
 * pressing Enter on a free-text query lands on GetYourGuide with your ID.
 */
export function createSearch(root: HTMLElement, opts: { onPlace(place: Place): void }) {
  const input = h('input', {
    type: 'search',
    id: 'search-input',
    placeholder: matchMedia('(max-width: 600px)').matches
      ? 'Where to? City, country, activity'
      : 'Where to? Search a city, country or activity',
    autocomplete: 'off',
    spellcheck: false,
    role: 'combobox',
    'aria-label': 'Search destinations and activities',
    'aria-expanded': 'false',
    'aria-controls': 'search-list',
    'aria-autocomplete': 'list',
    enterKeyHint: 'search',
  });
  const list = h('div', { class: 'search-list', id: 'search-list', role: 'listbox', hidden: true });
  const submit = h(
    'button',
    { type: 'submit', class: 'search-go', 'aria-label': 'Search activities on GetYourGuide', title: 'Search on GetYourGuide' },
    svgIcon('search', 18),
  );
  const form = h(
    'form',
    { class: 'search', role: 'search', onsubmit: (e: Event) => e.preventDefault() },
    h('span', { class: 'search-icon' }, svgIcon('search', 18)),
    input,
    h('kbd', { class: 'search-kbd', 'aria-hidden': 'true' }, '/'),
    submit,
    list,
  );
  root.append(form);

  let options: Option[] = [];
  let active = -1;
  let local: LocalResult[] = [];
  let remote: RemotePlace[] = [];
  let ctrl: AbortController | null = null;

  function close() {
    list.hidden = true;
    input.setAttribute('aria-expanded', 'false');
    input.removeAttribute('aria-activedescendant');
    active = -1;
  }

  function choose(place: Place) {
    input.value = '';
    close();
    input.blur();
    opts.onPlace(place);
  }

  function openPartner(url: string) {
    window.open(url, '_blank', 'noopener');
    close();
  }

  function resultRow(icon: Node, label: string, detail: string, badge?: string) {
    return [
      h('span', { class: 'r-icon' }, icon),
      h('span', { class: 'r-text' }, h('span', { class: 'r-label' }, label), detail && h('span', { class: 'r-detail' }, detail)),
      badge && h('span', { class: 'r-badge' }, badge),
    ];
  }

  function flagOrIcon(iso2: string | undefined, fallback: 'pin' | 'globe') {
    const src = flagUrl(iso2);
    return src ? h('img', { src, alt: '', width: 22, height: 16, loading: 'lazy' }) : svgIcon(fallback, 16);
  }

  function render() {
    const term = input.value.trim();
    clear(list);
    options = [];
    if (!term) return close();

    const add = (el: HTMLElement, run: () => void) => {
      const i = options.length;
      el.id = `sr-${i}`;
      el.setAttribute('role', 'option');
      el.classList.add('result');
      el.addEventListener('mousedown', (e) => {
        e.preventDefault();
        run();
      });
      el.addEventListener('mousemove', () => setActive(i));
      options.push({ el, run });
      list.append(el);
    };

    if (local.length) {
      list.append(h('div', { class: 'group-label' }, 'Destinations'));
      for (const r of local) {
        add(
          h('div', null, resultRow(flagOrIcon(r.iso2, r.kind === 'continent' ? 'globe' : 'pin'), r.label, r.detail, r.kind)),
          () => choose(r.place()),
        );
      }
    }

    const localKeys = new Set(local.map((r) => `${normalize(r.label)}|${r.iso2 ?? ''}`));
    const others = remote.filter((p) => !localKeys.has(`${normalize(p.name)}|${p.countryCode}`)).slice(0, 5);
    if (others.length) {
      list.append(h('div', { class: 'group-label' }, 'More places'));
      for (const p of others) {
        add(h('div', null, resultRow(flagOrIcon(p.countryCode, 'pin'), p.name, p.countryName, 'city')), () =>
          choose(
            remoteCityPlace({
              name: p.name,
              countryCode: p.countryCode,
              countryName: p.countryName,
              lat: p.lat,
              lng: p.lng,
              iata: p.code,
            }),
          ),
        );
      }
    }

    list.append(h('div', { class: 'group-label' }, 'Search partners'));
    add(h('div', null, resultRow(svgIcon('ticket', 16), `“${term}”`, 'Activities on GetYourGuide', '↗')), () =>
      openPartner(gygSearchUrl(term)),
    );
    add(h('div', null, resultRow(svgIcon('ticket', 16), `“${term}”`, 'Tours on Viator', '↗')), () =>
      openPartner(viatorSearchUrl(term)),
    );

    list.hidden = false;
    input.setAttribute('aria-expanded', 'true');
    setActive(Math.min(active, options.length - 1));
  }

  function setActive(i: number) {
    active = i;
    options.forEach((o, j) => o.el.setAttribute('aria-selected', String(j === i)));
    if (i >= 0) {
      input.setAttribute('aria-activedescendant', options[i].el.id);
      options[i].el.scrollIntoView({ block: 'nearest' });
    } else input.removeAttribute('aria-activedescendant');
  }

  const lookupRemote = debounce(async (term: string) => {
    ctrl?.abort();
    ctrl = new AbortController();
    const found = await autocompletePlaces(term, { signal: ctrl.signal });
    if (input.value.trim() !== term) return;
    // Keep the service's best guess (it fixes typos) plus results that really match.
    const stem = normalize(term).slice(0, 4);
    remote = found.filter((p, i) => i === 0 || normalize(p.name).includes(stem));
    render();
  }, 220);

  input.addEventListener('input', () => {
    const term = input.value.trim();
    local = searchLocal(term, 6);
    remote = [];
    active = -1;
    render();
    if (term.length >= 2) lookupRemote(term);
  });

  input.addEventListener('focus', () => input.value.trim() && render());
  input.addEventListener('blur', () => setTimeout(close, 120));

  input.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      if (list.hidden) render();
      if (!options.length) return;
      e.preventDefault();
      setActive((active + (e.key === 'ArrowDown' ? 1 : -1) + options.length) % options.length);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      runDefault();
    } else if (e.key === 'Escape') {
      if (!list.hidden) {
        e.stopPropagation();
        close();
      } else input.blur();
    }
  });

  /** Enter: the highlighted option, else a confident destination match, else GetYourGuide. */
  function runDefault() {
    const term = input.value.trim();
    if (!term) return;
    if (active >= 0 && options[active]) return options[active].run();
    const best = searchLocal(term, 1)[0];
    if (best && best.score >= 70) return choose(best.place());
    openPartner(gygSearchUrl(term));
  }

  submit.addEventListener('click', (e) => {
    e.preventDefault();
    const term = input.value.trim();
    if (term) openPartner(gygSearchUrl(term));
    else input.focus();
  });

  document.addEventListener('keydown', (e) => {
    const target = e.target as HTMLElement;
    if (e.key === '/' && !/INPUT|TEXTAREA|SELECT/.test(target.tagName) && !target.isContentEditable) {
      e.preventDefault();
      input.focus();
    }
  });

  return { focus: () => input.focus() };
}
