<script lang="ts">
  import BottomSheet from "@ui/BottomSheet.svelte";
  import DirectionsPanel from "@ui/directions/DirectionsPanel.svelte";
  import {
    queryStore,
    sidePanelStore,
    jeepneyStore,
    directionsStore,
    mapEditStore,
  } from "@lib/store.svelte";
  import JeepneyStopPanel from "./JeepneyStopPanel.svelte";
  import JeepneyRouteModal from "@ui/modal/JeepneyRouteModal.svelte";
  import SponsorBanner from "@ui/SponsorBanner.svelte";
  import ChevronRight from "@lucide/svelte/icons/chevron-right";
  import { MediaQuery } from "svelte/reactivity";
  import { resolvePanelContent } from "@lib/side-panel-content";
  import {
    LANDSCAPE_COMPACT_MEDIA,
    type BottomSheetSnap,
  } from "@lib/bottom-sheet-snap";
  import TransitRouteLifecycle from "./TransitRouteLifecycle.svelte";
  import { trackOverlay } from "@lib/track-overlay.svelte";
  import { parseEntityPathname } from "@lib/entity-urls";
  import { on } from "svelte/events";

  const mobile = new MediaQuery("max-width: 47.99rem");
  const landscape = new MediaQuery(LANDSCAPE_COMPACT_MEDIA);
  // Entity detail views only, never list/browse panels (docs/ad-policy.md).
  const SPONSOR_CATEGORIES = new Set([
    "building",
    "college",
    "division",
    "room",
    "dorm",
    "organization",
    "place",
    "event",
  ]);
  const showSponsorBanner = $derived(
    queryStore.category !== null &&
      SPONSOR_CATEGORIES.has(queryStore.category) &&
      jeepneyStore.selectedStopIndex === null &&
      // Directions is a task view, not an entity detail view (docs/ad-policy.md).
      !directionsStore.active,
  );
  let lastPanelIdentity = $state<string | null>(null);
  let detailsEl = $state<HTMLElement | null>(null);
  /** Mobile sheet snap, independent of sidePanelStore.collapsed (Map.expand race). */
  let mobileSnap = $state<BottomSheetSnap>("peek");
  let openedFromPlaceUrl = parseEntityPathname(location.pathname) !== null;
  let sheetBody = $state<HTMLElement | null>(null);

  // Back to a place left from its full-screen view reopens it at the same
  // scroll.
  const fullScreenScroll = new Map<string, number>();
  let sheetScroll = 0;
  let historyIdx = 0;
  $effect(() => {
    const body = sheetBody;
    if (body) return on(body, "scroll", () => (sheetScroll = body.scrollTop));
  });

  function scrollSheetTo(top: number) {
    // The place may still be loading, so retry for up to a second.
    let frames = 0;
    const step = () => {
      if (!sheetBody) return;
      sheetBody.scrollTop = top;
      if (sheetBody.scrollTop < top - 1 && ++frames < 60) {
        requestAnimationFrame(step);
      }
    };
    requestAnimationFrame(step);
  }

  /** Navigation is a map-first view: the bar takes a strip, the map the rest. */
  const navPeek = $derived(directionsStore.navigating);
  /** Planning mode: thin summary strip so map + top search stay in view. */
  const directionsPeek = $derived(
    directionsStore.active && !directionsStore.navigating,
  );
  /**
   * Browse lists (colleges, orgs, classes) carry a title, a filter and a count
   * above the rows, so the entity peek left room for about two rows. They
   * open taller; the filtered pins above stay in view.
   */
  const listPeek = $derived(
    !directionsStore.active &&
      jeepneyStore.selectedStopIndex === null &&
      (queryStore.category === "classes" ||
        queryStore.category === "class" ||
        (queryStore.category === "browse" &&
          queryStore.queryValue !== "jeepney")),
  );
  // Directions peek ends under the Start row (peekFitTo); the ratio is only
  // the ceiling, and the fallback before that row exists.
  const sheetPeekRatio = $derived(
    navPeek ? 0.22 : directionsPeek ? 0.44 : listPeek ? 0.68 : 0.48,
  );

  // Follow mode and map edit both need the map, so the sheet drops to peek.
  $effect(() => {
    if (directionsStore.navigating || mapEditStore.enabled) mobileSnap = "peek";
  });

  // Opening Get Directions starts at peek so the map + search stay usable;
  // users expand via the sheet handle for the full option list.
  let directionsWasActive = false;
  $effect(() => {
    const active = directionsStore.active;
    if (active && !directionsWasActive) {
      mobileSnap = "peek";
      if (mobile.current) sidePanelStore.collapse();
    }
    directionsWasActive = active;
  });

  const panelIdentity = $derived(
    queryStore.category === null && jeepneyStore.selectedStopIndex === null
      ? null
      : jeepneyStore.selectedStopIndex !== null
        ? `jeepney-stop:${jeepneyStore.selectedStopIndex}`
        : queryStore.category === "event" && queryStore.selectedEventSlug
          ? `event:${queryStore.selectedEventSlug}`
          : `${queryStore.category}:${queryStore.queryValue}`,
  );

  /**
   * What the panel renders. `openPanel()` metadata wins, but it cannot be the
   * only gate: deep links and back/forward only set a query, so the panel has to
   * resolve from the category too or those paths render an empty map.
   */
  const PanelContent = $derived(
    resolvePanelContent(sidePanelStore.state, queryStore.category),
  );

  /** Every sheet stops above the bottom nav (and the FAB overhanging it), so
      Map, Planner, Today and You stay reachable while a place is open. The
      nav is hidden while following a route, and its height var is 0 then. */
  const sheetBottomInset =
    "var(--mobile-bottom-nav-height, 4.5rem)";

  /** Place sheets are a preview card that opens full screen, like GMaps. */
  const entitySheet = $derived(
    !directionsStore.active &&
      jeepneyStore.selectedStopIndex === null &&
      queryStore.category !== null &&
      SPONSOR_CATEGORIES.has(queryStore.category),
  );

  const panelOpen = $derived(
    PanelContent !== null ||
      jeepneyStore.selectedStopIndex !== null ||
      directionsStore.active,
  );

  // Back leaves the full-screen view for the preview card.
  trackOverlay(
    "place-detail",
    () =>
      mobile.current &&
      !landscape.current &&
      panelOpen &&
      entitySheet &&
      mobileSnap === "expanded",
    () => {
      mobileSnap = "peek";
    },
  );

  const toggleLabel = $derived(
    sidePanelStore.collapsed
      ? "Expand details panel"
      : "Collapse details panel",
  );

  $effect(() => {
    const identity = panelIdentity;
    if (identity === lastPanelIdentity) return;
    if (lastPanelIdentity !== null) {
      if (mobileSnap === "expanded") {
        fullScreenScroll.set(lastPanelIdentity, sheetScroll);
      } else fullScreenScroll.delete(lastPanelIdentity);
    }
    sheetScroll = 0;
    const idx = (history.state as { rtbaIdx?: number } | null)?.rtbaIdx ?? 0;
    const wentBack = idx < historyIdx;
    historyIdx = idx;

    if (identity !== null) {
      // Navigating to another entity drops the metadata the previous view was
      // opened with, so a still-open review queue cannot outlive the query that
      // replaced it.
      sidePanelStore.state = null;
      // A new entity starts at its own header, not the previous scroll offset.
      if (detailsEl) detailsEl.scrollTop = 0;
      // Peek on mobile, except a place link opened cold or a place reached
      // by Back after leaving it from full screen.
      const backTo = wentBack ? fullScreenScroll.get(identity) : undefined;
      mobileSnap =
        (openedFromPlaceUrl || backTo !== undefined) && entitySheet
          ? "expanded"
          : "peek";
      openedFromPlaceUrl = false;
      if (backTo) scrollSheetTo(backTo);
      if (mobile.current) sidePanelStore.collapse();
      else sidePanelStore.expand();
    }
    lastPanelIdentity = identity;
  });

  // Sheet content (place tabs) can ask for a taller sheet; it never lowers.
  $effect(() => {
    const request = sidePanelStore.sheetSnapRequest;
    if (!request) return;
    sidePanelStore.sheetSnapRequest = null;
    if (!mobile.current || !panelOpen) return;
    mobileSnap = request;
  });

  // Drive map-control visibility in Entry (hide locate/3D/zoom while sheet open).
  $effect(() => {
    if (!mobile.current || !panelOpen) {
      sidePanelStore.setMobileSheetSnap("closed");
      return;
    }
    sidePanelStore.setMobileSheetSnap(mobileSnap);
  });

  function togglePanel() {
    sidePanelStore.collapsed = !sidePanelStore.collapsed;
  }

  /** Exit a focused jeepney route: no route line, no stops, plain map. */
  function closeJeepneyRoute() {
    jeepneyStore.disableLayer();
    queryStore.clearQuery();
    sidePanelStore.closePanel();
  }

  function dismissMobileSheet() {
    directionsStore.close();
    // Swiping the sheet away must not strand a drawn route with no panel.
    jeepneyStore.clearRoute();
    queryStore.clearQuery();
    sidePanelStore.closePanel();
    mobileSnap = "peek";
    sidePanelStore.setMobileSheetSnap("closed");
  }
