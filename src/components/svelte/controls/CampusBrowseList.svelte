<script lang="ts">
  import { untrack } from "svelte";
  import EntitySkeleton from "@ui/EntitySkeleton.svelte";
  import LoadingIndicator from "@ui/LoadingIndicator.svelte";
  import DesignIcon from "@ui/DesignIcon.svelte";
  import PanelHeader from "@ui/ui/PanelHeader.svelte";
  import { DORM_KINDS, dormMatchesKind } from "@constants/building-types";
  import { PINNED_TABS } from "@lib/map-filters";
  import ExplorePanel from "./ExplorePanel.svelte";
  import FilterResults from "./FilterResults.svelte";
  import PlaceSheetTabs from "./PlaceSheetTabs.svelte";
  import Printer from "@lucide/svelte/icons/printer";
  import EntityEmptyState from "./EntityEmptyState.svelte";
  import { getAppData } from "@lib/context";
  import { openCampusBrowse, type CampusBrowseTab } from "@lib/browse-campus";
  import { CAMPUS_BROWSE_LABELS } from "@lib/browse-campus-shared";
  import { formatDuration } from "@lib/campus-route";
  import { freePhoto } from "@lib/landmark-images";
  import { fetchBuildingRoomCounts } from "@lib/local/data/utils";
  import type { Spot } from "@lib/nearby";
  import { walkSecondsToEach } from "@lib/travel-graph/walk-time";
  import {
    isStudentOrganization,
    normalizeOrgCategory,
    orgCategoryLabel,
    type OrgCategory,
  } from "@constants/org-categories";
  import { collegeLabel, displayOrgName } from "@lib/directory-labels";
  import {
    isFoodPlaceCategory,
    isLandmarkPlaceCategory,
    placeDirectoryLabel,
  } from "@constants/place-categories";
  import {
    appBootstrapStore,
    jeepneyStore,
    locationStore,
    queryStore,
    sidePanelStore,
    transitStore,
  } from "@lib/store.svelte";
  import { campusListState } from "@lib/campus-list-state";
  import { onlineStatus } from "@lib/stores/online-status.svelte";
  import CollegeResult from "./CollegeResult.svelte";
  import BuildingResult from "./BuildingResult.svelte";
  import DivisionResult from "./DivisionResult.svelte";
  import OrgResult from "./OrgResult.svelte";
  import DormResult from "./DormResult.svelte";
  import PlaceResult from "./PlaceResult.svelte";
  import { campusTransit } from "../../../campus.config";
  import {
    JEEPNEY_ROUTES,
    ROUTE_LINE_CODES,
    ROUTE_SIGNBOARDS,
  } from "@constants/jeepney-routes";
  import { darkenForWhiteText } from "@lib/color-contrast";
  import TransitSignboard from "../modal/TransitSignboard.svelte";
  import {
    distinctStopCount,
    transitRouteKind,
    type TransitRouteKind,
  } from "@lib/transit-route-kind";

  const appData = getAppData();
  const { buildings, colleges, divisions, dorms, organizations, places, loaded } =
    $derived(appData());

  let orgCategory = $state<OrgCategory | "all">("all");

  const activeTab = $derived.by((): CampusBrowseTab => {
    const value = queryStore.queryValue;
    if (
      value === "colleges" ||
      value === "divisions" ||
      value === "dorms" ||
      value === "organizations" ||
      value === "offices" ||
      value === "landmarks" ||
      value === "food" ||
      value === "services" ||
      value === "jeepney" ||
      value === "explore"
    ) {
      return value;
    }
    return "buildings";
  });

  const tabTitle = $derived(
    activeTab === "buildings"
      ? "Buildings"
      : activeTab === "jeepney"
        ? campusTransit.label
        : CAMPUS_BROWSE_LABELS[activeTab],
  );

  const tabMeta = $derived.by(() => {
    switch (activeTab) {
      case "colleges":
        return {
          noun: "college",
          plural: "colleges",
        };
      case "dorms":
        return {
          noun: "dorm",
          plural: "dorms",
        };
      case "divisions":
        return {
          noun: "division",
          plural: "divisions",
        };
      case "organizations":
        return {
          noun: "student org",
          plural: "student orgs",
        };
      case "offices":
        return {
          noun: "office",
          plural: "offices",
        };
      case "landmarks":
        return {
          noun: "landmark",
          plural: "landmarks",
        };
      case "food":
        return {
          noun: "food place",
          plural: "food places",
        };
      case "services":
        return {
          noun: "service",
          plural: "services",
        };
      case "jeepney":
        return { noun: "route", plural: "routes" };
      default:
        return {
          noun: "building",
          plural: "buildings",
        };
    }
  });

  // No filter box in the sheet: the list is the result for the chip named
  // in the search bar, and typing there searches the whole campus.
  const filteredBuildings = $derived.by(() => {
    if (!loaded || !buildings) return [];
    return [...buildings].sort((a, b) =>
      a.buildingName.localeCompare(b.buildingName),
    );
  });

  const filteredColleges = $derived.by(() => {
    if (!loaded || !colleges) return [];
    return [...colleges].sort((a, b) =>
      a.collegeName.localeCompare(b.collegeName),
    );
  });

  const filteredDivisions = $derived.by(() => {
    if (!loaded || !divisions) return [];
    return [...divisions].sort((a, b) =>
      a.divisionName.localeCompare(b.divisionName),
    );
  });

  const tabOrganizations = $derived.by(() => {
    if (!loaded || !organizations) return [];
    if (activeTab !== "organizations" && activeTab !== "offices") return [];
    return organizations
      .filter((row) =>
        activeTab === "organizations"
          ? isStudentOrganization(row.category)
          : !isStudentOrganization(row.category),
      )
      .sort((a, b) => a.name.localeCompare(b.name));
  });

  // Filter chips only when the list really mixes kinds (orgs, councils,
  // publications); one chip per kind present, with its count.
  const orgCategoryChips = $derived.by(() => {
    if (activeTab !== "organizations") return [];
    const counts = new Map<OrgCategory, number>();
    for (const row of tabOrganizations) {
      const category = normalizeOrgCategory(row.category);
      if (category) counts.set(category, (counts.get(category) ?? 0) + 1);
    }
    if (counts.size < 2) return [];
    return [...counts].map(([category, count]) => ({
      category,
      count,
      label: orgCategoryLabel(category) ?? category,
    }));
  });

  $effect(() => {
    void activeTab;
    orgCategory = "all";
  });

  const filteredOrganizations = $derived.by(() => {
    return tabOrganizations.filter(
      (row) =>
        orgCategory === "all" ||
        normalizeOrgCategory(row.category) === orgCategory,
    );
  });

  // Same rule the map uses to place an org: its own pin or its building's.
  const locatedOrgCount = $derived.by(() => {
    if (activeTab !== "organizations") return 0;
    const pinned = new Set(
      (buildings ?? [])
        .filter((b) => b.lat !== null && b.lon !== null)
        .map((b) => b.id),
    );
    return filteredOrganizations.filter(
      (org) =>
        (org.lat !== null && org.lon !== null) ||
        (org.buildingId !== null && pinned.has(org.buildingId)),
    ).length;
  });

  const filteredDorms = $derived.by(() => {
    if (!loaded || !dorms || activeTab !== "dorms") return [];
    return dorms
      .filter((row) => dormMatchesKind(row, sidePanelStore.dormKind))
      .sort((a, b) => a.dormName.localeCompare(b.dormName));
  });

  const filteredPlaces = $derived.by(() => {
    if (!loaded || !places) return [];
    return places
      .filter((row) => {
        if (activeTab === "landmarks") {
          return isLandmarkPlaceCategory(row.category);
        }
        if (activeTab === "food") return isFoodPlaceCategory(row.category);
        return (
          activeTab === "services" &&
          !isLandmarkPlaceCategory(row.category) &&
          !isFoodPlaceCategory(row.category)
        );
      })
      .sort((a, b) => a.name.localeCompare(b.name));
  });

  type Item = {
    id: number | string;
    label: string;
    meta: string | null;
    icon: string;
    /** Undefined: this kind has no photos, so the row shows its icon. */
    image?: string | null;
    lat?: number | null;
    lon?: number | null;
    open: () => void;
  };

  /** Its own pin, or the building it is in, as on the map. */
  function orgPoint(org: OrgData) {
    const at =
      org.lat !== null && org.lon !== null
        ? org
        : buildings?.find((row) => row.id === org.buildingId);
    return { lat: at?.lat, lon: at?.lon };
  }

  const baseItems = $derived.by((): Item[] => {
    if (activeTab === "explore") return [];
    if (activeTab === "colleges") {
      return filteredColleges.map((row) => {
        const { name, acronym } = collegeLabel(
          row.collegeName,
          row.websiteLink,
        );
        return {
          id: row.id,
          label: name,
          meta: acronym,
          icon: "class",
          open: () => openCollege(row.collegeName),
        };
      });
    }
    if (activeTab === "dorms") {
      return filteredDorms.map((row) => ({
        id: row.id,
        label: row.dormName,
        meta: row.isUpManaged ? "UP dorm" : "Private dorm",
        icon: "dorm",
        image: freePhoto("dorm", row.dormName, row.imageUrl),
        lat: row.lat,
        lon: row.lon,
        open: () => openDorm(row.dormName),
      }));
    }
    if (activeTab === "divisions") {
      return filteredDivisions.map((row) => ({
        id: row.id,
        label: row.divisionName,
        meta: null,
        icon: "class",
        open: () => openDivision(row.divisionName),
      }));
    }
    if (activeTab === "organizations" || activeTab === "offices") {
      return filteredOrganizations.map((row) => ({
        id: row.id,
        label: activeTab === "organizations" ? displayOrgName(row.name) : row.name,
        // Every row in the student list is a student org; only say so when it
        // is a different kind (council, publication).
        meta:
          activeTab === "organizations" &&
          normalizeOrgCategory(row.category) === "student-org"
            ? null
            : orgCategoryLabel(row.category),
        icon: activeTab === "organizations" ? "organization" : "office",
        ...(activeTab === "offices" ? orgPoint(row) : {}),
        open: () => openOrg(row.name),
      }));
    }
    if (
      activeTab === "landmarks" ||
      activeTab === "food" ||
      activeTab === "services"
    ) {
      return filteredPlaces.map((row) => ({
        id: row.id,
        label: row.name,
        meta: placeDirectoryLabel(row.category),
        icon:
          activeTab === "landmarks"
            ? "landmark"
            : activeTab === "food"
              ? "store"
              : "info",
        image: freePhoto("place", row.name, row.imageUrl),
        lat: row.lat,
        lon: row.lon,
        open: () => openPlace(row.name),
      }));
    }
    if (activeTab === "jeepney") {
      return filteredJeepneyRoutes.map((route) => ({
        id: route.id,
        label: route.name,
        meta: `${distinctStopCount(route)} stops`,
        icon: "jeepney",
        open: () => openJeepneyRoute(route.id),
      }));
    }
    return filteredBuildings.map((row) => {
      const rooms = roomCounts?.get(row.id);
      return {
        id: row.id,
        label: row.buildingName,
        meta: rooms ? `${rooms} ${rooms === 1 ? "room" : "rooms"}` : null,
        icon: "building",
        image: freePhoto("building", row.buildingName, row.imageUrl),
        lat: row.lat,
        lon: row.lon,
        open: () => openBuilding(row.buildingName),
      };
    });
  });

  let roomCounts = $state<Map<number, number> | null>(null);
  $effect(() => {
    if (activeTab !== "buildings" || roomCounts) return;
    void fetchBuildingRoomCounts().then((counts) => (roomCounts = counts));
  });

  // Nearest or A to Z, for lists of places with a pin. Nearest needs the
  // student's location, so it asks for it only when they choose it.
  const sortable = $derived(baseItems.some((item) => item.lat != null));
  let sortChoice = $state<"nearest" | "name" | null>(null);
  const sort = $derived(
    sortChoice ?? (locationStore.coords ? "nearest" : "name"),
  );
  let walks = $state.raw(new Map<number | string, number>());
  $effect(() => {
    const from = locationStore.coords;
    const pinned = sortable
      ? baseItems.filter((item) => item.lat != null && item.lon != null)
      : [];
    walks = new Map();
    if (!from || pinned.length === 0) return;
    let stale = false;
    walkSecondsToEach(
      from,
      pinned.map((item): [number, number] => [
        item.lon as number,
        item.lat as number,
      ]),
    )
      .then((seconds) => {
        if (stale) return;
        walks = new Map(
          pinned.flatMap((item, i) => {
            const value = seconds[i];
            return value === null ? [] : [[item.id, value] as const];
          }),
        );
      })
      .catch(() => {});
    return () => {
      stale = true;
    };
  });

  function chooseSort(id: string) {
    sortChoice = id as "nearest" | "name";
    if (id === "nearest" && !locationStore.coords) {
      locationStore.requestLocation();
    }
  }

  const visibleItems = $derived.by((): Item[] => {
    const items = baseItems.map((item) => {
      const walk = walks.get(item.id);
      return walk === undefined
        ? item
        : {
            ...item,
            meta: [item.meta, `${formatDuration(walk)} walk`]
              .filter(Boolean)
              .join(", "),
          };
    });
    return sort === "nearest" && walks.size > 0
      ? items.sort(
          (a, b) =>
            (walks.get(a.id) ?? Number.POSITIVE_INFINITY) -
            (walks.get(b.id) ?? Number.POSITIVE_INFINITY),
        )
      : items;
  });

  const visibleCount = $derived(visibleItems.length);

  // Campus data loads behind the live map, so an empty list may still be
  // loading, or never saved on this device while offline.
  const listState = $derived(
    campusListState({
      count: visibleCount,
      loaded,
      phase: appBootstrapStore.phase,
      online: onlineStatus.online,
    }),
  );

  const emptyState = $derived.by(() => {
    if (listState === "offline") {
      return {
        title: "Not available offline",
        description: `${tabTitle} haven’t been saved on this device yet. Connect to the internet once and they’ll stay available offline.`,
      };
    }
    return {
      title: "This corner is still being mapped",
      description: `No ${tabMeta.plural} are listed yet. Check another directory while we fill this one in.`,
    };
  });

  const statusLine = $derived.by(() => {
    if (!loaded) return "Loading campus directory…";
    if (visibleCount === 0) return `No ${tabMeta.plural} listed.`;
    const unit = visibleCount === 1 ? tabMeta.noun : tabMeta.plural;
    if (activeTab === "organizations") {
      return `${visibleCount} ${unit}, ${locatedOrgCount} on the map`;
    }
    return sortable ? `${visibleCount} on the map` : `${visibleCount} ${unit}`;
  });

  function openBuilding(name: string) {
    queryStore.updateQuery({
      category: "building",
      type: "result",
      value: name,
    });
    queryStore.inputValue = name;
    sidePanelStore.openPanel({
      type: "search-result",
      component: BuildingResult,
    });
  }

  function openCollege(name: string) {
    queryStore.updateQuery({
      category: "college",
      type: "result",
      value: name,
    });
    queryStore.inputValue = name;
    sidePanelStore.openPanel({
      type: "search-result",
      component: CollegeResult,
    });
  }

  function openDivision(name: string) {
    queryStore.updateQuery({
      category: "division",
      type: "result",
      value: name,
    });
    queryStore.inputValue = name;
    sidePanelStore.openPanel({
      type: "search-result",
      component: DivisionResult,
    });
  }

  function openOrg(name: string) {
    queryStore.updateQuery({
      category: "organization",
      type: "result",
      value: name,
    });
    queryStore.inputValue = name;
    sidePanelStore.openPanel({
      type: "search-result",
      component: OrgResult,
    });
  }

  function openDorm(name: string) {
    queryStore.updateQuery({
      category: "dorm",
      type: "result",
      value: name,
    });
    queryStore.inputValue = name;
    sidePanelStore.openPanel({
      type: "search-result",
      component: DormResult,
    });
  }

  function openPlace(name: string) {
    queryStore.updateQuery({
      category: "place",
      type: "result",
      value: name,
    });
    queryStore.inputValue = name;
    sidePanelStore.openPanel({
      type: "search-result",
      component: PlaceResult,
    });
  }

  // Campus jeeps first (in their bundled order, Kaliwa/Kanan leading), then
  // town jeeps, then buses. Sorted by id, a Manila bus led the list and the
  // busiest campus loop sat third.
  const KIND_ORDER: TransitRouteKind[] = ["campus", "town", "bus"];
  const KIND_HEADING: Record<TransitRouteKind, string> = {
    campus: "Campus jeepneys",
    town: "Town jeepneys",
    bus: "Buses",
  };
  const campusOrder = new Map(JEEPNEY_ROUTES.map((r, i) => [r.id, i]));

  const filteredJeepneyRoutes = $derived.by(() => {
    if (activeTab !== "jeepney") return [];
    return [...transitStore.routes].sort(
      (a, b) =>
        KIND_ORDER.indexOf(transitRouteKind(a)) -
          KIND_ORDER.indexOf(transitRouteKind(b)) ||
        (campusOrder.get(a.id) ?? 99) - (campusOrder.get(b.id) ?? 99) ||
        a.name.localeCompare(b.name),
    );
  });

  const jeepneyRouteGroups = $derived(
    KIND_ORDER.map((kind) => ({
      kind,
      heading: KIND_HEADING[kind],
      routes: filteredJeepneyRoutes.filter((r) => transitRouteKind(r) === kind),
    })).filter((group) => group.routes.length > 0),
  );

  function openJeepneyRoute(id: string) {
    jeepneyStore.openRouteOnMap(id);
  }

  function openSpot(spot: Spot) {
    if (spot.category === "building") openBuilding(spot.name);
    else if (spot.category === "dorm") openDorm(spot.name);
    else openPlace(spot.name);
  }

  function close() {
    queryStore.clearQuery();
    queryStore.inputValue = "";
    sidePanelStore.closePanel();
  }

  // Back to the filter the list was opened from, or else to Explore.
  let fromFilter = $state(false);
  $effect(() => {
    void activeTab;
    fromFilter = untrack(() => sidePanelStore.summary);
  });
  function goBack() {
    if (fromFilter) sidePanelStore.summary = true;
    else openCampusBrowse(queryStore, sidePanelStore, "explore");
  }

  const dormKinds = $derived(
    DORM_KINDS.filter((kind) =>
      dorms?.some((row) => dormMatchesKind(row, kind.id)),
    ).map((kind) => kind.id),
  );

