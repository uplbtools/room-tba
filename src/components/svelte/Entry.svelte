<script lang="ts">
  import { onMount } from "svelte";
  import "@lib/maplibre-worker";
  import type { InitialSearchState } from "@lib/app-data";
  import { getAppData } from "@lib/context";
  import { findCampusPointBySlug } from "@lib/route-links";
  import { campusTransit } from "../../campus.config";
  import {
    modalStore,
    queryStore,
    directionsStore,
    sidePanelStore,
    locationStore,
    toastStore,
    building3DStore,
    adminAuthStore,
    mapEditStore,
    mapToolsStore,
    mapViewStore,
    travelTimeStore,
    measureRouteStore,
    editorChromeStore,
    jeepneyStore,
    appBootstrapStore,
    plannerStore,
    friendsStore,
    scheduleRouteStore,
    termStore,
    sidebarStore,
    announcementsStore,
  } from "@lib/store.svelte";
  import { isRecentSearch, writeLocalJson } from "@lib/locStorage";
  import { PLANNER_PROGRAM_KEY } from "@lib/planner/program-courses";
  import { decodeSharePlan } from "@lib/planner/share-codec";
  import { resolveSharedPlan } from "@lib/planner/import-shared";
  import Modal from "@ui/modal/Modal.svelte";
  import MainControls from "@ui/controls/MainControls.svelte";
  import Map from "@ui/Map.svelte";
  import MapAttribution from "@ui/MapAttribution.svelte";
  import MeasureRoutePanel from "@ui/MeasureRoutePanel.svelte";
  import CameraDebugHud from "@ui/CameraDebugHud.svelte";
  import MapContextMenu from "@ui/map-chrome/MapContextMenu.svelte";
  import MakilingTrailLayer from "@ui/map/MakilingTrailLayer.svelte";
  import TravelTimeLegend from "@ui/TravelTimeLegend.svelte";
  import Toast from "@ui/Toast.svelte";
  import ContributionRewardWatcher from "@ui/status-bar/ContributionRewardWatcher.svelte";
  import Building3DViewer from "@ui/Building3DViewer.svelte";
  import AdminLoginModal from "@ui/AdminLoginModal.svelte";
  import AccountSettingsModal from "@ui/AccountSettingsModal.svelte";
  import ManageUsersModal from "@ui/modal/ManageUsersModal.svelte";
  import EditorAdditionModal from "@ui/EditorAdditionModal.svelte";
  import PlannerScreen from "@ui/planner/PlannerScreen.svelte";
  import FriendsScreen from "@ui/planner/friends/FriendsScreen.svelte";
  import FinalExamsScreen from "@ui/final-exams/FinalExamsScreen.svelte";
  import AcademicCalendarScreen from "@ui/calendar/AcademicCalendarScreen.svelte";
  import TodayScreen from "@ui/today/TodayScreen.svelte";
  import EntityUrlSync from "@ui/EntityUrlSync.svelte";
  import AppUrlState from "@ui/AppUrlState.svelte";
  import EntityHoverPreview from "@ui/map/EntityHoverPreview.svelte";
  import "./map-chrome/map-chrome.css";
  import { observeBlockHeight } from "@lib/layout-css-vars";
  import {
    dispatchGlobalShortcut,
    getGlobalShortcutAction,
  } from "@lib/keyboard-shortcuts";
  import { dismissEphemeralOverlays } from "@lib/overlay-stack";
  import { trackOverlay } from "@lib/track-overlay.svelte";
  import { debugMode } from "@lib/debug-flag";
  import { installMapOverlays, mapIsBare } from "@lib/map-overlay-sources.svelte";
  import { mapOverlays } from "@lib/stores/map-overlays.svelte";
  import { openCampusBrowse } from "@lib/browse-campus";
  import { getTransitRoutePath, getTransitStopPath } from "@lib/transit-urls";
  import { shouldAutoOpenLandingModal } from "@lib/landing-modal-auto-open";
  import { appScreenFromPath } from "@lib/app-screen-path";
  import { friendsCodeFromPath } from "@lib/entity-url-sync";
  import CampusLoadProgress from "./CampusLoadProgress.svelte";
  import OfflineBanner from "./OfflineBanner.svelte";
  import MapHome from "./MapHome.svelte";
  import FirstRunTips from "./FirstRunTips.svelte";
  import StagingBanner from "./StagingBanner.svelte";
  import AnnouncementBar from "./AnnouncementBar.svelte";
  import KeyboardShortcutsPopup from "./map-chrome/KeyboardShortcutsPopup.svelte";
  import DesktopTopBar from "./map-chrome/DesktopTopBar.svelte";
  import MapControlsStack from "./map-chrome/MapControlsStack.svelte";
  import MapToolsFlyout from "./MapToolsFlyout.svelte";
  import MobileBottomNav from "./map-chrome/MobileBottomNav.svelte";
  import { LANDSCAPE_COMPACT_MEDIA } from "@lib/bottom-sheet-snap";
  import DesignIcon from "./DesignIcon.svelte";
  import { MediaQuery } from "svelte/reactivity";
  import type { RecentSearch } from "@lib/types";
  import { setLiveClasses } from "@lib/amis/live-classes";

  type Props = {
    initialSearch?: InitialSearchState;
    suppressLandingModal?: boolean;
    openToday?: boolean;
    openPlanner?: boolean;
    openFinals?: boolean;
    openCalendar?: boolean;
  };

  const mobile = new MediaQuery("max-width: 47.99rem");
  const landscape = new MediaQuery(LANDSCAPE_COMPACT_MEDIA);
  /** A phone's place sheet: the map above it keeps only Back and Layers. */
  const placeSheetOpen = $derived(
    mobile.current &&
      !landscape.current &&
      !directionsStore.active &&
      queryStore.ownsSheetHeader &&
      queryStore.category !== "browse" &&
      queryStore.category !== "class",
  );
  /** A jeepney route or stop: Back climbs out one page at a time. */
  const jeepPageOpen = $derived(
    mobile.current &&
      !landscape.current &&
      !directionsStore.active &&
      (jeepneyStore.selectedStopIndex !== null ||
        (jeepneyStore.selectedRouteId !== null &&
          queryStore.category === "browse" &&
          queryStore.queryValue === "jeepney")),
  );
  function jeepBack() {
    if (jeepneyStore.selectedStopIndex !== null) jeepneyStore.closeStop();
    else if (jeepneyStore.allStops) jeepneyStore.allStops = false;
    else jeepneyStore.clearRoute();
  }
  /** Map tools on a phone take the sheet, so they leave Back and Layers too. */
  const toolsOpen = $derived(
    mobile.current &&
      !landscape.current &&
      mapToolsStore.open &&
      (mapToolsStore.page === "tools" || mapToolsStore.page === "camera"),
  );
  /** Web: top bar. Tablets keep the phone's bottom nav beside a side card. */
  const web = new MediaQuery("min-width: 64rem");
  const {
    initialSearch,
    suppressLandingModal: suppressLandingModalProp = false,
    openToday: openTodayProp = false,
    openPlanner: openPlannerProp = false,
    openFinals: openFinalsProp = false,
    openCalendar: openCalendarProp = false,
  }: Props = $props();

  // Offline, the service worker answers /planner and friends with the map
  // shell, which has no open* prop; the path still says which screen to open.
  // Read at init: EntityUrlSync normalizes the URL in its onMount.
  const initialScreen =
    typeof window !== "undefined"
      ? appScreenFromPath(window.location.pathname)
      : null;
  const openPlanner = openPlannerProp || initialScreen === "planner";
  const openToday = openTodayProp || initialScreen === "today";
  const openFinals = openFinalsProp || initialScreen === "finals";
  const openCalendar = openCalendarProp || initialScreen === "calendar";
  const initialFriendsCode =
    initialScreen === "friends"
      ? friendsCodeFromPath(window.location.pathname)
      : null;
  const suppressLandingModal =
    suppressLandingModalProp || initialScreen !== null;

  const updateData = (queryHistory: RecentSearch[]) => {
    localStorage.setItem("recent-search", JSON.stringify(queryHistory));
  };

  // Capture one-shot URL params (editor=login, auth_error, account, share
  // codes) at script init. Child components like EntityUrlSync normalize the
  // URL in their onMount, which fires before this parent component's onMount,
  // so reading window.location.search there would see an already-stripped URL.
  const initialUrlSearch =
    typeof window !== "undefined" ? window.location.search : "";

  const appData = getAppData();

  let liveLoads = $state(0);
  onMount(() => {
    const onLive = (event: MessageEvent) => {
      if (event.source !== window || event.origin !== location.origin) return;
      const data = event.data as { type?: unknown; term?: unknown; classes?: unknown } | null;
      if (data?.type !== "ROOM_TBA_LIVE_CLASSES" || typeof data.term !== "number") return;
      if (!Array.isArray(data.classes) || data.classes.length > 20000) return;
      if (setLiveClasses(data.term, data.classes) > 0) liveLoads += 1;
    };
    window.addEventListener("message", onLive);
    return () => window.removeEventListener("message", onLive);
  });

  onMount(() => {
    installMapOverlays();

    // Session state drives account-backed planner sync too. This belongs at the
    // app root: /planner renders without the map-only location control that
    // used to hydrate auth, so direct planner visits were treated as guests.
    void adminAuthStore.hydrate();

    // Cache-first: the sidebar badge and the critical bar need announcements
    // before the user opens anything.
    announcementsStore.init();

    const recentSearchesLS = localStorage.getItem("recent-search");
    try {
      const parsedSearches: unknown[] = JSON.parse(recentSearchesLS ?? "[]");
      // addRecentSearch prepends, so replay oldest first to keep the order.
      parsedSearches.reverse().forEach((parsedSearch) => {
        if (isRecentSearch(parsedSearch)) {
          queryStore.addRecentSearch(parsedSearch);
        }
      });
    } catch {
      queryStore.recentSearches = [];
    }
    if (initialSearch) {
      queryStore.hydrateQuery({
        category: initialSearch.category,
        type: "result",
        value: initialSearch.value,
        eventSlug: initialSearch.eventSlug,
      });
    }

    const urlParams = new URLSearchParams(initialUrlSearch);

    if (urlParams.get("editor") === "login") {
      adminAuthStore.openLogin();
      window.history.replaceState({}, "", window.location.pathname);
    }

    const authError = urlParams.get("auth_error");
    if (authError) {
      adminAuthStore.oauthError = authError;
      adminAuthStore.openLogin();
      window.history.replaceState({}, "", window.location.pathname);
    }

    const accountEvent = urlParams.get("account");
    if (accountEvent === "email-changed") {
      toastStore.show("Email address updated.", "success");
      adminAuthStore.openAccountSettings();
      window.history.replaceState({}, "", window.location.pathname);
    } else if (accountEvent === "google-linked") {
      toastStore.show("Google account connected.", "success");
      adminAuthStore.openAccountSettings();
      window.history.replaceState({}, "", window.location.pathname);
    }

    // Deep links from the /admin dashboard: open the review queue, user
    // management, or account settings once the session is known.
    const wantsReview = urlParams.get("review") === "1";
    const wantsUsers = urlParams.get("manage") === "users";
    const wantsSettings = accountEvent === "settings";
    if (wantsReview || wantsUsers || wantsSettings) {
      window.history.replaceState({}, "", window.location.pathname);
      void adminAuthStore.refresh().then(() => {
        if (!adminAuthStore.isLoggedIn) {
          adminAuthStore.openLogin();
        } else if (wantsReview && adminAuthStore.canReview) {
          modalStore.openModal("review");
        } else if (wantsUsers && adminAuthStore.role === "admin") {
          adminAuthStore.openManageUsers();
        } else if (wantsSettings) {
          adminAuthStore.openAccountSettings();
        }
      });
    }

    const accountError = urlParams.get("account_error");
    if (accountError) {
      const messages: Record<string, string> = {
        missing_token: "That confirmation link is missing its token.",
        invalid_or_expired_token:
          "That confirmation link is invalid or has expired. Request a new one.",
        not_logged_in:
          "Sign in first, then connect Google from account settings.",
        missing_code: "Google sign-in was cancelled or incomplete. Try again.",
        oauth_failed: "Connecting Google failed. Try again.",
        already_linked:
          "That Google account is already connected to a different Room TBA account.",
      };
      toastStore.show(
        messages[accountError] ?? "Something went wrong. Try again.",
        "error",
      );
      adminAuthStore.openAccountSettings();
      window.history.replaceState({}, "", window.location.pathname);
    }

    if (urlParams.get("contribute") === "1") {
      editorChromeStore.openAdditionModal();
      window.history.replaceState({}, "", window.location.pathname);
    }

    // 3D deep link: /building/<slug>/?3d=1 opens the building's 3D viewer.
    if (urlParams.get("3d") === "1" && initialSearch?.category === "building") {
      building3DStore.open(initialSearch.value);
      window.history.replaceState({}, "", window.location.pathname);
    }

    // Jeepney deep link: ?jeepney=<routeId>[&stop=<index>] opens the route on
    // the map (and focuses a stop when given). Shared from the route modal /
    // stop panel copy-link.
    const jeepneyRouteId = campusTransit.enabled
      ? urlParams.get("jeepney")
      : null;
    if (jeepneyRouteId) {
      openCampusBrowse(queryStore, sidePanelStore, "jeepney");
      jeepneyStore.openRouteOnMap(jeepneyRouteId);
      const stopParam = Number.parseInt(urlParams.get("stop") ?? "", 10);
      if (Number.isInteger(stopParam)) {
        jeepneyStore.openStop(stopParam);
      }
      window.history.replaceState(
        {},
        "",
        Number.isInteger(stopParam)
          ? getTransitStopPath(jeepneyRouteId, stopParam)
          : getTransitRoutePath(jeepneyRouteId),
      );
    }

    // /route/<from>/<to> sends its two endpoints here as slugs. Resolving them
    // against loaded campus data (rather than passing coordinates in the URL)
    // keeps the link stable when an editor moves a pin. On /today the same
    // param means "route my day" instead (handled below).
    const routeParam = urlParams.get("route");
    if (routeParam && !openToday) {
      const [fromSlug, toSlug] = routeParam.split(",");
      const waypoints = [fromSlug, toSlug]
        .map((slug) => (slug ? findCampusPointBySlug(appData(), slug) : null))
        .filter((point): point is [number, number] => point !== null);
      if (waypoints.length === 2) {
        locationStore.setRouteWaypoints(waypoints);
      }
      window.history.replaceState({}, "", window.location.pathname);
    }

    plannerStore.init();
    friendsStore.init();

    if (initialScreen === "friends") {
      void termStore.init();
      friendsStore.open(initialFriendsCode);
    }

    // /planner deep link (prop set by the planner.astro page). Driven by a prop,
    // not window.location, because the SPA URL router normalizes the path to "/"
    // on boot before this runs. ?term still flows through termStore.
    if (openPlanner) {
      void termStore.init();
      sidebarStore.changeOpened("planner");
    }

    // /final-exams deep link (prop set by final-exams.astro), same shape.
    if (openFinals) {
      void termStore.init();
      sidebarStore.changeOpened("finals");
    }

    // /calendar deep link (prop set by calendar.astro), same shape.
    if (openCalendar) {
      void termStore.init();
      sidebarStore.changeOpened("calendar");
    }

    // /today deep link (prop set by today.astro), same shape.
    if (openToday) {
      void termStore.init();
      sidebarStore.changeOpened("today");
      // /today?route=1 routes today's classes once the screen mounts (#839).
      if (routeParam === "1") {
        scheduleRouteStore.pendingDayRoute = true;
      }
    }

    const programParam = urlParams.get("program");
    if (programParam) {
      writeLocalJson(PLANNER_PROGRAM_KEY, programParam.toUpperCase());
    }

    const planParam = urlParams.get("plan");
    if (planParam) {
      const decoded = decodeSharePlan(planParam);
      if (!decoded) {
        window.history.replaceState({}, "", window.location.pathname);
        toastStore.show("That plan link is invalid.", "error");
      } else {
        void termStore.init().then(async () => {
          const term = termStore.terms.find((t) => t.id === decoded.termId);
          if (!term?.classCount) {
            toastStore.show(
              "The class schedule for that term isn't out yet. Open this link again once it is.",
              "info",
            );
            return;
          }
          window.history.replaceState({}, "", window.location.pathname);
          const { sections, missing } = await resolveSharedPlan(decoded);
          plannerStore.importShared(decoded.termId, sections);
          termStore.setTerm(decoded.termId);
          sidebarStore.changeOpened("planner");
          if (missing > 0) {
            toastStore.show(
              `${missing} ${missing === 1 ? "class isn't" : "classes aren't"} offered this term.`,
              "info",
            );
          }
        });
      }
    }
  });

  let landingModalAutoOpenConsumed = $state(false);
  let overviewHeight = $state(0);
  let firstRunTipsOpen = $state(false);

  // First run gets a light tip card over a usable map, not the full welcome
  // modal; "How Room TBA works" in the menu still opens the whole tour.
  $effect(() => {
    if (
      !shouldAutoOpenLandingModal({
        consumed: landingModalAutoOpenConsumed,
        phase: appBootstrapStore.phase,
        suppressLandingModal,
        hideLandingModal: localStorage.getItem("hideLandingModal") === "true",
        modalOpen: modalStore.open,
      })
    ) {
      return;
    }
    landingModalAutoOpenConsumed = true;
    firstRunTipsOpen = true;
  });

  // Back dismisses the tips like "Got it". Tracked while they are pending,
  // not while they step aside for a sheet, so their entry stays under it.
  trackOverlay("first-run-tips", () => firstRunTipsOpen, dismissFirstRunTips);

  function dismissFirstRunTips() {
    firstRunTipsOpen = false;
    // Seen once per browser, same key the welcome modal used.
    try {
      localStorage.setItem("hideLandingModal", "true");
    } catch {
      // Private mode: the card just comes back next visit.
    }
  }
  $effect(() => {
    updateData(queryStore.recentSearches);
  });

  let topStripsEl = $state<HTMLDivElement | null>(null);

  $effect(() => {
    const el = topStripsEl;
    if (!el) return;
    return observeBlockHeight(el, "--staging-banner-height", {
      // Ceil so fractional device pixels cannot leave search under the strip.
      onSync: (heightPx, root) => {
        const n = Math.ceil(Number.parseFloat(heightPx));
        if (!Number.isFinite(n)) return;
        root.style.setProperty("--staging-banner-height", `${n}px`);
        root.style.setProperty("--staging-banner-gap", n > 0 ? "0.5rem" : "0px");
      },
    });
  });

  let mapToolsStackEl = $state<HTMLDivElement | null>(null);
  let bottomChromeEl = $state<HTMLDivElement | null>(null);

  $effect(() => {
    const el = mapToolsStackEl;
    if (!el) return;
    return observeBlockHeight(el, "--map-tools-block-height", {
      shouldSkip: () => window.matchMedia("(max-width: 47.99rem)").matches,
      skipValue: "0px",
    });
  });

  $effect(() => {
    const el = bottomChromeEl;
    const root = document.querySelector(".app-layout") as HTMLElement | null;
    if (!root) return;

    // Desktop redesign has no bottom nav; keep side-panel insets sane.
    if (!el) {
      root.style.setProperty("--status-bar-block-height", "0px");
      root.style.setProperty("--mobile-bottom-nav-height", "0px");
      root.style.setProperty(
        "--side-panel-bottom-inset-measured",
        "calc(1rem + env(safe-area-inset-bottom, 0px))",
      );
      return;
    }

    let rafId = 0;
    let lastHeight = "";
    let lastInset = "";

    const sync = () => {
      rafId = 0;
      const rect = el.getBoundingClientRect();
      const height = `${Math.max(0, Math.round(rect.height))}px`;
      const inset = `${Math.max(0, Math.round(window.innerHeight - rect.top))}px`;

      if (height !== lastHeight) {
        lastHeight = height;
        root.style.setProperty("--status-bar-block-height", height);
        root.style.setProperty("--mobile-bottom-nav-height", height);
      }
      if (inset !== lastInset) {
        lastInset = inset;
        root.style.setProperty("--side-panel-bottom-inset-measured", inset);
      }
    };

    const schedule = () => {
      if (rafId) return;
      rafId = requestAnimationFrame(sync);
    };

    sync();
    const observer = new ResizeObserver(schedule);
    observer.observe(el);
    window.addEventListener("resize", schedule);
    window.visualViewport?.addEventListener("resize", schedule);

    return () => {
      observer.disconnect();
      window.removeEventListener("resize", schedule);
      window.visualViewport?.removeEventListener("resize", schedule);
      if (rafId) cancelAnimationFrame(rafId);
    };
  });

  function handleKeydown(e: KeyboardEvent) {
    const action = getGlobalShortcutAction(e);
    if (action) {
      e.preventDefault();
      dispatchGlobalShortcut(action);
      return;
    }

    if (e.key === "Escape") {
      dismissEphemeralOverlays();
      if (modalStore.open) {
        modalStore.closeModal();
      } else if (building3DStore.buildingName) {
        building3DStore.close();
      } else if (adminAuthStore.loginOpen) {
        adminAuthStore.closeLogin();
      } else if (editorChromeStore.additionModalOpen) {
        editorChromeStore.closeAdditionModal();
      } else if (mapToolsStore.open) {
        mapToolsStore.close();
      } else if (jeepneyStore.selectedStopIndex !== null) {
        jeepneyStore.closeStop();
      } else if (queryStore.inputValue !== "" || queryStore.type === "result") {
        queryStore.clearQuery();
        if (locationStore.destination) {
          locationStore.clearDestination();
        }
      } else if (mapIsBare()) {
        // Nothing open but the map: take the newest overlay off it.
        mapOverlays.clearMostRecent();
      }
      sidePanelStore.closePanel();
    }
  }
