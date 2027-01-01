<script lang="ts">
  import { onDestroy, onMount, untrack } from "svelte";
  import { MediaQuery } from "svelte/reactivity";
  import { isMap2DPitch } from "@constants/map-dimension";
  import { portal } from "@lib/portal";
  import { openSavedPlace } from "@lib/saved-places.svelte";
  import {
    contributeStore,
    jeepneyStore,
    mapStore,
    mapToolsStore,
    mapViewStore,
    measureRouteStore,
    plannerStore,
    queryStore,
    sidebarStore,
    sidePanelStore,
    trailStore,
    travelTimeStore,
  } from "@lib/store.svelte";
  import type { MapPanelPage } from "@lib/stores/map-stores.svelte";
  import { openMapFilter } from "@lib/map-filters";
  import DesignIcon from "@ui/DesignIcon.svelte";
  import HotlineList from "@ui/HotlineList.svelte";
  import MapChromeFabTrigger from "@ui/map-chrome/MapChromeFabTrigger.svelte";
  import Button from "@ui/ui/Button.svelte";
  import Card from "@ui/ui/Card.svelte";
  import PanelHeader from "@ui/ui/PanelHeader.svelte";
  import HelpPage from "./contribute/HelpPage.svelte";
  import SentPage from "./contribute/SentPage.svelte";
  import SuggestionsPage from "./contribute/SuggestionsPage.svelte";
  import SuggestPage from "./contribute/SuggestPage.svelte";
  import CameraPage from "./layers/CameraPage.svelte";
  import GroupPage from "./layers/GroupPage.svelte";
  import LayersPage from "./layers/LayersPage.svelte";
  import MeasurePage from "./layers/MeasurePage.svelte";
  import MorePage from "./layers/MorePage.svelte";
  import PinKeyPage from "./layers/PinKeyPage.svelte";
  import PlacePicker from "./layers/PlacePicker.svelte";
  import ToolsPage from "./layers/ToolsPage.svelte";
  import WalkingPage from "./layers/WalkingPage.svelte";

  /**
   * The Layers button and the one floating panel it shares with the filter
   * row's More: a bottom sheet on phones, a card beside what opened it on
   * wider screens. The map stays in use behind it, so it is not modal.
   */
  const phone = new MediaQuery("max-width: 47.99rem");
  const mouse = new MediaQuery("(hover: hover)");

  // Saved plans decide whether "My classes" has anything to highlight.
  onMount(() => plannerStore.init());
  onDestroy(() => mapToolsStore.close());

  let pitch = $state(0);
  $effect(() => {
    const map = mapStore.mapInstance;
    if (!map) return;
    const sync = () => (pitch = map.getPitch());
    sync();
    map.on("pitch", sync);
    return () => map.off("pitch", sync);
  });
  const tilted = $derived(!isMap2DPitch(pitch));

  const anyLayerOn = $derived(
    tilted ||
      mapViewStore.satellite ||
      mapViewStore.highlightMyBuildings ||
      (jeepneyStore.layerActive && queryStore.queryValue !== "jeepney") ||
      trailStore.enabled,
  );

  const titles: Record<MapPanelPage, string> = {
    layers: "Layers",
    pins: "What pins mean",
    tools: "Map tools",
    camera: "Turn and tilt",
    classes: "My classes",
    more: "Show on the map",
    walking: "Walking time",
    measure: "Measure a route",
    hotlines: "Emergency hotlines",
    missing: "We can’t find this place",
    contribute: "Help improve the map",
    fix: "Fix a place",
    "photo-of": "Add a photo",
    suggest: "Suggest a change",
    suggestions: "My suggestions",
    sent: "Thanks, we got it",
    group: "Places close together",
  };
  const detail = $derived(
    mapToolsStore.page === "camera"
      ? mouse.current
        ? "Or hold the right mouse button and drag"
        : "Or use two fingers on the map"
      : mapToolsStore.page === "hotlines"
        ? "These numbers work even when you’re offline"
        : mapToolsStore.page === "contribute"
          ? "No account needed. Most take a minute."
          : mapToolsStore.page === "fix"
            ? "Which one is wrong?"
            : mapToolsStore.page === "photo-of"
              ? "Of which place?"
              : undefined,
  );
  const BACK: Partial<Record<MapPanelPage, MapPanelPage>> = {
    hotlines: "more",
    contribute: "more",
    fix: "contribute",
    "photo-of": "contribute",
  };
  /** These change their title as they go. */
  const OWN_HEADER = new Set<MapPanelPage>([
    "walking",
    "measure",
    "suggest",
    "suggestions",
    "sent",
  ]);
  /** Tools sit where the next class does, unless a place is open there. */
  const onLeft = $derived(
    !["layers", "pins", "classes", "more", "group"].includes(mapToolsStore.page) &&
      !sidePanelStore.active,
  );

  let panel = $state<HTMLElement | null>(null);
  let opener: HTMLElement | null = null;
  let moreAt = $state({ top: 0, left: 0 });

  $effect(() => {
    if (!mapToolsStore.open || !panel) return;
    const page = mapToolsStore.page;
    if (!panel.contains(document.activeElement)) {
      opener = document.activeElement as HTMLElement | null;
    }
    if (page === "more") {
      const rect = document
        .querySelector("[data-more-filters]")
        ?.getBoundingClientRect();
      if (rect) {
        moreAt = {
          top: rect.bottom + 8,
          left: Math.max(16, Math.min(rect.left, window.innerWidth - 296)),
        };
      }
    }
    if (page === "group" && mapToolsStore.group) {
      const { x, y } = mapToolsStore.group.screen;
      const width = panel.offsetWidth;
      const beside = x - width - 34;
      moreAt = {
        top: Math.max(
          72,
          Math.min(y - 46, window.innerHeight - panel.offsetHeight - 16),
        ),
        left: beside < 16 ? x + 34 : beside,
      };
    }
    panel.focus({ preventScroll: true });
  });

  // A tool ends with its page, however that closes. Going on to Layers keeps
  // it on the map, named in the filter row.
  $effect(() => {
    if (mapToolsStore.open) return;
    const page = untrack(() => mapToolsStore.page);
    if (page === "walking") travelTimeStore.disable();
    if (page === "measure") measureRouteStore.disable();
  });

  function close() {
    mapToolsStore.close();
    opener?.focus({ preventScroll: true });
  }

  function onPointerDown(event: PointerEvent) {
    // A menu goes away on the next tap elsewhere; Layers stays for the map.
    if (!mapToolsStore.open || mapToolsStore.page !== "more") return;
    const target = event.target as Element;
    if (panel?.contains(target) || target.closest("[data-more-filters]")) return;
    mapToolsStore.close();
  }