</script>

<TransitRouteLifecycle />

{#snippet panelBody()}
  {#if directionsStore.active}
    <DirectionsPanel />
  {:else if jeepneyStore.selectedStopIndex !== null}
    <JeepneyStopPanel />
  {:else if jeepneyStore.selectedRouteId !== null && queryStore.category === "browse" && queryStore.queryValue === "jeepney"}
    <JeepneyRouteModal
      routeId={jeepneyStore.selectedRouteId}
      onback={() => jeepneyStore.clearRoute()}
      onclose={closeJeepneyRoute}
    />
  {:else if PanelContent}
    <PanelContent />
  {/if}
  {#if showSponsorBanner}
    <SponsorBanner />
  {/if}
{/snippet}

{#if mobile.current}
  <BottomSheet
    open={panelOpen}
    bind:snap={mobileSnap}
    peekRatio={sheetPeekRatio}
    fullScreen={entitySheet}
    peekFitTo={navPeek
      ? ".nav__bar"
      : directionsPeek
        ? ".directions__start-row"
        : "[data-sheet-peek-end], .place-sheet-header__actions, .sk-detail__actions"}
    topInset="var(--mobile-detail-sheet-top-inset, 0px)"
    bottomInset={sheetBottomInset}
    scrollResetKey={panelIdentity}
    bind:contentEl={sheetBody}
    onDismiss={dismissMobileSheet}
  >
    {@render panelBody()}
  </BottomSheet>
{:else if panelOpen}
  <div class="drawer" class:is-collapsed={sidePanelStore.collapsed}>
    <div class="drawer-sheet">
      {#if sidePanelStore.collapsed}
        <!-- Placing a pin tucks the panel away; this brings it back. -->
        <button
          class="drawer-handle"
          type="button"
          aria-expanded="false"
          aria-controls="side-panel-details"
          aria-label={toggleLabel}
          title={toggleLabel}
          onclick={togglePanel}
        >
          <ChevronRight size={20} aria-hidden="true" />
        </button>
      {/if}
      <div class="drawer-card">
        <div
          bind:this={detailsEl}
          id="side-panel-details"
          class="side-panel-details map-chrome-scroll"
          aria-hidden={sidePanelStore.collapsed}
        >
          {@render panelBody()}
        </div>
      </div>
    </div>
  </div>
{/if}

<style>
  .drawer {
    position: absolute;
    top: 0;
    bottom: 0;
    left: 0;
    width: var(--map-search-chrome-width, min(31rem, calc(100vw - 15rem)));
    z-index: var(--z-side-panel, 2);
    pointer-events: none;
    transition: transform var(--motion-duration-panel) var(--motion-ease-out);
  }
  .drawer.is-collapsed {
    transform: translateX(-100%);
  }

  /* Desktop: pin the drawer to the flex space between search and status bar,
     collapsed too, so the retracted sliver does not reach up behind the search
     bar.
     #716: was @media (min-width: 48rem), now gated by .desktop class */
  :global(.desktop) .drawer {
    position: absolute;
    top: calc(
      var(--search-block-height, 3.25rem) +
        min(0.75rem, var(--search-block-height, 3.25rem))
    );
    bottom: var(--status-bar-block-height, 2.75rem);
    left: 0;
    height: auto;
  }

  .drawer-card {
    pointer-events: auto;
    height: 100%;
    background-color: var(--map-chrome-panel-bg, var(--theme-surface, hsl(5 18% 96%)));
    border: 1px solid var(--map-chrome-border, var(--theme-border-strong, hsl(5 10% 68%)));
    border-left: 3px solid
      var(--map-chrome-panel-accent-border, hsl(5 15% 78%));
    border-radius: 0.8125rem;
    padding: 1.125rem;
    box-shadow: var(--map-chrome-panel-shadow);
    overflow: hidden;
    /* Backdrop for the sticky place-sheet header (entity-detail.css). */
    --entity-sheet-bg: var(
      --map-chrome-panel-bg,
      var(--theme-surface, hsl(5 18% 96%))
    );
    display: flex;
    flex-direction: column;
  }

  :global(.app-layout.redesign-desktop) .drawer-card {
    border: none;
    border-left: none;
    border-radius: var(--radius-2xl);
    padding: 1rem 0;
    background-color: var(--theme-surface, #fff);
    box-shadow: var(--shadow-panel);
    --entity-sheet-bg: var(--theme-surface, #fff);
  }

  /* As tall as what it holds; a longer page scrolls inside the card. */
  :global(.app-layout.redesign-desktop) .drawer-card {
    height: auto;
    max-height: 100%;
  }

  :global(.app-layout.redesign-desktop) .side-panel-details {
    --sheet-pad: 1rem;
    flex: 0 1 auto;
    padding-inline: var(--sheet-pad);
  }

  @media (min-width: 64rem) {
    :global(.app-layout.redesign-desktop) .drawer-card {
      padding-block: 1.25rem;
    }

    :global(.app-layout.redesign-desktop) .side-panel-details {
      --sheet-pad: 1.25rem;
    }
  }

  :global(.app-layout.redesign-desktop) .drawer-handle {
    right: -2.25rem;
    width: 2.25rem;
    min-height: 2.25rem;
    height: 3.25rem;
    border: none;
    border-radius: 0 0.625rem 0.625rem 0;
    background-color: var(--theme-surface, #fff);
    color: var(--color-brand, var(--theme-accent-text, #8d1437));
    box-shadow: var(--shadow-search, 0 1px 3.5px rgb(58 58 71 / 0.2));
  }

  :global(.app-layout.redesign-desktop) .drawer-handle:hover,
  :global(.app-layout.redesign-desktop) .drawer-handle:focus-visible {
    background-color: var(--theme-surface, #fff);
  }

  .drawer-sheet {
    display: contents;
  }

  .side-panel-details {
    display: flex;
    /* Wrap so a trailing full-width child (sponsor banner) lands on its own
       row below the entity content instead of a side column. */
    flex-wrap: wrap;
    align-content: flex-start;
    flex: 1 1 0;
    min-height: 0;
    overflow-y: auto;
    /* #411: `overflow-x: visible` here is a no-op, per spec pairing `visible`
       on one axis with a non-`visible` value on the other resolves the
       `visible` axis to `auto`, so it would still clip/scroll like the y-axis.
       `clip` avoids that pairing rule entirely (it is not `visible`), and
       `overflow-clip-margin` gives chips/focus rings room to bleed past the
       padding box without triggering a scrollbar. */
    overflow-x: clip;
    overflow-clip-margin: 0.5rem;
    overscroll-behavior: contain;
    scroll-padding: 4px 0 0.5rem;
  }
  /* With a mouse, the scrollbar is a stray grey line running down the
     panel's edge beside the content; show the thumb only while the panel is
     hovered or has focus (wheel and keyboard scroll work either way). */
  @media (hover: hover) and (pointer: fine) {
    .side-panel-details:not(:hover):not(:focus-within) {
      --map-chrome-scrollbar-thumb: transparent;
    }
  }

  .side-panel-details > :global(*) {
    flex: 0 1 auto;
    min-height: 0;
    width: 100%;
  }

  .drawer-handle {
    position: absolute;
    top: 50%;
    right: -2.75rem;
    translate: 0 -50%;
    width: 2.75rem;
    min-height: 2.75rem;
    height: 4rem;
    display: flex;
    align-items: center;
    justify-content: center;
    pointer-events: auto;
    border: 1px solid var(--map-chrome-border, var(--theme-border-strong, hsl(5 10% 68%)));
    border-left: none;
    border-radius: 0 0.75rem 0.75rem 0;
    background-color: var(--map-chrome-surface, var(--theme-surface, hsl(5 20% 97%)));
    color: var(--theme-accent-text, #7b1113);
    cursor: pointer;
  }
  .drawer-handle:hover,
  .drawer-handle:focus-visible {
    background-color: var(--theme-accent-soft, #fdf3f3);
  }
  .drawer-handle:focus-visible {
    outline: 2px solid var(--theme-accent-text, #7b1113);
    outline-offset: 2px;
  }

  @media (prefers-reduced-motion: reduce) {
    .drawer,
    .drawer-card,
    .drawer-sheet {
      transition: none;
    }
  }
</style>
