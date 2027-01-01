<script lang="ts">
  import type * as mapGl from "maplibre-gl";
  import { onMount } from "svelte";
  import { trapFocus } from "@lib/focus-trap";
  import { portal } from "@lib/portal";
  import {
    registerEphemeralOverlayDismisser,
    openEphemeralOverlay,
  } from "@lib/overlay-stack";
  import {
    directionsStore,
    locationStore,
    mapStore,
    queryStore,
    sidePanelStore,
    toastStore,
  } from "@lib/store.svelte";
  import { copyTextToClipboard } from "@lib/clipboard";
  import { getAppData } from "@lib/context";
  import { droppedPinStore, formatPinCoords } from "@lib/dropped-pin.svelte";
  import { nameOfSpot } from "@lib/nearby";
  import DesignIcon from "@ui/DesignIcon.svelte";
  import { getTransitMapPath } from "@lib/route-links";
  import DroppedPinPanel from "@ui/controls/DroppedPinPanel.svelte";

  type MenuState = { x: number; y: number; lat: number; lng: number };

  /** Hold this long without moving to drop a pin on a touch screen. */
  const LONG_PRESS_MS = 500;
  const LONG_PRESS_SLOP_PX = 10;

  let menu = $state<MenuState | null>(null);
  let ignoreClicksUntil = 0;
  let panelEl = $state<HTMLDivElement | null>(null);

  onMount(() => registerEphemeralOverlayDismisser(() => (menu = null)));

  /** A press on a pin, route stop or other marker is not "empty map". */
  function onMarker(target: EventTarget | null): boolean {
    return (
      target instanceof Element && target.closest(".maplibregl-marker") !== null
    );
  }

  const openMenu = (state: MenuState) =>
    openEphemeralOverlay(() => {
      menu = state;
    });

  /**
   * A held finger drops a pin and opens its sheet. While planning directions
   * the spot is more likely a start or end, so the menu opens instead, as it
   * does for a right-click.
   */
  function pressAt(state: MenuState) {
    if (directionsStore.active) {
      openMenu(state);
      return;
    }
    openEphemeralOverlay(() => {
      droppedPinStore.drop(state.lat, state.lng);
      // The pin replaces whatever was open, the search bar included.
      queryStore.clearQuery();
      sidePanelStore.openPanel({
        type: "search-result",
        component: DroppedPinPanel,
      });
      sidePanelStore.expand();
    });
  }

  // Registered here rather than in Map.svelte so the whole feature stays in
  // one component (the same shape MapControlsStack uses to subscribe to
  // camera events).
  $effect(() => {
    const map = mapStore.mapInstance;
    if (!map) return;
    const handleContextMenu = (event: mapGl.MapMouseEvent) => {
      // MapLibre suppresses the native menu once a listener exists; keep the
      // explicit call so a future listener reshuffle cannot regress it.
      event.originalEvent.preventDefault();
      if (onMarker(event.originalEvent.target)) return;
      const fromMouse =
        (event.originalEvent as PointerEvent).pointerType !== "touch" &&
        window.matchMedia("(hover: hover)").matches;
      (fromMouse ? openMenu : pressAt)({
        x: event.originalEvent.clientX,
        y: event.originalEvent.clientY,
        lat: event.lngLat.lat,
        lng: event.lngLat.lng,
      });
    };
    // iOS Safari never fires contextmenu, so a held finger opens the same
    // menu. Android fires both; the second open just replaces the first.
    let pressTimer: ReturnType<typeof setTimeout> | null = null;
    let pressStart: { x: number; y: number } | null = null;
    const cancelPress = () => {
      if (pressTimer) clearTimeout(pressTimer);
      pressTimer = null;
      pressStart = null;
    };
    const handleTouchStart = (event: mapGl.MapTouchEvent) => {
      cancelPress();
      const touch = event.originalEvent.touches[0];
      if (event.originalEvent.touches.length !== 1 || !touch) return;
      if (onMarker(event.originalEvent.target)) return;
      const { lngLat } = event;
      pressStart = { x: touch.clientX, y: touch.clientY };
      pressTimer = setTimeout(() => {
        const at = pressStart;
        cancelPress();
        if (!at) return;
        // The finger lifts over the menu it just opened; some browsers turn
        // that lift into a click on whichever item sits under it.
        ignoreClicksUntil = Date.now() + 450;
        navigator.vibrate?.(10);
        pressAt({ ...at, lat: lngLat.lat, lng: lngLat.lng });
      }, LONG_PRESS_MS);
    };
    const handleTouchMove = (event: mapGl.MapTouchEvent) => {
      const touch = event.originalEvent.touches[0];
      if (!pressStart || !touch) return;
      if (
        Math.hypot(touch.clientX - pressStart.x, touch.clientY - pressStart.y) >
        LONG_PRESS_SLOP_PX
      ) {
        cancelPress();
      }
    };

    map.on("contextmenu", handleContextMenu);
    map.on("touchstart", handleTouchStart);
    map.on("touchmove", handleTouchMove);
    map.on("touchend", cancelPress);
    map.on("touchcancel", cancelPress);
    map.on("movestart", cancelPress);
    return () => {
      cancelPress();
      map.off("contextmenu", handleContextMenu);
      map.off("touchstart", handleTouchStart);
      map.off("touchmove", handleTouchMove);
      map.off("touchend", cancelPress);
      map.off("touchcancel", cancelPress);
      map.off("movestart", cancelPress);
    };
  });

  function pinAt(state: MenuState) {
    return {
      lat: state.lat,
      lng: state.lng,
      label: "Dropped pin",
      dropped: true,
    };
  }

  function directionsFromHere() {
    if (!menu) return;
    const pin = pinAt(menu);
    close();
    if (directionsStore.active) void directionsStore.setOrigin(pin);
    else directionsStore.openFrom(pin);
  }

  function directionsToHere() {
    if (!menu) return;
    const pin = pinAt(menu);
    close();
    if (directionsStore.active) {
      void directionsStore.setDestination(pin);
      return;
    }
    // Same start as the Directions chip on a place: the rider's GPS fix.
    locationStore.requestLocation();
    const coords = locationStore.coords;
    void directionsStore.open(
      pin,
      coords ? { lat: coords[1], lng: coords[0], label: "Your location" } : null,
    );
  }

  // Clamp to the viewport once the panel has a size; right-clicks near the
  // bottom/right edge would otherwise push the menu off-screen.
  const clamped = $derived.by(() => {
    const state = menu;
    if (!state) return null;
    const width = panelEl?.offsetWidth ?? 0;
    const height = panelEl?.offsetHeight ?? 0;
    if (typeof window === "undefined") return { left: state.x, top: state.y };
    return {
      left: Math.max(8, Math.min(state.x, window.innerWidth - width - 8)),
      top: Math.max(8, Math.min(state.y, window.innerHeight - height - 8)),
    };
  });

  function close() {
    menu = null;
  }

  const appData = getAppData();
  const near = $derived(menu && nameOfSpot(appData(), menu, 250));

  async function copyCoordinates() {
    if (!menu) return;
    const coords = formatPinCoords(menu);
    close();
    try {
      await copyTextToClipboard(coords);
      toastStore.show(`Copied ${coords}.`, "success");
    } catch {
      toastStore.show("Couldn’t copy the coordinates.", "error");
    }
  }

  $effect(() => {
    if (!menu || !panelEl) return;
    return trapFocus(panelEl, { onEscape: close });
  });

  function handleDocumentPointerDown(event: PointerEvent) {
    if (!menu) return;
    const target = event.target;
    if (!(target instanceof Node)) return;
    if (panelEl?.contains(target)) return;
    close();
  }
