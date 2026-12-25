<script lang="ts">
  import { onMount } from "svelte";
  import { getAppData } from "@lib/context";
  import {
    createEntityUrlSync,
    friendsCodeFromPath,
    isScreenId,
  } from "@lib/entity-url-sync";
  import { openCampusBrowse } from "@lib/browse-campus";
  import { getTransitStopIndex } from "@lib/transit-urls";
  import { campusTransit } from "../../campus.config";
  import {
    getBuildingCanonicalPath,
    getOrganizationCanonicalPath,
    getPlaceCanonicalPath,
    getRoomCanonicalPath,
  } from "@lib/entity-urls";
  import { orgCategoryLabel } from "@constants/org-categories";
  import { placeCategoryLabel } from "@constants/place-categories";
  import {
    resetDocumentMeta,
    setDocumentTitle,
    updateTermAwareDocumentMeta,
  } from "@lib/term-document-meta";
  import { DEFAULT_TITLE } from "@lib/site";
  import { transitRouteNoun } from "@lib/transit-route-kind";
  import {
    appBootstrapStore,
    currentRoom,
    friendsStore,
    jeepneyStore,
    mapEditStore,
    queryStore,
    sidePanelStore,
    sidebarStore,
    termStore,
    toastStore,
    transitStore,
  } from "@lib/store.svelte";

  const appData = getAppData();
  let sync = $state<ReturnType<typeof createEntityUrlSync> | null>(null);

  onMount(() => {
    // Create + init synchronously. Don't gate the controller on termStore.init()
    // resolving: init() only reads the current term ids (and the term param
    // already in the URL), and the $effect below re-syncs reactively once term
    // data arrives. Gating meant a slow/failed term load left `sync` null and
    // silently broke all entity URL syncing (SEO + shareable links).
    const controller = createEntityUrlSync({
      getAppData: appData,
      hydrateQuery: (query) => {
        queryStore.hydrateQuery(query);
        // Back/forward onto a place picked from a list keeps its breadcrumb.
        if (query.browseOrigin) queryStore.browseOrigin = query.browseOrigin;
      },
      clearQuery: () => {
        queryStore.clearQuery();
        // Panel metadata (a chip's browse list) outranks the query, so Back
        // to home left the list painted over the map.
        sidePanelStore.closePanel();
      },
      onNotFound: () => {
        toastStore.show(
          "Place not found. The link may be old or mistyped.",
          "error",
        );
      },
      getQuerySnapshot: () => ({
        type: queryStore.type,
        category: queryStore.category,
        value: queryStore.queryValue,
        eventSlug: queryStore.selectedEventSlug ?? undefined,
      }),
      setScreen: (screen) => {
        friendsStore.openCode = friendsCodeFromPath(location.pathname);
        sidebarStore.changeOpened(screen ?? "map");
      },
      setTransit: async ({ routeId, stopSlug }) => {
        if (!campusTransit.enabled) return;
        openCampusBrowse(queryStore, sidePanelStore, "jeepney");
        // Back to /transit/ (or to a route from one of its stops) must close
        // what the URL no longer names; returning early left the old route
        // and its pins on screen with the list never coming back.
        if (!routeId) {
          jeepneyStore.clearRoute();
          return;
        }
        const open = () => {
          const route = transitStore.displayRoute(routeId);
          if (!route) return false;
          jeepneyStore.openRouteOnMap(route.id);
          const stopIndex = stopSlug
            ? getTransitStopIndex(route, stopSlug)
            : -1;
          if (stopIndex >= 0) {
            requestAnimationFrame(() => jeepneyStore.openStop(stopIndex));
          } else {
            jeepneyStore.closeStop();
          }
          return true;
        };
        // A bundled route opens at once. Waiting on refresh first left
        // /transit/forestry on the bare route list offline, where the sync
        // probe retries for a minute before giving up.
        if (open()) {
          void transitStore.refresh();
          return;
        }
        await transitStore.refresh();
        open();
      },
    });

    controller.init();
    sync = controller;
    void termStore.init();

    return () => {
      sync?.destroy();
      sync = null;
      resetDocumentMeta();
    };
  });

  $effect(() => {
    sync?.syncFromQuery({
      type: queryStore.type,
      category: queryStore.category,
      value: queryStore.queryValue,
      eventSlug: queryStore.selectedEventSlug ?? undefined,
      browseOrigin: queryStore.browseOrigin,
      room: currentRoom.value,
      editMode: mapEditStore.enabled,
      termId: termStore.activeTermId,
      defaultTermId: termStore.defaultTermId,
      termsLoaded: termStore.loaded,
      screen: isScreenId(sidebarStore.panelOpen) ? sidebarStore.panelOpen : null,
      friendsCode: friendsStore.openCode,
      transitRouteId: jeepneyStore.selectedRouteId,
      transitStopIndex: jeepneyStore.selectedStopIndex,
      transitRoute: transitStore.displayRoute(jeepneyStore.selectedRouteId),
    });
  });

  // A deep link served by the offline app shell resolves once campus data
  // (buildings, orgs…) arrives; retry on each data change until it does.
  $effect(() => {
    void appData().buildings;
    const dataReady =
      appBootstrapStore.hasCachedData ||
      appBootstrapStore.phase === "ready" ||
      appBootstrapStore.phase === "error";
    void sync?.resolvePendingPath(dataReady);
  });

  // A transit page (/transit/, /transit/forestry/…) loads with its own title;
  // once the rider leaves transit it must not linger as the page title.
  const landedOnTransit =
    typeof location !== "undefined" && /^\/transit(\/|$)/.test(location.pathname);

  $effect(() => {
    // Transit is not a search result, so the title used to stay whatever the
    // page loaded with while routes and stops changed underneath it.
    const route = transitStore.getRoute(jeepneyStore.selectedRouteId);
    if (route) {
      const stop =
        jeepneyStore.selectedStopIndex !== null
          ? route.stops[jeepneyStore.selectedStopIndex]
          : null;
      setDocumentTitle(
        stop
          ? `${stop.name} | ${route.name} | Room TBA`
          : `${route.name} ${transitRouteNoun(route)} | UPLB Transit | Room TBA`,
      );
      return;
    }
    if (queryStore.category === "browse" && queryStore.queryValue === "jeepney") {
      setDocumentTitle("Jeepney and bus routes | UPLB Transit | Room TBA");
      return;
    }

    if (queryStore.type !== "result" || queryStore.category === null) {
      if (landedOnTransit) setDocumentTitle(DEFAULT_TITLE);
      else resetDocumentMeta();
      return;
    }

    const termLabel = termStore.activeTerm?.label ?? null;
    const termId = termStore.activeTermId;
    const defaultTermId = termStore.defaultTermId;

    if (queryStore.category === "room" && currentRoom.value) {
      const room = currentRoom.value;
      updateTermAwareDocumentMeta({
        baseTitle: `${room.code} | Room at UPLB`,
        baseDescription: room.building?.name
          ? `Find ${room.code} at UPLB in ${room.building.name} with directions and listed classes.`
          : `Find ${room.code} at UPLB with directions and listed classes.`,
        canonicalPath: getRoomCanonicalPath(room),
        termLabel,
        termId,
        defaultTermId,
      });
      return;
    }

    if (queryStore.category === "building") {
      const buildingName = queryStore.queryValue;
      updateTermAwareDocumentMeta({
        baseTitle: `${buildingName} | Building at UPLB`,
        baseDescription: `Find rooms in ${buildingName} at UPLB with map context and class schedules by room.`,
        canonicalPath: getBuildingCanonicalPath(buildingName),
        termLabel,
        termId,
        defaultTermId,
      });
      return;
    }

    if (queryStore.category === "organization") {
      const organization = appData().organizations?.find(
        (entry) => entry.name === queryStore.queryValue,
      );
      if (!organization) return;
      const category = orgCategoryLabel(organization.category) ?? "Organization";
      updateTermAwareDocumentMeta({
        baseTitle: `${organization.name} | ${category} at UPLB`,
        baseDescription: organization.description ??
          `Find ${organization.name}, a ${category.toLowerCase()} at UPLB, on the campus map.`,
        canonicalPath: getOrganizationCanonicalPath(organization),
        termLabel,
        termId,
        defaultTermId,
      });
      return;
    }

    if (queryStore.category === "place") {
      const place = appData().places?.find(
        (entry) => entry.name === queryStore.queryValue,
      );
      if (!place) return;
      const category = placeCategoryLabel(place.category) ?? "Campus place";
      updateTermAwareDocumentMeta({
        baseTitle: `${place.name} | ${category} at UPLB`,
        baseDescription: place.description ??
          `Find ${place.name}, a ${category.toLowerCase()} at UPLB, on the campus map.`,
        canonicalPath: getPlaceCanonicalPath(place),
        termLabel,
        termId,
        defaultTermId,
      });
      return;
    }

    resetDocumentMeta();
  });
</script>