</script>

<svelte:window onkeydown={handleKeydown} />

<EntityUrlSync />
<AppUrlState />
<EntityHoverPreview />

<div
  class="app-layout"
  style:--overview-height={`${overviewHeight}px`}
  class:edit-mode={mapEditStore.enabled}
  class:redesign-desktop={!mobile.current}
>
  <Map />
  <CampusLoadProgress />
  <div class="top-strips" bind:this={topStripsEl}>
    <StagingBanner />
    <AnnouncementBar />
  </div>
  <div class="ui-layer">
    {#if web.current}
      <DesktopTopBar />
    {/if}
    {#if ["map", "contributors", "settings"].includes(sidebarStore.panelOpen)}
      {#if mobile.current}
        <div
          class="mobile-map-controls"
          class:mobile-map-controls--place={placeSheetOpen || toolsOpen || jeepPageOpen}
          class:mobile-map-controls--trip={directionsStore.navigating ||
            directionsStore.pickingOnMap ||
            (queryStore.category === "browse" &&
              (sidePanelStore.summary ||
                (queryStore.queryValue === "jeepney" && !jeepPageOpen)))}
          class:mobile-map-controls--above-sheet={sidePanelStore.mobileSheetSnap ===
            "peek"}
          class:mobile-map-controls--sheet-open={sidePanelStore.mobileSheetSnap ===
            "expanded"}
          bind:this={mapToolsStackEl}
          aria-hidden={sidePanelStore.mobileSheetSnap === "expanded"}
        >
          <MapToolsFlyout />
          <MapControlsStack />
        </div>
        {#if toolsOpen}
          <button
            type="button"
            class="map-back"
            aria-label="Back"
            onclick={() =>
              mapToolsStore.show(
                mapToolsStore.page === "camera" ? "tools" : "layers",
              )}
          >
            <DesignIcon name="back" size={22} />
          </button>
        {:else if jeepPageOpen}
          <button
            type="button"
            class="map-back"
            aria-label="Back"
            onclick={jeepBack}
          >
            <DesignIcon name="back" size={22} />
          </button>
        {:else if placeSheetOpen}
          <button
            type="button"
            class="map-back"
            aria-label={sidePanelStore.back
              ? `Back to ${sidePanelStore.back.label}`
              : "Back to the map"}
            onclick={() => {
              if (sidePanelStore.back) {
                sidePanelStore.back.onclick();
                return;
              }
              queryStore.clearQuery();
              sidePanelStore.closePanel();
            }}
          >
            <DesignIcon name="back" size={22} />
          </button>
        {/if}
      {:else}
        <div class="desktop-map-controls" bind:this={mapToolsStackEl}>
          <MapToolsFlyout />
          <MapControlsStack />
        </div>
      {/if}
      <div
        class="map-attrib-corner"
        style:bottom={mobile.current && sidePanelStore.mobileSheetTop > 0
          ? `calc(100dvh - ${sidePanelStore.mobileSheetTop}px)`
          : undefined}
      >
        <MapAttribution />
      </div>
      <MapContextMenu />
      <MakilingTrailLayer />
      <div class="inner-layer">
        <MainControls />
        <div class="bottom-band">
        <!-- One slot for every map panel: they stack in a column above the
             bottom nav (or the desktop attribution) and scroll together
             when they outgrow the space, instead of overlapping. A sheet
             covers the tool cards: a chip in the filter row stands in
             for them until it closes. -->
        {#if ((travelTimeStore.active || measureRouteStore.active) && sidePanelStore.mobileSheetSnap === "closed") || (debugMode && mapViewStore.cameraDebug)}
          <div class="map-panel-slot" role="group" aria-label="Map panels">
            {#if sidePanelStore.mobileSheetSnap === "closed"}
              {#if travelTimeStore.active}
                <TravelTimeLegend />
              {/if}
              {#if measureRouteStore.active}
                <MeasureRoutePanel />
              {/if}
            {/if}
            {#if debugMode && mapViewStore.cameraDebug}
              <CameraDebugHud />
            {/if}
          </div>
        {/if}
        </div>
      </div>
    {:else if sidebarStore.panelOpen === "today"}
      <TodayScreen />
    {:else if sidebarStore.panelOpen === "planner"}
      {#key liveLoads}<PlannerScreen />{/key}
    {:else if sidebarStore.panelOpen === "friends"}
      <FriendsScreen />
    {:else if sidebarStore.panelOpen === "finals"}
      <FinalExamsScreen />
    {:else if sidebarStore.panelOpen === "calendar"}
      <AcademicCalendarScreen />
    {/if}
    {#if !web.current}
      <div class="mobile-bottom-nav-slot" bind:this={bottomChromeEl}>
        <MobileBottomNav />
      </div>
    {/if}
  </div>
  {#if toastStore.message}
    <Toast
      message={toastStore.message}
      type={toastStore.type}
      action={toastStore.action}
      onclose={() => toastStore.clear()}
    />
  {/if}
  <ContributionRewardWatcher />
  <OfflineBanner
    placement={["map", "contributors", "settings"].includes(sidebarStore.panelOpen)
      ? "map"
      : "screen"}
  />
  {#if sidebarStore.panelOpen === "map"}
    <!-- Steps aside while a sheet or form is up instead of covering it; it
         returns when the map is idle again until "Got it". -->
    {#if !modalStore.open &&
      !sidePanelStore.active &&
      !editorChromeStore.additionModalOpen &&
      !mapEditStore.enabled &&
      !directionsStore.active &&
      !queryStore.category &&
      !queryStore.inputValue}
      {#if !firstRunTipsOpen}
        <MapHome bind:height={overviewHeight} />
      {:else}
        <FirstRunTips bind:height={overviewHeight}
          ondismiss={dismissFirstRunTips}
          onguide={() => {
            dismissFirstRunTips();
            modalStore.openModal("landing");
          }}
        />
      {/if}
    {/if}
  {/if}
  <Modal />
  <KeyboardShortcutsPopup />
  {#if building3DStore.buildingName}
    <Building3DViewer name={building3DStore.buildingName} />
  {/if}
  {#if adminAuthStore.loginOpen}
    <AdminLoginModal />
  {/if}
  {#if adminAuthStore.accountSettingsOpen}
    <AccountSettingsModal />
  {/if}
  {#if adminAuthStore.manageUsersOpen}
    <ManageUsersModal />
  {/if}
  <EditorAdditionModal />
</div>

<style>
  .app-layout {
    --map-ui-padding: 0.5rem;
    /* Gap between bottom chrome and edit dock / map padding edge */
    --bottom-fab-gap: var(--map-ui-padding, 0.5rem);
    --bottom-chrome-gap: var(--bottom-fab-gap, 0.5rem);
    --search-block-height: 3.25rem;
    --staging-banner-height: 0px;
    /* Extra air between staging strip and search / top bar. Zero unless a
       strip is actually rendering: .top-strips sets both vars together.
       Defaulting this to 0.5rem pushed the desktop top bar 8px off the top
       edge on production, where there is no banner to clear. */
    --staging-banner-gap: 0px;
    /* Top-left search card + drawer: use viewport minus right-side map chrome. */
    --map-search-chrome-width: min(31rem, calc(100vw - 15rem));
    --status-bar-block-height: 2rem;
    --side-panel-bottom-gap: 0.375rem;
    /* Measured at runtime from .bottom-chrome top edge (see Entry.svelte). */
    --side-panel-bottom-inset-measured: calc(
      var(--status-bar-block-height, 2.75rem) + var(--map-ui-padding, 0.5rem) +
        env(safe-area-inset-bottom, 0px)
    );
    --side-panel-bottom-inset: calc(
      var(--side-panel-bottom-inset-measured) +
        var(--side-panel-bottom-gap, 0.375rem)
    );
    --side-panel-top-inset: calc(
      var(--staging-banner-height, 0px) + var(--staging-banner-gap, 0.5rem) +
        var(--search-block-height, 3.25rem) + var(--map-ui-padding, 0.5rem) +
        var(--side-panel-top-gap, 0.75rem)
    );
    --side-panel-top-gap: 0.75rem;
    --drawer-peek-offset: 1.75rem;
    --map-tools-block-height: 3.25rem;
    --mobile-detail-sheet-top-inset: calc(
      var(--staging-banner-height, 0px) + var(--staging-banner-gap, 0.5rem) +
        var(--search-block-height) + var(--map-tools-block-height) +
        var(--map-ui-padding) * 2 + var(--mobile-detail-sheet-gap, 0.375rem)
    );
    --mobile-detail-sheet-gap: 0.375rem;
    --edit-bar-height: 0rem;
    --bottom-fab-inset: 3.75rem;
    --pill-padding-x: 0.875rem;
    --map-chrome-radius: 1rem;
    --map-chrome-toggle-size: 2.75rem;
    --map-chrome-toggle-radius: 0.625rem;
    /* Map chrome contrast: warm off-white surfaces + stronger edges so controls
       float above light basemap tiles without dimming the map itself. */
    --map-chrome-surface: var(--theme-surface, hsl(5 20% 97%));
    --map-chrome-panel-bg: var(--theme-surface, hsl(5 18% 96%));
    --map-chrome-border: var(--theme-border-strong, hsl(5 10% 68%));
    --map-chrome-border-accent: var(--theme-accent-text, hsl(5 40% 42%));
    --map-chrome-divider: var(--theme-border, hsl(5 12% 88%));
    --map-chrome-panel-accent-border: var(--theme-border, hsl(5 15% 78%));
    --map-chrome-band-backdrop: var(--theme-surface-translucent, hsla(5, 22%, 96%, 0.82));
    --map-chrome-shadow:
      0 0 0 1px hsla(15, 8%, 20%, 0.14), 0 1px 3px hsla(0, 0%, 0%, 0.12),
      0 4px 12px hsla(0, 0%, 0%, 0.16), 0 10px 24px hsla(0, 0%, 0%, 0.1);
    --map-chrome-panel-shadow:
      0 0 0 1px hsla(15, 8%, 20%, 0.16), 0 2px 8px hsla(0, 0%, 0%, 0.14),
      0 8px 20px hsla(0, 0%, 0%, 0.18), 0 16px 32px hsla(0, 0%, 0%, 0.08);
    --map-chrome-fab-shadow:
      inset 0 0 0 1px hsla(0, 0%, 100%, 0.72), 0 2px 6px hsla(0, 0%, 0%, 0.2),
      0 6px 16px hsla(0, 0%, 0%, 0.14);
    --motion-duration-fast: 150ms;
    --motion-duration-micro: 200ms;
    --motion-duration-panel: 280ms;
    --motion-duration-shelf: 260ms;
    --motion-ease-out: cubic-bezier(0.22, 1, 0.36, 1);
    --motion-ease-in: cubic-bezier(0.4, 0, 1, 1);
    @media (prefers-reduced-motion: reduce) {
      --motion-duration-fast: 0ms;
      --motion-duration-micro: 0ms;
      --motion-duration-panel: 0ms;
      --motion-duration-shelf: 0ms;
    }
    /* Stacking contract — highest first; blocking overlays dismiss ephemeral chrome.
       map(0) < side-panel(2) < status-bar(5) < map-tools(15) < mobile-sheet(16)
       < chrome-popover(17) < search-elevated(18) < modal(100) < login-modal(200)
       < toast(1000). (#302) */
    --z-map: 0;
    --z-staging-banner: 20;
    --z-side-panel: 2;
    --z-search-elevated: 18;
    --z-status-bar: 5;
    --z-map-tools: 15;
    --z-mobile-sheet: 16;
    --z-chrome-popover: 17;
    --z-modal: 100;
    --z-login-modal: 200;
    --z-toast: 1000;

    width: 100%;
    height: 100dvh;
    /* clip, not hidden: `hidden` leaves a programmatically scrollable box, so
       overflowing chrome stays "reachable" to scripts while invisible to users
       and hides layout bugs like this one. Matches Layout.astro. */
    overflow-x: clip;
    overflow-y: hidden;
  }

  .app-layout.edit-mode {
    /* Keep the mobile detail drawer peek above the measured edit dock. */
    --side-panel-bottom-inset: calc(
      var(--side-panel-bottom-inset-measured) +
        var(--side-panel-bottom-gap, 0.375rem) + var(--edit-bar-height, 0rem) +
        var(--bottom-fab-gap, 0.5rem)
    );
  }

  .inner-layer {
    display: flex;
    flex-direction: column;
    padding: var(--map-ui-padding, 0.5rem);
    padding-bottom: calc(0.5rem + env(safe-area-inset-bottom));
    flex: 1 1 auto;
    min-height: 0;
    min-width: 0;
    width: 100%;
    pointer-events: none;
    gap: 0.5rem;
  }

  .bottom-band {
    position: relative;
    z-index: var(--z-status-bar, 3);
    display: flex;
    flex-direction: column;
    align-items: stretch;
    justify-content: flex-end;
    flex-shrink: 0;
    width: 100%;
    /* The band is a flex item several levels below .app-layout, and an ancestor
       (.inner-layer) still carries flexbox's default `min-width: auto`. So the
       band's min-content width (the nowrap credits plus the status text)
       inflated it past the viewport, 719px at 320px, and every `max-width:100%`
       underneath resolved against that inflated width instead of the screen.
       Nothing could shrink, so the trailing controls laid out off-screen. That
       is the real cause of the clipping #893 worked around by wrapping the
       pill. Capping against the viewport fixes it at the source without
       reaching into the shared shell. */
    min-width: 0;
    max-width: 100vw;
    pointer-events: none;
  }

  .bottom-chrome {
    position: relative;
    z-index: var(--z-status-bar, 3);
    display: flex;
    flex-direction: row;
    /* The row carries a fixed-width credits block plus a fixed-width action
       column; below ~430px their sum exceeds the viewport and the trailing
       controls used to be clipped away entirely. Wrapping drops the action
       column onto its own line instead of pushing it off-screen. */
    flex-wrap: wrap;
    align-items: flex-end;
    justify-content: space-between;
    gap: 0.5rem;
    row-gap: 0.375rem;
    width: 100%;
    /* vw, not %: see .bottom-band. A percentage here resolves against an
       ancestor that has already been inflated past the screen. */
    max-width: 100vw;
    min-width: 0;
    min-height: 2rem;
    box-sizing: border-box;
    /* Transparent shell so the bar hugs its content on the left and the
       location controls sit on the right — no full-width empty stretch. */
    pointer-events: none;
  }

  /* The bordered pill only wraps the left cluster (attribution + menu +
     status), so it no longer sprawls across the whole viewport. */
  .bottom-chrome__bar {
    display: flex;
    flex-direction: row;
    /* Wraps, but the status is never what wraps. The regression this fixes was
       the status dropping onto a row of its own and reading as a second status
       bar stacked against the attribution. The cure for that is making the
       status shrinkable (it ellipsises, see .bottom-chrome__status), not
       forbidding the wrap: with nowrap, credits (a hard floor under basemap
       terms) plus a sync-error Retry could not both fit at 320px and the row
       overflowed the viewport by about a pixel instead. Wrapping lets an
       oversized action drop a line while the status stays beside the credits. */
    flex-wrap: wrap;
    align-items: center;
    gap: 0.375rem;
    flex: 0 1 auto;
    min-width: 0;
    max-width: 100%;
    min-height: 2rem;
    background-color: var(--map-chrome-surface, var(--theme-surface, hsl(5 20% 97%)));
    backdrop-filter: blur(10px);
    border: 1px solid var(--map-chrome-border, var(--theme-border-strong, hsl(5 10% 68%)));
    border-radius: var(--map-chrome-radius, 1rem);
    padding: 0.125rem 0.375rem;
    box-shadow: var(
      --map-chrome-panel-shadow,
      0 0 0 1px hsla(15, 8%, 20%, 0.16),
      0 2px 8px hsla(0, 0%, 0%, 0.14),
      0 8px 20px hsla(0, 0%, 0%, 0.18)
    );
    box-sizing: border-box;
    pointer-events: auto;
  }

  .bottom-chrome__leading {
    display: flex;
    flex: 0 0 auto;
    align-items: center;
    align-self: center;
    min-width: 0;
  }

  .bottom-chrome__status {
    display: flex;
    /* basis 0, not auto. With flex-wrap on the pill, line breaks are decided
       from flex *base* sizes before any shrinking happens, so a content-sized
       status does not compress, it gets pushed onto its own row. That is the
       regression #905 fixed and #935 reintroduced by restoring the wrap while
       leaving the basis at auto. At basis 0 the status never forces a break:
       it grows into whatever is left beside the credits and ellipsises past
       that, so only an oversized sync action can take a second row. */
    flex: 1 1 0;
    align-items: center;
    min-width: 0;
    overflow: hidden;
  }

  /* The pill is one line, so the status text is what yields when the viewport
     cannot fit credits + status: it ellipsises instead of wrapping the pill
     onto a second row. Any sync action button beside it keeps its full width,
     so a Retry stays tappable at 320px. */
  .bottom-chrome__status :global(.sync-status),
  .bottom-chrome__status :global(.sync-status-copy) {
    min-width: 0;
  }

  .bottom-chrome__status :global(.sync-status-label),
  .bottom-chrome__status :global(.sync-status-detail) {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .bottom-chrome__status :global(.status-bar) {
    width: 100%;
    max-width: 100%;
    margin: 0;
    align-self: stretch;
    border: none;
    background: transparent;
    box-shadow: none;
    backdrop-filter: none;
    border-radius: 0;
    padding: 0;
    min-height: 1.25rem;
  }

  .bottom-chrome__actions {
    display: flex;
    flex: 0 0 auto;
    flex-direction: column;
    /* Bottom-align controls so an open legend panel grows upward without
       floating +/locate over the panel body. */
    align-items: flex-end;
    gap: 0.375rem;
    padding: 0;
    /* Stay hard right once the row wraps this column onto its own line. */
    margin-left: auto;
    max-width: 100%;
    pointer-events: auto;
  }

  .bottom-chrome__actions :global(.map-legend--open) {
    position: relative;
    z-index: 2;
  }

  .bottom-chrome__actions :global(.map-control-stack.embedded) {
    position: relative;
    z-index: 1;
  }

  .bottom-chrome__actions :global(.map-chrome-control-btn--compact) {
    flex-shrink: 0;
  }
  .bottom-chrome__triggers {
    display: flex;
    /* A sixth chip must wrap, not clip (same failure the browse-chip row hit). */
    flex-wrap: wrap;
    justify-content: flex-end;
    gap: 0.375rem;
    align-items: flex-end;
    max-width: 100%;
  }

  /* Shared overlay slot for map panels (walking time legend, measure route,
     camera readout). Fixed above the bottom nav and its safe area on
     phones, bottom-left on desktop, and capped below the search block so a
     tall stack scrolls inside the slot instead of running under either.
     The slot reaches --slot-pad past its panels on every side so their
     shadows are not cut square by the scroll box. */
  .map-panel-slot {
    --slot-pad: 1rem;
    --map-panel-slot-bottom: calc(0.75rem + env(safe-area-inset-bottom, 0px));
    --map-panel-slot-left: max(0.75rem, env(safe-area-inset-left, 0px));
    --map-panel-slot-width: min(20rem, calc(100vw - 1.5rem));
    position: fixed;
    left: calc(var(--map-panel-slot-left) - var(--slot-pad));
    bottom: calc(var(--map-panel-slot-bottom) - var(--slot-pad));
    z-index: 1;
    display: flex;
    flex-direction: column;
    gap: 0.5rem;
    width: calc(var(--map-panel-slot-width) + 2 * var(--slot-pad));
    max-height: calc(
      100dvh - var(--map-panel-slot-bottom) - var(--map-panel-slot-top, 9rem) +
        2 * var(--slot-pad)
    );
    padding: var(--slot-pad);
    box-sizing: border-box;
    overflow-x: hidden;
    overflow-y: auto;
    overscroll-behavior: contain;
    scrollbar-width: none;
    /* Gaps between panels stay tappable map; the panels opt back in. */
    pointer-events: none;
  }

  .map-panel-slot > :global(*) {
    pointer-events: auto;
    flex-shrink: 0;
    width: 100%;
    max-width: 100%;
  }

  @media (max-width: 47.99rem) {
    .map-panel-slot {
      --map-panel-slot-bottom: calc(
        var(--mobile-bottom-nav-height, 4.5rem) + 0.5rem
      );
      /* Measured search pill plus browse chips. */
      --map-panel-slot-top: calc(var(--search-block-height, 7.25rem) + 0.75rem);
      --map-panel-slot-left: max(0.5rem, env(safe-area-inset-left, 0px));
      /* Clear the Layers and location buttons on the right edge. */
      --map-panel-slot-width: min(
        20rem,
        calc(100vw - 5.25rem - env(safe-area-inset-left, 0px) -
            env(safe-area-inset-right, 0px))
      );
    }
  }

  /* Phones on their side have width to spare and almost no height: panels
     sit side by side along the bottom instead of stacking into a column
     the short screen cannot hold. */
  @media (orientation: landscape) and (max-height: 31.25rem) {
    .map-panel-slot {
      flex-direction: row;
      align-items: flex-end;
      --map-panel-slot-width: calc(
        100vw - 5.25rem - env(safe-area-inset-left, 0px) -
          env(safe-area-inset-right, 0px)
      );
      overflow-x: auto;
    }

    .map-panel-slot > :global(*) {
      width: min(20rem, 70vw);
    }
  }

  .bottom-band::before {
    content: "";
    position: absolute;
    /* Bleed through inner-layer padding so the fade reaches the viewport edge. */
    left: calc(-1 * var(--map-ui-padding, 0.5rem));
    right: calc(-1 * var(--map-ui-padding, 0.5rem));
    bottom: calc(
      -1 * (var(--map-ui-padding, 0.5rem) + env(safe-area-inset-bottom, 0px))
    );
    height: calc(
      6rem + var(--map-ui-padding, 0.5rem) + env(safe-area-inset-bottom, 0px)
    );
    background: linear-gradient(
      to top,
      var(--map-chrome-surface) 0%,
      var(--map-chrome-band-backdrop) 14%,
      var(--theme-surface-faint, hsla(5, 22%, 96%, 0.35)) 54%,
      transparent 100%
    );
    pointer-events: none;
    z-index: 0;
  }

  :global(.map) {
    width: 100%;
    height: 100%;
  }

  .top-strips {
    position: fixed;
    top: 0;
    left: 0;
    right: 0;
    z-index: var(--z-staging-banner, 20);
  }

  .ui-layer {
    /* Fixed banner overlays the viewport; pin chrome below it.
       Do not use `inset: 0` here — it resets `top` back to 0. */
    position: fixed;
    top: calc(
      var(--staging-banner-height, 0px) + var(--staging-banner-gap, 0.5rem)
    );
    right: 0;
    bottom: 0;
    left: 0;
    z-index: 10;
    pointer-events: none;
    display: flex;
    flex-direction: column;
    box-sizing: border-box;
  }

  .app-layout.redesign-desktop {
    /* Tablet first: a 340px column beside the map, 20px from the edge. */
    --desktop-top-bar-height: 0px;
    --map-edge: 1.25rem;
    --map-search-width: 21.25rem;
    --map-search-chrome-width: var(--map-search-width);
    --map-chip-height: 2.75rem;
    /* Side panel matches search / chip floating cards. */
    --map-chrome-surface: var(--theme-surface, #fff);
    --map-chrome-panel-bg: var(--theme-surface, #fff);
    --map-chrome-border: var(--theme-border, #e8e4e5);
    --map-chrome-panel-accent-border: transparent;
    --map-chrome-panel-shadow: var(--shadow-results, 0 2px 6px rgb(36 37 46 / 0.2));
    --map-chrome-radius: var(--radius-2xl);
  }

  /* Web: top bar, and a 400px column 24px from the edge. */
  @media (min-width: 64rem) {
    .app-layout.redesign-desktop {
      --desktop-top-bar-height: 4.5rem;
      --map-edge: 1.5rem;
      --map-search-width: 25rem;
    }
  }

  /* Compact panel chrome: Close + action chips like filter chips. */
  .app-layout.redesign-desktop
    :global(.drawer-card .entity-panel-close) {
    min-height: var(--map-chip-height, 1.875rem);
    min-width: 0;
    height: var(--map-chip-height, 1.875rem);
    padding: 0 0.55rem;
    border: none;
    border-radius: 0.5rem;
    background: var(--theme-surface, #fff);
    color: var(--color-brand, var(--theme-accent-text, #8d1437));
    font-size: 0.75rem;
    font-weight: 500;
    box-shadow: var(--shadow-search, 0 1px 3.5px rgb(58 58 71 / 0.2));
  }

  .app-layout.redesign-desktop
    :global(.drawer-card .entity-panel-close:hover),
  .app-layout.redesign-desktop
    :global(.drawer-card .entity-panel-close:focus-visible) {
    background: var(--theme-surface, #fff);
    border-color: transparent;
    box-shadow:
      var(--shadow-search, 0 1px 3.5px rgb(58 58 71 / 0.2)),
      0 0 0 1px var(--color-brand, #8d1437);
  }

  .app-layout.redesign-desktop
    :global(.drawer-card .entity-panel-filter--search) {
    min-height: var(--map-search-pill-height, 2.25rem);
    border: none;
    border-radius: 0.5rem;
    box-shadow: var(--shadow-search, 0 1px 3.5px rgb(58 58 71 / 0.2));
  }

  .app-layout.redesign-desktop
    :global(.drawer-card .entity-panel-filter--search:focus-within) {
    outline: none;
    border-color: transparent;
    box-shadow:
      var(--shadow-search, 0 1px 3.5px rgb(58 58 71 / 0.2)),
      0 0 0 1px var(--color-brand, #8d1437);
  }

  .app-layout.redesign-desktop
    :global(.drawer-card .entity-panel-filter--search input) {
    padding: 0.35rem 0;
  }

  .app-layout.redesign-desktop
    :global(.drawer-card .map-chrome-action-chip:not(.place-sheet-header__actions *)),
  .app-layout.redesign-desktop
    :global(.drawer-card .map-chrome-action-chip--toolbar:not(.place-sheet-header__actions *)),
  .app-layout.redesign-desktop
    :global(.drawer-card .editor-toggle--toolbar:not(.place-sheet-header__actions *)) {
    min-height: var(--map-chip-height, 1.875rem);
    padding: 0.25rem 0.5rem;
    border: none;
    border-radius: 0.5rem;
    background: var(--theme-surface, #fff);
    color: var(--color-ink, var(--theme-text, #332529));
    font-size: 0.75rem;
    font-weight: 500;
    box-shadow: var(--shadow-search, 0 1px 3.5px rgb(58 58 71 / 0.2));
  }

  .app-layout.redesign-desktop
    :global(.drawer-card .map-chrome-action-chip:not(.place-sheet-header__actions *):hover:not(:disabled)),
  .app-layout.redesign-desktop
    :global(.drawer-card .map-chrome-action-chip--toolbar:not(.place-sheet-header__actions *):hover:not(:disabled)),
  .app-layout.redesign-desktop
    :global(.drawer-card .editor-toggle--toolbar:not(.place-sheet-header__actions *):hover) {
    border-color: transparent;
    background: var(--theme-surface, #fff);
    box-shadow:
      var(--shadow-search, 0 1px 3.5px rgb(58 58 71 / 0.2)),
      0 0 0 1px var(--color-brand, #8d1437);
  }

  .app-layout.redesign-desktop .inner-layer {
    padding: var(--map-edge);
  }

  .desktop-map-controls {
    /* fixed: ui-layer is flex-column; absolute was resolving to static top. */
    position: fixed;
    top: auto;
    right: var(--map-edge);
    /* Web clears the credits line; tablets clear the bottom nav. */
    bottom: calc(
      var(--mobile-bottom-nav-height, 0px) + 1.25rem +
        env(safe-area-inset-bottom, 0px)
    );
    left: auto;
    z-index: var(--z-map-tools, 15);
    display: flex;
    flex-direction: column;
    align-items: flex-end;
    gap: 0.5rem;
    width: auto;
    height: auto;
    pointer-events: none;
  }

  .desktop-map-controls > :global(*) {
    pointer-events: auto;
  }

  @media (min-width: 64rem) {
    .desktop-map-controls {
      bottom: calc(2.375rem + env(safe-area-inset-bottom, 0px));
    }
  }

  /* Landscape phones wide enough for the desktop layout (844x390): the
     bottom-anchored column grew up over the search pill and browse chips,
     hiding the tools button under "Add". Start it below the chips and wrap
     into further columns leftwards instead. */
  @media (orientation: landscape) and (max-height: 500px) {
    .desktop-map-controls {
      top: calc(
        var(--desktop-top-bar-height, 3.5rem) +
          var(--map-search-pill-height, 2.375rem) +
          var(--map-chip-height, 2rem) + 1.75rem
      );
      bottom: calc(2.25rem + env(safe-area-inset-bottom, 0px));
      flex-wrap: wrap-reverse;
      align-content: flex-start;
      justify-content: flex-end;
    }

    .desktop-map-controls :global(.map-controls-stack) {
      flex-flow: column wrap-reverse;
      justify-content: flex-end;
      align-content: flex-start;
      max-height: 100%;
    }
  }

  /* Mobile 393 frame: controls above bottom nav (Figma spacing). */
  .mobile-map-controls {
    position: fixed;
    top: auto;
    right: 0.75rem;
    bottom: calc(var(--mobile-bottom-nav-height, 4.5rem) + 0.75rem);
    left: auto;
    z-index: var(--z-map-tools, 15);
    display: flex;
    flex-direction: column;
    align-items: flex-end;
    /* The tools FAB needs its own breathing room above the controls stack —
       without a row gap it sat flush against the location button. */
    row-gap: 0.5rem;
    pointer-events: none;
    opacity: 1;
    transition: opacity var(--motion-duration-micro, 200ms) ease;
  }

  .mobile-map-controls > :global(*) {
    pointer-events: auto;
  }

  /* The map tools button heads the controls column, so it shares its look
     instead of its own bordered, heavier-shadowed style. */
  .desktop-map-controls :global(.map-chrome-fab-trigger),
  .mobile-map-controls :global(.map-chrome-fab-trigger) {
    border: none;
    background: var(--theme-surface);
    color: var(--theme-text);
    box-shadow: var(--shadow-control);
  }

  .desktop-map-controls :global(.map-chrome-fab-trigger.on),
  .mobile-map-controls :global(.map-chrome-fab-trigger.on) {
    background: var(--theme-accent-fill);
    color: #fff;
  }

  /* A sheet is open: the map strip above it is for looking, so the controls
     wait until it closes. Only Layers stays on a place, top right across from
     Back. Neither applies in phone landscape, where the sheet is a left side
     panel beside the controls. */
  @media not all and (orientation: landscape) and (max-height: 500px) {
    .mobile-map-controls--above-sheet {
      visibility: hidden;
    }

    .mobile-map-controls--place {
      top: calc(var(--staging-banner-height, 0px) + 1rem);
      right: 1rem;
      bottom: auto;
      visibility: visible;
    }

    /* On the way, or moving the map under the pin: the map is in use. */
    .mobile-map-controls--trip {
      top: calc(var(--bottom-sheet-top, 60dvh) - 0.75rem);
      bottom: auto;
      visibility: visible;
      translate: 0 -100%;
    }

    .mobile-map-controls--place > :global(.map-controls-stack) {
      display: none;
    }

    .mobile-map-controls--sheet-open {
      opacity: 0 !important;
      visibility: hidden !important;
      pointer-events: none !important;
    }

    .mobile-map-controls--sheet-open > :global(*) {
      pointer-events: none !important;
    }
  }

  .map-back {
    position: fixed;
    top: calc(var(--staging-banner-height, 0px) + 1rem);
    left: 1rem;
    z-index: var(--z-map-tools, 15);
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 2.75rem;
    height: 2.75rem;
    border-radius: var(--radius-full);
    background: var(--theme-surface);
    color: var(--theme-text);
    box-shadow: var(--shadow-control);
    pointer-events: auto;
    cursor: pointer;
  }

  .map-back:focus-visible {
    outline: 3px solid var(--theme-focus);
  }

  /* Phone landscape (Jakob audit macro 14): the column of tools, locate, 3D
     and zoom is taller than the map strip between the browse chips and the
     bottom nav, and its top slid under the chips. Cap the column to that
     strip and let it wrap into a second column leftwards. Details open as a
     left side panel here (BottomSheet), so the controls stay usable beside
     it instead of hiding (see the sheet-open rule above). */
  @media (orientation: landscape) and (max-height: 500px) {
    .mobile-map-controls {
      top: calc(
        var(--staging-banner-height, 0px) + var(--search-block-height) +
          var(--map-chip-height, 2.75rem) + 0.75rem
      );
      right: max(0.5rem, env(safe-area-inset-right, 0px));
      bottom: calc(var(--mobile-bottom-nav-height, 2.75rem) + 0.5rem);
      flex-wrap: wrap-reverse;
      align-content: flex-start;
      justify-content: flex-end;
      gap: 0.5rem;
    }

    .mobile-map-controls :global(.map-controls-stack) {
      flex-flow: column wrap-reverse;
      justify-content: flex-end;
      align-content: flex-start;
      max-height: 100%;
    }
  }

  .mobile-bottom-nav-slot {
    position: fixed;
    right: 0;
    bottom: 0;
    left: 0;
    z-index: var(--z-status-bar, 5);
    pointer-events: none;
  }

  .mobile-bottom-nav-slot > :global(*) {
    pointer-events: auto;
  }

  /* Bottom-right corner — white 40% rect (MapAttribution). */
  .map-attrib-corner {
    position: absolute;
    right: 0;
    bottom: 0;
    z-index: var(--z-map-tools, 15);
    max-width: min(100%, calc(100vw - 0.5rem));
    pointer-events: none;
  }

  .map-attrib-corner :global(.map-attribution) {
    pointer-events: auto;
  }

  @media (max-width: 47.99rem) {
    .app-layout {
      --mobile-bottom-nav-height: 4.5rem;
      /* 44px touch target. The token is only set on .redesign-desktop, so
         mobile fell through to the 1.875rem default and every browse chip
         rendered 34px tall, under the 44px this project enforces elsewhere
         (the bottom chrome's e2e asserts >= 43.5px on its trigger chips).
         Set on the layout rather than the chip so the row's own square
         controls, which size from the same token, grow with it. */
      --map-chip-height: 2.75rem;
    }

    .map-attrib-corner {
      left: 0.5rem;
      right: auto;
      bottom: calc(var(--mobile-bottom-nav-height, 4.5rem) + 0.25rem);
      max-width: calc(100vw - 4.5rem);
    }
    .app-layout:has(:global(.map-card > *)) .map-attrib-corner {
      bottom: calc(
        var(--mobile-bottom-nav-height, 4.5rem) + var(--overview-height, 0px) +
          1rem
      );
      /* The controls sit above this line, so it can use the full width. */
      max-width: calc(100vw - 1rem);
    }

    /* Keep Planner / Finals / Today clear of fixed bottom nav. */
    .ui-layer > :global(.planner-screen),
    .ui-layer > :global(.finals-screen),
    .ui-layer > :global(.today-screen),
    .ui-layer > :global(.acal-screen) {
      padding-bottom: calc(
        1rem + var(--mobile-bottom-nav-height, 4.5rem) +
          env(safe-area-inset-bottom, 0px)
      );
      box-sizing: border-box;
    }

    /* Their sticky headers (the planner's weekday row is z 6) must stay
       inside the screen, under the fixed bottom nav (z 5), not paint over it
       when the screen scrolls in landscape. */
    .ui-layer > :global(.planner-screen),
    .ui-layer > :global(.finals-screen),
    .ui-layer > :global(.today-screen),
    .ui-layer > :global(.acal-screen) {
      isolation: isolate;
    }

    /* Today / Finals / Calendar ship z-index: 150 (for the desktop layout),
       which painted them over the fixed bottom nav (z 5) and left the phone
       with no tabs and no menu on those screens. Let the nav win here. */
    .ui-layer > :global(.finals-screen),
    .ui-layer > :global(.today-screen),
    .ui-layer > :global(.acal-screen) {
      z-index: auto;
    }
  }

  /* Desktop redesign: no bottom-left chrome shell (was an empty white pill). */
  .app-layout.redesign-desktop .bottom-band::before {
    display: none;
  }


  .top-right-map-stack {
    position: absolute;
    top: calc(var(--map-ui-padding) + 2px);
    right: calc(var(--map-ui-padding) + 2px);
    z-index: var(--z-map-tools, 15);
    display: flex;
    width: min(22.5rem, calc(100% - 1rem));
    flex-direction: column;
    align-items: flex-end;
    gap: 0.5rem;
    padding-top: 2px;
    padding-right: 2px;
    overflow: visible;
    pointer-events: none;
  }

  .desktop-camera-controls {
    display: none;
    pointer-events: none;
  }

  /* #716: desktop-only — was @media (min-width: 48rem), now gated by
     .desktop class on <html> (set by middleware + inline script) */
  :global(.desktop) .desktop-camera-controls {
    display: flex;
    flex-direction: column;
    align-items: flex-end;
    pointer-events: none;
  }

  .camera-controls-card {
    pointer-events: auto;
    display: flex;
    flex-direction: column;
    align-items: stretch;
    box-sizing: border-box;
    gap: 0.125rem;
    padding: 0.1875rem;
    background-color: var(--map-chrome-surface, var(--theme-surface, hsl(5 20% 97%)));
    backdrop-filter: blur(10px);
    border: 1.5px solid var(--map-chrome-border, var(--theme-border-strong, hsl(5 10% 68%)));
    border-radius: var(--map-chrome-toggle-radius, 0.625rem);
    box-shadow: var(
      --map-chrome-shadow,
      0 0 0 1px hsla(0, 0%, 0%, 0.18),
      0 2px 6px hsla(0, 0%, 0%, 0.18),
      0 8px 20px hsla(0, 0%, 0%, 0.14)
    );
  }

  .camera-controls-card__divider {
    height: 2px;
    margin: 0.5rem 0.125rem;
    background-color: var(--map-chrome-divider, hsl(5 12% 70%));
  }

  @media (prefers-reduced-motion: reduce) {
    .app-layout {
      --motion-duration-fast: 0ms;
      --motion-duration-micro: 0ms;
      --motion-duration-panel: 0ms;
      --motion-duration-shelf: 0ms;
    }
  }

  @media (max-width: 47.99rem) {
    .app-layout {
      --map-ui-padding: 0.375rem;
      --map-search-inline-pad: 0.625rem;
      --bottom-fab-gap: 0.375rem;
      --bottom-chrome-gap: var(--bottom-fab-gap);
      --map-tools-block-height: 0px;
      /* search-block-height is the fixed mobile search shell (includes its
         top padding); do not add --staging-banner-gap again. */
      --mobile-detail-sheet-top-inset: calc(
        var(--staging-banner-height, 0px) + var(--search-block-height) +
          var(--mobile-detail-sheet-gap, 0.375rem)
      );
      --bottom-fab-inset: 3.25rem;
    }

    .inner-layer {
      padding: 0;
      gap: 0;
    }

    .bottom-chrome {
      gap: 0.25rem;
      min-height: 2rem;
      padding: 0.125rem max(0.375rem, env(safe-area-inset-left, 0px))
        calc(0.125rem + env(safe-area-inset-bottom, 0px))
        max(0.375rem, env(safe-area-inset-right, 0px));
      border-radius: 0;
      border-left: none;
      border-right: none;
      border-bottom: none;
      backdrop-filter: none;
    }

    .bottom-chrome__status :global(.status-bar) {
      min-height: 1.25rem;
      padding-bottom: 0;
    }

    .bottom-chrome__leading {
      padding-left: max(0.125rem, env(safe-area-inset-left, 0px));
    }

    .top-right-map-stack {
      position: fixed;
      inset: 0;
      top: 0;
      left: 0;
      right: 0;
      bottom: 0;
      width: auto;
      pointer-events: none;
      z-index: 16;
    }

    .top-right-map-stack :global(.map-chrome-fab-trigger) {
      display: none;
    }

    .top-right-map-stack :global(.map-chrome-panel) {
      position: fixed;
      /* Float below the search block with a gap, inset + rounded to match the
         search chrome, instead of butting edge-to-edge against the top bar. */
      top: calc(
        var(--staging-banner-height, 0px) + var(--staging-banner-gap, 0.5rem) +
          var(--search-block-height) + var(--map-ui-padding, 0.375rem)
      );
      right: var(--map-ui-padding, 0.375rem);
      left: var(--map-ui-padding, 0.375rem);
      width: auto;
      max-width: none;
      max-height: calc(
        100dvh - var(--staging-banner-height, 0px) -
          var(--staging-banner-gap, 0.5rem) - var(--search-block-height) -
          var(--map-ui-padding, 0.375rem) - var(--status-bar-block-height)
      );
      margin: 0;
      pointer-events: auto;
    }

    .top-right-map-stack :global(.map-tools-panel) {
      /* Hug content; scroll inside when a section is expanded. */
      min-height: 0;
      max-height: min(
        42dvh,
        calc(
          100dvh - var(--search-block-height) -
            var(--map-ui-padding, 0.375rem) - var(--status-bar-block-height) -
            0.5rem
        )
      );
      padding: 0.5rem 0.625rem;
      gap: 0.375rem;
    }

    .top-right-map-stack :global(.map-tools-panel .map-chrome-panel-header) {
      font-size: 0.875rem;
      padding: 0.125rem 0.125rem 0.375rem;
    }

    .top-right-map-stack :global(.map-tools-panel .map-chrome-panel-close) {
      width: 2.25rem;
      height: 2.25rem;
    }

    .top-right-map-stack :global(.map-tools-panel .map-chrome-panel-body) {
      flex: 0 1 auto;
      min-height: 0;
      gap: 0.25rem;
      overflow-y: auto;
      overscroll-behavior: contain;
    }

    .top-right-map-stack
      :global(.map-tools-panel .map-chrome-accordion-toggle) {
      min-height: 2.125rem;
      padding: 0.375rem 0.5rem;
      font-size: 0.8125rem;
    }

    .top-right-map-stack :global(.map-tools-panel .map-chrome-accordion-body) {
      padding: 0.125rem 0 0.3125rem;
    }
  }

  /* The card on the idle map: next class, or the first-visit tips. Phones
     float it above the bottom nav; wider screens put it in the left column. */
  .app-layout > :global(.map-card) {
    position: fixed;
    right: 0.75rem;
    bottom: calc(var(--mobile-bottom-nav-height, 4.5rem) + 0.75rem);
    left: 0.75rem;
    /* Above the map, under the search layer. */
    z-index: 2;
  }

  .app-layout.redesign-desktop > :global(.map-card) {
    top: calc(
      var(--staging-banner-height, 0px) + var(--desktop-top-bar-height) +
        var(--map-edge) + var(--search-block-height) +
        min(0.75rem, var(--search-block-height))
    );
    right: auto;
    bottom: auto;
    left: var(--map-edge);
    width: var(--map-search-width);
  }

  .app-layout:has(:global(.search-input-focused)) > :global(.map-card) {
    display: none;
  }

  .app-layout:has(:global(.first-run-tips))
    :global(.map-search-chrome__mobile-chips) {
    display: none;
  }

  /* One thing at a time on a phone: the panel, and the map above it. */
  @media (max-width: 47.99rem) {
    .app-layout:has(:global(.map-panel)) :global(.search-root),
    .app-layout:has(:global(.map-panel)) > :global(.map-card),
    .app-layout:has(:global(.map-panel))
      .mobile-map-controls:not(.mobile-map-controls--place) {
      visibility: hidden;
    }
  }

  @media (min-width: 48rem) {
    .app-layout:has(:global(.map-panel.left)) > :global(.map-card) {
      display: none;
    }
  }

  /* Tablets keep the credits at the bottom left, clear of the controls. */
  @media (min-width: 48rem) and (max-width: 63.99rem) {
    .map-attrib-corner {
      right: auto;
      bottom: calc(var(--mobile-bottom-nav-height, 4.5rem) + 0.25rem);
      left: 1rem;
    }
  }

  @media (max-width: 47.99rem) and (min-height: 600px) {
    .app-layout:has(:global(.map-card > *)) .mobile-map-controls {
      bottom: calc(
        var(--mobile-bottom-nav-height, 4.5rem) + var(--overview-height, 0px) +
          2.75rem
      );
    }
  }
</style>
