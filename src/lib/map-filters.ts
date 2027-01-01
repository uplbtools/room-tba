import { campusTransit } from "../campus.config";
import {
  openBrowseClasses,
  openCampusBrowse,
  type CampusBrowseTab,
} from "./browse-campus";
import { CAMPUS_BROWSE_LABELS } from "./browse-campus-shared";
import {
  jeepneyStore,
  mapToolsStore,
  queryStore,
  sidePanelStore,
} from "./store.svelte";

export type MapFilterId = CampusBrowseTab | "events" | "classes";
export type MapFilter = { id: MapFilterId; label: string; icon: string };

/** By how often a student needs them; a phone shows the first three or four. */
export const MAP_FILTERS: MapFilter[] = [
  { id: "explore", label: "Explore", icon: "explore" },
  { id: "buildings", label: CAMPUS_BROWSE_LABELS.buildings, icon: "building" },
  { id: "dorms", label: CAMPUS_BROWSE_LABELS.dorms, icon: "dorm" },
  { id: "food", label: CAMPUS_BROWSE_LABELS.food, icon: "store" },
  ...(campusTransit.enabled
    ? [
        {
          id: "jeepney" as const,
          // "Jeep & bus routes" names the list; the filter is shorter.
          label: campusTransit.label.replace(/ routes$/i, ""),
          icon: "jeepney",
        },
      ]
    : []),
];

/** Useful, but rarely the first thing anyone looks for. */
export const MORE_FILTERS: MapFilter[] = [
  { id: "events", label: "Events", icon: "event" },
  { id: "landmarks", label: CAMPUS_BROWSE_LABELS.landmarks, icon: "landmark" },
  { id: "offices", label: CAMPUS_BROWSE_LABELS.offices, icon: "office" },
  { id: "services", label: CAMPUS_BROWSE_LABELS.services, icon: "info" },
  {
    id: "organizations",
    label: CAMPUS_BROWSE_LABELS.organizations,
    icon: "organization",
  },
  { id: "colleges", label: CAMPUS_BROWSE_LABELS.colleges, icon: "class" },
  { id: "divisions", label: CAMPUS_BROWSE_LABELS.divisions, icon: "class" },
  { id: "classes", label: "Classes", icon: "list" },
];

/** Lists whose places have pins: these open as a filter on the map first. */
export const PINNED_TABS: ReadonlySet<string> = new Set([
  "buildings",
  "dorms",
  "food",
  "landmarks",
  "offices",
  "services",
]);

/** The category filter that is on, or null. */
export function activeMapFilter(): MapFilter | null {
  const id =
    queryStore.category === "events" || queryStore.category === "classes"
      ? queryStore.category
      : queryStore.category === "browse"
        ? queryStore.queryValue
        : null;
  return (
    [...MAP_FILTERS, ...MORE_FILTERS].find((filter) => filter.id === id) ?? null
  );
}

export function openMapFilter(id: MapFilterId) {
  mapToolsStore.close();
  jeepneyStore.closeStop();
  if (id === "events") {
    queryStore.updateQuery({
      category: "events",
      type: "result",
      value: "Campus events",
    });
    queryStore.inputValue = "";
    sidePanelStore.expand();
    return;
  }
  if (id === "classes") {
    openBrowseClasses(queryStore, sidePanelStore);
    return;
  }
  if (id === "jeepney") jeepneyStore.enableLayer();
  openCampusBrowse(queryStore, sidePanelStore, id, PINNED_TABS.has(id));
}

export function clearMapFilter() {
  if (queryStore.queryValue === "jeepney") jeepneyStore.disableLayer();
  queryStore.clearQuery();
  queryStore.inputValue = "";
  sidePanelStore.closePanel();
}