</script>

{#if activeTab === "explore"}
  <ExplorePanel onopen={openSpot} onclose={close} />
{:else if sidePanelStore.summary && PINNED_TABS.has(activeTab) && visibleCount > 0}
  <FilterResults
    title={tabTitle}
    noun={tabMeta.noun}
    plural={tabMeta.plural}
    items={visibleItems}
    total={activeTab === "dorms" ? (dorms?.length ?? 0) : visibleCount}
    dorms={activeTab === "dorms"}
    {dormKinds}
  />
{:else}
<div class="campus-browse-panel">
  <div class="top">
    <PanelHeader
      title={tabTitle}
      detail={listState === "loading" && activeTab !== "jeepney"
        ? undefined
        : visibleCount > 0
          ? statusLine
          : undefined}
      onback={goBack}
      onclose={close}
    />
    {#if listState === "loading" && activeTab !== "jeepney"}
      <p class="entity-panel-status">
        <LoadingIndicator label="Loading campus directory…" />
      </p>
    {/if}
    {#if sortable}
      <PlaceSheetTabs
        label="Sort by"
        tabs={[
          { id: "nearest", label: "Nearest" },
          { id: "name", label: "A to Z" },
        ]}
        active={sort}
        onselect={chooseSort}
      />
    {/if}
    {#if orgCategoryChips.length > 0}
      <div class="campus-browse-chips" role="group" aria-label="Filter by kind">
        <button
          type="button"
          class="map-chrome-chip"
          class:map-chrome-chip--filter-selected={orgCategory === "all"}
          aria-pressed={orgCategory === "all"}
          onclick={() => (orgCategory = "all")}
        >
          All
        </button>
        {#each orgCategoryChips as chip (chip.category)}
          <button
            type="button"
            class="map-chrome-chip"
            class:map-chrome-chip--filter-selected={orgCategory ===
              chip.category}
            aria-pressed={orgCategory === chip.category}
            onclick={() => (orgCategory = chip.category)}
          >
            {chip.label}
            <span class="map-chrome-chip__count">{chip.count}</span>
          </button>
        {/each}
      </div>
    {/if}
  </div>

  <div
    class="entity-panel-body campus-browse-body map-chrome-scroll"
    role="region"
    aria-label={`${tabMeta.plural} list`}
  >
    {#if activeTab === "jeepney" && filteredJeepneyRoutes.length > 0}
      <!-- Every route on one sheet, to print or keep on a phone. -->
      <a
        class="entity-list-row transit-print-link"
        href="/api/transit-map"
        target="_blank"
        rel="noreferrer"
      >
        <Printer size={18} aria-hidden="true" />
        <span class="entity-list-row__label">Printable transit map</span>
        <span class="entity-list-row__meta">PDF</span>
      </a>
      {#each jeepneyRouteGroups as group (group.kind)}
      {#if jeepneyRouteGroups.length > 1}
        <h3 class="jeepney-route-group">{group.heading}</h3>
      {/if}
      <ul class="entity-nav-list">
        {#each group.routes as route (route.id)}
          <li>
            <button
              type="button"
              class="entity-list-row"
              class:jeepney-route-item--active={jeepneyStore.selectedRouteId === route.id}
              title={`Open ${route.name} route details`}
              onclick={() => openJeepneyRoute(route.id)}
            >
              {#if ROUTE_LINE_CODES[route.id]}
                <span class="jeepney-route-item__codes" aria-hidden="true">
                  {#each ROUTE_LINE_CODES[route.id] as code (code)}
                    <span
                      class="jeepney-route-item__code"
                      style:background-color={darkenForWhiteText(route.color)}
                      >{code}</span
                    >
                  {/each}
                </span>
              {:else if ROUTE_SIGNBOARDS[route.id]}
                <span aria-hidden="true">
                  <TransitSignboard
                    lines={ROUTE_SIGNBOARDS[route.id]!}
                    tone={transitRouteKind(route) === "bus" ? "yellow" : "red"}
                    small
                  />
                </span>
              {:else}
                <span
                  class="jeepney-route-item__dot"
                  style:background-color={route.color}
                  aria-hidden="true"
                ></span>
              {/if}
              <span class="entity-list-row__label">{route.name}</span>
              <span class="entity-list-row__meta"
                >{distinctStopCount(route)} stops</span
              >
            </button>
          </li>
        {/each}
      </ul>
      {/each}
    {:else if activeTab !== "jeepney" && loaded && visibleCount > 0}
      <ul>
        {#each visibleItems as item (item.id)}
          <li class="place">
            <button type="button" title={item.label} onclick={item.open}>
              <span class="thumb">
                {#if item.image}
                  <img src={item.image} alt="" loading="lazy" decoding="async" />
                {:else}
                  <DesignIcon name={item.icon} size={24} />
                {/if}
              </span>
              <span class="text">
                <span class="name">{item.label}</span>
                {#if item.meta}<span class="meta">{item.meta}</span>{/if}
              </span>
            </button>
          </li>
        {/each}
      </ul>
    {:else if listState === "loading" && activeTab !== "jeepney"}
      <!-- Header LoadingIndicator already announces the load; empty label keeps
           the skeleton out of the accessibility tree. -->
      <EntitySkeleton variant="directory" label="" />
    {:else if loaded}
      <EntityEmptyState
        title={emptyState.title}
        description={emptyState.description}
      >
        {#snippet icon()}
          <svg viewBox="0 0 180 128" fill="none" aria-hidden="true">
            <!-- Folded campus map with a dotted route and a location pin. -->
            <rect
              x="28"
              y="34"
              width="124"
              height="70"
              rx="10"
              fill="currentColor"
              opacity=".1"
            />
            <rect
              x="28"
              y="34"
              width="124"
              height="70"
              rx="10"
              stroke="currentColor"
              stroke-width="3"
            />
            <path
              d="M69 36v66M111 36v66"
              stroke="currentColor"
              stroke-width="2"
              opacity=".25"
            />
            <path
              d="M42 90c12-8 20-24 34-20s22 18 44-2"
              stroke="currentColor"
              stroke-width="3.5"
              stroke-linecap="round"
              stroke-dasharray="1 8"
            />
            <circle cx="42" cy="90" r="4" fill="currentColor" />
            <path
              d="M124 22c-8.8 0-16 7-16 15.6 0 10.8 16 26.4 16 26.4s16-15.6 16-26.4C140 29 132.8 22 124 22Z"
              fill="currentColor"
              opacity=".85"
            />
            <circle cx="124" cy="38" r="5.5" fill="white" />
          </svg>
        {/snippet}
      </EntityEmptyState>
    {/if}
  </div>
</div>
{/if}

<style>
  @import "./entity-detail.css";

  .campus-browse-panel {
    display: flex;
    flex-direction: column;
    gap: 0.75rem;
    min-height: 0;
  }

  /* Title and sort stay put while the list scrolls under them. */
  .top {
    position: sticky;
    top: 0;
    z-index: 1;
    display: flex;
    flex-direction: column;
    gap: 0.75rem;
    margin-inline: calc(-1 * var(--sheet-pad, 1rem));
    padding-inline: var(--sheet-pad, 1rem);
    background: var(--theme-surface);
  }

  .place:not(:last-child) {
    border-bottom: 1px solid var(--theme-line);
  }

  .place button {
    display: flex;
    align-items: center;
    gap: 0.75rem;
    width: 100%;
    padding-block: 0.5rem;
    text-align: left;
    cursor: pointer;
  }

  .place button:hover .name {
    color: var(--theme-accent-text);
  }

  .place button:focus-visible {
    outline: 3px solid var(--theme-focus);
    outline-offset: -3px;
  }

  .thumb {
    display: inline-flex;
    flex-shrink: 0;
    align-items: center;
    justify-content: center;
    width: 3.25rem;
    height: 3.25rem;
    border-radius: 0.5rem;
    background: var(--theme-soft);
    color: var(--theme-text-muted);
    overflow: hidden;
  }

  .thumb img {
    width: 100%;
    height: 100%;
    object-fit: cover;
  }

  .text {
    display: flex;
    flex-direction: column;
    gap: 0.0625rem;
    min-width: 0;
  }

  .name {
    font-size: 1rem;
    font-weight: 600;
    line-height: 1.3;
    overflow-wrap: anywhere;
  }

  .meta {
    color: var(--theme-text-muted);
    font-size: 0.875rem;
    line-height: 1.4;
  }

  .entity-list-row__meta {
    flex-shrink: 0;
    margin-left: auto;
    color: var(--theme-text-muted);
    font-size: 0.875rem;
    white-space: nowrap;
  }

  @media (min-width: 64rem) {
    .campus-browse-panel,
    .top {
      gap: 0.875rem;
    }

    .thumb {
      width: 3.5rem;
      height: 3.5rem;
    }
  }

  .campus-browse-chips {
    display: flex;
    flex-wrap: wrap;
    gap: 0.375rem;
  }

  .campus-browse-chips .map-chrome-chip {
    min-height: 2.25rem;
    height: auto;
    font-size: 0.75rem;
  }

  .transit-print-link {
    display: flex;
    align-items: center;
    gap: 0.75rem;
    margin-bottom: 0.25rem;
    color: var(--theme-accent-text, hsl(345, 75%, 31%));
    text-decoration: none;
  }

  .jeepney-route-group {
    margin: 0.75rem 0 0.25rem;
    padding: 0 0.25rem;
    font-size: 0.75rem;
    font-weight: 700;
    letter-spacing: 0.02em;
    text-transform: uppercase;
    color: var(--theme-text-2, hsl(0, 0%, 40%));
  }

  .jeepney-route-group:first-child {
    margin-top: 0;
  }

  .jeepney-route-item--active {
    background: var(--theme-accent-soft, hsl(5, 53%, 96%));
  }

  .jeepney-route-item__codes {
    display: inline-flex;
    flex-shrink: 0;
    gap: 0.1875rem;
  }

  .jeepney-route-item__code {
    padding: 0.0625rem 0.3125rem;
    border-radius: 0.25rem;
    color: white;
    font-size: 0.6875rem;
    font-weight: 800;
    letter-spacing: 0.04em;
  }

  .jeepney-route-item__dot {
    flex-shrink: 0;
    width: 0.625rem;
    height: 0.625rem;
    border-radius: 999px;
    box-shadow: 0 0 0 1px hsla(0, 0%, 100%, 0.85);
  }


</style>
