import type { DormKind } from "@constants/building-types";
import { SvelteMap } from "svelte/reactivity";
import { dismissEphemeralOverlays } from "../overlay-stack.js";
import { buildingTypeFilter } from "./filter-stores.svelte";
import type {
  FloatingControlPanel,
  HistoryEntityRef,
  LandingModalTab,
  ModalStoreState,
  QueryStoreState,
  RecentSearch,
  SidebarOpenType,
  SidePanelMetaData,
} from "./store-types";

export class ModalStore {
  private _modalStore: ModalStoreState = $state({
    open: false,
    type: null,
  });

  open = $derived(this._modalStore.open);
  type = $derived(this._modalStore.type);
  landingTab = $derived(this._modalStore.landingTab);
  historyEntity = $derived(this._modalStore.historyEntity);

  openModal = (
    type: ModalStoreState["type"],
    options?: {
      landingTab?: LandingModalTab;
      historyEntity?: HistoryEntityRef;
    },
  ) => {
    dismissEphemeralOverlays();
    this._modalStore.open = true;
    this._modalStore.type = type;
    this._modalStore.landingTab = options?.landingTab;
    this._modalStore.historyEntity = options?.historyEntity;
  };

  closeModal = () => {
    this._modalStore = {
      open: false,
      type: null,
    };
  };
}

/** Recent searches kept for the focused empty search box. */
export const MAX_RECENT_SEARCHES = 6;

export class QueryStore {
  private _queryStore: QueryStoreState = $state({
    category: null,
    type: "query",
    value: "",
  });
  recentSearches: RecentSearch[] = $state([]);
  private _filters = new SvelteMap<
    string,
    Exclude<QueryStoreState["category"], null>
  >();
  inputValue = $state("");
  category = $derived(this._queryStore.category);
  type = $derived(this._queryStore.type);
  queryValue = $derived(this._queryStore.value);
  selectedEventSlug = $derived(this._queryStore.eventSlug ?? null);
  filterValues = $derived(
    Array.from(
      this._filters.entries().map(([value, category]) => ({
        category,
        value,
      })),
    ),
  );

  /**
   * The browse list (tab) the current result was picked from, so "Back to
   * buildings" only shows when the rider actually came from that list.
   */
  browseOrigin: string | null = $state(null);

  /**
   * The open list or place has a title and its own X, so the search bar drops
   * its X (and on phones steps aside entirely).
   */
  get ownsSheetHeader() {
    const { type, category } = this._queryStore;
    return (
      type === "result" &&
      category !== null &&
      [
        "browse",
        "building",
        "dorm",
        "place",
        "room",
        "organization",
        "college",
        "division",
        "events",
        "classes",
        "class",
      ].includes(category)
    );
  }

  updateQuery = (obj: QueryStoreState) => {
    const previous = this._queryStore;
    this.browseOrigin =
      previous.type === "result" &&
      previous.category === "browse" &&
      obj.category !== "browse"
        ? previous.value
        : null;
    this._queryStore = obj;
    this.inputValue = obj.value;

    if (
      obj.type === "result" &&
      obj.category !== null &&
      obj.category !== "browse"
    ) {
      this.addRecentSearch({
        category: obj.category,
        value: obj.value,
        eventSlug: obj.eventSlug,
      });

      // Committing a result outside the pin filter's domain (e.g. an office
      // while "Other dorms" is filtered) ends the browsing context — clear the
      // filter so its chip doesn't mislabel the selected entity.
      const filter = buildingTypeFilter.value;
      const filterCoversResult =
        filter === "all" ||
        (obj.category === "building" &&
          (filter === "class-building" ||
            filter === "administrative-building")) ||
        (obj.category === "dorm" &&
          (filter === "up-managed-dorm" || filter === "non-up-managed-dorm"));
      if (!filterCoversResult) buildingTypeFilter.set("all");
    }
  };

  hydrateQuery = (obj: QueryStoreState) => {
    const previous = this._queryStore;
    if (previous.category !== obj.category || previous.value !== obj.value) {
      this.browseOrigin = null;
    }
    this._queryStore = obj;
    this.inputValue = obj.value;
  };

  addRecentSearch(recentSearch: RecentSearch) {
    const qIndex = this.recentSearches.findIndex((query) => {
      if (query.category !== recentSearch.category) return false;
      if (
        recentSearch.category === "event" &&
        recentSearch.eventSlug &&
        query.eventSlug
      ) {
        return query.eventSlug === recentSearch.eventSlug;
      }
      return query.value === recentSearch.value;
    });
    if (qIndex !== -1) this.recentSearches.splice(qIndex, 1);
    else if (this.recentSearches.length >= MAX_RECENT_SEARCHES) {
      this.recentSearches.pop();
    }

    this.recentSearches.unshift(recentSearch);
  }