</script>

<svelte:window onpointerdown={handleDocumentPointerDown} />

{#if menu && clamped}
  <div
    bind:this={panelEl}
    class="map-context-menu"
    style={`left: ${clamped.left}px; top: ${clamped.top}px;`}
    role="dialog"
    aria-label="Map options"
    use:portal
    onclickcapture={(event) => {
      if (Date.now() < ignoreClicksUntil) {
        event.preventDefault();
        event.stopPropagation();
      }
    }}
  >
    {#if near}<p>Near {near}</p>{/if}
    <button type="button" onclick={directionsToHere}>
      <DesignIcon name="directions" size={18} />
      Directions to here
    </button>
    <button type="button" onclick={directionsFromHere}>
      <DesignIcon name="start" size={18} />
      Directions from here
    </button>
    {#if !directionsStore.active}
      <button
        type="button"
        onclick={() => {
          const at = menu;
          close();
          if (at) pressAt(at);
        }}
      >
        <DesignIcon name="pin" size={18} />
        Drop a pin
      </button>
    {/if}
    <a
      href={getTransitMapPath({ lat: menu.lat, lon: menu.lng })}
      target="_blank"
      rel="noreferrer"
      onclick={close}
    >
      <DesignIcon name="map-line" size={18} />
      Printable jeep map
    </a>
    <button type="button" onclick={copyCoordinates}>
      <DesignIcon name="copy" size={18} />
      Copy {formatPinCoords(menu)}
    </button>
  </div>
{/if}

<style>
  .map-context-menu {
    position: fixed;
    z-index: var(--z-chrome-popover, 17);
    display: grid;
    width: 15.625rem;
    padding-block: 0.25rem;
    border-radius: var(--radius-xl);
    background: var(--theme-surface);
    box-shadow: var(--shadow-panel);
    color: var(--theme-text);
  }

  p {
    padding: 0.75rem 0.875rem 0.375rem;
    color: var(--theme-text-muted);
    font-size: 0.875rem;
    font-weight: 600;
    line-height: 1.3;
  }

  a,
  button {
    display: flex;
    align-items: center;
    gap: 0.75rem;
    min-height: 2.75rem;
    padding-inline: 0.875rem;
    font-size: 0.875rem;
    font-weight: 600;
    line-height: 1.3;
    text-align: left;
    cursor: pointer;
  }

  a:hover,
  button:hover {
    background: var(--theme-soft);
  }

  a:focus-visible,
  button:focus-visible {
    outline: 3px solid var(--theme-focus);
    outline-offset: -3px;
  }
</style>
