<script lang="ts">
  import { LANDSCAPE_COMPACT_MEDIA } from "@lib/bottom-sheet-snap";
  import { MapLibre, Marker } from "svelte-maplibre";
  import * as maplibregl from "maplibre-gl";
  import { configureMaplibreWorker } from "@lib/maplibre-worker";
  // `?worker&url`, NOT `?url`. MapLibre 6 is ESM-only and its worker is a
  // module that imports a sibling chunk (maplibre-gl-shared). `?url` copies the
  // worker file verbatim without that sibling, so in production the module
  // worker fails on its first import and NO vector tile ever loads (blank
  // basemap under working pins, #1003). `?worker&url` routes it through Vite's
  // worker pipeline, emitting a self-contained worker with its imports bundled.
  // Ref: MapLibre v5->v6 migration guide (setWorkerUrl + Vite).
  
  configureMaplibreWorker();
  import { getAppActions, getAppData } from "@lib/context";
  import {
    queryStore,
    locationStore,
    mapStore,
    mapViewStore,
    mapEditStore,
    eventPlacementStore,
    sidePanelStore,
    jeepneyStore,
    currentRoom,
    adminAuthStore,
    toastStore,
    mapProposalStore,
    additionProposalStore,
    buildingTypeFilter,
    terrainStore,
    trailStore,
    travelTimeStore,
    measureRouteStore,
    scheduleRouteStore,
    classVenuesStore,
    termStore,
    syncToastStore,
    transitStore,
    plannerStore,
    plannerBuildingsStore,
    plannerRoomCodes,
    contributeStore,
    mapToolsStore,
    directionsStore,
  } from "@lib/store.svelte";
  import { tick, untrack } from "svelte";
  import { onMount } from "svelte";
  import { getSponsoredPlacePins, loadSponsors } from "@lib/sponsors";
  import {
    trackSponsorClick,
    trackSponsorImpression,
  } from "@lib/sponsor-tracking";
  import { fade } from "svelte/transition";
  import { metersToLngLatCircle } from "@lib/geolocation";
  import { sumRouteLegs } from "@lib/campus-route";
  import { isNearRoute } from "@lib/travel-graph/route-proximity";
  import MapLibreGlDirections from "@maplibre/maplibre-gl-directions";
  import CalendarDays from "@lucide/svelte/icons/calendar-days";
  import X from "@lucide/svelte/icons/x";
  import Move from "@lucide/svelte/icons/move";
  import Undo2 from "@lucide/svelte/icons/undo-2";
  import Redo2 from "@lucide/svelte/icons/redo-2";
  import PinGlyph, { type PinGlyphName } from "./map/PinGlyph.svelte";
  import EventMapPin from "./map/EventMapPin.svelte";
  import UserLocationMarker from "./map/UserLocationMarker.svelte";
  import ContributorDraftPinMarker from "./map/ContributorDraftPinMarker.svelte";
  import EventPlacementImageField from "./map-chrome/EventPlacementImageField.svelte";
  import MapEntityPin from "./map/MapEntityPin.svelte";
  import { savedPlaces } from "@lib/saved-places.svelte";
  import { MediaQuery } from "svelte/reactivity";
  import { observeBlockHeight } from "@lib/layout-css-vars";
  import type { StyleSpecification } from "maplibre-gl";
  import * as mapGl from "maplibre-gl";
  import type { FeatureCollection, LineString } from "geojson";
  import type {
    BuildingData,
    DormData,
    EventData,
    OrgData,
    PlaceData,
  } from "@lib/types";
  import { isStudentOrganization } from "@constants/org-categories";
  import { isFoodPlaceCategory, isLandmarkPlaceCategory } from "@constants/place-categories";
  import {
    resolveRouteGeometry,
    type JeepneyRoute,
    type ResolvedRouteGeometry,
    type RouteGeometrySource,
    type StoredRouteGeometry,
  } from "@constants/jeepney-routes";
  import jeepneyGeometries from "@constants/jeepney-geometries.json";
  import { type Position, stopArrows } from "@lib/route-arrows";
  import { reverseLine } from "@lib/transit-direction";
  import {
    CAMPUS_CORE_BOUNDS,
    CAMPUS_DEFAULT_CAMERA,
    MAP_REGION_MAX_BOUNDS,
    MAP_REGION_MIN_ZOOM,
    TERRAIN_CAMERA,
    TERRAIN_MAX_BOUNDS,
    TERRAIN_SOURCE_BOUNDS,
    TERRAIN_HILLSHADE_BEFORE_LAYER_ID,
    TERRAIN_HILLSHADE_LAYER_ID,
    TERRAIN_SOURCE_ID,
    TERRAIN_TILE_FAILURE_MESSAGE,
    TERRAIN_UNAVAILABLE_OFFLINE_MESSAGE,
    getTerrainTileJsonUrl,
  } from "@constants/map-terrain";
  import {
    dijkstra,
    nearestNodeIndex,
    shortestPath,
    type TravelGraph,
    type TravelMode,
  } from "@lib/travel-graph/engine";
  import { loadTravelGraph } from "@lib/travel-graph/load";
  import { syncBasemapPalette } from "@lib/map-basemap-palette";
  import {
    DARK_THEME_TOKENS,
    getResolvedTheme,
    LIGHT_THEME_TOKENS,
    onThemeChange,
  } from "@lib/theme";
  import TripPin from "./map/TripPin.svelte";
  import { droppedPinStore } from "@lib/dropped-pin.svelte";
  import MinutePin from "./map/MinutePin.svelte";
  import { nameOfSpot } from "@lib/nearby";
  import { reachedPaths } from "@lib/travel-graph/reach";
  import {
    ENDPOINT_SNAP_TOLERANCE_METERS,
    WALK_KPH,
    WALK_LIMITS,
  } from "@constants/travel-modes";
  import { syncSatelliteLayer } from "@lib/map-satellite";
  import {
    measureVisibleMapPadding,
    pointsBounds,
    SIDE_PANEL_WIDTH_PX,
    paddingForFit,
  } from "@lib/map-fit";
  import { loadCampusMapStyle } from "@lib/maptiler-key";
  import { isMap2DPitch } from "@constants/map-dimension";
  import { syncBuildingLayersForDimension } from "@lib/map-dimension-layers";
  import {
    EXTERNAL_CAMPUSES_GEOJSON,
    EXTERNAL_CAMPUSES_LABELS,
  } from "@constants/external-campuses";
  import {
    buildingMatchesTypeFilter,
    dormMatchesKind,
  dormMatchesTypeFilter,
    isClassBuilding,
  } from "@constants/building-types";
  import { getEventImage } from "@lib/event-images";
  import { formatCampusDateShort, formatCampusTime } from "@lib/event-time";
  import {
    completeMapMoveRedo,
    completeMapMoveUndo,
    getMapEditShortcutAction,
    recordMapMove,
    type VersionedMapMove,
  } from "@lib/map-move-history";
  import {
    ClientEditConflictError,
    ClientEventConflictError,
    editErrorMessage,
  } from "@lib/map-edit/errors";
  import {
    buildingPreviewFromRow,
    dormPreviewFromRow,
    entityHoverPreviewStore,
    eventPreviewFromRow,
    isBuildingHoverPreview,
    isDormHoverPreview,
    isEventHoverPreview,
    isOrganizationHoverPreview,
    isPlaceHoverPreview,
    organizationPreviewFromRow,
    placePreviewFromRow,
    type EntityHoverPreview,
  } from "@lib/entity-hover-preview.svelte";
  import { patchEventLocations, patchPosition } from "@lib/map-edit/patch-api";
  import { formatMinutes } from "@lib/schedule-import/day-stops";
  import {
    LABEL_ANCHORS,
    placeLabels,
    type LabelCandidate,
    type LabelRect,
  } from "@lib/map-label-declutter";
  import { groupPins, zoomToSplit } from "@lib/map-pin-groups";
  import {
    isLoopRoute,
    transitRouteKind,
    transitStopNoun,
  } from "@lib/transit-route-kind";
  import { boardableStops, routeDisplay } from "@lib/transit-display";
  import { PINNED_TABS } from "@lib/map-filters";
  import { OUT_OF_TOWN_ROUTES } from "@constants/transit-display";
  import { distanceMeters } from "@lib/campus-route";
  import type {
    EditableCoords,
    EditableEntityType,
    EditableVersionedPosition,
    EventLocationWriteValue,
  } from "@lib/map-edit/types";
  import {
    resolveSubmitterName,
    submitCreateProposal,
    submitPinPositionProposal,
  } from "@lib/proposals/client";
  import BuildingResult from "./controls/BuildingResult.svelte";
  import PlaceResult from "./controls/PlaceResult.svelte";
  import OrgResult from "./controls/OrgResult.svelte";
  import DormResult from "./controls/DormResult.svelte";
  import EventResult from "./controls/EventResult.svelte";

  const data = getAppData();
  const appActions = getAppActions();
  const { buildings, dorms, events, organizations, places, loaded } =
    $derived(data());
  // `loaded` flips on at mount with empty arrays; this flips once campus rows
  // are actually in, so a selection made before then can still fly.
  const campusRowsReady = $derived(
    loaded &&
      (buildings.length > 0 ||
        dorms.length > 0 ||
        places.length > 0 ||
        organizations.length > 0 ||
        events.length > 0),
  );
  // Refresh the set of buildings that host classes whenever the term changes
  // or an offline sync lands, so dual-role buildings (admin + class venue)
  // filter correctly.
  $effect(() => {
    // Re-run after a sync lands (allSynced isn't read by load's argument).
    void syncToastStore.allSynced;
    void classVenuesStore.load(termStore.activeTermId);
  });

  // Browsing a sidebar directory declutters the map to just that category's
  // pins; null means no browse filter (all pin kinds show).
  // The class list (category "classes") filters like a browse tab: only the
  // buildings that host classes this term.
  const browseTab = $derived(
    queryStore.category === "browse"
      ? queryStore.queryValue
      : queryStore.category === "classes"
        ? "classes"
        : queryStore.category === "college"
          ? "colleges"
          : null,
  );
  const showBuildingPins = $derived(
    (browseTab === null ||
      browseTab === "buildings" ||
      browseTab === "colleges" ||
      browseTab === "divisions" ||
      browseTab === "classes") &&
      queryStore.category !== "organization",
  );
  const showDormPins = $derived(
    (browseTab === null || browseTab === "dorms") &&
      queryStore.category !== "organization",
  );
  const orgPinFilter = $derived.by((): "all" | "student" | "office" | "none" => {
    if (queryStore.category === "organization") return "all";
    if (browseTab === null) return "all";
    if (browseTab === "organizations") return "student";
    if (browseTab === "offices") return "office";
    return "none";
  });
  const placePinFilter = $derived.by(
    (): "all" | "landmark" | "food" | "service" | "none" => {
      if (queryStore.category === "organization") return "none";
      if (browseTab === null) return "all";
      if (browseTab === "landmarks") return "landmark";
      if (browseTab === "food") return "food";
      if (browseTab === "services") return "service";
      return "none";
    },
  );

  const filteredBuildings = $derived.by(() => {
    if (!loaded || !showBuildingPins) return [];
    return buildings.filter((building) =>
      buildingMatchesTypeFilter(
        building,
        browseTab === "classes" ? "class-building" : buildingTypeFilter.value,
        classVenuesStore.buildingIdsWithClasses,
      ),
    );
  });
  const filteredDorms = $derived.by(() => {
    if (!loaded || !showDormPins) return [];
    return dorms.filter(
      (dorm) =>
        dormMatchesTypeFilter(dorm, buildingTypeFilter.value) &&
        (browseTab !== "dorms" ||
          dormMatchesKind(dorm, sidePanelStore.dormKind)),
    );
  });
  // Organizations pin at their own coordinate, else fall back to the coords of
  // the building they sit in. Orgs without any resolvable location are dropped
  // from the map (they still appear in the directory list).
  function organizationPosition(org: OrgData) {
    let lat = org.lat;
    let lon = org.lon;
    if ((lat === null || lon === null) && org.buildingId !== null) {
      const host = buildings.find((building) => building.id === org.buildingId);
      if (host) {
        lat = host.lat;
        lon = host.lon;
      }
    }
    return lat !== null && lon !== null ? { lat, lon } : null;
  }

  const filteredOrganizations = $derived.by(() => {
    if (!loaded || orgPinFilter === "none") return [];
    return organizations.flatMap((org) => {
      if (orgPinFilter === "student" && !isStudentOrganization(org.category)) {
        return [];
      }
      if (orgPinFilter === "office" && isStudentOrganization(org.category)) {
        return [];
      }
      const position = organizationPosition(org);
      return position ? [{ org, ...position }] : [];
    });
  });
  const filteredPlaces = $derived.by(() => {
    if (!loaded || placePinFilter === "none") {
      return [];
    }
    return places.filter(
      (place) =>
        place.lat != null &&
        place.lon != null &&
        (placePinFilter === "all" ||
          placePinFilter ===
            (isLandmarkPlaceCategory(place.category)
              ? "landmark"
              : isFoodPlaceCategory(place.category)
                ? "food"
                : "service")),
    );
  });

  // The Events filter leaves only event pins.
  const showOnlyEvents = $derived(queryStore.category === "events");

  /** [lng, lat] of every pin the active category chip leaves on the map. */
  function categoryPinPoints(category: string): [number, number][] {
    const raw: [number, number][] =
      category === "events"
        ? eventMarkerGroups.map((group) => group.lngLat)
        : [
            ...filteredBuildings.map((b) => [b.lon, b.lat]),
            ...filteredDorms.map((d) => [d.lon, d.lat]),
            ...filteredPlaces.map((p) => [p.lon, p.lat]),
            ...filteredOrganizations.map((o) => [o.lon, o.lat]),
          ].filter((point): point is [number, number] =>
            point.every((value) => typeof value === "number"),
          );
    // Frame campus rather than distant landmarks that pull the camera away.
    const [[west, south], [east, north]] = CAMPUS_CORE_BOUNDS;
    const inCampus = raw.filter(
      ([lon, lat]) =>
        lat >= south && lat <= north && lon >= west && lon <= east,
    );
    return inCampus.length > 0 ? inCampus : raw;
  }

  // A category chip filters the map in place; frame what it left on screen,
  // once per chip and after the data is in, the way a Google Maps category
  // search fits its results. Transit has its own route framing.
  let fittedCategory: string | null = null;
  $effect(() => {
    const map = mapStore.mapInstance;
    const category = queryStore.category === "events" ? "events" : browseTab;
    if (category === null) {
      fittedCategory = null;
      return;
    }
    if (!map || !loaded || category === fittedCategory) return;
    if (category === "jeepney") return;
    const bounds = pointsBounds(untrack(() => categoryPinPoints(category)));
    fittedCategory = category;
    if (!bounds) return;
    // Two frames, like fitMapToRoute: the sheet's resting place is set on
    // the first, and visibleMapPadding reads it.
    requestAnimationFrame(() =>
      requestAnimationFrame(() => {
        map.fitBounds(bounds, {
          padding: visibleMapPadding(map),
          maxZoom: 17.5,
          duration: 900,
        });
      }),
    );
  });

  function isLandmarkPlace(place: PlaceData) {
    return isLandmarkPlaceCategory(place.category);
  }

  function tryAddDirectionsStop(
    lat: number,
    lon: number,
    label: string,
  ): boolean {
    // Measure mode: a pin tap is one more waypoint, never a place sheet.
    if (measureRouteStore.active) {
      measureRouteStore.addWaypoint(lat, lon, label);
      return true;
    }
    // A start point, an end point or an extra stop, whichever is waiting.
    return directionsStore.takePick({ lat, lng: lon, label });
  }

  function handlePlaceMarkerClick(place: PlaceData) {
    if (
      place.lat != null &&
      place.lon != null &&
      tryAddDirectionsStop(place.lat, place.lon, place.name)
    ) {
      return;
    }
    if (
      queryStore.category === "place" &&
      queryStore.inputValue === place.name
    ) {
      sidePanelStore.expand();
      return;
    }
    queryStore.updateQuery({
      category: "place",
      type: "result",
      value: place.name,
    });
    queryStore.inputValue = place.name;
    sidePanelStore.openPanel({
      type: "search-result",
      component: PlaceResult,
    });
  }

  // Event titles are not unique, so resolve the selected event by its slug when
  // one is available, falling back to the title only for legacy/partial state.
  function findSelectedEvent(eventList: EventData[]): EventData | null {
    const slug = queryStore.selectedEventSlug;
    if (slug) return eventList.find((event) => event.slug === slug) ?? null;
    return (
      eventList.find((event) => event.title === queryStore.inputValue) ?? null
    );
  }
  let directions: MapLibreGlDirections | undefined = $state.raw();
  let mapStyle = $state<StyleSpecification | null>(null);

  // Sponsored place pins (docs/ad-policy.md: real locations only, capped).
  let sponsoredPlacePins = $state<Map<string, string>>(new Map());

  // Impression per sponsored pin actually on the map (session-deduped in lib).
  $effect(() => {
    if (sponsoredPlacePins.size === 0) return;
    for (const place of filteredPlaces) {
      const sponsorId = sponsoredPlacePins.get(place.name);
      if (sponsorId) trackSponsorImpression(sponsorId, "map_pin");
    }
  });

  onMount(() => {
    // Hydrate saved planner plans so the "My classes" highlight knows the
    // user's class rooms without the planner screen ever being opened.
    plannerStore.init();
    void loadSponsors().then((data) => {
      if (data) sponsoredPlacePins = getSponsoredPlacePins(data.sponsors);
    });
    void loadCampusMapStyle<StyleSpecification>()
      .then((style) => {
        mapStyle = style;
      })
      .catch((error) => {
        console.error("Failed to load campus map style", error);
        toastStore.show(
          "Campus map tiles couldn't load. Check MapTiler configuration.",
          "error",
        );
      });
  });

  const JEEPNEY_ROUTE_SOURCE_ID = "jeepney-route-line";
  const JEEPNEY_ROUTE_LAYER_ID = "jeepney-route-line";
  const JEEPNEY_ROUTE_LAYER_CASING_ID = "jeepney-route-line-casing";
  const JEEPNEY_ARROW_SOURCE_ID = "jeepney-route-arrows";
  const JEEPNEY_ARROW_LAYER_ID = "jeepney-route-arrows";
  const JEEPNEY_ARROW_IMAGE_ID = "jeepney-route-arrow";
  const JEEP_NETWORK_SOURCE_ID = "jeep-network";
  const JEEP_NETWORK_STOPS_ID = "jeep-network-stops";
  const USER_LOCATION_ACCURACY_SOURCE_ID = "user-location-accuracy";
  const USER_LOCATION_ACCURACY_FILL_ID = "user-location-accuracy-fill";
  const USER_LOCATION_ACCURACY_LINE_ID = "user-location-accuracy-line";
  const JEEPNEY_ROUTE_WIDTH = 7;
  const JEEPNEY_ROUTE_CASING_WIDTH = 11;
  const jeepneyRouteGeometryCache = new Map<string, ResolvedRouteGeometry>();
  const EVENT_ROUTE_SOURCE_ID = "event-route-line";
  const EVENT_ROUTE_LAYER_ID = "event-route-line";
  const EVENT_ROUTE_LAYER_CASING_ID = "event-route-line-casing";
  const EXTERNAL_CAMPUSES_SOURCE_ID = "external-campuses-source";
  const EXTERNAL_CAMPUSES_LAYER_ID = "external-campuses-fill";
  const EXTERNAL_CAMPUSES_LABELS_SOURCE_ID = "external-campuses-labels";
  const EXTERNAL_CAMPUSES_MARKER_LAYER_ID = "external-campuses-markers";
  const EXTERNAL_CAMPUSES_LABELS_LAYER_ID = "external-campuses-labels";
  let activeRouteId = $state<string | null>(null);
  let activeRouteStops = $state<JeepneyRoute["stops"]>([]);
  /** Loop routes list the terminal again as the last stop; draw it once. */
  let activeRouteIsLoop = $state(false);
  let activeRouteStopNoun = $state("Jeepney stop");
  let activeRouteColor = $state<string>("#dc2626");
  let terrainModeWasEnabled = false;
  let selectedEditKey = $state<string | null>(null);
  let savingEditKey = $state<string | null>(null);
  let savedEditKey = $state<string | null>(null);
  let failedEditKey = $state<string | null>(null);
  let hoveredEditKey = $state<string | null>(null);
  let expandedEventGroupKey = $state<string | null>(null);
  let undoingEditKey = $state<string | null>(null);
  let undoShortcutLabel = $state("Ctrl+Z");
  let editStatusMessage = $state<string | null>(null);
  type EntityEditMove = VersionedMapMove & {
    kind: "entity";
    entityType: EditableEntityType;
    id: number;
  };
  type EventLocationEditMove = VersionedMapMove & {
    kind: "eventLocation";
    eventId: number;
    locationId: number;
    previousLocations: EventLocationWriteValue[];
    currentLocations: EventLocationWriteValue[];
  };
  type EditMove = EntityEditMove | EventLocationEditMove;
  let positionOverrides = $state<Record<string, EditableVersionedPosition>>({});
  // `events` is `$state.raw`, so in-place updates do not invalidate derived
  // marker positions. Mirror the building/dorm `positionOverrides` pattern with
  // a reactive override so the editable event marker reflects saves and, on a
  // failed save, rolls back to the previous/server position.
  let eventLocationOverrides = $state<Record<string, EditableCoords>>({});
  let undoStack = $state<EditMove[]>([]);
  let redoStack = $state<EditMove[]>([]);
  const undoMove = $derived(undoStack.at(-1) ?? null);
  const redoMove = $derived(redoStack.at(-1) ?? null);

  function routeGeometry(route: JeepneyRoute) {
    const cached = jeepneyRouteGeometryCache.get(route.id);
    if (cached) return cached;
    const resolved = resolveRouteGeometry(
      route,
      jeepneyGeometries as Record<string, StoredRouteGeometry>,
    );
    // Only sourced lines are cacheable: a stops-only line is derived from stops
    // the editor can move, so it has to be recomputed each draw.
    if (resolved.source !== "stops-only") {
      jeepneyRouteGeometryCache.set(route.id, resolved);
    }
    return resolved;
  }

  function ensureJeepneyRouteLayers(
    map: mapGl.MapLibreMap,
    color: string,
    source: RouteGeometrySource,
  ) {
    // A stops-only line is not a road path, so it must not look like one:
    // dashed and faded reads as provisional instead of confidently wrong.
    const provisional = source === "stops-only";
    // `undefined` restores the style default (solid). MapLibre dash lengths are
    // multiples of line-width, so the casing's dash is rescaled by the width
    // ratio; otherwise the white halo fills the gaps it should leave open.
    const dash = provisional ? [1.5, 1.5] : undefined;
    const casingDash = dash?.map(
      (n) => (n * JEEPNEY_ROUTE_WIDTH) / JEEPNEY_ROUTE_CASING_WIDTH,
    );
    const opacity = provisional ? 0.55 : 0.95;
    if (!map.getSource(JEEPNEY_ROUTE_SOURCE_ID)) {
      map.addSource(JEEPNEY_ROUTE_SOURCE_ID, {
        type: "geojson",
        data: {
          type: "FeatureCollection",
          features: [],
        },
      });
    }

    if (!map.getLayer(JEEPNEY_ROUTE_LAYER_CASING_ID)) {
      map.addLayer({
        id: JEEPNEY_ROUTE_LAYER_CASING_ID,
        type: "line",
        source: JEEPNEY_ROUTE_SOURCE_ID,
        layout: { "line-cap": "round", "line-join": "round" },
        paint: {
          "line-color": THEME_TOKENS[getResolvedTheme()]["pin-ring"],
          "line-width": JEEPNEY_ROUTE_CASING_WIDTH,
          "line-opacity": 0.95,
        },
      });
    }

    if (!map.getLayer(JEEPNEY_ROUTE_LAYER_ID)) {
      map.addLayer({
        id: JEEPNEY_ROUTE_LAYER_ID,
        type: "line",
        source: JEEPNEY_ROUTE_SOURCE_ID,
        layout: { "line-cap": "round", "line-join": "round" },
        paint: {
          "line-color": color,
          "line-width": JEEPNEY_ROUTE_WIDTH,
          "line-opacity": 0.95,
        },
      });
    }

    // Direction chevrons just past each stop. The icon is a signed distance
    // field so one image can take the route colour.
    if (!map.hasImage(JEEPNEY_ARROW_IMAGE_ID)) {
      map.addImage(JEEPNEY_ARROW_IMAGE_ID, arrowImage(), { sdf: true });
    }
    if (!map.getSource(JEEPNEY_ARROW_SOURCE_ID)) {
      map.addSource(JEEPNEY_ARROW_SOURCE_ID, {
        type: "geojson",
        data: { type: "FeatureCollection", features: [] },
      });
    }
    if (!map.getLayer(JEEPNEY_ARROW_LAYER_ID)) {
      map.addLayer({
        id: JEEPNEY_ARROW_LAYER_ID,
        type: "symbol",
        source: JEEPNEY_ARROW_SOURCE_ID,
        layout: {
          "icon-image": JEEPNEY_ARROW_IMAGE_ID,
          "icon-size": 0.28,
          "icon-rotate": ["get", "bearing"],
          "icon-rotation-alignment": "map",
          "icon-allow-overlap": true,
          "icon-ignore-placement": true,
        },
        // Small and white, riding inside the line.
        paint: { "icon-color": "#ffffff" },
      });
    }
    map.setPaintProperty(JEEPNEY_ARROW_LAYER_ID, "icon-opacity", opacity);

    // Layers outlive a single route, so provenance styling is applied on every
    // draw, not only when the layer is first created.
    map.setPaintProperty(JEEPNEY_ROUTE_LAYER_ID, "line-color", color);
    map.setPaintProperty(JEEPNEY_ROUTE_LAYER_ID, "line-opacity", opacity);
    map.setPaintProperty(JEEPNEY_ROUTE_LAYER_ID, "line-dasharray", dash);
    map.setPaintProperty(JEEPNEY_ROUTE_LAYER_CASING_ID, "line-opacity", opacity);
    map.setPaintProperty(
      JEEPNEY_ROUTE_LAYER_CASING_ID,
      "line-dasharray",
      casingDash,
    );
  }

  /** A filled chevron pointing up (north), drawn once as an SDF icon. */
  function arrowImage() {
    const size = 48;
    const canvas = document.createElement("canvas");
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext("2d");
    if (ctx) {
      ctx.fillStyle = "#000";
      ctx.beginPath();
      ctx.moveTo(size / 2, 6);
      ctx.lineTo(size - 8, size - 8);
      ctx.lineTo(size / 2, size - 18);
      ctx.lineTo(8, size - 8);
      ctx.closePath();
      ctx.fill();
    }
    return ctx?.getImageData(0, 0, size, size) ?? new ImageData(size, size);
  }

  function clearJeepneyRouteLayers(map: mapGl.MapLibreMap) {
    if (map.getLayer(JEEPNEY_ARROW_LAYER_ID)) {
      map.removeLayer(JEEPNEY_ARROW_LAYER_ID);
    }
    if (map.getSource(JEEPNEY_ARROW_SOURCE_ID)) {
      map.removeSource(JEEPNEY_ARROW_SOURCE_ID);
    }
    if (map.getLayer(JEEPNEY_ROUTE_LAYER_ID)) {
      map.removeLayer(JEEPNEY_ROUTE_LAYER_ID);
    }
    if (map.getLayer(JEEPNEY_ROUTE_LAYER_CASING_ID)) {
      map.removeLayer(JEEPNEY_ROUTE_LAYER_CASING_ID);
    }
    if (map.getSource(JEEPNEY_ROUTE_SOURCE_ID)) {
      map.removeSource(JEEPNEY_ROUTE_SOURCE_ID);
    }
  }

  const REACH_SOURCE_ID = "walking-reach";
  /** How strongly each area shows, nearest first. WalkingPage's key matches. */
  const REACH_ALPHA = { 5: 0.35, 10: 0.19, 15: 0.1 };
  /** Each path reaches this far to its sides, so blocks fill in. */
  const REACH_METERS = 24;

  /**
   * The areas as one picture: thick strokes along every path in reach, drawn
   * flat and only then made see-through. Map lines would darken wherever two
   * of them cross.
   */
  function reachImage(
    graph: TravelGraph,
    seconds: Float64Array,
    origin: { lat: number; lng: number },
    minutes: readonly (keyof typeof REACH_ALPHA)[],
  ) {
    const radius = Math.max(...minutes) * 60 * (WALK_KPH / 3.6) + REACH_METERS;
    const latSpan = radius / 111_320;
    const lngSpan = latSpan / Math.cos((origin.lat * Math.PI) / 180);
    const size = 1400;
    const pixelsPerMeter = size / (radius * 2);
    const layer = () => {
      const canvas = document.createElement("canvas");
      canvas.width = size;
      canvas.height = size;
      return { canvas, ctx: canvas.getContext("2d") };
    };
    const out = layer();
    for (const limit of minutes.toSorted((x, y) => y - x)) {
      const area = layer();
      if (!area.ctx || !out.ctx) return null;
      area.ctx.strokeStyle = THEME_TOKENS[getResolvedTheme()]["pin-class"];
      area.ctx.lineWidth = REACH_METERS * 2 * pixelsPerMeter;
      area.ctx.lineCap = "round";
      area.ctx.lineJoin = "round";
      area.ctx.beginPath();
      for (const path of reachedPaths(graph, seconds, limit * 60)) {
        for (const [i, [lng, lat]] of path.entries()) {
          const x = ((lng - origin.lng) / lngSpan + 1) * (size / 2);
          const y = (1 - (lat - origin.lat) / latSpan) * (size / 2);
          if (i === 0) area.ctx.moveTo(x, y);
          else area.ctx.lineTo(x, y);
        }
      }
      area.ctx.stroke();
      // A nearer area replaces what the farther one painted there.
      out.ctx.globalCompositeOperation = "destination-out";
      out.ctx.globalAlpha = 1;
      out.ctx.drawImage(area.canvas, 0, 0);
      out.ctx.globalCompositeOperation = "source-over";
      out.ctx.globalAlpha = REACH_ALPHA[limit];
      out.ctx.drawImage(area.canvas, 0, 0);
    }
    const west = origin.lng - lngSpan;
    const east = origin.lng + lngSpan;
    const north = origin.lat + latSpan;
    const south = origin.lat - latSpan;
    return {
      url: out.canvas.toDataURL(),
      coordinates: [
        [west, north],
        [east, north],
        [east, south],
        [west, south],
      ] as [
        [number, number],
        [number, number],
        [number, number],
        [number, number],
      ],
    };
  }

  function clearReach(map: mapGl.MapLibreMap) {
    if (map.getLayer(REACH_SOURCE_ID)) map.removeLayer(REACH_SOURCE_ID);
    if (map.getSource(REACH_SOURCE_ID)) map.removeSource(REACH_SOURCE_ID);
  }

  const MEASURE_ROUTE_SOURCE_ID = "measure-route-line";
  const MEASURE_ROUTE_LAYER_ID = "measure-route-line";
  const MEASURE_ROUTE_CASING_ID = "measure-route-line-casing";
  const MEASURE_ROUTE_MISSING_ID = "measure-route-line-missing";

  function ensureMeasureRouteLayers(map: mapGl.MapLibreMap) {
    if (!map.getSource(MEASURE_ROUTE_SOURCE_ID)) {
      map.addSource(MEASURE_ROUTE_SOURCE_ID, {
        type: "geojson",
        data: { type: "FeatureCollection", features: [] },
      });
    }

    const theme = THEME_TOKENS[getResolvedTheme()];
    const missing: mapGl.FilterSpecification = ["has", "missing"];
    for (const [id, casing] of [
      [MEASURE_ROUTE_CASING_ID, true],
      [MEASURE_ROUTE_LAYER_ID, false],
    ] as const) {
      if (map.getLayer(id)) continue;
      map.addLayer({
        id,
        type: "line",
        source: MEASURE_ROUTE_SOURCE_ID,
        filter: ["!", missing],
        layout: { "line-cap": "round", "line-join": "round" },
        paint: {
          "line-color": casing ? theme["pin-ring"] : theme["pin-class"],
          "line-width": casing ? JOURNEY_CASING_WIDTH : JOURNEY_LINE_WIDTH,
        },
      });
    }
    // A stretch this way of going cannot use, still shown as a walk.
    if (!map.getLayer(MEASURE_ROUTE_MISSING_ID)) {
      map.addLayer({
        id: MEASURE_ROUTE_MISSING_ID,
        type: "line",
        source: MEASURE_ROUTE_SOURCE_ID,
        filter: missing,
        layout: { "line-cap": "round", "line-join": "round" },
        paint: {
          "line-color": theme["line-strong"],
          "line-width": JOURNEY_LINE_WIDTH,
          "line-dasharray": [1, 2],
        },
      });
    }
  }

  function clearMeasureRouteLayers(map: mapGl.MapLibreMap) {
    for (const id of [
      MEASURE_ROUTE_MISSING_ID,
      MEASURE_ROUTE_LAYER_ID,
      MEASURE_ROUTE_CASING_ID,
    ]) {
      if (map.getLayer(id)) map.removeLayer(id);
    }
    if (map.getSource(MEASURE_ROUTE_SOURCE_ID)) {
      map.removeSource(MEASURE_ROUTE_SOURCE_ID);
    }
  }

  const JOURNEY_SOURCE_ID = "directions-journey";
  const JOURNEY_WALK_LAYER_ID = "directions-journey-walk";
  const JOURNEY_WALK_CASING_ID = "directions-journey-walk-casing";
  const JOURNEY_RIDE_LAYER_ID = "directions-journey-ride";
  const JOURNEY_RIDE_CASING_ID = "directions-journey-ride-casing";
  /** Unselected options, drawn grey under the chosen one and tappable. */
  const JOURNEY_ALT_SOURCE_ID = "directions-journey-alt";
  const JOURNEY_ALT_CASING_ID = "directions-journey-alt-casing";
  const JOURNEY_ALT_LAYER_ID = "directions-journey-alt";
  /** Invisible fat line so a fingertip can hit a thin grey route. */
  const JOURNEY_ALT_HIT_ID = "directions-journey-alt-hit";
  const JOURNEY_ALT_COLOR = "#8e9aa8";
  const THEME_TOKENS = { light: LIGHT_THEME_TOKENS, dark: DARK_THEME_TOKENS };
  /** Flat line over a ring, as thick as the roads it follows. */
  const JOURNEY_LINE_WIDTH: mapGl.ExpressionSpecification = [
    "interpolate",
    ["linear"],
    ["zoom"],
    12,
    4,
    18,
    7,
  ];
  const JOURNEY_CASING_WIDTH: mapGl.ExpressionSpecification = [
    "interpolate",
    ["linear"],
    ["zoom"],
    12,
    7,
    18,
    11,
  ];

  function ensureJourneyAltLayers(map: mapGl.MapLibreMap) {
    if (!map.getSource(JOURNEY_ALT_SOURCE_ID)) {
      map.addSource(JOURNEY_ALT_SOURCE_ID, {
        type: "geojson",
        data: { type: "FeatureCollection", features: [] },
      });
    }
    // Under the selected route, which is added after (or already sits above).
    const before = map.getLayer(JOURNEY_RIDE_CASING_ID)
      ? JOURNEY_RIDE_CASING_ID
      : undefined;
    if (!map.getLayer(JOURNEY_ALT_CASING_ID)) {
      map.addLayer(
        {
          id: JOURNEY_ALT_CASING_ID,
          type: "line",
          source: JOURNEY_ALT_SOURCE_ID,
          layout: { "line-cap": "round", "line-join": "round" },
          paint: {
            "line-color": "#5f6b78",
            "line-width": JOURNEY_CASING_WIDTH,
            "line-opacity": 0.3,
          },
        },
        before,
      );
    }
    if (!map.getLayer(JOURNEY_ALT_LAYER_ID)) {
      map.addLayer(
        {
          id: JOURNEY_ALT_LAYER_ID,
          type: "line",
          source: JOURNEY_ALT_SOURCE_ID,
          layout: { "line-cap": "round", "line-join": "round" },
          paint: {
            "line-color": JOURNEY_ALT_COLOR,
            "line-width": JOURNEY_LINE_WIDTH,
            "line-opacity": 0.9,
          },
        },
        before,
      );
    }
    if (!map.getLayer(JOURNEY_ALT_HIT_ID)) {
      map.addLayer({
        id: JOURNEY_ALT_HIT_ID,
        type: "line",
        source: JOURNEY_ALT_SOURCE_ID,
        layout: { "line-cap": "round", "line-join": "round" },
        paint: { "line-color": "#000", "line-width": 24, "line-opacity": 0 },
      });
    }
  }

  /** The chosen way while Get directions is open (#966). */
  function ensureJourneyLayers(map: mapGl.MapLibreMap) {
    if (!map.getSource(JOURNEY_SOURCE_ID)) {
      map.addSource(JOURNEY_SOURCE_ID, {
        type: "geojson",
        data: { type: "FeatureCollection", features: [] },
      });
    }
    for (const [id, kind, casing] of [
      [JOURNEY_RIDE_CASING_ID, "ride", true],
      [JOURNEY_RIDE_LAYER_ID, "ride", false],
      [JOURNEY_WALK_CASING_ID, "walk", true],
      [JOURNEY_WALK_LAYER_ID, "walk", false],
    ] as const) {
      if (map.getLayer(id)) continue;
      map.addLayer({
        id,
        type: "line",
        source: JOURNEY_SOURCE_ID,
        filter: ["==", ["get", "kind"], kind],
        layout: { "line-cap": "round", "line-join": "round" },
        paint: {
          "line-width": casing ? JOURNEY_CASING_WIDTH : JOURNEY_LINE_WIDTH,
        },
      });
    }
  }

  /**
   * A walk is the app's maroon. Beside a ride in its own route color, the
   * walking parts turn into blue dots, the way transit maps mark them.
   */
  function applyJourneyPaint(map: mapGl.MapLibreMap, withRide: boolean) {
    const theme = THEME_TOKENS[getResolvedTheme()];
    map.setPaintProperty(JOURNEY_RIDE_LAYER_ID, "line-color", ["get", "color"]);
    map.setPaintProperty(
      JOURNEY_WALK_LAYER_ID,
      "line-color",
      withRide ? theme.you : theme["pin-class"],
    );
    for (const id of [JOURNEY_WALK_CASING_ID, JOURNEY_RIDE_CASING_ID]) {
      map.setPaintProperty(id, "line-color", theme["pin-ring"]);
    }
    for (const id of [JOURNEY_WALK_CASING_ID, JOURNEY_WALK_LAYER_ID]) {
      map.setPaintProperty(
        id,
        "line-dasharray",
        // The ring is wider, so its dashes are shorter in its own widths.
        withRide ? (id === JOURNEY_WALK_LAYER_ID ? [0, 1.7] : [0, 1.08]) : null,
      );
    }
  }

  function clearJourneyLayers(map: mapGl.MapLibreMap) {
    for (const id of [
      JOURNEY_WALK_LAYER_ID,
      JOURNEY_WALK_CASING_ID,
      JOURNEY_RIDE_LAYER_ID,
      JOURNEY_RIDE_CASING_ID,
      JOURNEY_ALT_HIT_ID,
      JOURNEY_ALT_LAYER_ID,
      JOURNEY_ALT_CASING_ID,
    ]) {
      if (map.getLayer(id)) map.removeLayer(id);
    }
    for (const id of [JOURNEY_SOURCE_ID, JOURNEY_ALT_SOURCE_ID]) {
      if (map.getSource(id)) map.removeSource(id);
    }
  }
  function ensureEventRouteLayers(map: mapGl.MapLibreMap) {
    if (!map.getSource(EVENT_ROUTE_SOURCE_ID)) {
      map.addSource(EVENT_ROUTE_SOURCE_ID, {
        type: "geojson",
        data: { type: "FeatureCollection", features: [] },
      });
    }

    if (!map.getLayer(EVENT_ROUTE_LAYER_CASING_ID)) {
      map.addLayer({
        id: EVENT_ROUTE_LAYER_CASING_ID,
        type: "line",
        source: EVENT_ROUTE_SOURCE_ID,
        layout: { "line-cap": "round", "line-join": "round" },
        paint: {
          "line-color": "#ffffff",
          "line-width": 7,
          "line-opacity": 0.9,
        },
      });
    }

    if (!map.getLayer(EVENT_ROUTE_LAYER_ID)) {
      map.addLayer({
        id: EVENT_ROUTE_LAYER_ID,
        type: "line",
        source: EVENT_ROUTE_SOURCE_ID,
        layout: { "line-cap": "round", "line-join": "round" },
        paint: {
          "line-color": "#7b1113",
          "line-width": 4,
          "line-opacity": 0.9,
        },
      });
    }
  }

  function clearEventRouteLayers(map: mapGl.MapLibreMap) {
    if (map.getLayer(EVENT_ROUTE_LAYER_ID))
      map.removeLayer(EVENT_ROUTE_LAYER_ID);
    if (map.getLayer(EVENT_ROUTE_LAYER_CASING_ID)) {
      map.removeLayer(EVENT_ROUTE_LAYER_CASING_ID);
    }
    if (map.getSource(EVENT_ROUTE_SOURCE_ID))
      map.removeSource(EVENT_ROUTE_SOURCE_ID);
  }

  function ensureExternalCampusesLayers(map: mapGl.MapLibreMap) {
    if (!map.getSource(EXTERNAL_CAMPUSES_SOURCE_ID)) {
      map.addSource(EXTERNAL_CAMPUSES_SOURCE_ID, {
        type: "geojson",
        data: EXTERNAL_CAMPUSES_GEOJSON,
      });
    }

    if (!map.getLayer(EXTERNAL_CAMPUSES_LAYER_ID)) {
      map.addLayer({
        id: EXTERNAL_CAMPUSES_LAYER_ID,
        type: "fill",
        source: EXTERNAL_CAMPUSES_SOURCE_ID,
        paint: {
          "fill-color": "#4b5563",
          "fill-opacity": 0.15,
          "fill-outline-color": "#4b5563",
        },
      });
    }

    if (!map.getSource(EXTERNAL_CAMPUSES_LABELS_SOURCE_ID)) {
      map.addSource(EXTERNAL_CAMPUSES_LABELS_SOURCE_ID, {
        type: "geojson",
        data: EXTERNAL_CAMPUSES_LABELS,
      });
    }

    if (!map.getLayer(EXTERNAL_CAMPUSES_MARKER_LAYER_ID)) {
      map.addLayer({
        id: EXTERNAL_CAMPUSES_MARKER_LAYER_ID,
        type: "circle",
        source: EXTERNAL_CAMPUSES_LABELS_SOURCE_ID,
        paint: {
          "circle-radius": 7,
          "circle-color": "#7b1113",
          "circle-stroke-color": "#ffffff",
          "circle-stroke-width": 2,
        },
      });
    }

    if (!map.getLayer(EXTERNAL_CAMPUSES_LABELS_LAYER_ID)) {
      map.addLayer({
        id: EXTERNAL_CAMPUSES_LABELS_LAYER_ID,
        type: "symbol",
        source: EXTERNAL_CAMPUSES_LABELS_SOURCE_ID,
        layout: {
          "text-field": ["get", "name"],
          "text-size": 12,
          "text-offset": [0, 1.2],
          "text-anchor": "top",
        },
        paint: {
          "text-color": "#374151",
          "text-halo-color": "#ffffff",
          "text-halo-width": 2,
        },
      });
    }
  }

  function buildEventRouteGeometry(
    route: EventData["routes"][number],
  ): LineString | null {
    const coordinates = route.stops
      .filter((stop) => stop.resolvedLon !== null && stop.resolvedLat !== null)
      .map((stop) => [stop.resolvedLon as number, stop.resolvedLat as number]);
    if (coordinates.length < 2) return null;
    return { type: "LineString", coordinates };
  }

  function buildSelectedEventRouteFeatures(
    event: EventData,
  ): FeatureCollection<LineString>["features"] {
    return event.routes.flatMap((route) => {
      const geometry = buildEventRouteGeometry(route);
      if (!geometry) return [];
      return [
        {
          type: "Feature" as const,
          geometry,
          properties: { eventId: event.id, routeId: route.id },
        },
      ];
    });
  }

  function fitMapToRoute(map: mapGl.MapLibreMap, route: JeepneyRoute) {
    if (route.stops.length === 0) return;
    let minLng = Infinity;
    let minLat = Infinity;
    let maxLng = -Infinity;
    let maxLat = -Infinity;
    for (const stop of route.stops) {
      if (stop.lon < minLng) minLng = stop.lon;
      if (stop.lon > maxLng) maxLng = stop.lon;
      if (stop.lat < minLat) minLat = stop.lat;
      if (stop.lat > maxLat) maxLat = stop.lat;
    }
    // rAF: camera moves fire map event handlers synchronously; keep their
    // state writes out of the reactive flush that called us (see stop flyTo
    // effect) or the scheduler can die with effect_update_depth_exceeded.
    // Two frames: the sheet's target position is set on the first.
    requestAnimationFrame(() =>
      requestAnimationFrame(() => {
        map.fitBounds(
          [
            [minLng, minLat],
            [maxLng, maxLat],
          ],
          {
            padding: visibleMapPadding(map),
            maxZoom: 17,
            duration: 1200,
          },
        );
      }),
    );
  }

  /** Padding that keeps a fitted area clear of the search bar, chips and sheet. */
  function visibleMapPadding(
    map: mapGl.MapLibreMap,
    { tallPins = false } = {},
  ): mapGl.PaddingOptions {
    const pad = measureVisibleMapPadding(map, {
      mobile: md.current,
      leftPanelWidth: sidePanelStore.collapsed ? 0 : SIDEPANEL_WIDTH,
    });
    // Chosen pins stand over their spot, with a name as wide under it.
    if (tallPins) {
      pad.top += 48;
      pad.bottom += 32;
      pad.left += 32;
      pad.right += 32;
    }
    return paddingForFit(map, pad);
  }

  function getEventMapLocations(event: EventData) {
    return event.locations.filter(
      (location) =>
        location.resolvedLon !== null && location.resolvedLat !== null,
    );
  }

  function focusMapOnEvent(map: mapGl.MapLibreMap, event: EventData) {
    const points: [number, number][] = [];
    for (const location of getEventMapLocations(event)) {
      points.push([
        location.resolvedLon as number,
        location.resolvedLat as number,
      ]);
    }
    // Include route geometry so events whose route stops extend beyond their
    // primary locations still fit fully within the viewport.
    for (const route of event.routes) {
      for (const stop of route.stops) {
        if (stop.resolvedLon !== null && stop.resolvedLat !== null) {
          points.push([stop.resolvedLon, stop.resolvedLat]);
        }
      }
    }
    if (points.length === 0) return false;

    if (points.length === 1) {
      map.flyTo({
        center: points[0],
        zoom: 17,
        padding: calculatePadding(md.current),
        duration: 1200,
      });
      return true;
    }

    const bounds = new mapGl.LngLatBounds();
    for (const point of points) {
      bounds.extend(point);
    }
    map.fitBounds(bounds, {
      padding: { top: 80, bottom: 80, left: 80, right: 80 },
      duration: 1000,
      maxZoom: 17,
    });
    return true;
  }

  async function createEventAtMapPoint(coords: EditableCoords) {
    if (!eventPlacementStore.draft || eventPlacementStore.creating) return;

    const draft = eventPlacementStore.draft;
    eventPlacementStore.beginCreate();
    try {
      const res = await fetch("/api/admin/events", {
        method: "POST",
        credentials: "same-origin",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          ...draft,
          recurrence: "none",
          isActive: true,
          includeInSeo: true,
          locations: [
            {
              anchorType: "custom",
              buildingId: null,
              dormId: null,
              label: "Event marker",
              lat: coords.lat,
              lon: coords.lon,
              isPrimary: true,
              sortOrder: 0,
            },
          ],
          routes: [],
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        error?: string;
        event?: EventData;
      };

      if (!res.ok || !data.event) {
        throw new Error(data.error ?? `Couldn't create the event (${res.status})`);
      }

      appActions.replaceEvent(data.event);
      queryStore.updateQuery({
        category: "event",
        type: "result",
        value: data.event.title,
        eventSlug: data.event.slug,
      });
      queryStore.inputValue = data.event.title;
      sidePanelStore.expand();
      if (!mapEditStore.enabled) mapEditStore.toggle();
      eventPlacementStore.finishCreate(data.event.id);
      mapStore.mapInstance?.flyTo({
        center: [coords.lon, coords.lat],
        zoom: 17,
        padding: calculatePadding(md.current),
        duration: 800,
      });
      toastStore.show(
        `${data.event.title} created. Drag its marker on the map to refine the location.`,
        "success",
      );
    } catch (error) {
      eventPlacementStore.failCreate();
      toastStore.show(
        error instanceof Error ? error.message : "Couldn't create the event.",
        "error",
      );
    }
  }

  async function proposeEventAtMapPoint(coords: EditableCoords) {
    if (!eventPlacementStore.draft || eventPlacementStore.creating) return;

    const draft = eventPlacementStore.draft;
    eventPlacementStore.beginCreate();
    try {
      const submitterName = resolveSubmitterName({
        displayName: adminAuthStore.displayName,
        username: adminAuthStore.username,
        draftName: eventPlacementStore.submitterName,
      });
      if (!submitterName) {
        throw new Error("Enter your name before proposing an event.");
      }

      const result = await submitCreateProposal({
        entityType: "create_event",
        patch: {
          ...draft,
          recurrence: "none",
          isActive: true,
          includeInSeo: true,
          locations: [
            {
              anchorType: "custom",
              buildingId: null,
              dormId: null,
              label: "Event marker",
              lat: coords.lat,
              lon: coords.lon,
              isPrimary: true,
              sortOrder: 0,
            },
          ],
          routes: [],
        },
        submitterName,
      });

      if (!result.ok) {
        throw new Error(result.error ?? "Couldn't submit the event proposal.");
      }

      eventPlacementStore.cancel();
      toastStore.show(
        `Event "${draft.title}" submitted for editor review.`,
        "success",
      );
    } catch (error) {
      eventPlacementStore.failCreate();
      toastStore.show(
        error instanceof Error ? error.message : "Couldn't propose the event.",
        "error",
      );
    }
  }

  async function placeEventAtMapPoint(coords: EditableCoords) {
    if (eventPlacementStore.proposing || !adminAuthStore.canPublish) {
      await proposeEventAtMapPoint(coords);
      return;
    }
    await createEventAtMapPoint(coords);
  }

  function ensureTerrainRendering(map: mapGl.MapLibreMap) {
    if (!map.getSource(TERRAIN_SOURCE_ID)) {
      map.addSource(TERRAIN_SOURCE_ID, {
        type: "raster-dem",
        url: getTerrainTileJsonUrl(),
        bounds: TERRAIN_SOURCE_BOUNDS,
        maxzoom: 14,
        tileSize: 512,
      });
    }

    if (!map.getLayer(TERRAIN_HILLSHADE_LAYER_ID)) {
      map.addLayer(
        {
          id: TERRAIN_HILLSHADE_LAYER_ID,
          type: "hillshade",
          source: TERRAIN_SOURCE_ID,
          layout: { visibility: "none" },
          paint: {
            "hillshade-accent-color": "rgba(112, 79, 40, 0.28)",
            "hillshade-exaggeration": 0.85,
            "hillshade-highlight-color": "rgba(255, 244, 214, 0.35)",
            "hillshade-illumination-anchor": "viewport",
            "hillshade-illumination-direction": 315,
            "hillshade-shadow-color": "rgba(34, 25, 14, 0.55)",
          },
        },
        map.getLayer(TERRAIN_HILLSHADE_BEFORE_LAYER_ID)
          ? TERRAIN_HILLSHADE_BEFORE_LAYER_ID
          : undefined,
      );
    }
  }

  function setTerrainHillshadeVisible(
    map: mapGl.MapLibreMap,
    visible: boolean,
  ) {
    if (!map.getLayer(TERRAIN_HILLSHADE_LAYER_ID)) return;
    map.setLayoutProperty(
      TERRAIN_HILLSHADE_LAYER_ID,
      "visibility",
      visible ? "visible" : "none",
    );
  }

  function flyToCamera(
    map: mapGl.MapLibreMap,
    camera: typeof CAMPUS_DEFAULT_CAMERA,
  ) {
    map.easeTo({
      center: camera.center,
      zoom: camera.zoom,
      pitch: camera.pitch,
      bearing: camera.bearing,
      duration: 1500,
      padding: calculatePadding(untrack(() => md.current)),
    });
  }

  function disableTerrain(map: mapGl.MapLibreMap) {
    map.setTerrain(null);
    setTerrainHillshadeVisible(map, false);
    syncBuildingLayersForDimension(map, isMap2DPitch(map.getPitch()), false);
  }

  function restoreFlatMapCamera(map: mapGl.MapLibreMap) {
    untrack(() => {
      const category = queryStore.category;
      const type = queryStore.type;
      const value = queryStore.inputValue;

      if (category === "building" && type === "result") {
        if (!loaded) return;
        const currentBuilding = buildings.find(
          (building) => building.buildingName === value,
        );

        if (currentBuilding?.lon && currentBuilding.lat) {
          map.flyTo({
            center: [currentBuilding.lon, currentBuilding.lat],
            zoom: 18,
            padding: calculatePadding(md.current),
            duration: 1500,
          });
        }
      } else if (category === null) {
        flyToCamera(map, CAMPUS_DEFAULT_CAMERA);
        if (directions) directions.clear();
      } else if (category === "room") {
        currentRoom.getRoomByCode(value).then(() => {
          if (
            currentRoom.value?.building?.lat &&
            currentRoom.value.building.lon &&
            !terrainStore.enabled
          ) {
            map.flyTo({
              center: [
                currentRoom.value.building.lon,
                currentRoom.value.building.lat,
              ],
              zoom: 18,
              padding: calculatePadding(md.current),
              duration: 1500,
            });
          }
        });
      } else if (category === "dorm") {
        if (!loaded) return;

        const currentDorm = dorms.find((dorm) => dorm.dormName === value);
        if (currentDorm?.lon && currentDorm.lat) {
          map.flyTo({
            center: [currentDorm.lon, currentDorm.lat],
            zoom: 18,
            padding: calculatePadding(md.current),
            duration: 1500,
          });
        }
      } else if (category === "event") {
        if (!loaded) return;
        const currentEvent = findSelectedEvent(events);
        if (currentEvent) focusMapOnEvent(map, currentEvent);
      } else if (category === "organization") {
        if (!loaded) return;
        const currentOrg = organizations.find((org) => org.name === value);
        const position = currentOrg ? organizationPosition(currentOrg) : null;
        if (position) {
          map.flyTo({
            center: [position.lon, position.lat],
            zoom: 18,
            padding: calculatePadding(md.current),
            duration: 1500,
          });
        }
      } else if (category === "place") {
        if (!loaded) return;
        const currentPlace = places.find((place) => place.name === value);
        if (currentPlace?.lon != null && currentPlace.lat != null) {
          map.flyTo({
            center: [currentPlace.lon, currentPlace.lat],
            zoom: 18,
            padding: calculatePadding(md.current),
            duration: 1500,
          });
        }
      }
    });
  }

  function failTerrain(map: mapGl.MapLibreMap, message: string) {
    disableTerrain(map);
    terrainStore.markUnavailable(message);
  }

  function sourceErrorMatchesTerrain(event: mapGl.ErrorEvent) {
    const sourceId = (event as mapGl.ErrorEvent & { sourceId?: string })
      .sourceId;
    const message = event.error?.message ?? "";
    return (
      sourceId === TERRAIN_SOURCE_ID || message.includes(TERRAIN_SOURCE_ID)
    );
  }

  let zoomLevel = $state(0);
  // Progressive disclosure, Google Maps style: low-priority POI pins (orgs,
  // offices, landmarks, establishments) only appear once zoomed in enough.
  // Buildings and dorms always show. Active (searched) and sponsored pins
  // bypass the gate so deep links and paid placements never vanish.
  const POI_MIN_ZOOM = 15.5;
  // Names show at the default campus zoom (15.8) like Google Maps' place
  // labels; the collision pass keeps them from piling up. Buildings and
  // dorms first; the smaller POI names wait until a little closer in.
  const LABEL_MIN_ZOOM = 15.5;
  const POI_LABEL_MIN_ZOOM = 16.5;
  const poiPinsVisible = $derived(
    zoomLevel >= POI_MIN_ZOOM ||
      // Asked for by name, so shown from any height.
      (browseTab !== null && PINNED_TABS.has(browseTab)),
  );
  // Offices and student orgs are ~110 pins stacked on a few dozen buildings.
  // On a phone at the default campus zoom they buried every building pin, so
  // the unfiltered map adds them a little closer in. The Units and offices /
  // Student orgs filters, and the selected org, still show them from
  // POI_MIN_ZOOM.
  const ORG_PINS_MOBILE_MIN_ZOOM = 16.75;
  $effect(() => {
  });
  const SIDEPANEL_WIDTH = SIDE_PANEL_WIDTH_PX;
  const md = new MediaQuery("max-width: 47.99rem");
  const orgPinsVisible = $derived(
    orgPinFilter === "all" && md.current
      ? zoomLevel >= ORG_PINS_MOBILE_MIN_ZOOM
      : poiPinsVisible,
  );
  let editChromeEl = $state<HTMLElement | null>(null);
  const editChromeActive = $derived(
    eventPlacementStore.active ||
      additionProposalStore.pinPickActive ||
      mapProposalStore.enabled ||
      (adminAuthStore.canPublish && mapEditStore.enabled),
  );

  $effect(() => {
    const root = editChromeEl?.closest(".app-layout") as HTMLElement | null;
    if (!editChromeActive) {
      root?.style.setProperty("--edit-bar-height", "0px");
      return;
    }
    const el = editChromeEl;
    if (!el) return;
    return observeBlockHeight(el, "--edit-bar-height", {
      shouldSkip: () => !editChromeActive,
      skipValue: "0px",
    });
  });

  /**
   * Share of the phone screen the place sheet covers at peek, nav included:
   * the estimate for the first fly-to, before the sheet has measured itself
   * and reported its real top edge (sidePanelStore.mobileSheetTop).
   */
  const MOBILE_SHEET_COVER_RATIO = 0.4;
  const MIN_VISIBLE_STRIP_PX = 96;

  const calculatePadding = (md: boolean): mapGl.PaddingOptions => {
    if (md && window.matchMedia(LANDSCAPE_COMPACT_MEDIA).matches) {
      // Phone landscape: the place sheet is a left side panel
      // (min(24rem, 52vw) plus its gutter), not a bottom sheet, so keep pins
      // right of it and use the full height under the search chips.
      const searchBlock = mapContainerEl
        ? Number.parseFloat(
            getComputedStyle(mapContainerEl).getPropertyValue(
              "--search-block-height",
            ),
          )
        : 0;
      return {
        top: Number.isFinite(searchBlock)
          ? Math.min(searchBlock, Math.round(window.innerHeight * 0.4))
          : 0,
        bottom: 0,
        left: Math.round(Math.min(384, window.innerWidth * 0.52)) + 6,
        right: 0,
      };
    }
    if (md) {
      // Centre the pin in the strip between the search bar and the place
      // sheet: half the screen *width* used to leave it under the sheet.
      const searchBlock = mapContainerEl
        ? Number.parseFloat(
            getComputedStyle(mapContainerEl).getPropertyValue(
              "--search-block-height",
            ),
          )
        : 0;
      // Untracked: the camera effects that call this must not re-fly when the
      // sheet changes stop; the effect below re-pads on its own.
      const sheetTop = untrack(() => sidePanelStore.mobileSheetTop);
      const top = Number.isFinite(searchBlock)
        ? // Capped: while the search overlay is open it measures full screen.
          Math.min(searchBlock, Math.round(window.innerHeight * 0.25))
        : 0;
      const covered =
        sheetTop > 0
          ? Math.max(0, Math.round(window.innerHeight - sheetTop))
          : Math.round(window.innerHeight * MOBILE_SHEET_COVER_RATIO);
      return {
        top,
        // A full sheet leaves only a sliver of map: never pad past the point
        // where less than a pin's worth of strip is left to centre in.
        bottom: Math.min(
          covered,
          Math.max(0, window.innerHeight - top - MIN_VISIBLE_STRIP_PX),
        ),
        left: 0,
        right: 0,
      };
    }
    return {
      left: SIDEPANEL_WIDTH,
      bottom: 0,
    };
  };

  function handleZoom() {
    if (!mapStore.mapInstance) return;
    zoomLevel = mapStore.mapInstance.getZoom();
  }

  // Pin labels are HTML, so MapLibre's own label collision never sees them.
  // After the camera settles (or the pin set changes), give each label the
  // first free side of its pin (placeLabels), hiding the ones with none.
  // Hovering a pin still shows its label.
  const LABEL_PRIORITY: [string, number][] = [
    ["building", 1],
    ["dorm", 1],
    ["private", 1],
    ["landmark", 2],
    ["establishment", 3],
    ["office", 4],
    ["organization", 5],
  ];
  /** One place, a few classes or a group is the point: the rest step back. */
  const othersAsDots = $derived(
    classHighlightActive ||
      mapToolsStore.groupOpen ||
      (queryStore.type === "result" &&
        ["building", "room", "dorm", "place", "organization"].includes(
          queryStore.category ?? "",
        )),
  );
  let mapContainerEl = $state<HTMLDivElement | null>(null);
  let declutterFrame = 0;

  function pinPriority(pin: HTMLElement): number {
    if (pin.classList.contains("active")) return 0;
    const tone = LABEL_PRIORITY.find(([name]) => pin.classList.contains(name));
    return tone?.[1] ?? 6;
  }

  const PIN_KINDS: Record<
    string,
    { kind: string; icon: string; glyph: PinGlyphName }
  > = {
    building: { kind: "Class building", icon: "building", glyph: "school" },
    dorm: { kind: "Dorm", icon: "dorm", glyph: "dorm" },
    private: { kind: "Private dorm", icon: "dorm", glyph: "dorm" },
    landmark: { kind: "Landmark", icon: "landmark", glyph: "landmark" },
    establishment: {
      kind: "Food or store",
      icon: "store",
      glyph: "establishment",
    },
    office: { kind: "Office", icon: "office", glyph: "office" },
    organization: {
      kind: "Student org",
      icon: "organization",
      glyph: "organization",
    },
  };
  const pinTone = (pin: HTMLElement) =>
    Object.keys(PIN_KINDS).find((tone) => pin.classList.contains(tone)) ??
    "building";

  /** Pins that speak for the ones standing on them, as last drawn. */
  let pinGroups = new Map<Element, HTMLElement[]>();

  // Pins on top of each other hide all but one, so that one says how many
  // there are, and leads to them.
  function groupStackedPins(root: HTMLElement) {
    pinGroups = new Map();
    // Stops stay on their line.
    const els = [
      ...root.querySelectorAll<HTMLElement>(".map-entity-pin:not(.stop)"),
    ];
    for (const el of els) {
      el.classList.remove("in-group");
      el.removeAttribute("data-count");
      el.removeAttribute("aria-description");
    }
    // As dots, or while pins are being moved, every one shows.
    if (othersAsDots || editChromeActive) return;
    const visible = els.filter((el) => el.getBoundingClientRect().width > 0);
    const groups = groupPins(
      visible.map((el) => ({
        rect: el.getBoundingClientRect(),
        priority: pinPriority(el),
        tone: pinTone(el),
      })),
    );
    for (const [lead, members] of groups) {
      const pin = visible[lead];
      if (!pin) continue;
      const others = members.flatMap((index) => visible[index] ?? []);
      for (const el of others) el.classList.add("in-group");
      pin.dataset.count = String(others.length + 1);
      pin.setAttribute(
        "aria-description",
        `${others.length + 1} places close together`,
      );
      pinGroups.set(pin, [pin, ...others]);
    }
  }

  function openPinGroup(pins: HTMLElement[]) {
    const map = mapStore.mapInstance;
    const [lead] = pins;
    if (!map || !lead) return;
    const box = map.getContainer().getBoundingClientRect();
    const points = pins.map((pin) => {
      const rect = pin.getBoundingClientRect();
      return {
        x: (rect.left + rect.right) / 2 - box.left,
        y: (rect.top + rect.bottom) / 2 - box.top,
      };
    });
    const center = {
      x: points.reduce((sum, { x }) => sum + x, 0) / points.length,
      y: points.reduce((sum, { y }) => sum + y, 0) / points.length,
    };
    const zoom = zoomToSplit(points, map.getZoom());
    if (zoom !== null) {
      map.easeTo({
        center: map.unproject([center.x, center.y]),
        zoom,
        duration: 600,
      });
      return;
    }
    const spot = points[0] ?? center;
    const at = map.unproject([spot.x, spot.y]);
    mapToolsStore.group = {
      places: pins.map((pin, id) => {
        const { kind, icon } = PIN_KINDS[pinTone(pin)] ?? {
          kind: "",
          icon: "pin",
        };
        return {
          id,
          label:
            pin.querySelector(".pin-label")?.firstChild?.textContent?.trim() ??
            "",
          kind,
          icon,
          open: () => {
            pinGroups.delete(pin);
            pin.click();
          },
        };
      }),
      tone: pinTone(lead),
      at: { lat: at.lat, lng: at.lng },
      screen: { x: spot.x + box.left, y: spot.y + box.top },
    };
    mapToolsStore.show("group");
    entityHoverPreviewStore.hideNow();
    if (md.current) {
      map.easeTo({ center: at, padding: calculatePadding(true), duration: 500 });
    }
  }

  // Ahead of the pin's own handler: a counted pin is several places.
  $effect(() => {
    const root = mapContainerEl;
    if (!root) return;
    const onPress = (event: MouseEvent | KeyboardEvent) => {
      if (
        event instanceof KeyboardEvent &&
        event.key !== "Enter" &&
        event.key !== " "
      )
        return;
      const pin = (event.target as Element).closest(".map-entity-pin");
      const pins = pin && pinGroups.get(pin);
      if (!pins) return;
      event.preventDefault();
      event.stopPropagation();
      openPinGroup(pins);
    };
    // One place's card would be misleading over a pin that is several.
    const onPoint = (event: PointerEvent) => {
      if (pinGroups.has(event.target as Element) || mapToolsStore.groupOpen)
        event.stopPropagation();
    };
    root.addEventListener("pointerenter", onPoint, true);
    root.addEventListener("click", onPress, true);
    root.addEventListener("keydown", onPress, true);
    return () => {
      root.removeEventListener("pointerenter", onPoint, true);
      root.removeEventListener("click", onPress, true);
      root.removeEventListener("keydown", onPress, true);
    };
  });

  function declutterPinLabels() {
    const root = mapContainerEl;
    if (!root) return;
    const labels: HTMLElement[] = [];
    const candidates: LabelCandidate[] = [];
    const pins: LabelRect[] = [];
    const anchorClasses = LABEL_ANCHORS.map((a) => `pin-label--${a}`);
    groupStackedPins(root);
    for (const pin of root.querySelectorAll<HTMLElement>(".map-entity-pin")) {
      const label = pin.querySelector<HTMLElement>(".pin-label");
      if (!label) continue;
      label.classList.remove("pin-label--collided", ...anchorClasses);
      const pinRect = pin.getBoundingClientRect();
      if (pinRect.width === 0 || pin.classList.contains("in-group")) continue;
      if (pin.dataset.count) {
        // Its count sticks out on the shoulder; names keep off that too.
        pins.push({
          left: pinRect.left + 16,
          right: pinRect.right + 8,
          top: pinRect.top - 9,
          bottom: pinRect.top + 7,
        });
      }
      // Every pin is an obstacle, labelled or not: a name painted under a
      // neighbouring pin was the desktop overlap.
      pins.push(pinRect);
      if (!label.classList.contains("persistent")) continue;
      const size = label.getBoundingClientRect();
      candidates.push({
        id: labels.push(label) - 1,
        priority: pinPriority(pin),
        width: size.width,
        height: size.height,
        pin: pinRect,
      });
    }
    const chrome = [
      ...document.querySelectorAll(
        ".search-root .map-search-chrome__pill, .search-root .map-filter-chips, .mobile-map-controls, .desktop-map-controls, .bottom-sheet",
      ),
    ].map((el) => el.getBoundingClientRect());
    for (const [id, anchor] of placeLabels(
      candidates,
      pins,
      chrome,
      root.getBoundingClientRect(),
    )) {
      labels[id]?.classList.add(
        anchor === null ? "pin-label--collided" : `pin-label--${anchor}`,
      );
    }
  }

  function scheduleLabelDeclutter() {
    cancelAnimationFrame(declutterFrame);
    declutterFrame = requestAnimationFrame(() => {
      void tick().then(declutterPinLabels);
    });
  }

  $effect(() => {
    const map = mapStore.mapInstance;
    if (!map) return;
    map.on("moveend", scheduleLabelDeclutter);
    return () => {
      map.off("moveend", scheduleLabelDeclutter);
      cancelAnimationFrame(declutterFrame);
    };
  });

  $effect(() => {
    // Re-run when the pin set or which labels show changes without a move.
    void [
      zoomLevel >= LABEL_MIN_ZOOM,
      zoomLevel >= POI_LABEL_MIN_ZOOM,
      filteredBuildings,
      filteredDorms,
      filteredPlaces,
      filteredOrganizations,
      orgPinsVisible,
      queryStore.inputValue,
      queryStore.category,
      sidePanelStore.mobileSheetTop,
      activeRouteStops,
      jeepneyStore.nearStops,
      jeepneyStore.listTab,
      othersAsDots,
      editChromeActive,
    ];
    scheduleLabelDeclutter();
    // The sheet slides for 320ms to its stop; labels under its final edge
    // (it is a blocked rect above) hide once it has settled.
    const settle = setTimeout(scheduleLabelDeclutter, 380);
    return () => clearTimeout(settle);
  });

  // The place sheet reports where its top edge rests once it has measured
  // itself, and again when it moves to another stop. The first fly-to only had
  // an estimate, so re-pad the camera to the real strip above the sheet: the
  // selected pin then sits in the middle of the visible map, not under it.
  $effect(() => {
    const top = sidePanelStore.mobileSheetTop;
    const map = mapStore.mapInstance;
    if (!map || top <= 0 || !md.current || queryStore.category === null) return;
    const apply = () => {
      const want = calculatePadding(true);
      if (Math.abs((want.bottom ?? 0) - map.getPadding().bottom) < 24) return;
      map.easeTo({ padding: want, duration: 280 });
    };
    if (map.isMoving()) {
      map.once("moveend", apply);
      return () => {
        map.off("moveend", apply);
      };
    }
    apply();
  });

  function buildingEditKey(id: number) {
    return `building:${id}`;
  }

  function dormEditKey(id: number) {
    return `dorm:${id}`;
  }

  function eventLocationEditKey(id: number) {
    return `event:${id}:location`;
  }

  function getEditablePosition(
    key: string,
    fallback: EditableVersionedPosition,
  ): EditableVersionedPosition {
    return positionOverrides[key] ?? fallback;
  }

  function getLoadedVersion(version: number | undefined): number {
    return Number.isInteger(version) ? version : 1;
  }

  function isMapEditEnabled() {
    return adminAuthStore.canPublish && mapEditStore.enabled;
  }

  function canDragPin(key: string) {
    if (isMapEditEnabled()) return true;
    return mapProposalStore.allowsKey(key);
  }

  function isMapPinSuggestMode() {
    return mapProposalStore.enabled;
  }

  function handleEditablePinEnter(key: string) {
    if (!canDragPin(key)) return;
    hoveredEditKey = key;
  }

  function handleEditablePinLeave(key: string) {
    if (!canDragPin(key)) return;
    if (hoveredEditKey === key) hoveredEditKey = null;
  }

  function shouldShowEntityHoverPreview() {
    return (
      !mapEditStore.enabled &&
      !mapProposalStore.enabled &&
      !eventPlacementStore.active
    );
  }

  function handlePinPointerEnter(
    preview: EntityHoverPreview,
    pointer: PointerEvent,
    editKey?: string,
  ) {
    if (editKey !== undefined) handleEditablePinEnter(editKey);
    if (!shouldShowEntityHoverPreview()) return;
    if (editKey !== undefined && canDragPin(editKey)) return;
    entityHoverPreviewStore.show(preview, {
      x: pointer.clientX,
      y: pointer.clientY,
    });
  }

  function handlePinPointerLeave(editKey?: string) {
    if (editKey !== undefined) handleEditablePinLeave(editKey);
    if (!shouldShowEntityHoverPreview()) return;
    if (editKey !== undefined && canDragPin(editKey)) return;
    entityHoverPreviewStore.scheduleHide();
  }

  function handleBuildingPinPointerEnter(
    building: BuildingData,
    editKey: string,
    event: PointerEvent,
  ) {
    handlePinPointerEnter(buildingPreviewFromRow(building), event, editKey);
  }

  function handleBuildingPinPointerLeave(editKey: string) {
    handlePinPointerLeave(editKey);
  }

  function handleDormPinPointerEnter(
    dorm: DormData,
    editKey: string,
    event: PointerEvent,
  ) {
    handlePinPointerEnter(dormPreviewFromRow(dorm), event, editKey);
  }

  function handleDormPinPointerLeave(editKey: string) {
    handlePinPointerLeave(editKey);
  }

  function handleEventPinPointerEnter(event: EventData, pointer: PointerEvent) {
    handlePinPointerEnter(eventPreviewFromRow(event), pointer);
  }

  function handleEventPinPointerLeave() {
    handlePinPointerLeave();
  }

  function handleOrganizationPinPointerEnter(
    organization: OrgData,
    pointer: PointerEvent,
  ) {
    handlePinPointerEnter(organizationPreviewFromRow(organization), pointer);
  }

  function handlePlacePinPointerEnter(place: PlaceData, pointer: PointerEvent) {
    handlePinPointerEnter(placePreviewFromRow(place), pointer);
  }

  function handleDetailPinPointerLeave() {
    handlePinPointerLeave();
  }

  function beginMarkerDrag(key: string) {
    if (!canDragPin(key)) return;
    selectedEditKey = key;
    failedEditKey = null;
  }

  function markSaved(key: string) {
    savedEditKey = key;
    setTimeout(() => {
      if (savedEditKey === key) savedEditKey = null;
    }, 1800);
  }

  function setEditStatus(message: string) {
    editStatusMessage = message;
    setTimeout(() => {
      if (editStatusMessage === message) editStatusMessage = null;
    }, 3500);
  }

  function setLocalPosition(
    type: EditableEntityType,
    id: number,
    coords: EditableVersionedPosition,
  ) {
    const key = type === "building" ? buildingEditKey(id) : dormEditKey(id);
    positionOverrides = { ...positionOverrides, [key]: coords };

    if (type === "building") {
      const building = buildings.find((b) => b.id === id);
      if (building) {
        building.lat = coords.lat;
        building.lon = coords.lon;
        building.version = coords.version;
      }
      return;
    }

    const dorm = dorms.find((d) => d.id === id);
    if (dorm) {
      dorm.lat = coords.lat;
      dorm.lon = coords.lon;
      dorm.version = coords.version;
    }
  }

  function clearEventLocationOverride(eventId: number) {
    const key = eventLocationEditKey(eventId);
    if (!(key in eventLocationOverrides)) return;
    const next = { ...eventLocationOverrides };
    delete next[key];
    eventLocationOverrides = next;
  }

  function setLocalEvent(updated: EventData) {
    appActions.replaceEvent(updated);

    const key = eventLocationEditKey(updated.id);
    const editable = getEditableEventLocation(updated);
    if (editable && isAnchoredEventLocation(editable)) {
      clearEventLocationOverride(updated.id);
      return;
    }

    const coords = editable ? getResolvedEventLocationCoords(editable) : null;
    if (coords) {
      eventLocationOverrides = { ...eventLocationOverrides, [key]: coords };
    } else {
      clearEventLocationOverride(updated.id);
    }
  }

  function getResolvedEventLocationCoords(
    location: EventData["locations"][number],
  ): EditableCoords | null {
    if (location.resolvedLat === null || location.resolvedLon === null) {
      return null;
    }
    return {
      lat: location.resolvedLat,
      lon: location.resolvedLon,
    };
  }

  function serializeEventLocation(
    location: EventData["locations"][number],
    overrides: Partial<EventData["locations"][number]> = {},
  ): EventLocationWriteValue {
    return {
      id: location.id,
      anchorType: overrides.anchorType ?? location.anchorType,
      buildingId:
        overrides.buildingId !== undefined
          ? overrides.buildingId
          : location.buildingId,
      dormId:
        overrides.dormId !== undefined ? overrides.dormId : location.dormId,
      label: overrides.label ?? location.label,
      lat: overrides.lat !== undefined ? overrides.lat : location.lat,
      lon: overrides.lon !== undefined ? overrides.lon : location.lon,
      highlightPriority:
        overrides.highlightPriority ?? location.highlightPriority,
      sortOrder: overrides.sortOrder ?? location.sortOrder,
      isPrimary: overrides.isPrimary ?? location.isPrimary,
    };
  }

  function buildEventLocationDragUpdate(
    event: EventData,
    targetLocation: EventData["locations"][number],
    coords: EditableCoords,
  ): EventLocationWriteValue[] {
    return event.locations.map((location) =>
      location.id === targetLocation.id
        ? serializeEventLocation(location, {
            anchorType: "custom",
            buildingId: null,
            dormId: null,
            label: location.label || "Event marker",
            lat: coords.lat,
            lon: coords.lon,
            isPrimary: true,
          })
        : serializeEventLocation(location, { isPrimary: false }),
    );
  }

  function recordMove(move: EditMove) {
    const next = recordMapMove(undoStack, move);
    undoStack = next.undoStack;
    redoStack = next.redoStack;
  }

  async function saveBuildingPosition(
    id: number,
    name: string,
    previous: EditableVersionedPosition,
    current: { lat: number; lon: number },
    version: number,
  ): Promise<void> {
    const key = buildingEditKey(id);
    savingEditKey = key;
    failedEditKey = null;

    try {
      const updated = await patchPosition("building", id, current, version);
      setLocalPosition("building", id, updated);
      recordMove({
        kind: "entity",
        entityType: "building",
        id,
        name,
        key,
        previous,
        current,
        version: updated.version,
      });
      markSaved(key);
      setEditStatus(`${name} saved. You can undo this move.`);
    } catch (error) {
      failedEditKey = key;
      if (error instanceof ClientEditConflictError) {
        if (error.latest) {
          setLocalPosition("building", id, error.latest);
        } else {
          setLocalPosition("building", id, previous);
        }
        toastStore.show(editErrorMessage(name, error.message, error), "error");
        return;
      }
      setLocalPosition("building", id, previous);
      toastStore.show(
        editErrorMessage(name, "Couldn't save the building position.", error),
        "error",
      );
    } finally {
      if (savingEditKey === key) savingEditKey = null;
      if (selectedEditKey === key) selectedEditKey = null;
    }
  }

  async function saveDormPosition(
    id: number,
    name: string,
    previous: EditableVersionedPosition,
    current: { lat: number; lon: number },
    version: number,
  ): Promise<void> {
    const key = dormEditKey(id);
    savingEditKey = key;
    failedEditKey = null;

    try {
      const updated = await patchPosition("dorm", id, current, version);
      setLocalPosition("dorm", id, updated);
      recordMove({
        kind: "entity",
        entityType: "dorm",
        id,
        name,
        key,
        previous,
        current,
        version: updated.version,
      });
      markSaved(key);
      setEditStatus(`${name} saved. You can undo this move.`);
    } catch (error) {
      failedEditKey = key;
      if (error instanceof ClientEditConflictError) {
        if (error.latest) {
          setLocalPosition("dorm", id, error.latest);
        } else {
          setLocalPosition("dorm", id, previous);
        }
        toastStore.show(editErrorMessage(name, error.message, error), "error");
        return;
      }
      setLocalPosition("dorm", id, previous);
      toastStore.show(
        editErrorMessage(name, "Couldn't save the dorm position.", error),
        "error",
      );
    } finally {
      if (savingEditKey === key) savingEditKey = null;
      if (selectedEditKey === key) selectedEditKey = null;
    }
  }

  async function saveEventLocationPosition(
    event: EventData,
    location: EventData["locations"][number],
    current: EditableCoords,
  ): Promise<void> {
    const key = eventLocationEditKey(event.id);
    const previous = getResolvedEventLocationCoords(location);
    if (!previous) return;
    const previousEvent = {
      ...event,
      locations: event.locations.map((eventLocation) => ({
        ...eventLocation,
      })),
    };
    const previousLocations = event.locations.map((eventLocation) =>
      serializeEventLocation(eventLocation),
    );
    const currentLocations = buildEventLocationDragUpdate(
      event,
      location,
      current,
    );
    savingEditKey = key;
    failedEditKey = null;

    try {
      const updated = await patchEventLocations(event, currentLocations);
      setLocalEvent(updated);
      recordMove({
        kind: "eventLocation",
        eventId: event.id,
        locationId: location.id,
        name: updated.title,
        key,
        previous,
        current,
        previousLocations,
        currentLocations,
        version: updated.version,
      });
      markSaved(key);
      setEditStatus(`${updated.title} location saved. You can undo this move.`);
    } catch (error) {
      failedEditKey = key;
      if (error instanceof ClientEventConflictError) {
        if (error.latest) setLocalEvent(error.latest);
        else setLocalEvent(previousEvent);
        toastStore.show(
          editErrorMessage(event.title, error.message, error),
          "error",
        );
        return;
      }
      setLocalEvent(previousEvent);
      toastStore.show(
        editErrorMessage(event.title, "Couldn't save the event location.", error),
        "error",
      );
    } finally {
      if (savingEditKey === key) savingEditKey = null;
      if (selectedEditKey === key) selectedEditKey = null;
    }
  }

  async function submitSuggestedPinMove(input: {
    key: string;
    pinType: "building" | "dorm" | "event";
    entityId: number;
    entityLabel: string;
    baseVersion: number;
    lat: number;
    lon: number;
    previous: EditableVersionedPosition | EditableCoords;
    rollback: () => void;
    eventLocations?: unknown[];
  }) {
    savingEditKey = input.key;
    failedEditKey = null;
    try {
      const result = await submitPinPositionProposal({
        pinType: input.pinType,
        entityId: input.entityId,
        baseVersion: input.baseVersion,
        lat: input.lat,
        lon: input.lon,
        entityLabel: input.entityLabel,
        submitterName: resolveSubmitterName({
          displayName: adminAuthStore.displayName,
          username: adminAuthStore.username,
          draftName: mapProposalStore.submitterName,
        }),
        proposalId: mapProposalStore.proposalId,
        eventLocations: input.eventLocations,
      });
      if (!result.ok) {
        failedEditKey = input.key;
        input.rollback();
        toastStore.show(
          result.error ??
            `${input.entityLabel} pin suggestion couldn't be submitted.`,
          "error",
        );
        return;
      }
      markSaved(input.key);
      mapProposalStore.disable();
      toastStore.show(
        `Pin move for ${input.entityLabel} submitted for review.`,
        "success",
      );
    } finally {
      if (savingEditKey === input.key) savingEditKey = null;
      if (selectedEditKey === input.key) selectedEditKey = null;
    }
  }

  async function handleBuildingDragEnd(
    e: { marker: mapGl.Marker },
    id: number,
    name: string,
    previous: EditableVersionedPosition,
  ) {
    const lngLat = e.marker.getLngLat();
    const coords = { lat: lngLat.lat, lon: lngLat.lng };
    const key = buildingEditKey(id);
    if (mapProposalStore.allowsKey(key)) {
      await submitSuggestedPinMove({
        key,
        pinType: "building",
        entityId: id,
        entityLabel: name,
        baseVersion: previous.version,
        lat: coords.lat,
        lon: coords.lon,
        previous,
        rollback: () => setLocalPosition("building", id, previous),
      });
      return;
    }
    if (!isMapEditEnabled()) return;
    await saveBuildingPosition(id, name, previous, coords, previous.version);
  }

  async function handleDormDragEnd(
    e: { marker: mapGl.Marker },
    id: number,
    name: string,
    previous: EditableVersionedPosition,
  ) {
    const lngLat = e.marker.getLngLat();
    const coords = { lat: lngLat.lat, lon: lngLat.lng };
    const key = dormEditKey(id);
    if (mapProposalStore.allowsKey(key)) {
      await submitSuggestedPinMove({
        key,
        pinType: "dorm",
        entityId: id,
        entityLabel: name,
        baseVersion: previous.version,
        lat: coords.lat,
        lon: coords.lon,
        previous,
        rollback: () => setLocalPosition("dorm", id, previous),
      });
      return;
    }
    if (!isMapEditEnabled()) return;
    await saveDormPosition(id, name, previous, coords, previous.version);
  }

  async function handleEventLocationDragEnd(
    e: { marker: mapGl.Marker },
    event: EventData,
    location: EventData["locations"][number],
  ) {
    const lngLat = e.marker.getLngLat();
    const coords = { lat: lngLat.lat, lon: lngLat.lng };
    const key = eventLocationEditKey(event.id);
    if (mapProposalStore.allowsKey(key)) {
      const previous = getResolvedEventLocationCoords(location);
      await submitSuggestedPinMove({
        key,
        pinType: "event",
        entityId: event.id,
        entityLabel: event.title,
        baseVersion: event.version,
        lat: coords.lat,
        lon: coords.lon,
        previous: previous ?? coords,
        rollback: () => {
          if (previous) {
            eventLocationOverrides = {
              ...eventLocationOverrides,
              [key]: previous,
            };
          } else {
            clearEventLocationOverride(event.id);
          }
        },
        eventLocations: buildEventLocationDragUpdate(event, location, coords),
      });
      return;
    }
    if (!isMapEditEnabled()) return;
    await saveEventLocationPosition(event, location, coords);
  }

  async function applyRecordedMove(
    move: EditMove,
    direction: "undo" | "redo",
  ): Promise<number> {
    if (move.kind === "entity") {
      const updated = await patchPosition(
        move.entityType,
        move.id,
        direction === "undo" ? move.previous : move.current,
        move.version,
      );
      setLocalPosition(move.entityType, move.id, updated);
      return updated.version;
    }

    const event = events.find((event) => event.id === move.eventId);
    if (!event) throw new Error(`${move.name} is no longer loaded.`);

    const updated = await patchEventLocations(
      event,
      direction === "undo" ? move.previousLocations : move.currentLocations,
      move.version,
    );
    setLocalEvent(updated);
    return updated.version;
  }

  function handleRecordedMoveError(
    move: EditMove,
    error: unknown,
    fallback: string,
  ) {
    failedEditKey = move.key;
    if (move.kind === "entity" && error instanceof ClientEditConflictError) {
      if (error.latest) {
        setLocalPosition(move.entityType, move.id, error.latest);
      }
      toastStore.show(error.message, "error");
      return;
    }

    if (
      move.kind === "eventLocation" &&
      error instanceof ClientEventConflictError
    ) {
      if (error.latest) setLocalEvent(error.latest);
      toastStore.show(error.message, "error");
      return;
    }

    toastStore.show(error instanceof Error ? error.message : fallback, "error");
  }

  async function undoLastMove() {
    if (!undoMove || !isMapEditEnabled()) return;

    const move = undoMove;
    undoingEditKey = move.key;
    savingEditKey = move.key;
    failedEditKey = null;

    try {
      const version = await applyRecordedMove(move, "undo");
      markSaved(move.key);
      setEditStatus(`Move for ${move.name} undone.`);
      const next = completeMapMoveUndo(undoStack, redoStack, move, version);
      undoStack = next.undoStack;
      redoStack = next.redoStack;
    } catch (error) {
      handleRecordedMoveError(move, error, "Couldn't undo the last move.");
    } finally {
      if (savingEditKey === move.key) savingEditKey = null;
      if (undoingEditKey === move.key) undoingEditKey = null;
    }
  }

  async function redoMoveBranch() {
    if (!redoMove || !isMapEditEnabled()) return;

    const move = redoMove;
    undoingEditKey = move.key;
    savingEditKey = move.key;
    failedEditKey = null;

    try {
      const version = await applyRecordedMove(move, "redo");
      markSaved(move.key);
      setEditStatus(`Move for ${move.name} redone.`);
      const next = completeMapMoveRedo(undoStack, redoStack, move, version);
      undoStack = next.undoStack;
      redoStack = next.redoStack;
    } catch (error) {
      handleRecordedMoveError(move, error, "Couldn't redo the move.");
    } finally {
      if (savingEditKey === move.key) savingEditKey = null;
      if (undoingEditKey === move.key) undoingEditKey = null;
    }
  }

  function handleMapEditKeydown(e: KeyboardEvent) {
    if (!isMapEditEnabled()) return;
    const action = getMapEditShortcutAction(e);
    if (!action) return;

    e.preventDefault();
    if (action === "undo") undoLastMove();
    else redoMoveBranch();
  }

  $effect(() => {
    if (typeof navigator === "undefined") return;
    undoShortcutLabel = /Mac|iPhone|iPad|iPod/.test(navigator.platform)
      ? "Cmd+Z"
      : "Ctrl+Z";
  });

  $effect(() => {
    const map = mapStore.mapInstance;
    if (!map) return;

    // Applies once the style's layers exist and whenever basemap layers are
    // (re)added; see syncBasemapPalette for why "load" alone missed deep links.
    const palette = syncBasemapPalette(map, getResolvedTheme);
    // Dark mode swaps the basemap palette live (Settings or the OS switch).
    const offTheme = onThemeChange(palette.sync);
    return () => {
      palette.stop();
      offTheme();
    };
  });

  $effect(() => {
    const map = mapStore.mapInstance;
    const satellite = mapViewStore.satellite;
    const historicalTileUrl = mapViewStore.waybackSnapshot?.tileUrl;
    if (!map) return;

    let cancelled = false;
    const applySatellite = () => {
      if (!cancelled) syncSatelliteLayer(map, satellite, historicalTileUrl);
    };
    if (map.isStyleLoaded()) {
      applySatellite();
    } else {
      map.once("load", applySatellite);
    }
    return () => {
      cancelled = true;
    };
  });

  $effect(() => {
    if (mapStore.mapInstance) {
      const map = mapStore.mapInstance;
      const handleMapError = (event: mapGl.ErrorEvent) => {
        if (!terrainStore.enabled || !sourceErrorMatchesTerrain(event)) return;
        failTerrain(map, TERRAIN_TILE_FAILURE_MESSAGE);
      };
      // Sync once on bind — zoomLevel starts at 0, and pin/label zoom gates
      // must reflect the real camera before the first zoom event fires.
      handleZoom();
      map.on("zoom", handleZoom);
      map.on("error", handleMapError);
      return () => {
        map.off("zoom", handleZoom);
        map.off("error", handleMapError);
      };
    }
  });

  $effect(() => {
    const map = mapStore.mapInstance;
    const enabled = terrainStore.enabled;
    const exaggeration = terrainStore.exaggeration;
    if (!map) return;

    let cancelled = false;
    const apply = () => {
      if (cancelled) return;

      if (!enabled) {
        const shouldRestoreFlatCamera = terrainModeWasEnabled;
        disableTerrain(map);
        terrainModeWasEnabled = false;
        if (shouldRestoreFlatCamera) restoreFlatMapCamera(map);
        return;
      }

      if (typeof navigator !== "undefined" && !navigator.onLine) {
        failTerrain(map, TERRAIN_UNAVAILABLE_OFFLINE_MESSAGE);
        return;
      }

      try {
        terrainStore.markLoading();
        ensureTerrainRendering(map);
        map.setTerrain({ source: TERRAIN_SOURCE_ID, exaggeration });
        setTerrainHillshadeVisible(map, true);
        syncBuildingLayersForDimension(map, isMap2DPitch(map.getPitch()), true);
        if (!terrainModeWasEnabled) {
          flyToCamera(map, TERRAIN_CAMERA);
        }
        terrainModeWasEnabled = true;
        terrainStore.markActive();
      } catch (error) {
        console.warn("Terrain setup failed", error);
        failTerrain(map, TERRAIN_TILE_FAILURE_MESSAGE);
      }
    };

    if (map.isStyleLoaded()) {
      apply();
    } else {
      map.once("load", apply);
    }

    return () => {
      cancelled = true;
    };
  });

  $effect(() => {
    const map = mapStore.mapInstance;
    const terrainEnabled = terrainStore.enabled;
    if (!map) return;

    let cancelled = false;
    const applyDimensionLayers = () => {
      if (cancelled) return;
      syncBuildingLayersForDimension(
        map,
        isMap2DPitch(map.getPitch()),
        terrainEnabled,
      );
    };

    if (map.isStyleLoaded()) {
      applyDimensionLayers();
    } else {
      map.once("load", applyDimensionLayers);
    }

    map.on("pitch", applyDimensionLayers);
    map.on("moveend", applyDimensionLayers);

    return () => {
      cancelled = true;
      map.off("pitch", applyDimensionLayers);
      map.off("moveend", applyDimensionLayers);
    };
  });

  // svelte-maplibre only passes maxBounds at map construction; keep the live
  // instance in sync when bounds constants change (HMR) or terrain toggles.
  $effect(() => {
    const map = mapStore.mapInstance;
    const terrainEnabled = terrainStore.enabled;
    if (!map) return;

    const bounds = terrainEnabled
      ? TERRAIN_MAX_BOUNDS
      : MAP_REGION_MAX_BOUNDS;

    const applyBounds = () => {
      map.setMaxBounds(bounds);
    };

    if (map.isStyleLoaded()) {
      applyBounds();
    } else {
      map.once("load", applyBounds);
    }
  });

  $effect(() => {
    const map = mapStore.mapInstance;
    const resetNonce = terrainStore.resetNonce;
    if (!map || !terrainStore.enabled || resetNonce === 0) return;

    flyToCamera(map, TERRAIN_CAMERA);
  });

  $effect(() => {
    if (mapStore.mapInstance && !directions) {
      const initDirections = () => {
        if (!directions && mapStore.mapInstance) {
          directions = new MapLibreGlDirections(mapStore.mapInstance, {
            api: "https://routing.openstreetmap.de/routed-foot/route/v1",
            profile: "foot",
          });
          // Walking totals for the routed day (#839): the OSRM response the
          // map already fetched carries per-leg distance/duration.
          directions.on("fetchroutesend", (event) => {
            const legs = event.data?.directions?.routes?.[0]?.legs;
            scheduleRouteStore.setRouteTotals(legs ? sumRouteLegs(legs) : null);
          });
        }
      };

      if (mapStore.mapInstance.isStyleLoaded()) {
        initDirections();
      } else {
        mapStore.mapInstance.once("load", initDirections);
      }
    }
  });

  /**
   * Follow camera for navigation (#966): a tilted, heading-up view locked to
   * the rider, like GMaps navigation. A manual pan releases the lock rather
   * than fighting the user for the camera; the bar's re-centre button takes
   * it back.
   */
  const NAV_ZOOM = 18;
  /** Plain let: edge detector for nav exit; must not be $state or it loops. */
  let wasNavigating = false;

  $effect(() => {
    const map = mapStore.mapInstance;
    if (!map || !directionsStore.navigating) return;

    const onUserPan = (event: { originalEvent?: unknown }) => {
      // Only a real gesture releases the lock; our own easeTo has no
      // originalEvent, so the camera does not fight itself.
      if (event.originalEvent) directionsStore.releaseCamera();
    };
    map.on("dragstart", onUserPan);
    map.on("rotatestart", onUserPan);
    map.on("zoomstart", onUserPan);
    return () => {
      map.off("dragstart", onUserPan);
      map.off("rotatestart", onUserPan);
      map.off("zoomstart", onUserPan);
    };
  });

  $effect(() => {
    const map = mapStore.mapInstance;
    const coords = locationStore.coords;
    if (
      !map ||
      !directionsStore.navigating ||
      !directionsStore.cameraFollowing ||
      !coords
    ) {
      return;
    }

    // rAF: easeTo fires zoom/move handlers sync; keep those state writes out
    // of this reactive flush (same guard as jeepney stop flyTo).
    const bearing = locationStore.bearing ?? map.getBearing();
    const frame = requestAnimationFrame(() => {
      map.easeTo({
        center: coords,
        zoom: NAV_ZOOM,
        pitch: 0,
        // Hold the current bearing when the device gives no heading, rather
        // than snapping north-up mid-walk.
        bearing,
        duration: 900,
        essential: true,
      });
    });
    return () => cancelAnimationFrame(frame);
  });

  /**
   * After follow-mode ends, flatten north-up. Must NOT run on every boot:
   * calling easeTo from this
   * effect while !navigating re-entered via zoom handlers →
   * effect_update_depth_exceeded (blank crash card).
   */
  $effect(() => {
    const map = mapStore.mapInstance;
    const navigating = directionsStore.navigating;
    const leavingNav = wasNavigating && !navigating;
    wasNavigating = navigating;

    if (!map || !leavingNav) return;
    if (untrack(() => terrainStore.enabled)) return; // terrain owns the camera

    const frame = requestAnimationFrame(() => {
      map.easeTo({ pitch: 0, bearing: 0, duration: 600 });
    });
    return () => cancelAnimationFrame(frame);
  });

  /**
   * Draw the selected multi-modal journey (#966) while the directions modal
   * (or follow mode) is open. Same readiness gate as jeepney routes:
   * isStyleLoaded() is false during repaints and "load" fires once, so those
   * gates deadlock and the polyline never appears.
   */
  $effect(() => {
    const map = mapStore.mapInstance;
    if (!map) return;

    // Track the fields the selected getter reads so replan/select re-draws.
    void directionsStore.journeys;
    void directionsStore.selectedId;
    const journey = directionsStore.selected;

    if (!journey || !directionsStore.active) {
      // Clear immediately — never queue clears on styledata (wipes a later draw).
      try {
        clearJourneyLayers(map);
      } catch {
        // Style not ready; nothing drawn yet.
      }
      return;
    }

    // Other options stay on the map in grey while choosing, as in GMaps;
    // navigation shows only the route being followed.
    const alternatives = directionsStore.navigating
      ? []
      : directionsStore.journeys.filter((other) => other.id !== journey.id);

    const draw = () => {
      ensureJourneyLayers(map);
      ensureJourneyAltLayers(map);
      applyJourneyPaint(map, journey.kind === "transit");
      (
        map.getSource(JOURNEY_ALT_SOURCE_ID) as mapGl.GeoJSONSource | undefined
      )?.setData({
        type: "FeatureCollection",
        features: alternatives.flatMap((other) =>
          other.legs
            .filter((leg) => leg.coordinates.length >= 2)
            .map((leg) => ({
              type: "Feature" as const,
              geometry: {
                type: "LineString" as const,
                coordinates: leg.coordinates,
              },
              properties: { journeyId: other.id },
            })),
        ),
      });
      const source = map.getSource(JOURNEY_SOURCE_ID) as
        | mapGl.GeoJSONSource
        | undefined;
      source?.setData({
        type: "FeatureCollection",
        features: journey.legs
          .filter((leg) => leg.coordinates.length >= 2)
          .map((leg) => ({
            type: "Feature" as const,
            geometry: {
              type: "LineString" as const,
              coordinates: leg.coordinates,
            },
            properties: {
              kind: leg.kind,
              color: leg.kind === "ride" ? leg.color : null,
            },
          })),
      });
    };

    const tryDraw = () => {
      try {
        draw();
        return true;
      } catch (error) {
        console.warn("journey draw failed; retrying on styledata", error);
        return false;
      }
    };

    if (tryDraw()) return;
    const onStyleData = () => {
      if (tryDraw()) map.off("styledata", onStyleData);
    };
    map.on("styledata", onStyleData);
    return () => {
      map.off("styledata", onStyleData);
    };
  });

  $effect(() => {
    if (!directions) return;

    // Multi-modal Get directions owns the drawn journey; keep OSRM clear while
    // that session is open. Schedule-day routes still use routeWaypoints.
    // Do not revive OSRM from locationStore.destination — that leftover used
    // to redraw the foot polyline after the directions modal closed (#966).
    if (directionsStore.active) {
      directions.clear();
      return;
    }

    const waypoints = locationStore.routeWaypoints;
    if (waypoints && waypoints.length >= 2) {
      directions.setWaypoints(waypoints);
      const map = mapStore.mapInstance;
      if (map) {
        const bounds = new mapGl.LngLatBounds();
        for (const point of waypoints) {
          bounds.extend(point);
        }
        map.fitBounds(bounds, {
          padding: { top: 80, bottom: 80, left: 80, right: 80 },
          duration: 1200,
          maxZoom: 18,
        });
      }
    } else {
      directions.clear();
    }
  });

  $effect(() => {
    const map = mapStore.mapInstance;
    const index = scheduleRouteStore.focusedStopIndex;
    const stop =
      index === null ? null : (scheduleRouteStore.dayStops[index] ?? null);
    if (!map || !stop?.coords) return;

    map.easeTo({
      center: stop.coords,
      zoom: Math.max(map.getZoom(), 17),
      duration: 650,
    });
  });

  $effect(() => {
    if (!adminAuthStore.canPublish && mapEditStore.enabled) {
      mapEditStore.close();
    }
    if (!mapEditStore.enabled) {
      hoveredEditKey = null;
      selectedEditKey = null;
    }
  });

  $effect(() => {
    const map = mapStore.mapInstance;
    if (!map || !additionProposalStore.pinPickActive) return;

    const canvas = map.getCanvas();
    const previousCursor = canvas.style.cursor;
    canvas.style.cursor = "crosshair";
    const handlePinPick = (event: mapGl.MapMouseEvent) => {
      additionProposalStore.deliverMapPin(event.lngLat.lat, event.lngLat.lng);
    };

    map.on("click", handlePinPick);
    return () => {
      map.off("click", handlePinPick);
      if (canvas.style.cursor === "crosshair") {
        canvas.style.cursor = previousCursor;
      }
    };
  });

  $effect(() => {
    const map = mapStore.mapInstance;
    const pin = additionProposalStore.draftPin;
    if (!map || !pin) return;

    // Defer the camera move out of the reactive flush: easeTo fires zoom/move
    // handlers synchronously, and their state writes inside this flush can
    // chain into effect_update_depth_exceeded, which kills the whole Svelte
    // scheduler (app looks frozen, hover still works). Same guard as the
    // jeepney stop-focus flyTo effect below.
    const padding = calculatePadding(untrack(() => md.current));
    const frame = requestAnimationFrame(() => {
      map.easeTo({
        center: [pin.lon, pin.lat],
        zoom: Math.max(map.getZoom(), 17),
        duration: 650,
        padding,
      });
    });
    return () => cancelAnimationFrame(frame);
  });

  $effect(() => {
    const map = mapStore.mapInstance;
    if (!map || !eventPlacementStore.active) return;

    const canvas = map.getCanvas();
    const previousCursor = canvas.style.cursor;
    canvas.style.cursor = "crosshair";
    const handlePlacementClick = (event: mapGl.MapMouseEvent) => {
      void placeEventAtMapPoint({
        lat: event.lngLat.lat,
        lon: event.lngLat.lng,
      });
    };

    map.on("click", handlePlacementClick);
    return () => {
      map.off("click", handlePlacementClick);
      if (canvas.style.cursor === "crosshair") {
        canvas.style.cursor = previousCursor;
      }
    };
  });

  // Tap a grey alternative to choose it (#966). A pending start/end pick
  // wins: that tap is meant to drop a pin.
  $effect(() => {
    const map = mapStore.mapInstance;
    if (!map || !directionsStore.active || directionsStore.navigating) return;

    const canvas = map.getCanvas();
    // Plain listeners, not layer-delegated ones: those query a layer that
    // does not exist until the first draw and error on every mouse move.
    const hitJourneyId = (event: mapGl.MapMouseEvent): string | null => {
      if (!map.getLayer(JOURNEY_ALT_HIT_ID)) return null;
      const id = map.queryRenderedFeatures(event.point, {
        layers: [JOURNEY_ALT_HIT_ID],
      })[0]?.properties?.journeyId;
      return typeof id === "string" ? id : null;
    };
    const choose = (event: mapGl.MapMouseEvent) => {
      if (directionsStore.picking || directionsStore.addingStop) return;
      const id = hitJourneyId(event);
      if (id) directionsStore.select(id);
    };
    let pointing = false;
    const hover = (event: mapGl.MapMouseEvent) => {
      if (directionsStore.picking) return;
      const over = hitJourneyId(event) !== null;
      if (over === pointing) return;
      pointing = over;
      canvas.style.cursor = over ? "pointer" : "";
    };
    map.on("click", choose);
    map.on("mousemove", hover);
    return () => {
      map.off("click", choose);
      map.off("mousemove", hover);
      if (pointing) canvas.style.cursor = "";
    };
  });

  // While the rider is choosing a start or end point, a tap on bare map
  // drops a pin there. Pin taps land on their DOM marker, not the canvas, and
  // already route through tryAddDirectionsStop with the place name.
  $effect(() => {
    const map = mapStore.mapInstance;
    if (!map || !directionsStore.picking) return;

    const canvas = map.getCanvas();
    const previousCursor = canvas.style.cursor;
    canvas.style.cursor = "crosshair";
    const handlePickClick = (event: mapGl.MapMouseEvent) => {
      if (directionsStore.pickingOnMap) return; // the fixed pin decides
      if (event.originalEvent.target !== canvas) return;
      directionsStore.takePick({
        lat: event.lngLat.lat,
        lng: event.lngLat.lng,
        label: "Dropped pin",
        dropped: true,
      });
    };

    map.on("click", handlePickClick);
    return () => {
      map.off("click", handlePickClick);
      if (canvas.style.cursor === "crosshair") {
        canvas.style.cursor = previousCursor;
      }
    };
  });

  /** The place a tap lands on, when it is clearly one. */
  const placeAt = (lat: number, lng: number) =>
    nameOfSpot(data(), { lat, lng }, 40);

  // A dropped pin, or the place a suggestion is about, comes into the strip
  // of map its sheet leaves open.
  $effect(() => {
    const map = mapStore.mapInstance;
    const at =
      droppedPinStore.at ??
      (contributeStore.fromHub ? contributeStore.target?.at : undefined);
    if (!map || !at) return;
    const frame = requestAnimationFrame(() =>
      map.easeTo({
        center: [at.lng, at.lat],
        padding: calculatePadding(untrack(() => md.current)),
        duration: 500,
      }),
    );
    return () => cancelAnimationFrame(frame);
  });

  // #847: walking time. While it waits for a start, the next tap is it.
  $effect(() => {
    const map = mapStore.mapInstance;
    if (!map || !travelTimeStore.active || !travelTimeStore.choosing) return;
    const canvas = map.getCanvas();
    canvas.style.cursor = "crosshair";
    const pick = ({ lngLat }: mapGl.MapMouseEvent) => {
      travelTimeStore.setOrigin(
        lngLat.lat,
        lngLat.lng,
        placeAt(lngLat.lat, lngLat.lng),
      );
    };
    map.on("click", pick);
    return () => {
      map.off("click", pick);
      canvas.style.cursor = "";
    };
  });

  // One run over the path network gives the time to every building and dorm,
  // and the areas. The graph is a lazy chunk, loaded on first use.
  let reach = $state.raw<{ graph: TravelGraph; seconds: Float64Array } | null>(
    null,
  );
  $effect(() => {
    const origin = travelTimeStore.origin;
    void travelTimeStore.attempt;
    const places = { buildings, dorms };
    reach = null;
    if (!origin) return;
    let cancelled = false;
    travelTimeStore.status = "loading";
    loadTravelGraph()
      .then((graph) => {
        if (cancelled) return;
        const start = nearestNodeIndex(graph, origin.lat, origin.lng);
        const gap = distanceMeters(
          { lat: origin.lat, lon: origin.lng },
          { lat: graph.lat[start] ?? 0, lon: graph.lng[start] ?? 0 },
        );
        if (gap > ENDPOINT_SNAP_TOLERANCE_METERS) {
          travelTimeStore.status = "outside";
          travelTimeStore.reached = [];
          return;
        }
        const { seconds } = dijkstra(graph, start, "walk");
        const place = (
          kind: "building" | "dorm",
          name: string,
          lat: number | null,
          lng: number | null,
        ) => {
          if (lat === null || lng === null) return [];
          const time = seconds[nearestNodeIndex(graph, lat, lng)];
          if (time === undefined || time > Math.max(...WALK_LIMITS) * 60) {
            return [];
          }
          const minutes = Math.max(1, Math.round(time / 60));
          return [{ kind, name, lat, lng, minutes }];
        };
        travelTimeStore.reached = [
          ...places.buildings.flatMap((row) =>
            place("building", row.buildingName, row.lat, row.lon),
          ),
          ...places.dorms.flatMap((row) =>
            place("dorm", row.dormName, row.lat, row.lon),
          ),
        ].sort((a, b) => a.minutes - b.minutes || a.name.localeCompare(b.name));
        reach = { graph, seconds };
        travelTimeStore.status = "ready";
      })
      .catch((error) => {
        console.warn("walking-time graph load failed", error);
        if (!cancelled) travelTimeStore.status = "error";
      });
    return () => {
      cancelled = true;
    };
  });

  $effect(() => {
    const map = mapStore.mapInstance;
    const origin = travelTimeStore.origin;
    const limit = travelTimeStore.limit;
    const found = reach;
    if (!map) return;
    if (!found || !origin) {
      // Clear now, never on "load" or "styledata" (see the jeepney note below).
      try {
        clearReach(map);
      } catch {
        // Style not ready yet, so nothing was drawn.
      }
      return;
    }
    const picture = reachImage(
      found.graph,
      found.seconds,
      origin,
      WALK_LIMITS.filter((minutes) => minutes <= limit),
    );
    if (!picture) return;
    const tryDraw = () => {
      try {
        clearReach(map);
        map.addSource(REACH_SOURCE_ID, { type: "image", ...picture });
        map.addLayer({
          id: REACH_SOURCE_ID,
          type: "raster",
          source: REACH_SOURCE_ID,
          paint: { "raster-fade-duration": 0 },
        });
        return true;
      } catch {
        return false;
      }
    };
    const radius = limit * 60 * (WALK_KPH / 3.6) * 0.8;
    const latSpan = radius / 111_320;
    const lngSpan = latSpan / Math.cos((origin.lat * Math.PI) / 180);
    const frame = requestAnimationFrame(() =>
      map.fitBounds(
        [
          [origin.lng - lngSpan, origin.lat - latSpan],
          [origin.lng + lngSpan, origin.lat + latSpan],
        ],
        { padding: toolPadding(map), duration: 900 },
      ),
    );
    if (tryDraw()) return () => cancelAnimationFrame(frame);
    const onStyleData = () => {
      if (tryDraw()) map.off("styledata", onStyleData);
    };
    map.on("styledata", onStyleData);
    return () => {
      cancelAnimationFrame(frame);
      map.off("styledata", onStyleData);
    };
  });

  /** What the tool's own panel leaves of the map. */
  function toolPadding(map: mapGl.MapLibreMap): mapGl.PaddingOptions {
    const panel = document
      .querySelector("#map-tools-panel")
      ?.getBoundingClientRect();
    const gap = 16;
    return paddingForFit(map, {
      top: md.current ? 64 : 80,
      right: gap,
      bottom: gap + (md.current && panel ? window.innerHeight - panel.top : 0),
      left: gap + (!md.current && panel ? panel.right : 0),
    });
  }

  // Minute labels, nearest first. One with no room is a dot, and a dot that
  // would sit on a label is left out.
  let crowdedReach = $state.raw(new Map<string, "dot" | "hidden">());
  $effect(() => {
    const map = mapStore.mapInstance;
    const limit = travelTimeStore.limit;
    const places = travelTimeStore.reached.filter(
      (place) => place.minutes <= limit,
    );
    if (!map || places.length === 0) return;
    const sort = () => {
      const labels: { x: number; y: number }[] = [];
      const near = (
        at: { x: number; y: number },
        width: number,
        height: number,
      ) =>
        labels.some(
          (label) =>
            Math.abs(label.x - at.x) < width &&
            Math.abs(label.y - at.y) < height,
        );
      const crowded = places.flatMap((place) => {
        const at = map.project([place.lng, place.lat]);
        if (near(at, 50, 27)) {
          return [{ key: `${place.kind}:${place.name}`, at }];
        }
        labels.push(at);
        return [];
      });
      crowdedReach = new Map(
        crowded.map(({ key, at }) => [key, near(at, 31, 19) ? "hidden" : "dot"]),
      );
    };
    sort();
    map.on("moveend", sort);
    return () => {
      map.off("moveend", sort);
    };
  });

  // #848: measure route — while active, taps drop waypoints.
  $effect(() => {
    const map = mapStore.mapInstance;
    if (!map || !measureRouteStore.active) return;

    const canvas = map.getCanvas();
    const previousCursor = canvas.style.cursor;
    canvas.style.cursor = "crosshair";
    const handleMeasureClick = (event: mapGl.MapMouseEvent) => {
      // A tap on a numbered point opens it instead.
      if (event.originalEvent.target !== canvas) return;
      const { lat, lng } = event.lngLat;
      measureRouteStore.addWaypoint(lat, lng, placeAt(lat, lng));
    };

    map.on("click", handleMeasureClick);
    return () => {
      map.off("click", handleMeasureClick);
      if (canvas.style.cursor === "crosshair") {
        canvas.style.cursor = previousCursor;
      }
    };
  });

  // #848: snap waypoints to the walk graph, compute per-leg shortest paths
  // for every mode (pill minutes), and draw the selected mode's geometry.
  $effect(() => {
    const map = mapStore.mapInstance;
    const active = measureRouteStore.active;
    const waypoints = measureRouteStore.waypoints;
    const mode = measureRouteStore.mode;
    if (!map) return;

    if (!active || waypoints.length < 2) {
      // Clear immediately — never queue clears (see the jeepney note below).
      try {
        clearMeasureRouteLayers(map);
      } catch {
        // Style not ready yet, so nothing was drawn.
      }
      if (!active || waypoints.length === 0) return;
    }

    let cancelled = false;
    loadTravelGraph()
      .then((graph) => {
        if (cancelled) return;
        measureRouteStore.outside = waypoints.some((point) => {
          const node = nearestNodeIndex(graph, point.lat, point.lng);
          const gap = distanceMeters(
            { lat: point.lat, lon: point.lng },
            { lat: graph.lat[node] ?? 0, lon: graph.lng[node] ?? 0 },
          );
          return gap > ENDPOINT_SNAP_TOLERANCE_METERS;
        });
        if (waypoints.length < 2) return;
        // Snap per mode: drive/cycle skip nodes their filters cannot leave,
        // so a tap beside a footpath still measures along the nearest road.
        const modes: TravelMode[] = ["walk", "cycle", "drive"];
        const nodesByMode = Object.fromEntries(
          modes.map((m) => [
            m,
            waypoints.map((w) => nearestNodeIndex(graph, w.lat, w.lng, m)),
          ]),
        ) as Record<TravelMode, number[]>;
        const nodes = nodesByMode[mode];
        const summaries = {
          walk: [] as ({ seconds: number; meters: number } | null)[],
          cycle: [] as ({ seconds: number; meters: number } | null)[],
          drive: [] as ({ seconds: number; meters: number } | null)[],
        };
        const legFeatures: FeatureCollection = {
          type: "FeatureCollection",
          features: [],
        };
        for (let i = 0; i + 1 < nodes.length; i++) {
          for (const legMode of modes) {
            const legNodes = nodesByMode[legMode];
            const route = shortestPath(
              graph,
              legNodes[i],
              legNodes[i + 1],
              legMode,
            );
            summaries[legMode].push(
              route ? { seconds: route.seconds, meters: route.meters } : null,
            );
            if (legMode !== mode) continue;
            const drawn =
              route ??
              shortestPath(
                graph,
                nodesByMode.walk[i],
                nodesByMode.walk[i + 1],
                "walk",
              );
            if (drawn && drawn.coordinates.length > 1) {
              legFeatures.features.push({
                type: "Feature",
                geometry: {
                  type: "LineString",
                  coordinates: drawn.coordinates,
                },
                properties: route ? { leg: i } : { leg: i, missing: true },
              });
            }
          }
        }
        measureRouteStore.setResults(summaries);
        const tryDraw = () => {
          try {
            ensureMeasureRouteLayers(map);
            const source = map.getSource(MEASURE_ROUTE_SOURCE_ID) as
              | mapGl.GeoJSONSource
              | undefined;
            source?.setData(legFeatures);
            return true;
          } catch {
            return false;
          }
        };
        if (!tryDraw()) {
          const onStyleData = () => {
            if (cancelled || tryDraw()) map.off("styledata", onStyleData);
          };
          map.on("styledata", onStyleData);
        }
      })
      .catch((error) => {
        console.warn("measure-route graph load failed", error);
        if (!cancelled) measureRouteStore.loadFailed = true;
      });
    return () => {
      cancelled = true;
    };
  });

  $effect(() => {
    const map = mapStore.mapInstance;
    const coords = locationStore.coords;
    const accuracyMeters = locationStore.accuracyMeters;
    if (!map) return;

    const clearAccuracy = () => {
      try {
        if (map.getLayer(USER_LOCATION_ACCURACY_FILL_ID)) {
          map.removeLayer(USER_LOCATION_ACCURACY_FILL_ID);
        }
        if (map.getLayer(USER_LOCATION_ACCURACY_LINE_ID)) {
          map.removeLayer(USER_LOCATION_ACCURACY_LINE_ID);
        }
        if (map.getSource(USER_LOCATION_ACCURACY_SOURCE_ID)) {
          map.removeSource(USER_LOCATION_ACCURACY_SOURCE_ID);
        }
      } catch {
        // Style may not be ready.
      }
    };

    if (!coords || accuracyMeters == null || accuracyMeters <= 0) {
      clearAccuracy();
      return;
    }

    const featureCollection = {
      type: "FeatureCollection" as const,
      features: [
        {
          type: "Feature" as const,
          properties: {},
          geometry: metersToLngLatCircle(coords, accuracyMeters),
        },
      ],
    };

    const draw = () => {
      if (!map.getSource(USER_LOCATION_ACCURACY_SOURCE_ID)) {
        map.addSource(USER_LOCATION_ACCURACY_SOURCE_ID, {
          type: "geojson",
          data: featureCollection,
        });
      } else {
        const source = map.getSource(USER_LOCATION_ACCURACY_SOURCE_ID) as
          | mapGl.GeoJSONSource
          | undefined;
        source?.setData(featureCollection);
      }

      if (!map.getLayer(USER_LOCATION_ACCURACY_FILL_ID)) {
        map.addLayer({
          id: USER_LOCATION_ACCURACY_FILL_ID,
          type: "fill",
          source: USER_LOCATION_ACCURACY_SOURCE_ID,
          paint: {
            "fill-color": "#4285f4",
            "fill-opacity": 0.12,
          },
        });
      }
      if (!map.getLayer(USER_LOCATION_ACCURACY_LINE_ID)) {
        map.addLayer({
          id: USER_LOCATION_ACCURACY_LINE_ID,
          type: "line",
          source: USER_LOCATION_ACCURACY_SOURCE_ID,
          paint: {
            "line-color": "#4285f4",
            "line-width": 1.5,
            "line-opacity": 0.45,
          },
        });
      }
    };

    try {
      draw();
      return;
    } catch {
      const onStyleData = () => {
        try {
          draw();
          map.off("styledata", onStyleData);
        } catch {
          // keep retrying until style accepts the layer
        }
      };
      map.on("styledata", onStyleData);
      return () => {
        map.off("styledata", onStyleData);
        clearAccuracy();
      };
    }
  });

  // Every campus route at once, each in its own color and dash, while choosing
  // one and around an open stop. An open route has the map to itself.
  const showJeepNetwork = $derived(
    jeepneyStore.layerActive &&
      (jeepneyStore.selectedRouteId === null ||
        jeepneyStore.selectedStopIndex !== null),
  );
  const campusRoutes = $derived(
    transitStore.routes.filter((route) => transitRouteKind(route) === "campus"),
  );
  // Lengths are in line widths; the round caps add one more.
  const JEEP_DASHES = {
    solid: null,
    dashed: [3, 2.25],
    dotted: [0, 2.1],
    "dash-dot": [4, 2, 0, 2],
  };

  function jeepNetworkLayerIds(map: mapGl.MapLibreMap) {
    return map
      .getStyle()
      .layers.map((layer) => layer.id)
      .filter((id) => id.startsWith(JEEP_NETWORK_SOURCE_ID));
  }

  function clearJeepNetwork(map: mapGl.MapLibreMap) {
    for (const id of jeepNetworkLayerIds(map)) map.removeLayer(id);
    if (map.getSource(JEEP_NETWORK_SOURCE_ID)) {
      map.removeSource(JEEP_NETWORK_SOURCE_ID);
    }
  }

  function drawJeepNetwork(
    map: mapGl.MapLibreMap,
    routes: JeepneyRoute[],
    openId: string | null,
  ) {
    clearJeepNetwork(map);
    const drawn = routes.filter((route) => route.id !== openId);
    map.addSource(JEEP_NETWORK_SOURCE_ID, {
      type: "geojson",
      data: {
        type: "FeatureCollection",
        features: drawn.flatMap((route): GeoJSON.Feature[] => {
          const { line } = routeGeometry(route);
          const properties = {
            routeId: route.id,
            color: routeDisplay(route).color,
          };
          return [
            ...(line
              ? [{ type: "Feature" as const, geometry: line, properties }]
              : []),
            ...boardableStops(route).map((stop, stopIndex) => ({
              type: "Feature" as const,
              geometry: {
                type: "Point" as const,
                coordinates: [stop.lon, stop.lat],
              },
              properties: { ...properties, stopIndex },
            })),
          ];
        }),
      },
    });
    const ring = THEME_TOKENS[getResolvedTheme()]["pin-ring"];
    // Under the open route, which was drawn first.
    const before = map.getLayer(JEEPNEY_ROUTE_LAYER_CASING_ID)
      ? JEEPNEY_ROUTE_LAYER_CASING_ID
      : undefined;
    for (const casing of [true, false]) {
      for (const route of drawn) {
        const dash = JEEP_DASHES[routeDisplay(route).line];
        map.addLayer(
          {
            id: `${JEEP_NETWORK_SOURCE_ID}-${route.id}${casing ? "-casing" : ""}`,
            type: "line",
            source: JEEP_NETWORK_SOURCE_ID,
            filter: [
              "all",
              ["==", ["geometry-type"], "LineString"],
              ["==", ["get", "routeId"], route.id],
            ],
            layout: { "line-cap": "round", "line-join": "round" },
            paint: {
              "line-color": casing ? ring : ["get", "color"],
              "line-width": casing ? 8 : 4,
              ...(dash && !casing ? { "line-dasharray": dash } : {}),
            },
          },
          before,
        );
      }
    }
    map.addLayer(
      {
        id: JEEP_NETWORK_STOPS_ID,
        type: "circle",
        source: JEEP_NETWORK_SOURCE_ID,
        filter: ["==", ["geometry-type"], "Point"],
        minzoom: 15,
        paint: {
          "circle-radius": 4.5,
          "circle-color": "#ffffff",
          "circle-stroke-color": ["get", "color"],
          "circle-stroke-width": 2.5,
        },
      },
      before,
    );
  }

  $effect(() => {
    const map = mapStore.mapInstance;
    const routes = campusRoutes;
    const openId = jeepneyStore.selectedRouteId;
    if (!map) return;
    if (!showJeepNetwork) {
      // Clear now, never queued: see the note on the route line below.
      try {
        clearJeepNetwork(map);
      } catch {
        // Style not ready yet, so nothing was drawn.
      }
      return;
    }
    const tryDraw = () => {
      try {
        drawJeepNetwork(map, routes, openId);
        return true;
      } catch {
        return false;
      }
    };
    if (tryDraw()) return;
    const onStyleData = () => {
      if (tryDraw()) map.off("styledata", onStyleData);
    };
    map.on("styledata", onStyleData);
    return () => {
      map.off("styledata", onStyleData);
    };
  });

  // A tap on any ring opens that stop.
  $effect(() => {
    const map = mapStore.mapInstance;
    if (!map || !showJeepNetwork) return;
    const open = (event: mapGl.MapLayerMouseEvent) => {
      const { routeId, stopIndex } = event.features?.[0]?.properties ?? {};
      if (typeof routeId !== "string" || typeof stopIndex !== "number") return;
      if (directionsStore.active || measureRouteStore.active) return;
      jeepneyStore.openRouteOnMap(routeId);
      jeepneyStore.openStop(stopIndex);
    };
    map.on("click", JEEP_NETWORK_STOPS_ID, open);
    return () => {
      map.off("click", JEEP_NETWORK_STOPS_ID, open);
    };
  });

  // Each tab of the list frames what it lists.
  $effect(() => {
    const map = mapStore.mapInstance;
    const tab = jeepneyStore.listTab;
    if (
      !map ||
      queryStore.category !== "browse" ||
      queryStore.queryValue !== "jeepney" ||
      jeepneyStore.selectedRouteId !== null
    ) {
      return;
    }
    const stops =
      tab === "near"
        ? nearJeepStops.map(({ stop }) => stop)
        : tab === "away"
          ? awayJeepStops
          : untrack(() => campusRoutes).flatMap((route) => route.stops);
    const you = tab === "near" ? locationStore.coords : null;
    const bounds = pointsBounds([
      ...stops.map((stop): [number, number] => [stop.lon, stop.lat]),
      ...(you ? [[you[0], you[1]] as [number, number]] : []),
    ]);
    if (!bounds || stops.length === 0) return;
    const frame = requestAnimationFrame(() =>
      requestAnimationFrame(() =>
        map.fitBounds(bounds, {
          padding: visibleMapPadding(map, { tallPins: tab !== "campus" }),
          maxZoom: 16.5,
          duration: 900,
        }),
      ),
    );
    return () => cancelAnimationFrame(frame);
  });

  const nearJeepStops = $derived(
    jeepneyStore.nearStops.flatMap(({ routeId, stopIndex }) => {
      const route = transitStore.displayRoute(routeId);
      const stop = route?.stops[stopIndex];
      return route && stop ? [{ route, stop, stopIndex }] : [];
    }),
  );
  /** Where rides out of town start, each place once. */
  const awayJeepStops = $derived(
    OUT_OF_TOWN_ROUTES.flatMap(
      ({ id }) => transitStore.getRoute(id)?.stops[0] ?? [],
    ).filter(
      (stop, i, all) =>
        all.findIndex((other) => distanceMeters(other, stop) < 120) === i,
    ),
  );
  const listingJeeps = $derived(
    jeepneyStore.layerActive &&
      jeepneyStore.selectedRouteId === null &&
      queryStore.category === "browse" &&
      queryStore.queryValue === "jeepney",
  );

  $effect(() => {
    const selectedId = jeepneyStore.selectedRouteId;
    const map = mapStore.mapInstance;
    if (!map) return;

    // Oriented: the Kaliwa/Kanan toggle reverses the stop order and the line.
    const route = selectedId ? transitStore.displayRoute(selectedId) : null;

    if (!route) {
      activeRouteId = null;
      activeRouteStops = [];
      // Clear immediately — NEVER queue this on "load"/"styledata". A queued
      // clear registered at mount (style still streaming) fires AFTER a later
      // route draw and silently wipes its layers; that was the prod-only
      // missing-polyline bug (dev styles settle before anyone clicks).
      try {
        clearJeepneyRouteLayers(map);
      } catch {
        // Style not ready yet, so nothing was drawn and there is nothing to clear.
      }
      return;
    }

    activeRouteId = route.id;
    activeRouteStops = route.stops;
    activeRouteColor = routeDisplay(route).color;
    activeRouteIsLoop = isLoopRoute(route);
    activeRouteStopNoun = transitStopNoun(route);

    // Geometry is resolved synchronously (static import + stop fallback).
    // Readiness gating is deliberately attempt-based: isStyleLoaded() is false
    // during ANY repaint and "load" fires only once per map lifetime, so
    // gating on either deadlocks and the polyline never draws. addSource /
    // addLayer only throw before the initial style load; try now and retry on
    // "styledata" until one attempt succeeds.
    // Stored lines are traced in listed order, so resolve on the listed route
    // and flip the line for the reverse direction.
    const listed = transitStore.getRoute(route.id) ?? route;
    const { line: listedLine, source: geometrySource } = routeGeometry(listed);
    const reversed = transitStore.isReversed(route.id);
    const line = reversed ? reverseLine(listedLine) : listedLine;
    const draw = () => {
      ensureJeepneyRouteLayers(map, activeRouteColor, geometrySource);
      const source = map.getSource(JEEPNEY_ROUTE_SOURCE_ID) as
        | mapGl.GeoJSONSource
        | undefined;
      source?.setData({
        type: "FeatureCollection",
        features: line
          ? [
              {
                type: "Feature",
                geometry: line,
                properties: { routeId: route.id, geometrySource },
              },
            ]
          : [],
      });
      const arrowSource = map.getSource(JEEPNEY_ARROW_SOURCE_ID) as
        | mapGl.GeoJSONSource
        | undefined;
      arrowSource?.setData({
        type: "FeatureCollection",
        features: line
          ? stopArrows(line.coordinates as Position[], route.stops).map(
              (arrow) => ({
                type: "Feature",
                geometry: { type: "Point", coordinates: [arrow.lon, arrow.lat] },
                properties: { bearing: arrow.bearing },
              }),
            )
          : [],
      });
      fitMapToRoute(map, route);
    };

    const tryDraw = () => {
      try {
        draw();
        return true;
      } catch (error) {
        console.warn("jeepney route draw failed; retrying on styledata", error);
        return false;
      }
    };

    if (tryDraw()) return;
    const onStyleData = () => {
      if (tryDraw()) map.off("styledata", onStyleData);
    };
    map.on("styledata", onStyleData);
    return () => {
      map.off("styledata", onStyleData);
    };
  });

  $effect(() => {
    const map = mapStore.mapInstance;
    const routeId = jeepneyStore.selectedRouteId;
    const stopIndex = jeepneyStore.selectedStopIndex;
    if (!map || routeId === null || stopIndex === null) return;

    const route = transitStore.displayRoute(routeId);
    const stop = route?.stops[stopIndex];
    if (!stop) return;

    // Defer the camera move out of the reactive flush: flyTo fires zoom/move
    // handlers synchronously (reduced-motion jumps instantly), and their state
    // writes inside this flush can chain into effect_update_depth_exceeded,
    // which kills the whole Svelte scheduler (app looks frozen, hover still
    // works). Same guard as fitMapToRoute below.
    const frame = requestAnimationFrame(() => {
      map.flyTo({
        center: [stop.lon, stop.lat],
        zoom: Math.max(map.getZoom(), 16),
        duration: 700,
        essential: true,
      });
    });
    return () => cancelAnimationFrame(frame);
  });

  // Load external campuses footprint layers
  $effect(() => {
    const map = mapStore.mapInstance;
    if (!map) return;
    
    if (map.isStyleLoaded()) {
      ensureExternalCampusesLayers(map);
    } else {
      map.once("styledata", () => ensureExternalCampusesLayers(map));
    }
  });

  $effect(() => {
    const map = mapStore.mapInstance;
    const selectedEvent =
      loaded && queryStore.category === "event" && queryStore.type === "result"
        ? findSelectedEvent(events)
        : null;
    if (!map) return;

    const routeFeatures = selectedEvent
      ? buildSelectedEventRouteFeatures(selectedEvent)
      : [];
    if (routeFeatures.length === 0) {
      clearEventRouteLayers(map);
      return;
    }

    const draw = () => {
      ensureEventRouteLayers(map);
      const source = map.getSource(EVENT_ROUTE_SOURCE_ID) as
        mapGl.GeoJSONSource | undefined;
      const featureCollection: FeatureCollection<LineString> = {
        type: "FeatureCollection",
        features: routeFeatures,
      };
      source?.setData(featureCollection);
    };

    if (map.isStyleLoaded()) {
      draw();
      return;
    }

    // Style isn't ready yet: defer the draw until load, but remove the handler
    // on re-run/teardown so rapid selection changes don't stack listeners and
    // draw a stale route once the style finally loads.
    map.once("load", draw);
    return () => {
      map.off("load", draw);
    };
  });

  $effect(() => {
    const category = queryStore.category;
    const type = queryStore.type;
    const value = queryStore.inputValue;
    const map = mapStore.mapInstance;

    if (!map) return;
    // Deep links and fast taps commit the query before campus data arrives;
    // re-run once it does so the camera still flies to the place. Read only
    // for selections that need it, so boot doesn't re-home an idle camera.
    if (category !== null && category !== "room" && !campusRowsReady) return;

    untrack(() => {
      const isTerrainEnabled = terrainStore.enabled;
      if (category === "building" && type === "result") {
        if (!loaded) return;
        const currentBuilding = buildings.find(
          (building) => building.buildingName === value,
        );

        if (currentBuilding?.lon && currentBuilding.lat) {
          map.flyTo({
            center: [currentBuilding.lon, currentBuilding.lat],
            zoom: 18,
            padding: calculatePadding(md.current),
            duration: 1500,
          });
        }
      } else if (category === null) {
        // The trail sheet frames its own view; going home would undo it.
        if (!trailStore.sheetOpen) {
          flyToCamera(
            map,
            isTerrainEnabled ? TERRAIN_CAMERA : CAMPUS_DEFAULT_CAMERA,
          );
        }
        if (directions) directions.clear();
      } else if (category === "room") {
        // A deep link already loaded this room; refetching blanked the panel
        // (skeleton) and raced the URL sync.
        const roomReady =
          currentRoom.value?.code.toUpperCase() === value.toUpperCase()
            ? Promise.resolve()
            : currentRoom.getRoomByCode(value);
        void roomReady.then(() => {
          if (
            queryStore.category === "room" &&
            currentRoom.value?.building?.lat &&
            currentRoom.value.building.lon
          ) {
            map.flyTo({
              center: [
                currentRoom.value.building.lon,
                currentRoom.value.building.lat,
              ],
              zoom: 18,
              padding: calculatePadding(md.current),
              duration: 1500,
            });
          }
        });
      } else if (category === "dorm") {
        if (!loaded) return;

        const currentDorm = dorms.find((dorm) => dorm.dormName === value);
        if (currentDorm?.lon && currentDorm.lat) {
          map.flyTo({
            center: [currentDorm.lon, currentDorm.lat],
            zoom: 18,
            padding: calculatePadding(md.current),
            duration: 1500,
          });
        }
      } else if (category === "event") {
        if (!loaded) return;
        const currentEvent = findSelectedEvent(events);
        if (currentEvent) focusMapOnEvent(map, currentEvent);
      } else if (category === "organization") {
        if (!loaded) return;
        const currentOrg = organizations.find((org) => org.name === value);
        const position = currentOrg ? organizationPosition(currentOrg) : null;
        if (position) {
          map.flyTo({
            center: [position.lon, position.lat],
            zoom: 18,
            padding: calculatePadding(md.current),
            duration: 1500,
          });
        }
      } else if (category === "place") {
        if (!loaded) return;
        const currentPlace = places.find((place) => place.name === value);
        if (currentPlace?.lon != null && currentPlace.lat != null) {
          map.flyTo({
            center: [currentPlace.lon, currentPlace.lat],
            zoom: 18,
            padding: calculatePadding(md.current),
            duration: 1500,
          });
        }
      }
    });
  });

  function handleBuildingMarkerClick(
    buildingName: string,
    lat: number | null,
    lon: number | null,
  ) {
    if (eventPlacementStore.active) return;
    if (isMapEditEnabled() && selectedEditKey !== null) return;
    if (
      lat != null &&
      lon != null &&
      tryAddDirectionsStop(lat, lon, buildingName)
    ) {
      return;
    }
    if (buildingName === queryStore.inputValue) return;
    queryStore.updateQuery({
      category: "building",
      type: "result",
      value: buildingName,
    });
    queryStore.inputValue = buildingName;
    sidePanelStore.openPanel({
      type: "search-result",
      component: BuildingResult,
    });
  }

  function handleDormMarkerClick(
    dormName: string,
    lat: number | null,
    lon: number | null,
  ) {
    if (eventPlacementStore.active) return;
    if (isMapEditEnabled() && selectedEditKey !== null) return;
    if (
      lat != null &&
      lon != null &&
      tryAddDirectionsStop(lat, lon, dormName)
    ) {
      return;
    }
    if (dormName === queryStore.inputValue) return;
    queryStore.updateQuery({
      category: "dorm",
      type: "result",
      value: dormName,
    });
    queryStore.inputValue = dormName;
    sidePanelStore.openPanel({
      type: "search-result",
      component: DormResult,
    });
  }

  function handleOrgMarkerClick(
    name: string,
    lat: number | null,
    lon: number | null,
  ) {
    if (eventPlacementStore.active) return;
    if (isMapEditEnabled() && selectedEditKey !== null) return;
    if (lat != null && lon != null && tryAddDirectionsStop(lat, lon, name)) {
      return;
    }
    if (
      queryStore.category === "organization" &&
      name === queryStore.inputValue
    ) {
      sidePanelStore.expand();
      return;
    }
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

  function handleEventMarkerClick(
    event: EventData,
    lngLat?: [number, number],
  ) {
    if (eventPlacementStore.active) return;
    if (isMapEditEnabled() && selectedEditKey !== null) return;
    if (measureRouteStore.active && lngLat) {
      measureRouteStore.addWaypoint(lngLat[1], lngLat[0]);
      return;
    }
    if (queryStore.selectedEventSlug === event.slug) return;
    queryStore.updateQuery({
      category: "event",
      type: "result",
      value: event.title,
      eventSlug: event.slug,
    });
    queryStore.inputValue = event.title;
    sidePanelStore.openPanel({
      type: "search-result",
      component: EventResult,
    });
  }

  function toggleEventMarkerGroup(groupKey: string) {
    if (eventPlacementStore.active) return;
    expandedEventGroupKey =
      expandedEventGroupKey === groupKey ? null : groupKey;
  }

  function collapseEventMarkerGroup() {
    if (eventPlacementStore.active) return;
    expandedEventGroupKey = null;
  }

  function isSelectedEvent(event: EventData) {
    if (queryStore.category !== "event") return false;
    if (queryStore.selectedEventSlug) {
      return queryStore.selectedEventSlug === event.slug;
    }
    return queryStore.inputValue === event.title;
  }

  function formatEventMarkerDate(value: string) {
    return formatCampusDateShort(value);
  }

  function formatEventMarkerTime(value: string) {
    return formatCampusTime(value);
  }

  function formatEventMarkerDateTime(value: string) {
    return `${formatCampusDateShort(value)}, ${formatCampusTime(value)}`;
  }

  function getEventStatusLabel(event: EventData) {
    if (event.status === "active") return "Active now";
    if (event.status === "past") return "Past";
    return "Upcoming";
  }

  $effect(() => {
    if (!loaded || !isMapEditEnabled()) return;
    const event = findSelectedEvent(events);
    if (!event) return;
    const location = getEditableEventLocation(event);
    if (!location || !isAnchoredEventLocation(location)) return;
    untrack(() => clearEventLocationOverride(event.id));
  });

  type EventMarkerEntry = {
    event: EventData;
    location: EventData["locations"][number];
  };

  function isAnchoredEventLocation(
    location: EventData["locations"][number],
  ): boolean {
    return location.anchorType === "building" || location.anchorType === "dorm";
  }

  function getEventMarkerLngLat(editable: {
    event: EventData;
    location: EventData["locations"][number];
  }): [number, number] {
    if (!isAnchoredEventLocation(editable.location)) {
      const override =
        eventLocationOverrides[eventLocationEditKey(editable.event.id)];
      if (override) return [override.lon, override.lat];
    }
    return [
      Number(editable.location.resolvedLon),
      Number(editable.location.resolvedLat),
    ];
  }

  function getEditableEventLocation(event: EventData) {
    return (
      event.locations.find(
        (location) =>
          location.isPrimary &&
          location.resolvedLon !== null &&
          location.resolvedLat !== null,
      ) ??
      event.locations.find(
        (location) =>
          location.resolvedLon !== null && location.resolvedLat !== null,
      ) ??
      null
    );
  }

  function isSelectedEditableEventLocation(
    event: EventData,
    location: EventData["locations"][number],
  ) {
    if (
      !isMapEditEnabled() ||
      queryStore.category !== "event" ||
      queryStore.type !== "result"
    ) {
      return false;
    }

    const slug = queryStore.selectedEventSlug;
    if (slug) {
      if (slug !== event.slug) return false;
    } else if (queryStore.inputValue !== event.title) {
      return false;
    }

    return getEditableEventLocation(event)?.id === location.id;
  }

  function getEventLocationKey(location: EventMarkerEntry["location"]) {
    if (location.resolvedLon === null || location.resolvedLat === null) {
      return null;
    }
    return `${location.resolvedLon.toFixed(6)}:${location.resolvedLat.toFixed(6)}`;
  }

  let eventMarkerGroups = $derived.by(() => {
    if (!loaded) return [];
    const groups = new Map<
      string,
      {
        key: string;
        lngLat: [number, number];
        label: string;
        anchored: boolean;
        entries: EventMarkerEntry[];
      }
    >();

    for (const event of events) {
      // Past events are dropped from the map (#17); only active/upcoming pin.
      if (event.status !== "active" && event.status !== "upcoming") {
        continue;
      }
      for (const location of event.locations) {
        if (isSelectedEditableEventLocation(event, location)) continue;
        const key = getEventLocationKey(location);
        if (
          key === null ||
          location.resolvedLon === null ||
          location.resolvedLat === null
        ) {
          continue;
        }

        const group = groups.get(key);
        const entry = { event, location };
        if (group) {
          group.anchored =
            group.anchored ||
            location.anchorType === "building" ||
            location.anchorType === "dorm";
          group.entries.push(entry);
          continue;
        }

        groups.set(key, {
          key,
          lngLat: [location.resolvedLon, location.resolvedLat],
          label: location.resolvedLabel,
          anchored:
            location.anchorType === "building" ||
            location.anchorType === "dorm",
          entries: [entry],
        });
      }
    }

    return Array.from(groups.values()).map((group) => ({
      ...group,
      entries: group.entries.sort((a, b) => {
        const statusDelta =
          Number(b.event.status === "active") -
          Number(a.event.status === "active");
        if (statusDelta !== 0) return statusDelta;
        return a.event.occurrenceStartsAt.localeCompare(
          b.event.occurrenceStartsAt,
        );
      }),
    }));
  });

  let editableEventLocation = $derived.by(() => {
    if (
      !loaded ||
      !isMapEditEnabled() ||
      queryStore.category !== "event" ||
      queryStore.type !== "result"
    ) {
      return null;
    }

    const event = findSelectedEvent(events);
    if (!event) return null;

    const location = getEditableEventLocation(event);
    if (
      !location ||
      location.resolvedLon === null ||
      location.resolvedLat === null
    ) {
      return null;
    }

    return { event, location };
  });

  $effect(() => {
    if (
      !loaded ||
      queryStore.category !== "event" ||
      queryStore.type !== "result"
    )
      return;
    const group = eventMarkerGroups.find((group) =>
      group.entries.some((entry) => isSelectedEvent(entry.event)),
    );
    if (!group) return;
    untrack(() => {
      expandedEventGroupKey = group.key;
    });
  });

  let activeBuildingName = $derived.by(() => {
    if (!queryStore.category || queryStore.type !== "result") return null;
    switch (queryStore.category) {
      case "building":
        return queryStore.inputValue;
      case "room":
        // Highlight the room's building pin: that's where the camera flies.
        return currentRoom.value?.code.toUpperCase() ===
          queryStore.inputValue.toUpperCase()
          ? (currentRoom.value.building?.name ?? null)
          : null;
      default:
        return null;
    }
  });

  let selectedEventFocus = $derived.by(() => {
    if (
      !loaded ||
      isMapEditEnabled() ||
      queryStore.category !== "event" ||
      queryStore.type !== "result"
    ) {
      return null;
    }
    return findSelectedEvent(events);
  });

  let selectedEventBuildingIds = $derived.by(() => {
    const event = selectedEventFocus;
    if (!event) return null;
    return new Set(
      event.locations
        .filter(
          (location) =>
            location.anchorType === "building" && location.buildingId !== null,
        )
        .map((location) => location.buildingId as number),
    );
  });

  let selectedEventDormIds = $derived.by(() => {
    const event = selectedEventFocus;
    if (!event) return null;
    return new Set(
      event.locations
        .filter(
          (location) =>
            location.anchorType === "dorm" && location.dormId !== null,
        )
        .map((location) => location.dormId as number),
    );
  });

  const eventPlaceFocusActive = $derived(selectedEventFocus !== null);

  function isBuildingDimmedForEventFocus(buildingId: number): boolean {
    if (!eventPlaceFocusActive || selectedEventBuildingIds === null)
      return false;
    if (selectedEventBuildingIds.size === 0) return true;
    return !selectedEventBuildingIds.has(buildingId);
  }

  function isDormDimmedForEventFocus(dormId: number): boolean {
    if (!eventPlaceFocusActive || selectedEventDormIds === null) return false;
    if (selectedEventDormIds.size === 0) return true;
    return !selectedEventDormIds.has(dormId);
  }

  function isBuildingEventLinked(buildingId: number): boolean {
    if (selectedEventBuildingIds !== null) {
      return selectedEventBuildingIds.has(buildingId);
    }
    return linkedActiveEventBuildingIds.has(buildingId);
  }

  function isDormEventLinked(dormId: number): boolean {
    if (selectedEventDormIds !== null) {
      return selectedEventDormIds.has(dormId);
    }
    return linkedActiveEventDormIds.has(dormId);
  }

  // "My classes" in Layers: the buildings hosting the active plan's classes
  // stand out as chosen pins and every other place turns into a dot.
  const activePlannerRoomCodes = $derived(
    plannerRoomCodes(plannerStore.activePlan?.sections ?? []),
  );
  const classHighlightActive = $derived(
    mapViewStore.highlightMyBuildings && activePlannerRoomCodes.length > 0,
  );

  $effect(() => {
    if (!mapViewStore.highlightMyBuildings) return;
    void plannerBuildingsStore.load(activePlannerRoomCodes);
  });

  // Turning it on shows every one of them at once.
  $effect(() => {
    const map = mapStore.mapInstance;
    const ids = plannerBuildingsStore.buildingIds;
    if (!map || !classHighlightActive || ids.size === 0) return;
    const bounds = pointsBounds(
      untrack(() => buildings)
        .filter((building) => ids.has(building.id))
        .map((building): [number, number] => [building.lon, building.lat]),
    );
    if (!bounds) return;
    const frame = requestAnimationFrame(() =>
      map.fitBounds(bounds, {
        padding: visibleMapPadding(map, { tallPins: true }),
        maxZoom: 17,
        duration: 900,
      }),
    );
    return () => cancelAnimationFrame(frame);
  });

  function isMyClassBuilding(buildingId: number): boolean {
    return classHighlightActive && plannerBuildingsStore.buildingIds.has(buildingId);
  }

  /**
   * While Get Directions is open, fade pins that are not the destination,
   * a waypoint, or within ~25 m of the drawn route (#966 route UI).
   */
  function isExemptFromDirectionsDim(lat: number, lon: number): boolean {
    for (const end of [directionsStore.destination, directionsStore.origin]) {
      if (
        end &&
        Math.abs(end.lat - lat) < 1e-5 &&
        Math.abs(end.lng - lon) < 1e-5
      ) {
        return true;
      }
    }
    for (const stop of directionsStore.waypoints) {
      if (
        Math.abs(stop.lat - lat) < 1e-5 &&
        Math.abs(stop.lng - lon) < 1e-5
      ) {
        return true;
      }
    }
    const line = directionsStore.selectedRouteCoords;
    if (line.length >= 2 && isNearRoute({ lat, lon }, line)) return true;
    return false;
  }

  function isDimmedForDirections(lat: number | null, lon: number | null): boolean {
    if (
      !directionsStore.active ||
      !directionsStore.selected ||
      lat == null ||
      lon == null
    ) {
      return false;
    }
    return !isExemptFromDirectionsDim(lat, lon);
  }

  let linkedActiveEventBuildingIds = $derived.by(() => {
    if (!loaded) return new Set<number>();
    return new Set(
      events
        .filter((event) => event.status === "active")
        .flatMap((event) => event.locations)
        .filter(
          (location) =>
            location.anchorType === "building" && location.buildingId !== null,
        )
        .map((location) => location.buildingId as number),
    );
  });

  let activeDormName = $derived.by(() => {
    if (queryStore.category === "dorm" && queryStore.type === "result") {
      return queryStore.inputValue;
    }
    return null;
  });

  let activeOrgName = $derived.by(() => {
    if (queryStore.category === "organization" && queryStore.type === "result") {
      return queryStore.inputValue;
    }
    return null;
  });

  let linkedActiveEventDormIds = $derived.by(() => {
    if (!loaded) return new Set<number>();
    return new Set(
      events
        .filter((event) => event.status === "active")
        .flatMap((event) => event.locations)
        .filter(
          (location) =>
            location.anchorType === "dorm" && location.dormId !== null,
        )
        .map((location) => location.dormId as number),
    );
  });

  let selectedEventRouteStops = $derived.by(() => {
    if (!loaded || queryStore.category !== "event") return [];
    const selectedEvent = findSelectedEvent(events);
    if (!selectedEvent) return [];
    return selectedEvent.routes.flatMap((route) =>
      route.stops.filter(
        (stop) => stop.resolvedLon !== null && stop.resolvedLat !== null,
      ),
    );
  });
</script>

<svelte:window onkeydown={handleMapEditKeydown} />

<div class="map-shell">
  <div
    class="map-container"
    class:others-as-dots={othersAsDots}
    class:tool-open={travelTimeStore.active || measureRouteStore.active}
    bind:this={mapContainerEl}
  >
    {#if eventPlacementStore.active}
      <EventPlacementImageField />
    {/if}
    {#if mapStyle}
      <MapLibre
        bind:map={mapStore.mapInstance}
        style={mapStyle}
        maxBounds={MAP_REGION_MAX_BOUNDS}
        center={CAMPUS_DEFAULT_CAMERA.center}
        zoom={17}
        pitch={CAMPUS_DEFAULT_CAMERA.pitch}
        bearing={CAMPUS_DEFAULT_CAMERA.bearing}
        minZoom={MAP_REGION_MIN_ZOOM}
        class="map"
        attributionControl={false}
      >
        {#if locationStore.coords}
          <UserLocationMarker lngLat={locationStore.coords} />
        {/if}
        {#if directionsStore.active}
          {#if directionsStore.originFixed && directionsStore.origin}
            <Marker
              lngLat={[directionsStore.origin.lng, directionsStore.origin.lat]}
            >
              <div
                class="directions-origin-pin"
                role="img"
                aria-label={`Start: ${directionsStore.origin.label}`}
              ></div>
            </Marker>
          {/if}
          {#each directionsStore.waypoints as stop, i (`dir-wp-${i}-${stop.lat}-${stop.lng}`)}
            <Marker lngLat={[stop.lng, stop.lat]} anchor="bottom">
              <TripPin label={stop.label} number={i + 1} />
            </Marker>
          {/each}
          {#if directionsStore.destination}
            <Marker
              lngLat={[
                directionsStore.destination.lng,
                directionsStore.destination.lat,
              ]}
              anchor="bottom"
            >
              <TripPin
                last
                label={directionsStore.destination.label}
                number={directionsStore.waypoints.length > 0
                  ? directionsStore.waypoints.length + 1
                  : undefined}
              />
            </Marker>
          {/if}
        {/if}
        {#if mapToolsStore.groupOpen && mapToolsStore.group}
          {@const { at, places, tone } = mapToolsStore.group}
          <Marker lngLat={[at.lng, at.lat]} anchor="bottom">
            <div
              style:--pin={tone === "building"
                ? undefined
                : tone === "dorm" || tone === "private"
                  ? "var(--theme-pin-dorm)"
                  : "var(--theme-pin-place)"}
            >
              <TripPin
                last
                label={`${places.length} places close together`}
                glyph={PIN_KINDS[tone]?.glyph}
                count={places.length}
              />
            </div>
          </Marker>
        {/if}
        {#if mapToolsStore.open && mapToolsStore.page === "suggest" && contributeStore.fromHub && contributeStore.target?.at}
          {@const place = contributeStore.target}
          <Marker lngLat={[place.at?.lng ?? 0, place.at?.lat ?? 0]} anchor="bottom">
            <TripPin
              last
              label={place.name}
              glyph={place.entityType === "dorm"
                ? "dorm"
                : place.entityType === "place"
                  ? "establishment"
                  : "school"}
            />
          </Marker>
        {/if}
        {#if droppedPinStore.at}
          <Marker
            lngLat={[droppedPinStore.at.lng, droppedPinStore.at.lat]}
            anchor="bottom"
          >
            <TripPin last spot label="Dropped pin" />
          </Marker>
        {/if}
        {#if travelTimeStore.origin && !travelTimeStore.choosing}
          {#if travelTimeStore.origin.label !== "Your location"}
            <Marker
              lngLat={[travelTimeStore.origin.lng, travelTimeStore.origin.lat]}
              anchor="bottom"
            >
              <TripPin last label={travelTimeStore.origin.label} size="medium" />
            </Marker>
          {/if}
          {#each travelTimeStore.reached.filter((place) => place.minutes <= travelTimeStore.limit) as place (`${place.kind}:${place.name}`)}
            <Marker lngLat={[place.lng, place.lat]}>
              <MinutePin
                {place}
                crowded={crowdedReach.get(`${place.kind}:${place.name}`)}
              />
            </Marker>
          {/each}
        {/if}
        {#if measureRouteStore.active}
          {#each measureRouteStore.waypoints as point, i (i)}
            <Marker lngLat={{ lng: point.lng, lat: point.lat }} anchor="bottom">
              <TripPin
                number={i + 1}
                label={point.label}
                size={measureRouteStore.selected === i ? "chosen" : "medium"}
                onclick={() => measureRouteStore.select(i)}
              />
            </Marker>
          {/each}
        {/if}
        {#if additionProposalStore.draftPin}
          <Marker
            lngLat={{
              lng: additionProposalStore.draftPin.lon,
              lat: additionProposalStore.draftPin.lat,
            }}
          >
            {#if additionProposalStore.draftPinPreview}
              <ContributorDraftPinMarker
                preview={additionProposalStore.draftPinPreview}
              />
            {:else}
              <div class="addition-draft-pin" aria-hidden="true"></div>
            {/if}
          </Marker>
        {/if}
        {#if loaded}
          {#if editableEventLocation}
            {@const editKey = eventLocationEditKey(
              editableEventLocation.event.id,
            )}
            <Marker
              lngLat={getEventMarkerLngLat(editableEventLocation)}
              draggable={canDragPin(editKey)}
              onclick={() =>
                handleEventMarkerClick(
                  editableEventLocation.event,
                  getEventMarkerLngLat(editableEventLocation),
                )}
              ondragstart={() => beginMarkerDrag(editKey)}
              ondragend={(e) =>
                handleEventLocationDragEnd(
                  e,
                  editableEventLocation.event,
                  editableEventLocation.location,
                )}
            >
              <div class="event-marker-anchor event-edit-anchor">
                <span class="event-anchor-dot event-edit-dot" aria-hidden="true"
                ></span>
                <div
                  class="event-edit-pin"
                  class:editing={selectedEditKey === editKey}
                  class:hovered={hoveredEditKey === editKey}
                  class:saving={savingEditKey === editKey}
                  class:saved={savedEditKey === editKey}
                  class:failed={failedEditKey === editKey}
                  title={`Drag to move ${editableEventLocation.event.title}`}
                  onpointerenter={() => handleEditablePinEnter(editKey)}
                  onpointerleave={() => handleEditablePinLeave(editKey)}
                >
                  <span class="event-edit-icon" aria-hidden="true">
                    <CalendarDays size={18} />
                  </span>
                  <span class="event-edit-copy">
                    <span>{editableEventLocation.event.title}</span>
                    {#if savingEditKey === editKey}
                      <strong>Saving</strong>
                    {:else if savedEditKey === editKey}
                      <strong>Saved</strong>
                    {:else if failedEditKey === editKey}
                      <strong>Failed</strong>
                    {:else}
                      <strong>Drag location</strong>
                    {/if}
                  </span>
                  <span class="event-edit-handle" aria-hidden="true">
                    <Move size={16} />
                  </span>
                </div>
              </div>
            </Marker>
          {/if}
          {#each eventMarkerGroups as group (`event-group:${group.key}`)}
            <Marker lngLat={group.lngLat}>
              <div class="event-marker-anchor" class:anchored={group.anchored}>
                <span class="event-anchor-connector" aria-hidden="true"></span>
                <span class="event-anchor-dot" aria-hidden="true"></span>
                <div class="event-callout" class:anchored={group.anchored}>
                  {#if group.entries.length === 1}
                    {@const entry = group.entries[0]}
                    {#if entry}
                      {@const image = getEventImage(
                        entry.event.slug,
                        entry.event.imageUrl,
                        entry.event.title,
                      )}
                      {@const active = isSelectedEvent(entry.event)}
                      {@const centralHoverPreview =
                        shouldShowEntityHoverPreview()}
                      {@const previewSuppressed =
                        centralHoverPreview &&
                        isEventHoverPreview(
                          entityHoverPreviewStore.entity,
                          entry.event.slug,
                        )}
                      <EventMapPin
                        {active}
                        useCentralHoverPreview={centralHoverPreview}
                        {previewSuppressed}
                        anchored={group.anchored}
                        imageSrc={image?.src ?? null}
                        dateLabel={formatEventMarkerDate(
                          entry.event.occurrenceStartsAt,
                        )}
                        status={entry.event.status}
                        title={`${entry.event.title}: ${entry.location.resolvedLabel}`}
                        ariaLabel={`Open event ${entry.event.title} at ${entry.location.resolvedLabel}`}
                        labelTitle={entry.event.title}
                        labelMeta={`${getEventStatusLabel(entry.event)}, ${formatEventMarkerDateTime(
                          entry.event.occurrenceStartsAt,
                        )}`}
                        labelVisible={zoomLevel >= 17 || active}
                        onclick={() =>
                          handleEventMarkerClick(
                            entry.event,
                            getEventMarkerLngLat(entry),
                          )}
                        onpointerenter={(event) =>
                          handleEventPinPointerEnter(entry.event, event)}
                        onpointerleave={handleEventPinPointerLeave}
                      />
                    {/if}
                  {:else}
                    {@const primaryEntry = group.entries[0]}
                    {@const isExpanded = expandedEventGroupKey === group.key}
                    {#if primaryEntry}
                      {@const primaryImage = getEventImage(
                        primaryEntry.event.slug,
                        primaryEntry.event.imageUrl,
                        primaryEntry.event.title,
                      )}
                      <EventMapPin
                        variant="group"
                        anchored={group.anchored}
                        expanded={isExpanded}
                        ariaExpanded={isExpanded}
                        count={group.entries.length}
                        imageSrc={primaryImage?.src ?? null}
                        dateLabel={formatEventMarkerDate(
                          primaryEntry.event.occurrenceStartsAt,
                        )}
                        status={primaryEntry.event.status}
                        title={`${group.entries.length} events at ${group.label}`}
                        ariaLabel={`${isExpanded ? "Collapse" : "Expand"} ${group.entries.length} events at ${group.label}`}
                        onclick={() => toggleEventMarkerGroup(group.key)}
                        onpointerenter={(event) =>
                          handleEventPinPointerEnter(primaryEntry.event, event)}
                        onpointerleave={handleEventPinPointerLeave}
                      />
                      {#if isExpanded}
                        <div
                          class="event-pin-stack"
                          role="group"
                          aria-label={`${group.entries.length} events at ${group.label}`}
                          transition:fade
                        >
                          <div class="event-stack-header">
                            <span class="event-stack-heading">
                              <strong>{group.entries.length} events</strong>
                              <span>{group.label}</span>
                            </span>
                            <button
                              class="event-stack-close"
                              type="button"
                              aria-label={`Collapse events at ${group.label}`}
                              onclick={collapseEventMarkerGroup}
                            >
                              <X size={14} />
                            </button>
                          </div>
                          <div class="event-stack-list">
                            {#each group.entries as entry (`event-stack:${entry.event.id}:${entry.location.id}`)}
                              {@const image = getEventImage(
                                entry.event.slug,
                                entry.event.imageUrl,
                                entry.event.title,
                              )}
                              <button
                                type="button"
                                class="event-stack-item"
                                class:active={isSelectedEvent(entry.event)}
                                class:upcoming={entry.event.status ===
                                  "upcoming"}
                                title={`${entry.event.title}: ${entry.location.resolvedLabel}`}
                                aria-label={`Open event ${entry.event.title} at ${entry.location.resolvedLabel}`}
                                onclick={() =>
                                  handleEventMarkerClick(
                                    entry.event,
                                    getEventMarkerLngLat(entry),
                                  )}
                              >
                                {#if image}
                                  <img
                                    class="event-stack-thumb"
                                    src={image.src}
                                    alt=""
                                    width="32"
                                    height="32"
                                    loading="lazy"
                                    decoding="async"
                                  />
                                {:else}
                                  <span
                                    class="event-stack-icon"
                                    aria-hidden="true"
                                  >
                                    <CalendarDays size={14} />
                                  </span>
                                {/if}
                                <span class="event-stack-copy">
                                  <span class="event-stack-title"
                                    >{entry.event.title}</span
                                  >
                                  <span class="event-stack-meta">
                                    {formatEventMarkerDate(
                                      entry.event.occurrenceStartsAt,
                                    )}
                                    at {formatEventMarkerTime(
                                      entry.event.occurrenceStartsAt,
                                    )}
                                    - {getEventStatusLabel(entry.event)}
                                  </span>
                                </span>
                              </button>
                            {/each}
                          </div>
                        </div>
                      {/if}
                    {/if}
                  {/if}
                </div>
              </div>
            </Marker>
          {/each}
          {#each selectedEventRouteStops as stop (`event-stop:${stop.id}`)}
            <Marker
              lngLat={[Number(stop.resolvedLon), Number(stop.resolvedLat)]}
            >
              <div class="event-route-stop-pin" title={stop.resolvedLabel}>
                <span>{stop.sortOrder + 1}</span>
                <span class="event-route-stop-label" transition:fade>
                  {stop.resolvedLabel}
                </span>
              </div>
            </Marker>
          {/each}
        {/if}
        {#each scheduleRouteStore.stopsVisible ? scheduleRouteStore.dayStops : [] as stop, index (`schedule-stop:${index}:${stop.courseCode}:${stop.roomCode}:${stop.scheduleSlot}`)}
          {#if stop.coords}
            {@const routeActive =
              scheduleRouteStore.routedWeekday ===
                scheduleRouteStore.selectedWeekday &&
              locationStore.routeWaypoints !== null}
            <Marker lngLat={stop.coords}>
              <button
                type="button"
                class="schedule-route-stop-pin"
                class:focused={scheduleRouteStore.focusedStopIndex === index}
                class:routed={routeActive}
                title={`${stop.courseCode} ${stop.section} at ${stop.roomCode ?? "room TBA"}`}
                aria-label={`Show ${stop.courseCode} ${stop.roomCode ?? ""} schedule stop`}
                onclick={() => scheduleRouteStore.focusStop(index)}
              >
                <span>{index + 1}</span>
                <span class="schedule-route-stop-label" transition:fade>
                  {formatMinutes(stop.startMinutes)}
                  {stop.courseCode}
                  {#if stop.roomCode} in {stop.roomCode}{/if}
                </span>
              </button>
            </Marker>
          {/if}
        {/each}
        {#if !showOnlyEvents}
          {#each filteredBuildings as building (`building:${building.id}`)}
            {#if building.lat && building.lon}
              {@const editKey = buildingEditKey(building.id)}
              {@const position = getEditablePosition(editKey, {
                lat: building.lat,
                lon: building.lon,
                version: getLoadedVersion(building.version),
              })}
              {@const centralHoverPreview = shouldShowEntityHoverPreview()}
              {@const previewSuppressed =
                centralHoverPreview &&
                isBuildingHoverPreview(
                  entityHoverPreviewStore.entity,
                  building.id,
                )}
              {#key `${editKey}:${canDragPin(editKey)}`}
                <Marker
                  lngLat={[position.lon, position.lat]}
                  draggable={canDragPin(editKey)}
                  onclick={() =>
                    handleBuildingMarkerClick(
                      building.buildingName,
                      position.lat,
                      position.lon,
                    )}
                  ondragstart={() => beginMarkerDrag(editKey)}
                  ondragend={(e) =>
                    handleBuildingDragEnd(
                      e,
                      building.id,
                      building.buildingName,
                      position,
                    )}
                >
                  <MapEntityPin
                    label={building.buildingName}
                    starred={savedPlaces.has("building", building.buildingName)}
                    active={activeBuildingName === building.buildingName}
                    editable={canDragPin(editKey)}
                    editing={selectedEditKey === editKey}
                    dimmed={isBuildingDimmedForEventFocus(building.id) ||
                      isDimmedForDirections(position.lat, position.lon)}
                    myClass={isMyClassBuilding(building.id)}
                    eventLinked={isBuildingEventLinked(building.id)}
                    hovered={hoveredEditKey === editKey}
                    saveState={savingEditKey === editKey
                      ? "saving"
                      : savedEditKey === editKey
                        ? "saved"
                        : failedEditKey === editKey
                          ? "failed"
                          : "idle"}
                    labelVisible={!isDimmedForDirections(
                      position.lat,
                      position.lon,
                    ) &&
                      (zoomLevel >= LABEL_MIN_ZOOM ||
                        activeBuildingName === building.buildingName ||
                        isMyClassBuilding(building.id))}
                    useCentralHoverPreview={centralHoverPreview}
                    {previewSuppressed}
                    onpointerenter={(event) =>
                      handleBuildingPinPointerEnter(building, editKey, event)}
                    onpointerleave={() =>
                      handleBuildingPinPointerLeave(editKey)}
                  >
                    <PinGlyph
                      name={isClassBuilding(
                        building,
                        classVenuesStore.buildingIdsWithClasses,
                      )
                        ? "school"
                        : "building"}
                      size={17}
                    />
                  </MapEntityPin>
                </Marker>
              {/key}
            {/if}
          {/each}
        {/if}
        {#if listingJeeps && jeepneyStore.listTab !== "campus"}
          {@const pins =
            jeepneyStore.listTab === "near"
              ? nearJeepStops.map(({ route, stop, stopIndex }) => ({
                  stop,
                  color: routeDisplay(route).color,
                  open: () => {
                    jeepneyStore.openRouteOnMap(route.id);
                    jeepneyStore.openStop(stopIndex);
                  },
                }))
              : awayJeepStops.map((stop) => ({
                  stop,
                  color: "var(--theme-pin-place)",
                  open: undefined,
                }))}
          {#each pins as pin (`${pin.color}:${pin.stop.lat},${pin.stop.lon}`)}
            <Marker lngLat={[pin.stop.lon, pin.stop.lat]}>
              <MapEntityPin
                tone="stop"
                active
                balloon="medium"
                label={pin.stop.name}
                color={pin.color}
                onclick={pin.open}
              >
                <PinGlyph name="jeep" size={17} />
              </MapEntityPin>
            </Marker>
          {/each}
        {/if}
        {#if activeRouteId}
          {#each activeRouteStops as stop, i (`${activeRouteId}-${i}-${stop.name}`)}
            {@const loopEnd = activeRouteIsLoop ? activeRouteStops.length - 1 : -1}
            {@const isHovered =
              jeepneyStore.hoveredStopIndex === i ||
              (i === 0 && jeepneyStore.hoveredStopIndex === loopEnd)}
            {@const isSelected =
              jeepneyStore.selectedStopIndex === i ||
              (i === 0 && jeepneyStore.selectedStopIndex === loopEnd)}
            {#if i !== loopEnd}
            {@const boardHere =
              jeepneyStore.selectedStopIndex === null &&
              jeepneyStore.nearStops[0]?.routeId === activeRouteId &&
              jeepneyStore.nearStops[0]?.stopIndex === i}
            <Marker lngLat={[stop.lon, stop.lat]}>
              <!-- svelte-ignore a11y_no_static_element_interactions -->
              <div
                class="jeepney-stop-pin"
                class:jeepney-stop-pin--selected={isSelected}
                onmouseenter={() => jeepneyStore.setHoveredStop(i)}
                onmouseleave={() => jeepneyStore.setHoveredStop(null)}
              >
                <MapEntityPin
                  tone="stop"
                  label={stop.name}
                  ariaLabel={`${activeRouteStopNoun} ${i + 1}: ${stop.name}`}
                  color={activeRouteColor}
                  active={isSelected || boardHere}
                  balloon={isSelected ? "chosen" : "medium"}
                  hovered={isHovered}
                  labelVisible={isHovered ||
                    jeepneyStore.selectedStopIndex === null}
                  onclick={(event) => {
                    event.stopPropagation();
                    jeepneyStore.openStop(i);
                  }}
                >
                  <PinGlyph name="jeep" size={17} />
                </MapEntityPin>
              </div>
            </Marker>
            {/if}
          {/each}
        {/if}

        {#if !showOnlyEvents}
          {#each filteredDorms as dorm (`dorm:${dorm.id}`)}
            {#if dorm.lat && dorm.lon}
              {@const editKey = dormEditKey(dorm.id)}
              {@const position = getEditablePosition(editKey, {
                lat: dorm.lat,
                lon: dorm.lon,
                version: getLoadedVersion(dorm.version),
              })}
              {@const centralHoverPreview = shouldShowEntityHoverPreview()}
              {@const previewSuppressed =
                centralHoverPreview &&
                isDormHoverPreview(entityHoverPreviewStore.entity, dorm.id)}
              {#key `${editKey}:${canDragPin(editKey)}`}
                <Marker
                  lngLat={[position.lon, position.lat]}
                  draggable={canDragPin(editKey)}
                  onclick={() =>
                    handleDormMarkerClick(
                      dorm.dormName,
                      position.lat,
                      position.lon,
                    )}
                  ondragstart={() => beginMarkerDrag(editKey)}
                  ondragend={(e) =>
                    handleDormDragEnd(e, dorm.id, dorm.dormName, position)}
                >
                  <MapEntityPin
                    label={dorm.dormName}
                    starred={savedPlaces.has("dorm", dorm.dormName)}
                    tone={dorm.isUpManaged ? "dorm" : "privateDorm"}
                    active={activeDormName === dorm.dormName}
                    dimmed={isDormDimmedForEventFocus(dorm.id) ||
                      isDimmedForDirections(position.lat, position.lon)}
                    eventLinked={isDormEventLinked(dorm.id)}
                    editable={canDragPin(editKey)}
                    editing={selectedEditKey === editKey}
                    hovered={hoveredEditKey === editKey}
                    saveState={savingEditKey === editKey
                      ? "saving"
                      : savedEditKey === editKey
                        ? "saved"
                        : failedEditKey === editKey
                          ? "failed"
                          : "idle"}
                    labelVisible={!isDimmedForDirections(
                      position.lat,
                      position.lon,
                    ) &&
                      (zoomLevel >= LABEL_MIN_ZOOM ||
                        activeDormName === dorm.dormName)}
                    useCentralHoverPreview={centralHoverPreview}
                    {previewSuppressed}
                    onpointerenter={(event) =>
                      handleDormPinPointerEnter(dorm, editKey, event)}
                    onpointerleave={() => handleDormPinPointerLeave(editKey)}
                  >
                    <PinGlyph name="dorm" size={17} />
                  </MapEntityPin>
                </Marker>
              {/key}
            {/if}
          {/each}

          {#each filteredPlaces as place (`place:${place.id}`)}
            {#if place.lat != null && place.lon != null && (poiPinsVisible || sponsoredPlacePins.has(place.name) || (queryStore.category === "place" && queryStore.inputValue === place.name))}
              {@const centralHoverPreview = shouldShowEntityHoverPreview()}
              {@const previewSuppressed =
                centralHoverPreview &&
                isPlaceHoverPreview(entityHoverPreviewStore.entity, place.id)}
              {@const pinSponsorId = sponsoredPlacePins.get(place.name)}
              <Marker lngLat={[place.lon, place.lat]}>
                <MapEntityPin
                  label={place.name}
                  starred={savedPlaces.has("place", place.name)}
                  tone={isLandmarkPlace(place) ? "landmark" : "establishment"}
                  active={queryStore.category === "place" &&
                    queryStore.inputValue === place.name}
                  dimmed={isDimmedForDirections(place.lat, place.lon)}
                  labelVisible={!isDimmedForDirections(place.lat, place.lon) &&
                    (zoomLevel >= POI_LABEL_MIN_ZOOM ||
                      (queryStore.category === "place" &&
                        queryStore.inputValue === place.name))}
                  sponsored={pinSponsorId !== undefined}
                  useCentralHoverPreview={centralHoverPreview}
                  {previewSuppressed}
                  onclick={() => {
                    if (pinSponsorId) trackSponsorClick(pinSponsorId, "map_pin");
                    handlePlaceMarkerClick(place);
                  }}
                  onpointerenter={(event) =>
                    handlePlacePinPointerEnter(place, event)}
                  onpointerleave={handleDetailPinPointerLeave}
                >
                  {#if isLandmarkPlace(place)}
                    <PinGlyph name="landmark" size={17} />
                  {:else}
                    <PinGlyph name="establishment" size={17} />
                  {/if}
                </MapEntityPin>
              </Marker>
            {/if}
          {/each}
        {/if}

        {#if !showOnlyEvents}
          {#each filteredOrganizations as { org, lat, lon } (`org:${org.id}`)}
            {#if orgPinsVisible || activeOrgName === org.name}
            {@const centralHoverPreview = shouldShowEntityHoverPreview()}
            {@const previewSuppressed =
              centralHoverPreview &&
              isOrganizationHoverPreview(entityHoverPreviewStore.entity, org.id)}
            <Marker lngLat={[lon, lat]}>
              <MapEntityPin
                label={org.name}
                tone={isStudentOrganization(org.category)
                  ? "organization"
                  : "office"}
                active={activeOrgName === org.name}
                dimmed={isDimmedForDirections(lat, lon)}
                labelVisible={!isDimmedForDirections(lat, lon) &&
                  (zoomLevel >= POI_LABEL_MIN_ZOOM ||
                    activeOrgName === org.name)}
                useCentralHoverPreview={centralHoverPreview}
                {previewSuppressed}
                onclick={() => handleOrgMarkerClick(org.name, lat, lon)}
                onpointerenter={(event) =>
                  handleOrganizationPinPointerEnter(org, event)}
                onpointerleave={handleDetailPinPointerLeave}
              >
                {#if isStudentOrganization(org.category)}
                  <PinGlyph name="organization" size={17} />
                {:else}
                  <PinGlyph name="office" size={17} />
                {/if}
              </MapEntityPin>
            </Marker>
            {/if}
          {/each}
        {/if}
      </MapLibre>
    {/if}
  </div>

  {#if eventPlacementStore.active}
    {#if md.current}
      <div
        bind:this={editChromeEl}
        class="edit-dock event-placement-dock"
        role="status"
        aria-live="polite"
      >
        <p class="edit-dock-status">
          {eventPlacementStore.creating
            ? "Creating event…"
            : "Tap the map to place the event"}
        </p>
        <button
          class="edit-dock-action cancel"
          type="button"
          disabled={eventPlacementStore.creating}
          onclick={() => eventPlacementStore.cancel()}
        >
          Cancel
        </button>
      </div>
    {:else}
      <div
        bind:this={editChromeEl}
        class="event-placement-toolbar"
        role="status"
        aria-live="polite"
      >
        <div class="event-placement-copy">
          <strong>Choose event location on the map</strong>
          <span>
            {eventPlacementStore.creating
              ? "We're creating the event at the selected map point..."
              : "Click or tap the map point where this event should appear."}
          </span>
        </div>
        <button
          class="event-placement-cancel"
          type="button"
          disabled={eventPlacementStore.creating}
          onclick={() => eventPlacementStore.cancel()}
        >
          Cancel
        </button>
      </div>
    {/if}
  {:else if additionProposalStore.pinPickActive}
    {#if md.current}
      <div
        bind:this={editChromeEl}
        class="edit-dock event-placement-dock"
        role="status"
        aria-live="polite"
      >
        <p class="edit-dock-status">
          Tap the map to set the pin location. The preview shows how it will
          look after approval.
        </p>
        <button
          class="edit-dock-action cancel"
          type="button"
          onclick={() => additionProposalStore.cancelMapPin()}
        >
          Cancel
        </button>
      </div>
    {:else}
      <div
        bind:this={editChromeEl}
        class="event-placement-toolbar"
        role="status"
        aria-live="polite"
      >
        <div class="event-placement-copy">
          <strong>Choose a map pin location</strong>
          <span>
            Click or tap the map where this entry should appear. The preview
            pin shows how it will look after approval.
          </span>
        </div>
        <button
          class="event-placement-cancel"
          type="button"
          onclick={() => additionProposalStore.cancelMapPin()}
        >
          Cancel
        </button>
      </div>
    {/if}
  {:else if isMapPinSuggestMode()}
    <div
      bind:this={editChromeEl}
      class="edit-dock map-edit-dock"
      role="status"
      aria-live="polite"
    >
      <p class="edit-dock-status">
        Drag the highlighted pin, then release to submit for review.
      </p>
    </div>
  {:else if isMapEditEnabled()}
    {#if md.current}
      <div
        bind:this={editChromeEl}
        class="edit-dock map-edit-dock"
        role="status"
        aria-live="polite"
      >
        {#if editStatusMessage}
          <p class="edit-dock-status">{editStatusMessage}</p>
        {/if}
        <div class="edit-dock-actions">
          <button
            class="edit-dock-action"
            disabled={!undoMove || undoingEditKey !== null}
            onclick={undoLastMove}
            title={undoMove
              ? `Undo move for ${undoMove.name}`
              : "No move to undo yet"}
            aria-label="Undo last pin move"
          >
            <Undo2 size={18} />
            <span>Undo</span>
          </button>
          <button
            class="edit-dock-action"
            disabled={!redoMove || undoingEditKey !== null}
            onclick={redoMoveBranch}
            title={redoMove
              ? `Redo move for ${redoMove.name}`
              : "No move to redo yet"}
            aria-label="Redo last pin move"
          >
            <Redo2 size={18} />
            <span>Redo</span>
          </button>
        </div>
      </div>
    {:else}
      <div
        bind:this={editChromeEl}
        class="map-edit-toolbar"
        role="status"
        aria-live="polite"
      >
        <div class="map-edit-summary">
          <div class="map-edit-copy">
            <strong>Editing map</strong>
            <span>
              {editStatusMessage ??
                `Click pins for details or drag to move. ${undoShortcutLabel} undo, ${undoShortcutLabel.replace("Z", "Y")} redo.`}
            </span>
          </div>
        </div>
        <div class="map-edit-actions">
          <button
            class="map-edit-action"
            disabled={!undoMove || undoingEditKey !== null}
            onclick={undoLastMove}
            title={undoMove
              ? `Undo move for ${undoMove.name}`
              : "No move to undo yet"}
            aria-label="Undo last pin move"
          >
            {#if undoingEditKey && undoMove}
              Undoing
            {:else}
              Undo
            {/if}
          </button>
          <button
            class="map-edit-action"
            disabled={!redoMove || undoingEditKey !== null}
            onclick={redoMoveBranch}
            title={redoMove
              ? `Redo move for ${redoMove.name}`
              : "No move to redo yet"}
            aria-label="Redo last pin move"
          >
            {#if undoingEditKey && redoMove}
              Redoing
            {:else}
              Redo
            {/if}
          </button>
        </div>
      </div>
    {/if}
  {/if}
</div>

<style>
  .map-shell {
    position: fixed;
    inset: 0;
    pointer-events: none;
    z-index: 0;
  }

  .map-container {
    position: fixed;
    top: 0;
    left: 0;
    width: 100%;
    height: 100%;
    z-index: 0;
    pointer-events: auto;
    /* The basemap's ground colour (MAP_BASEMAP_PALETTE.background): on a slow
       connection the chrome paints before the first tiles, and a bare white
       page under it read as broken. */
    background: var(--theme-green-soft, rgb(238, 244, 236));
  }

  /* Marker wrappers are stacking contexts (transform), so pin-level z-index
     can't lift a pin above sibling markers — raise the wrapper instead. */
  .map-container :global(.maplibregl-marker:has(.map-entity-pin.sponsored)) {
    z-index: 2;
  }

  /* The selected place's name card sits above every neighbouring pin. */
  .map-container :global(.maplibregl-marker:has(.map-entity-pin.active)) {
    z-index: 3;
  }

  .map-shell :global(.edit-dock),
  .map-shell :global(.map-edit-toolbar),
  .map-shell :global(.event-placement-toolbar) {
    pointer-events: auto;
    z-index: 18;
  }

  .map-edit-toolbar {
    position: fixed;
    right: calc(
      var(--map-ui-padding, 0.5rem) + var(--bottom-fab-inset, 3.75rem)
    );
    bottom: calc(
      var(--status-bar-block-height, 2.75rem) +
        var(--bottom-fab-gap, var(--map-ui-padding, 0.5rem)) +
        env(safe-area-inset-bottom, 0px)
    );
    left: calc(
      var(--map-search-chrome-width, min(31rem, calc(100vw - 15rem))) +
        var(--map-ui-padding, 0.5rem) + var(--bottom-fab-gap, 0.5rem)
    );
    z-index: 18;
    display: flex;
    align-items: center;
    gap: 0.5rem;
    width: auto;
    min-width: 0;
    max-width: calc(
      100% - var(--map-search-chrome-width, min(31rem, calc(100vw - 15rem))) -
        var(--map-ui-padding, 0.5rem) * 2 - var(--bottom-fab-inset, 3.75rem) -
        var(--bottom-fab-gap, 0.5rem) * 2
    );
    min-height: 2.5rem;
    padding: 0.25rem 0.25rem 0.25rem 0.625rem;
    border: 1px solid var(--theme-green-text, hsla(160, 52%, 32%, 0.35));
    border-radius: 999px;
    background: var(--theme-surface-translucent, rgba(255, 255, 255, 0.94));
    backdrop-filter: blur(12px);
    color: var(--theme-text, hsl(0, 0%, 12%));
    font-size: 0.8125rem;
    box-shadow: 0 10px 28px rgba(0, 0, 0, 0.18);
    pointer-events: auto;
  }

  .map-edit-summary {
    display: flex;
    min-width: 0;
    align-items: center;
  }

  .map-edit-copy {
    display: flex;
    min-width: 0;
    flex-direction: column;
    gap: 0.05rem;
    padding-left: 0.1rem;
  }

  .map-edit-copy strong {
    color: var(--theme-green-text, hsl(160, 84%, 18%));
    font-size: 0.75rem;
    line-height: 1.15;
  }

  .map-edit-copy span {
    display: block;
    min-width: 0;
    overflow: hidden;
    color: var(--theme-text, hsl(0, 0%, 24%));
    font-size: 0.75rem;
    line-height: 1.25;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .map-edit-actions {
    display: flex;
    align-items: center;
    gap: 0.25rem;
    padding-left: 0.25rem;
  }

  .map-edit-action {
    flex: 0 0 auto;
    min-width: 3.75rem;
    overflow: hidden;
    padding: 0.3125rem 0.625rem;
    border: none;
    border-radius: 999px;
    background: hsl(160, 84%, 26%);
    color: white;
    cursor: pointer;
    font: inherit;
    font-size: 0.75rem;
    font-weight: 700;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .map-edit-action:hover:not(:disabled) {
    background: hsl(160, 84%, 20%);
  }

  .map-edit-action:disabled {
    cursor: not-allowed;
    opacity: 0.45;
  }

  .event-placement-toolbar {
    position: fixed;
    right: calc(
      var(--map-ui-padding, 0.5rem) + var(--bottom-fab-inset, 3.75rem)
    );
    bottom: calc(
      var(--status-bar-block-height, 2.75rem) +
        var(--bottom-fab-gap, var(--map-ui-padding, 0.5rem)) +
        env(safe-area-inset-bottom, 0px)
    );
    left: calc(
      var(--map-search-chrome-width, min(31rem, calc(100vw - 15rem))) +
        var(--map-ui-padding, 0.5rem) + var(--bottom-fab-gap, 0.5rem)
    );
    z-index: 18;
    display: flex;
    align-items: center;
    gap: 0.5rem;
    width: auto;
    min-width: 0;
    max-width: calc(
      100% - var(--map-search-chrome-width, min(31rem, calc(100vw - 15rem))) -
        var(--map-ui-padding, 0.5rem) * 2 - var(--bottom-fab-inset, 3.75rem) -
        var(--bottom-fab-gap, 0.5rem) * 2
    );
    min-height: 2.5rem;
    padding: 0.25rem 0.25rem 0.25rem 0.625rem;
    border: 1px solid var(--theme-accent-text, hsla(5, 53%, 32%, 0.35));
    border-radius: 999px;
    background: var(--theme-surface-translucent, rgba(255, 255, 255, 0.96));
    backdrop-filter: blur(12px);
    color: var(--theme-text, hsl(0, 0%, 12%));
    font-size: 0.8125rem;
    box-shadow: 0 10px 28px rgba(0, 0, 0, 0.18);
    pointer-events: auto;
  }

  .event-placement-copy {
    display: flex;
    min-width: 0;
    flex-direction: column;
    gap: 0.05rem;
  }

  .event-placement-copy strong {
    color: var(--theme-accent-text, #7b1113);
    font-size: 0.78rem;
    line-height: 1.15;
  }

  .event-placement-copy span {
    display: block;
    min-width: 0;
    overflow: hidden;
    color: var(--theme-text, hsl(0, 0%, 24%));
    font-size: 0.75rem;
    line-height: 1.25;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .event-placement-cancel {
    flex: 0 0 auto;
    min-width: 3.75rem;
    padding: 0.3125rem 0.625rem;
    border: none;
    border-radius: 999px;
    background: var(--theme-accent-fill, #7b1113);
    color: white;
    cursor: pointer;
    font: inherit;
    font-size: 0.75rem;
    font-weight: 800;
    white-space: nowrap;
  }

  .event-placement-cancel:hover:not(:disabled) {
    background: var(--theme-accent-fill, #5f0d0f);
  }

  .event-placement-cancel:disabled {
    cursor: progress;
    opacity: 0.55;
  }

  .edit-dock {
    position: fixed;
    left: max(0.5rem, env(safe-area-inset-left, 0px));
    right: calc(
      var(--bottom-fab-inset, 3.25rem) +
        max(0.5rem, env(safe-area-inset-right, 0px))
    );
    bottom: calc(
      var(--status-bar-block-height, 2.75rem) +
        var(--bottom-fab-gap, var(--map-ui-padding, 0.5rem)) +
        env(safe-area-inset-bottom, 0px)
    );
    z-index: 18;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.375rem;
    min-width: 0;
    min-height: 2rem;
    max-height: 2.75rem;
    padding: 0.25rem 0.375rem 0.25rem 0.625rem;
    border: 1px solid var(--theme-green-text, hsla(160, 52%, 32%, 0.35));
    border-radius: 999px;
    background: var(--theme-surface-translucent, rgba(255, 255, 255, 0.96));
    backdrop-filter: blur(12px);
    box-shadow: 0 10px 28px rgba(0, 0, 0, 0.18);
    pointer-events: auto;
  }

  .event-placement-dock {
    border-color: var(--theme-accent-text, hsla(5, 53%, 32%, 0.35));
  }

  .edit-dock-status {
    flex: 1 1 auto;
    min-width: 0;
    margin: 0;
    overflow: hidden;
    color: var(--theme-text, hsl(0, 0%, 24%));
    font-size: 0.75rem;
    font-weight: 500;
    line-height: 1.25;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .edit-dock-actions {
    display: flex;
    flex: 0 0 auto;
    align-items: center;
    gap: 0.375rem;
  }

  .edit-dock-action {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 0.2rem;
    flex: 0 0 auto;
    min-width: 2.25rem;
    min-height: 2rem;
    padding: 0.25rem 0.625rem;
    border: none;
    border-radius: 999px;
    background: hsl(160, 84%, 26%);
    color: white;
    cursor: pointer;
    font: inherit;
    font-size: 0.75rem;
    font-weight: 600;
    white-space: nowrap;
  }

  .edit-dock-action :global(svg) {
    flex-shrink: 0;
  }

  .edit-dock-action span {
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .edit-dock-action:hover:not(:disabled) {
    background: hsl(160, 84%, 20%);
  }

  .edit-dock-action:disabled {
    cursor: not-allowed;
    opacity: 0.45;
  }

  .edit-dock-action.cancel {
    background: var(--theme-accent-fill, #7b1113);
  }

  .edit-dock-action.cancel:hover:not(:disabled) {
    background: var(--theme-accent-fill, #5f0d0f);
  }

  /* Numbered intermediate stops while Get Directions is open (#966). */

  .directions-waypoint:focus-visible {
    outline: 2px solid white;
    outline-offset: 1px;
  }

  .directions-origin-pin {
    width: 1rem;
    height: 1rem;
    border: 3px solid var(--theme-pin-class);
    border-radius: 50%;
    background-color: var(--theme-pin-ring);
    box-shadow: 0 2px 6px rgba(0, 0, 0, 0.28);
    position: relative;
    z-index: 71;
  }

  .addition-draft-pin {
    width: 1.125rem;
    height: 1.125rem;
    background-color: var(--theme-accent-fill, hsl(5, 53%, 42%));
    border: 3px solid white;
    border-radius: 50% 50% 50% 0;
    transform: rotate(-45deg);
    box-shadow: 0 2px 6px rgba(0, 0, 0, 0.28);
    position: relative;
    z-index: 71;
  }

  .event-marker-anchor {
    position: relative;
    z-index: 80;
    display: block;
    width: 0;
    height: 0;
    pointer-events: none;
  }

  .event-anchor-dot {
    position: absolute;
    top: 0;
    left: 0;
    z-index: 2;
    width: 0.7rem;
    height: 0.7rem;
    border: 2px solid white;
    border-radius: 999px;
    background: var(--theme-accent-fill, #7b1113);
    box-shadow:
      0 0 0 0.14rem rgba(123, 17, 19, 0.22),
      0 0.15rem 0.35rem rgba(0, 0, 0, 0.24);
    translate: -50% -50%;
    pointer-events: none;
  }

  .event-anchor-connector {
    position: absolute;
    top: -0.05rem;
    left: 0.05rem;
    z-index: 1;
    display: none;
    width: 2rem;
    height: 0.2rem;
    border-radius: 999px;
    background: rgba(123, 17, 19, 0.72);
    box-shadow: 0 0 0 2px white;
    transform: rotate(-38deg);
    transform-origin: left center;
    pointer-events: none;
  }

  .event-marker-anchor.anchored .event-anchor-connector {
    display: block;
  }

  .event-callout {
    position: absolute;
    bottom: 0.68rem;
    left: 0;
    z-index: 3;
    display: inline-flex;
    flex-direction: column;
    align-items: flex-start;
    translate: -50% 0;
    pointer-events: auto;
  }

  .event-callout.anchored {
    bottom: 1.08rem;
    left: 1.32rem;
    translate: 0 0;
  }

  .event-edit-pin {
    all: unset;
    position: absolute;
    bottom: 0.68rem;
    left: 0;
    z-index: 90;
    display: inline-flex;
    min-width: 4.75rem;
    min-height: 3rem;
    align-items: center;
    gap: 0.35rem;
    padding: 0.22rem 0.35rem 0.22rem 0.22rem;
    border: 2px solid white;
    border-radius: 999px;
    background: var(--theme-accent-fill, #7b1113);
    color: white;
    cursor: grab;
    line-height: 1;
    pointer-events: auto;
    touch-action: none;
    box-shadow:
      0 0 0 0.2rem rgba(250, 204, 21, 0.92),
      0 0.55rem 1.1rem rgba(0, 0, 0, 0.34);
    transform-origin: bottom center;
    translate: -50% 0;
  }

  .event-edit-pin::after {
    content: "";
    position: absolute;
    top: calc(100% - 0.2rem);
    left: 50%;
    width: 0.55rem;
    height: 0.55rem;
    border-right: 2px solid white;
    border-bottom: 2px solid white;
    background: inherit;
    pointer-events: none;
    rotate: 45deg;
    translate: -50% 0;
  }

  .event-edit-pin.hovered,
  .event-edit-pin.editing {
    transform: scale(1.05);
  }

  .event-edit-pin.editing {
    cursor: grabbing;
  }

  .event-edit-icon,
  .event-edit-handle {
    display: inline-flex;
    flex: 0 0 auto;
    align-items: center;
    justify-content: center;
    border-radius: 999px;
  }

  .event-edit-icon {
    width: 2.2rem;
    height: 2.2rem;
    background: rgba(255, 255, 255, 0.18);
  }

  .event-edit-handle {
    width: 2.25rem;
    height: 2.25rem;
    margin-left: 0.1rem;
    background: rgba(255, 255, 255, 0.16);
  }

  .event-edit-copy {
    display: grid;
    min-width: 0;
    gap: 0.12rem;
    pointer-events: none;
  }

  .event-edit-copy span,
  .event-edit-copy strong {
    overflow: hidden;
    max-width: 9rem;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .event-edit-copy span {
    font-size: 0.72rem;
    font-weight: 900;
    line-height: 1.05;
  }

  .event-edit-copy strong {
    font-size: 0.62rem;
    line-height: 1;
    text-transform: uppercase;
  }

  .event-edit-pin.saving {
    box-shadow:
      0 0 0 0.22rem hsl(45, 94%, 47%),
      0 0.55rem 1.1rem rgba(0, 0, 0, 0.34);
  }

  .event-edit-pin.saved {
    box-shadow:
      0 0 0 0.22rem hsl(145, 63%, 42%),
      0 0.55rem 1.1rem rgba(0, 0, 0, 0.34);
  }

  .event-edit-pin.failed {
    box-shadow:
      0 0 0 0.22rem hsl(0, 72%, 51%),
      0 0.55rem 1.1rem rgba(0, 0, 0, 0.34);
  }

  .event-pin-stack {
    position: relative;
    margin-top: 0.5rem;
    display: grid;
    width: min(15rem, calc(100vw - 2rem));
    overflow: hidden;
    border: 2px solid white;
    border-radius: 1rem;
    background: var(--theme-surface, white);
    box-shadow:
      0 0 0 0.16rem rgba(123, 17, 19, 0.28),
      0 0.55rem 1.15rem rgba(0, 0, 0, 0.34);
  }

  .event-stack-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.45rem;
    padding: 0.42rem 0.45rem 0.42rem 0.6rem;
    background: var(--theme-accent-fill, #7b1113);
    color: white;
  }

  .event-stack-heading {
    display: grid;
    min-width: 0;
    gap: 0.1rem;
  }

  .event-stack-heading strong {
    font-size: 0.72rem;
    line-height: 1;
    text-transform: uppercase;
  }

  .event-stack-heading span {
    overflow: hidden;
    font-size: 0.72rem;
    font-weight: 800;
    line-height: 1.15;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .event-stack-close {
    all: unset;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 1.35rem;
    height: 1.35rem;
    flex: 0 0 auto;
    border: 1px solid rgba(255, 255, 255, 0.42);
    border-radius: 999px;
    background: rgba(255, 255, 255, 0.16);
    cursor: pointer;
    color: white;
  }

  .event-stack-close:hover,
  .event-stack-close:focus-visible {
    background: rgba(255, 255, 255, 0.28);
  }

  .event-stack-close:focus-visible {
    outline: 2px solid white;
    outline-offset: 1px;
  }

  .event-stack-list {
    display: grid;
    gap: 1px;
    background: var(--theme-accent-soft, #eee1e1);
  }

  .event-stack-item {
    all: unset;
    display: grid;
    grid-template-columns: 2rem minmax(0, 1fr);
    align-items: center;
    gap: 0.45rem;
    padding: 0.42rem 0.5rem;
    background: var(--theme-surface, white);
    color: var(--theme-text, #18181b);
    cursor: pointer;
  }

  .event-stack-item:hover,
  .event-stack-item:focus-visible,
  .event-stack-item.active {
    background: var(--theme-accent-soft, #fdf3f3);
  }

  .event-stack-item:focus-visible {
    outline: 2px solid var(--theme-accent-text, #7b1113);
    outline-offset: -2px;
  }

  .event-stack-thumb,
  .event-stack-icon {
    width: 2rem;
    height: 2rem;
    border-radius: 0.5rem;
  }

  .event-stack-thumb {
    object-fit: contain;
    background: var(--theme-surface-2, hsl(0, 0%, 96%));
  }

  .event-stack-icon {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    background: var(--theme-accent-soft, #fdf3f3);
    color: var(--theme-accent-text, #7b1113);
  }

  .event-stack-copy {
    display: grid;
    min-width: 0;
    gap: 0.16rem;
  }

  .event-stack-title {
    overflow: hidden;
    color: var(--theme-accent-text, #7b1113);
    font-size: 0.76rem;
    font-weight: 900;
    line-height: 1.15;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .event-stack-meta {
    color: var(--theme-text-2, #71717a);
    font-size: 0.62rem;
    font-weight: 800;
    line-height: 1;
    text-transform: uppercase;
  }

  @media (max-width: 47.99rem) {
    .event-edit-pin {
      min-height: 3.35rem;
      padding-right: 0.42rem;
    }

    .event-edit-icon,
    .event-edit-handle {
      width: 2.55rem;
      height: 2.55rem;
    }

    .event-edit-copy span,
    .event-edit-copy strong {
      max-width: 7rem;
    }

    .event-pin-stack {
      width: min(13rem, calc(100vw - 1rem));
    }
  }

  .event-route-stop-pin {
    position: relative;
    z-index: 64;
    display: flex;
    width: 1.35rem;
    height: 1.35rem;
    align-items: center;
    justify-content: center;
    border: 2px solid white;
    border-radius: 50%;
    background: var(--theme-accent-fill, #7b1113);
    color: white;
    font-size: 0.72rem;
    font-weight: 800;
    box-shadow: 0 2px 0.5rem rgba(0, 0, 0, 0.32);
  }

  .event-route-stop-label {
    position: absolute;
    bottom: calc(100% + 0.35rem);
    left: 50%;
    translate: -50% 0;
    width: max-content;
    padding: 0.25rem 0.5rem;
    border-radius: 0.5rem;
    background: var(--theme-surface, white);
    color: var(--theme-text, #18181b);
    font-size: 0.72rem;
    font-weight: 700;
    opacity: 0;
    pointer-events: none;
    box-shadow: 0 2px 0.5rem rgba(0, 0, 0, 0.2);
  }

  .event-route-stop-pin:hover .event-route-stop-label {
    opacity: 1;
  }

  .schedule-route-stop-pin {
    all: unset;
    position: relative;
    z-index: 66;
    box-sizing: border-box;
    display: flex;
    width: 1.45rem;
    height: 1.45rem;
    align-items: center;
    justify-content: center;
    border: 2px solid white;
    border-radius: 50%;
    background: #2563eb;
    color: white;
    cursor: pointer;
    font-size: 0.72rem;
    font-weight: 800;
    box-shadow: 0 2px 0.5rem rgba(0, 0, 0, 0.32);
    transition:
      background-color 0.15s ease,
      transform 0.15s ease,
      box-shadow 0.15s ease;
  }

  .schedule-route-stop-pin.routed {
    background: var(--theme-accent-fill, #7b1113);
  }

  .schedule-route-stop-pin.focused,
  .schedule-route-stop-pin:hover,
  .schedule-route-stop-pin:focus-visible {
    transform: translateY(-1px) scale(1.08);
    box-shadow:
      0 0 0 0.18rem rgba(250, 204, 21, 0.88),
      0 2px 0.5rem rgba(0, 0, 0, 0.32);
  }

  .schedule-route-stop-pin:focus-visible {
    outline: 2px solid var(--theme-accent-text, #7b1113);
    outline-offset: 3px;
  }

  .schedule-route-stop-label {
    position: absolute;
    bottom: calc(100% + 0.35rem);
    left: 50%;
    translate: -50% 0;
    width: max-content;
    max-width: 12rem;
    padding: 0.25rem 0.5rem;
    border-radius: 0.5rem;
    background: var(--theme-surface, white);
    color: var(--theme-text, #18181b);
    font-size: 0.72rem;
    font-weight: 700;
    opacity: 0;
    overflow: hidden;
    pointer-events: none;
    text-overflow: ellipsis;
    white-space: nowrap;
    box-shadow: 0 2px 0.5rem rgba(0, 0, 0, 0.2);
  }

  .schedule-route-stop-pin.focused .schedule-route-stop-label,
  .schedule-route-stop-pin:hover .schedule-route-stop-label,
  .schedule-route-stop-pin:focus-visible .schedule-route-stop-label {
    opacity: 1;
  }

  @media (prefers-reduced-motion: reduce) {
    .schedule-route-stop-pin {
      transition: none;
    }
  }

</style>