  removeRecentSearch(id: number) {
    this.recentSearches.splice(id, 1);
  }

  clearRecentSearches = () => {
    this.recentSearches = [];
  };

  clearQuery = () => {
    this.browseOrigin = null;
    this._queryStore = {
      category: null,
      type: "query",
      value: "",
    };
    this.inputValue = "";
  };

  exitResultMode = () => {
    this._queryStore = {
      category: null,
      type: "query",
      value: "",
    };
  };

  setType = (type: QueryStoreState["type"]) => {
    this._queryStore.type = type;
  };

  setCategory = (category: QueryStoreState["category"]) => {
    this._queryStore.category = category;
  };

  addFilter = (
    key: string,
    category: Exclude<QueryStoreState["category"], null>,
  ) => {
    this._filters.set(key, category);
  };

  removeFilter = (key: string) => {
    this._filters.delete(key);
  };

  clearFilters = () => {
    this._filters.clear();
  };
}

export type ToastAction = { label: string; run: () => void };

export class ToastStore {
  message: string | null = $state(null);
  type: "info" | "error" | "success" = $state("info");
  /** One button that fixes what the toast reports (e.g. "Try again"). */
  action: ToastAction | null = $state(null);

  show = (
    message: string,
    type: "info" | "error" | "success" = "info",
    action: ToastAction | null = null,
  ) => {
    this.message = message;
    this.type = type;
    this.action = action;
  };

  clear = () => {
    this.message = null;
    this.action = null;
  };
}

/** Mobile entity bottom sheet snap; desktop stays `"closed"`. */
export type MobileSheetSnap = "closed" | "peek" | "expanded";

export class FloatingControlPanelStore {
  openPanel: FloatingControlPanel | null = $state(null);

  toggle = (panel: FloatingControlPanel) => {
    this.openPanel = this.openPanel === panel ? null : panel;
  };

  close = (panel?: FloatingControlPanel) => {
    if (panel === undefined || this.openPanel === panel) {
      this.openPanel = null;
    }
  };
}

export class SidebarStore {
  private _panelOpen = $state<SidebarOpenType>("map");
  panelOpen = $derived(this._panelOpen);
  /** Mobile-only rail visibility; the hamburger toggles it. Desktop ignores it. */
  railOpen = $state(false);
  /** Desktop label mode for the rail; persisted across reloads. */
  expanded = $state(
    typeof localStorage !== "undefined" &&
      localStorage.getItem("sidebar-expanded") === "true",
  );

  toggleExpanded = () => {
    this.expanded = !this.expanded;
    localStorage.setItem("sidebar-expanded", String(this.expanded));
  };

  changeOpened = (panel: SidebarOpenType) => {
    this._panelOpen = panel;
    // Settings/contributors are accordion sections inside the drawer — keep
    // the mobile rail open so sublinks (Settings, Offline maps, …) stay
    // clickable. Map/planner/finals are full surfaces; close the overlay.
    if (panel === "settings" || panel === "contributors") return;
    this.railOpen = false;
  };

  toggleRail = () => {
    this.railOpen = !this.railOpen;
  };

  closeRail = () => {
    this.railOpen = false;
  };
}

export class SidePanelStore {
  state = $state<SidePanelMetaData | null>(null);
  active = $state<boolean>(false);
  collapsed: boolean = $state(false);
  mobileSheetSnap: MobileSheetSnap = $state("closed");
  /** A list opened from a filter chip: a few results first, map in use. */
  summary: boolean = $state(false);
  /** The dorm filter's narrowing, shared by the list and the pins. */
  dormKind: DormKind | null = $state(null);
  /** One-shot ask from sheet content (a tab) for SidePanel to raise the sheet. */
  sheetSnapRequest: "expanded" | null = $state(null);
  /**
   * Viewport y (px) of the open bottom sheet's top edge at its resting stop,
   * 0 when none is open. The map pads its camera by it so the selected pin
   * sits in the strip above the sheet, whatever height the sheet peeks at.
   */
  mobileSheetTop = $state(0);
  /** Where the open place's Back goes; its header sets it. */
  back = $state<{ label: string; onclick: () => void } | null>(null);

  openPanel(state: SidePanelMetaData) {
    this.state = state;
    this.active = true;
  }

  closePanel = () => {
    this.active = false;
    this.state = null;
  };

  toggleVisibility = () => {
    this.collapsed = !this.collapsed;
  };

  expand = () => {
    this.collapsed = false;
  };

  collapse = () => {
    this.collapsed = true;
  };

  requestSheetSnap = (snap: "expanded") => {
    this.sheetSnapRequest = snap;
  };

  setMobileSheetSnap = (snap: MobileSheetSnap) => {
    this.mobileSheetSnap = snap;
  };

  setMobileSheetTop = (top: number) => {
    this.mobileSheetTop = top;
  };
}