</script>

<svelte:window onpointerdown={onPointerDown} />

<MapChromeFabTrigger
  ariaExpanded={mapToolsStore.open && mapToolsStore.page !== "more"}
  ariaControls="map-tools-panel"
  ariaLabel="Layers"
  on={anyLayerOn}
  onclick={() => mapToolsStore.toggle("layers")}
>
  <DesignIcon name="layers" size={22} />
</MapChromeFabTrigger>

{#if mapToolsStore.open}
  {@const page = mapToolsStore.page}
  <div
    bind:this={panel}
    id="map-tools-panel"
    class="map-panel {page}"
    class:left={onLeft}
    role="dialog"
    tabindex="-1"
    aria-label={titles[page]}
    style:--more-top={`${moreAt.top}px`}
    style:--more-left={`${moreAt.left}px`}
    use:portal={".app-layout"}
    onkeydown={(event) => {
      if (event.key !== "Escape") return;
      event.stopPropagation();
      close();
    }}
  >
    <Card>
      {#if !OWN_HEADER.has(page) && (page !== "more" || phone.current)}
        <PanelHeader
          title={page === "group"
            ? `${mapToolsStore.group?.places.length} places close together`
            : titles[page]}
          {detail}
          onback={BACK[page] && (() => mapToolsStore.show(BACK[page] ?? "more"))}
          onclose={close}
        />
      {/if}
      {#if page === "layers"}
        <LayersPage {tilted} />
      {:else if page === "pins"}
        <PinKeyPage />
      {:else if page === "tools"}
        <ToolsPage />
      {:else if page === "camera"}
        <CameraPage {tilted} />
      {:else if page === "hotlines"}
        <HotlineList />
      {:else if page === "contribute"}
        <HelpPage />
      {:else if page === "fix"}
        <PlacePicker
          all
          onpick={(place) => {
            close();
            contributeStore.fixNext = true;
            openSavedPlace({ category: place.category, value: place.label });
          }}
        />
      {:else if page === "photo-of"}
        <PlacePicker
          all
          onpick={({ category, row, label, lat, lng }) => {
            contributeStore.target = {
              kind: "photo",
              entityType: category,
              id: row.id,
              version: row.version,
              name: label,
              imageUrl: row.imageUrl,
              at: { lat, lng },
            };
            contributeStore.fromHub = true;
            mapToolsStore.show("suggest");
          }}
        />
      {:else if page === "suggest" && contributeStore.target}
        {#key contributeStore.target}
          <SuggestPage target={contributeStore.target} onclose={close} />
        {/key}
      {:else if page === "group"}
        <GroupPage />
      {:else if page === "sent"}
        <SentPage onclose={close} />
      {:else if page === "suggestions"}
        <SuggestionsPage onclose={close} />
      {:else if page === "missing"}
        <p>
          The link may be old or mistyped, or the place was removed from the
          map.
        </p>
        <div class="pair">
          <Button
            onclick={() => {
              mapToolsStore.close();
              document.querySelector<HTMLElement>("#search")?.focus();
            }}
          >
            {#snippet icon()}<DesignIcon name="search" />{/snippet}
            Search for it
          </Button>
          <Button kind="secondary" onclick={() => openMapFilter("explore")}>
            {#snippet icon()}<DesignIcon name="explore" />{/snippet}
            Explore
          </Button>
        </div>
      {:else if page === "walking"}
        <WalkingPage onclose={close} />
      {:else if page === "measure"}
        <MeasurePage onclose={close} />
      {:else if page === "more"}
        <MorePage all={phone.current} />
      {:else}
        <p>
          Add your classes in the Planner and we’ll highlight their buildings
          here.
        </p>
        <Button onclick={() => sidebarStore.changeOpened("planner")}>
          {#snippet icon()}<DesignIcon name="planner" />{/snippet}
          Open the Planner
        </Button>
      {/if}
    </Card>
  </div>
{/if}

<style>
  .map-panel {
    position: fixed;
    right: 5rem;
    bottom: calc(var(--mobile-bottom-nav-height, 0px) + 2rem);
    z-index: var(--z-chrome-popover, 17);
    width: 21.25rem;
    max-width: calc(100vw - 2rem);
    outline: none;
    pointer-events: auto;
  }

  .map-panel > :global(.card) {
    gap: 0.75rem;
    max-height: calc(
      100dvh - var(--staging-banner-height, 0px) -
        var(--mobile-bottom-nav-height, 0px) - 7rem
    );
    padding: 1rem;
    overflow-y: auto;
    overscroll-behavior: contain;
  }

  p {
    color: var(--theme-text-muted);
    font-size: 0.875rem;
    line-height: 1.4;
  }

  .pair {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 0.5rem;
  }

  .left {
    top: calc(
      var(--staging-banner-height, 0px) + var(--desktop-top-bar-height, 0px) +
        var(--map-edge, 1rem) + var(--search-block-height, 0px) +
        min(0.75rem, var(--search-block-height, 0px))
    );
    right: auto;
    bottom: auto;
    left: var(--map-edge, 1rem);
    width: var(--map-search-width, 21.25rem);
  }

  .group,
  .more {
    top: var(--more-top);
    right: auto;
    bottom: auto;
    left: var(--more-left);
    width: 17.5rem;
  }

  .group {
    width: 20.625rem;
  }

  .more > :global(.card) {
    gap: 0.5rem;
    padding: 0.5rem 0.75rem;
  }

  @media (min-width: 64rem) {
    .map-panel:not(.left, .group, .more) {
      bottom: 3rem;
    }

    .left > :global(.card) {
      gap: 0.875rem;
      padding: 1.25rem;
    }
  }

  @media (max-width: 47.99rem) {
    .map-panel {
      top: auto;
      right: 0;
      bottom: var(--mobile-bottom-nav-height, 4.5rem);
      left: 0;
      width: auto;
      max-width: none;
    }

    .map-panel > :global(.card) {
      gap: 0.75rem;
      padding: 1rem;
      border-radius: 1rem 1rem 0 0;
    }
  }
</style>
