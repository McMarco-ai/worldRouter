import { config } from "../config";
import { clear, h, svgIcon } from "../lib/dom";
import { pageForRoute } from "../lib/pages";
import {
  continentPlace,
  countryPlace,
  flagUrl,
  type Place,
} from "../lib/places";
import { activitiesTab } from "./tabs/activities";
import { flightsTab } from "./tabs/flights";
import { infoTab } from "./tabs/info";
import { staysTab } from "./tabs/stays";
import { taxisTab } from "./tabs/taxis";
import type { TabContext, TabView } from "./tabs/types";

export type TabId = "activities" | "stays" | "flights" | "taxis" | "info";

const TABS: {
  id: TabId;
  label: string;
  icon: "ticket" | "bed" | "plane" | "car" | "info";
}[] = [
  { id: "activities", label: "Things to do", icon: "ticket" },
  { id: "stays", label: "Stays", icon: "bed" },
  { id: "flights", label: "Flights", icon: "plane" },
  { id: "taxis", label: "Taxis", icon: "car" },
  { id: "info", label: "Info", icon: "info" },
];

export interface PanelContext extends TabContext {
  onClose(): void;
  onShare(place: Place): void;
  /** Show the visa map for a passport. */
  onVisaMap(passport: string): void;
}

export function createPanel(root: HTMLElement, ctx: PanelContext) {
  let place: Place | null = null;
  let tab: TabId = "activities";
  let view: TabView | null = null;

  const hero = h("div", { class: "panel-hero" });
  const tablist = h("div", {
    class: "tabs",
    role: "tablist",
    "aria-label": "What to book",
  });
  const body = h("div", {
    class: "panel-body",
    role: "tabpanel",
    id: "panel-tabpanel",
    tabindex: "-1",
  });
  const foot = h(
    "footer",
    { class: "panel-foot" },
    `${config.siteName} may earn a commission when you book through partner links, at no extra cost to you.`,
  );
  root.append(
    h("div", { class: "panel-grip", "aria-hidden": "true" }),
    h("header", { class: "panel-head" }, hero, tablist),
    body,
    foot,
  );

  function tabsFor(p: Place): TabId[] {
    return p.kind === "continent"
      ? ["activities"]
      : ["activities", "stays", "flights", "taxis", "info"];
  }

  function renderHero(p: Place) {
    clear(hero);
    const flag = p.kind !== "continent" ? flagUrl(p.country?.iso2) : undefined;
    const guide = pageForRoute(p.route);
    hero.style.setProperty("--tint", p.continent?.color ?? "#7aa2ff");

    const crumbs: (HTMLElement | string)[] = [];
    if (p.continent && p.kind !== "continent") {
      const continent = p.continent;
      crumbs.push(
        h(
          "button",
          {
            type: "button",
            class: "crumb",
            onclick: () => ctx.onPlace(continentPlace(continent)),
          },
          continent.name,
        ),
      );
    }
    if (p.kind === "city" && p.country) {
      const country = p.country;
      crumbs.push(
        h("span", { class: "crumb-sep", "aria-hidden": "true" }, "›"),
      );
      crumbs.push(
        h(
          "button",
          {
            type: "button",
            class: "crumb",
            onclick: () => ctx.onPlace(countryPlace(country)),
          },
          country.name,
        ),
      );
    }
    if (p.kind === "continent")
      crumbs.push(h("span", { class: "crumb static" }, "Continent"));
    if (p.kind === "country" && !p.continent)
      crumbs.push(h("span", { class: "crumb static" }, "Country"));

    hero.append(
      h(
        "div",
        { class: "hero-badge" },
        flag
          ? h("img", {
              src: flag,
              alt: "",
              width: 44,
              height: 32,
              loading: "lazy",
            })
          : svgIcon(p.kind === "continent" ? "globe" : "pin", 24),
      ),
      h(
        "div",
        { class: "hero-text" },
        h("nav", { class: "crumbs", "aria-label": "Location" }, crumbs),
        h("h2", { id: "panel-title" }, p.name),
        guide &&
          h(
            "a",
            { class: "guide-link", href: guide.path },
            "Full guide",
            svgIcon("chevron", 13),
          ),
      ),
      h(
        "div",
        { class: "hero-actions" },
        h(
          "button",
          {
            type: "button",
            class: "icon-btn",
            "aria-label": "Copy link to this place",
            title: "Share",
            onclick: () => ctx.onShare(p),
          },
          svgIcon("share", 17),
        ),
        h(
          "button",
          {
            type: "button",
            class: "icon-btn",
            "aria-label": "Close",
            title: "Close (Esc)",
            onclick: () => ctx.onClose(),
          },
          svgIcon("close", 18),
        ),
      ),
    );
  }

  function renderTabs(p: Place) {
    clear(tablist);
    const ids = tabsFor(p);
    tablist.hidden = ids.length < 2;
    for (const t of TABS.filter((t) => ids.includes(t.id))) {
      const btn = h(
        "button",
        {
          type: "button",
          role: "tab",
          class: "tab",
          id: `tab-${t.id}`,
          "aria-selected": String(t.id === tab),
          "aria-controls": "panel-tabpanel",
          tabindex: t.id === tab ? "0" : "-1",
          onclick: () => selectTab(t.id),
        },
        svgIcon(t.icon, 16),
        h("span", null, t.label),
      );
      tablist.append(btn);
    }
  }

  tablist.addEventListener("keydown", (e) => {
    if (!place || (e.key !== "ArrowRight" && e.key !== "ArrowLeft")) return;
    const ids = tabsFor(place);
    const i = ids.indexOf(tab);
    const next =
      ids[(i + (e.key === "ArrowRight" ? 1 : -1) + ids.length) % ids.length];
    selectTab(next);
    tablist.querySelector<HTMLButtonElement>(`#tab-${next}`)?.focus();
  });

  function renderBody() {
    if (!place) return;
    view?.destroy?.();
    clear(body);
    body.setAttribute("aria-labelledby", `tab-${tab}`);
    view =
      tab === "stays"
        ? staysTab(place)
        : tab === "flights"
          ? flightsTab(place, ctx)
          : tab === "taxis"
            ? taxisTab(place)
            : tab === "info"
              ? infoTab(place, ctx)
              : activitiesTab(place, ctx);
    body.append(view.el);
    body.scrollTop = 0;
  }

  function selectTab(id: TabId) {
    if (!place || id === tab) return;
    tab = id;
    tablist.querySelectorAll("[role=tab]").forEach((b) => {
      const on = b.id === `tab-${id}`;
      b.setAttribute("aria-selected", String(on));
      b.setAttribute("tabindex", on ? "0" : "-1");
    });
    renderBody();
  }

  return {
    open(next: Place, preferTab?: TabId) {
      place = next;
      const ids = tabsFor(next);
      if (preferTab && ids.includes(preferTab)) tab = preferTab;
      if (!ids.includes(tab)) tab = "activities";
      renderHero(next);
      renderTabs(next);
      renderBody();
      root.setAttribute("aria-labelledby", "panel-title");
      root.classList.add("is-open");
      root.removeAttribute("inert");
      document.body.classList.add("panel-open");
    },
    close() {
      view?.destroy?.();
      view = null;
      place = null;
      root.classList.remove("is-open");
      root.setAttribute("inert", "");
      document.body.classList.remove("panel-open");
    },
    isOpen: () => place !== null,
    current: () => place,
    tab: () => tab,
  };
}

export type PanelController = ReturnType<typeof createPanel>;
